CREATE OR REPLACE FUNCTION public.chat_close(p_chat bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats;
begin
  select * into ch from chats where id = p_chat for update; if not found then raise exception 'Chat not found'; end if;
  if not (ch.user_id = auth.uid() or ch.claimed_by = auth.uid() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  if ch.status = 'closed' then return; end if;
  update chats set status = 'closed', closed_at = now() where id = p_chat;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'system', '', 'Chat closed');
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_rate(p_chat bigint, p_rating integer, p_fb text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update chats set rating = p_rating, feedback = left(p_fb, 1000)
   where id = p_chat and user_id = auth.uid() and status = 'closed' and rating is null;
  if not found then raise exception 'Survey already sent or chat not found'; end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_start(p_body text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c bigint; nm text; em text;
begin
  if auth.uid() is null then raise exception 'Please sign in to chat'; end if;
  if not coalesce((chat_open_state()->>'open')::boolean, false) then raise exception 'Chat is currently offline'; end if;
  select coalesce(nullif(full_name,''), split_part(email,'@',1)), email into nm, em from profiles where id = auth.uid();
  select id into c from chats where user_id = auth.uid() and status <> 'closed' limit 1;
  if c is null then insert into chats(user_id, customer_name, customer_email) values (auth.uid(), nm, em) returning id into c; end if;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (c, 'customer', nm, left(p_body, 2000));
  return c;
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_order_events_for(p_tab text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.admin_tab_edit(p_tab) then raise exception 'Not allowed'; end if;
  if p_tab = 'Staff speed' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'order_id', e.order_id, 'status', e.status, 'by_role', e.by_role,
             'created_at', e.created_at) order by e.id)
           from public.order_events e), '[]'::jsonb);
  end if;
  raise exception 'Unknown view: %', p_tab;
end $function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if lower(new.email) = 'mahmoudyahya66@gmail.com' then
    insert into profiles(id,email,full_name,role,status)
      values (new.id,new.email,new.raw_user_meta_data->>'full_name','owner','approved');
  else
    -- always a customer, whatever the signup request asked for
    insert into profiles(id,email,full_name,role,status)
      values (new.id,new.email,new.raw_user_meta_data->>'full_name','customer','approved');
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.delivery_counts()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return (select coalesce(jsonb_object_agg(delivery_date::text, n), '{}'::jsonb) from
    (select delivery_date, count(*) n from orders
      where delivery_date >= current_date and status <> 'cancelled' and deleted_at is null
      group by delivery_date) t);
end $function$
;

CREATE OR REPLACE FUNCTION public.confirm_payment(p_order bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.admin_tab_edit('Orders') then raise exception 'Only an owner, or someone given edit on the Orders tab, can confirm payments'; end if;
  update orders set payment_status = 'received' where id = p_order and payment_status = 'awaiting';
  insert into order_events(order_id, status, by_role) values (p_order, 'payment received', coalesce(my_role(), 'owner'));
end $function$
;

CREATE OR REPLACE FUNCTION public.agent_logout()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then return; end if;
  update presence_log set ended_at = now() where user_id = auth.uid() and ended_at is null;
  update agent_logins set logout_at = now() where user_id = auth.uid() and logout_at is null;
  update agent_presence set status = 'offline', since = now() where user_id = auth.uid();
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_open_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare en boolean; sc jsonb; d jsonb; n int; o boolean; t timestamp := (now() at time zone 'Africa/Cairo');
        hm text := to_char((now() at time zone 'Africa/Cairo'), 'HH24:MI');
begin
  perform presence_sweep();
  select coalesce((value->>'on')::boolean, false) into en from site_settings where key = 'chat_enabled';
  select value into sc from site_settings where key = 'chat_schedule';
  o := coalesce(en, false);
  if o and coalesce(sc->>'mode', 'always') = 'schedule' then
    d := (sc->'days')->(extract(dow from t)::int::text);
    o := coalesce((d->>'on')::boolean, false) and hm >= coalesce(d->>'from', '00:00') and hm < coalesce(d->>'to', '24:00');
  end if;
  select count(*) into n from agent_presence ap join profiles p on p.id = ap.user_id where ap.status = 'available' and p.status = 'approved';
  return jsonb_build_object('open', o, 'agents', n);
end $function$
;

CREATE OR REPLACE FUNCTION public.staff_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_allowed('Chat')) then raise exception 'Not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', agent_name(p.id), 'status', coalesce(ap.status, 'offline')))
                   from profiles p left join agent_presence ap on ap.user_id = p.id where p.role in ('owner','support') and p.status = 'approved'), '[]');
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_survey(p_chat bigint, p_rating integer, p_resolved boolean, p_nps integer, p_ease integer, p_fb text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update chats set rating = p_rating, resolved = p_resolved, nps = p_nps, ease = p_ease, feedback = left(p_fb, 1000)
   where id = p_chat and user_id = auth.uid() and status = 'closed' and rating is null;
  if not found then raise exception 'Survey already sent or chat not found'; end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.csat_report(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tz text := 'Africa/Cairo';
begin
  if not is_owner() then raise exception 'Owner only'; end if;
  return (with c as (
      select ch.*, (select extract(epoch from (min(m.created_at) filter (where m.sender_role = 'staff') - min(m.created_at) filter (where m.sender_role = 'customer')))
                    from chat_messages m where m.chat_id = ch.id) as frt
      from chats ch where (ch.created_at at time zone tz)::date between p_from and p_to)
    select jsonb_build_object(
      'total', (select count(*) from c), 'closed', (select count(*) from c where status = 'closed'), 'rated', (select count(*) from c where rating is not null),
      'avg_rating', (select round(avg(rating), 2) from c), 'avg_frt', (select round(avg(frt)) from c where frt is not null),
      'avg_dur', (select round(avg(extract(epoch from closed_at - created_at))) from c where closed_at is not null),
      'dist', (select coalesce(jsonb_object_agg(rating::text, n), '{}'::jsonb) from (select rating, count(*) n from c where rating is not null group by rating) d),
      'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'chats', n, 'avg', a) order by d), '[]'::jsonb) from (select (created_at at time zone tz)::date d, count(*) n, round(avg(rating), 2) a from c group by 1) t),
      'by_agent', (select coalesce(jsonb_agg(jsonb_build_object('name', agent_name(claimed_by), 'chats', n, 'rated', r, 'avg', a, 'frt', f)), '[]'::jsonb)
                   from (select claimed_by, count(*) n, count(rating) r, round(avg(rating), 2) a, round(avg(frt)) f from c where claimed_by is not null group by claimed_by) t),
      'recent', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'customer', customer_name, 'rating', rating, 'feedback', feedback, 'agent', claimed_name, 'at', closed_at) order by closed_at desc), '[]'::jsonb)
                 from (select * from c where rating is not null order by closed_at desc limit 50) r2)));
end $function$
;

CREATE OR REPLACE FUNCTION public.cancel_order(p_order bigint, p_reason text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o orders; r text := my_role(); it jsonb; q int; sz text;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = 'cancelled' then raise exception 'This order is already cancelled'; end if;
  if o.status = 'delivered' then raise exception 'A delivered order cannot be cancelled. Use a refund instead.'; end if;
  if public.admin_tab_edit('Orders') then null;
  elsif o.user_id = auth.uid() then
    if o.status not in ('new', 'obtaining material') then raise exception 'This order can no longer be cancelled because we have started making it. Please contact us.'; end if;
  else raise exception 'Not allowed'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short reason for the cancellation'; end if;
  -- STOCK BY SIZE: put the stock back on the size that was taken, not on the product as a whole
  for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    sz := lower(btrim(coalesce(it->>'size', '')));
    if sz <> '' and sz <> 'custom' then
      update product_sizes s set stock = s.stock + q
        from products p
       where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
    end if;
  end loop;
  update orders set status = 'cancelled', cancel_reason = left(trim(p_reason), 500), cancelled_by = case when public.admin_tab_edit('Orders') then 'owner' else 'customer' end,
         cancelled_at = now(), refund_status = case when payment_status = 'received' then 'due' else 'none' end where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'cancelled', coalesce(r, 'customer'));
  return o.order_number;
end $function$
;

CREATE OR REPLACE FUNCTION public.claim_my_orders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if auth.uid() is null then return 0; end if;
  update orders set user_id = auth.uid()
   where user_id is null
     and lower(email) = (select lower(email) from auth.users where id = auth.uid());
  get diagnostics n = row_count;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
        pm text := p->>'payment_method'; pref text; proof text;
        base numeric; ifd numeric := 0;
        sz text; left_n int;
begin
  if auth.uid() is null and nullif(p->>'email','') is null then raise exception 'An email address is required to place an order'; end if;
  if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'Your cart is empty'; end if;
  -- the payment method is the customer's choice, but only from the three the checkout offers.
  -- Anything else used to be stored as given and treated as cash on delivery by the staff screens,
  -- which let a crafted checkout send an order into making with no money to collect.
  if coalesce(pm,'') not in ('cod','instapay_now','instapay_delivery') then raise exception 'Please choose how you want to pay'; end if;
  for it in select value from jsonb_array_elements(p->'items') loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    select * into pr from products where slug = it->>'color' for update;
    if not found or pr.archived then raise exception 'Sorry, % is no longer available', coalesce(it->>'name','an item'); end if;
    -- STOCK BY SIZE: the size on this line is the one that has to have the stock, and the one
    -- that is taken. A custom size is cut to measure, so it takes nothing from the size rows.
    sz := lower(btrim(coalesce(it->>'size', '')));
    if sz = '' then raise exception 'Please choose a size for %', pr.name_en; end if;
    if sz <> 'custom' then
      select s.stock into left_n from product_sizes s where s.product_id = pr.id and s.size = sz for update;
      if not found then raise exception 'Sorry, % is not made in size %', pr.name_en, upper(sz); end if;
      if left_n < q then raise exception 'Sorry, % in size % is out of stock', pr.name_en, upper(sz); end if;
      update product_sizes set stock = stock - q where product_id = pr.id and size = sz;
    end if;
    unit := case when pr.sale_price is not null and (pr.offer_ends_at is null or pr.offer_ends_at >= current_date) then pr.sale_price else pr.price end;
    tot := tot + unit * q;
    -- the stored line is rebuilt from the server's own facts: the price and the product come from
    -- products, the size and quantity from the validated line. The client's other keys are not kept,
    -- and the text it does own (name, size detail) is cut to a sane length.
    items := items || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'name', left(coalesce(nullif(it->>'name',''), pr.name_en), 120),
      'color', pr.slug,
      'size', left(coalesce(it->>'size',''), 40),
      'qty', q,
      'price', unit,
      'sizeDetail', case when jsonb_typeof(it->'sizeDetail') = 'object' then jsonb_strip_nulls(jsonb_build_object(
          'label', left(it->'sizeDetail'->>'label', 40),
          'chest', it->'sizeDetail'->'chest',
          'length', it->'sizeDetail'->'length',
          'shoulder', it->'sizeDetail'->'shoulder')) end)));
  end loop;

  -- discount: looked up and checked again here, amount worked out here
  if nullif(btrim(coalesce(p->>'discount_code','')), '') is not null then
    dcode := upper(btrim(p->>'discount_code'));
    select * into dc from discount_codes where code = dcode for update;
    if not found then raise exception 'Discount code % is not valid', dcode; end if;
    if not dc.active then raise exception 'Discount code % is no longer active', dcode; end if;
    if dc.expires_on is not null and dc.expires_on < current_date then
      raise exception 'Discount code % expired on %', dcode, to_char(dc.expires_on, 'DD Mon YYYY');
    end if;
    if dc.max_uses is not null then
      select count(*) into dused from orders where upper(coalesce(discount_code,'')) = dc.code and cancelled_at is null;
      if dused >= dc.max_uses then raise exception 'Discount code % has reached its usage limit', dcode; end if;
    end if;
    disc := case when dc.kind = 'percent' then round(tot * dc.value / 100.0, 2) else least(dc.value, tot) end;
    if disc > tot then disc := tot; end if;
  end if;

  -- the transfer reference and the screenshot: only the caller's own upload is accepted
  pref := left(nullif(trim(p->>'payment_ref'), ''), 120);
  proof := nullif(trim(p->>'payment_proof'), '');
  if proof is not null then
    if not ( (auth.uid() is not null and proof like (auth.uid())::text || '/%')
             or (auth.uid() is null and proof like 'guest/%') ) then
      proof := null;
    elsif not exists (select 1 from storage.objects where bucket_id = 'payment-proofs' and name = proof) then
      proof := null;
    end if;
  end if;

  ex := coalesce((p->>'express')::boolean, false); fee := case when ex then 100 else 0 end;

  -- the InstaPay line: 0.1% of what the customer would otherwise transfer, capped at 20.
  -- Cash on delivery is untouched, and the fee can never be more than the order itself.
  base := tot - disc + fee;
  if pm in ('instapay_now', 'instapay_delivery') and base > 0 then
    ifd := least(instapay_fee(base), base);
  end if;

  -- every text the customer types is cut to a sane length here, so one order cannot carry a
  -- megabyte of it into the database, the staff screens and the emails.
  -- a delivery date before today is dropped rather than stored: it cannot be delivered by then.
  insert into orders(user_id,customer_name,phone,email,address,payment_method,items,subtotal,express,delivery_fee,total,delivery_date,payment_status,attribution,discount_code,discount_amount,payment_ref,payment_proof,instapay_fee_discount)
  values (auth.uid(), left(coalesce(p->>'customer_name',''), 120), left(coalesce(p->>'phone',''), 40),
          left(coalesce(nullif(p->>'email',''), (select email from auth.users where id = auth.uid())), 200),
          left(coalesce(p->>'address',''), 500), pm, items, tot, ex, fee, base - ifd,
          case when nullif(p->>'delivery_date','')::date >= current_date then nullif(p->>'delivery_date','')::date end,
          case when pm = 'instapay_now' then 'awaiting' else 'cod' end,
          case when jsonb_typeof(p->'attribution')='object' and length((p->'attribution')::text)<800 then p->'attribution' end,
          dcode, disc, pref, proof, ifd)
  returning order_number into n;
  insert into order_events(order_id, status, by_role) select id, 'new', 'customer' from orders where order_number = n;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.set_presence(p text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  if p not in ('available','break','offline') then raise exception 'Invalid status'; end if;
  perform agent_login();
  if (select status from agent_presence where user_id = auth.uid()) = p then return; end if;
  update presence_log set ended_at = now() where user_id = auth.uid() and ended_at is null;
  if p <> 'offline' then insert into presence_log(user_id, status) values (auth.uid(), p); end if;
  update agent_presence set status = p, since = now(), last_seen = now() where user_id = auth.uid();
end $function$
;

CREATE OR REPLACE FUNCTION public.presence_sweep()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin  -- agents who stopped sending a heartbeat for 3 minutes count as offline
  update agent_logins set logout_at = last_seen where logout_at is null and last_seen < now() - interval '3 minutes';
  update presence_log g set ended_at = (select ap.last_seen from agent_presence ap where ap.user_id = g.user_id)
   where g.ended_at is null and g.user_id in (select user_id from agent_presence where last_seen < now() - interval '3 minutes');
  update agent_presence set status = 'offline', since = now() where status <> 'offline' and last_seen < now() - interval '3 minutes';
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_alert_gate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select enabled from chat_alert_cfg where id=1), true) then new.notified := true; end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.track_ping(p_session text, p_path text, p_ref text, p_source text, p_medium text, p_campaign text, p_fbclid boolean, p_device text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch text; pf text; src text := lower(coalesce(left(p_source,60),'')); med text := lower(coalesce(left(p_medium,60),'')); rh text := lower(coalesce(left(p_ref,100),'')); fbsrc boolean; paidmed boolean; fbref boolean;
begin
  if p_session is null or length(p_session) < 8 or length(p_session) > 64 or p_path is null or length(p_path) > 200 then return; end if;
  fbsrc := src ~ '^(fb|facebook|meta|ig|instagram|an|audience_network|messenger)' or src like '%facebook%' or src like '%instagram%';
  paidmed := med ~ '(cpc|ppc|paid|cpm|cpv|ads?$|social_paid|paid_social|boost)';
  fbref := rh ~ '(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|messenger\.com|l\.facebook\.com|lm\.facebook\.com|l\.instagram\.com)$';
  if (fbsrc and paidmed) or (p_fbclid and paidmed) then ch := 'meta_paid'; elsif p_fbclid or fbsrc then ch := 'meta_click'; elsif fbref then ch := 'meta_organic'; elsif rh <> '' then ch := 'referral'; else ch := 'direct'; end if;
  pf := case when src like '%insta%' or src = 'ig' or rh like '%instagram%' then 'instagram' when fbsrc or p_fbclid or fbref then 'facebook' else null end;
  insert into live_presence(session_id,path,channel,platform,device,utm_campaign,last_seen) values (p_session,left(p_path,200),ch,pf,left(p_device,12),nullif(left(p_campaign,100),''),now())
  on conflict (session_id) do update set path=excluded.path, channel=excluded.channel, platform=excluded.platform, device=excluded.device, utm_campaign=excluded.utm_campaign, last_seen=now();
  if random() < 0.02 then delete from live_presence where last_seen < now() - interval '1 day'; end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.orders_block_check()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from blocked_contacts b where (b.kind='email' and b.value = norm_email(new.email)) or (b.kind='phone' and b.value = norm_phone(new.phone))) then
    raise exception 'We cannot process this order online right now. Please contact us.' using errcode = 'P0001';
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.check_discount(p_code text, p_subtotal numeric DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.discount_codes; sub numeric := greatest(coalesce(p_subtotal, 0), 0); used int; disc numeric;
begin
  if nullif(btrim(coalesce(p_code, '')), '') is null then return jsonb_build_object('ok', false, 'reason', 'empty'); end if;
  select * into c from discount_codes where code = upper(btrim(p_code));
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not c.active then return jsonb_build_object('ok', false, 'reason', 'inactive'); end if;
  if c.expires_on is not null and c.expires_on < current_date then
    return jsonb_build_object('ok', false, 'reason', 'expired', 'expires_on', c.expires_on);
  end if;
  if c.max_uses is not null then
    select count(*) into used from orders
     where upper(coalesce(discount_code, '')) = c.code and cancelled_at is null;
    if used >= c.max_uses then return jsonb_build_object('ok', false, 'reason', 'used_up'); end if;
  end if;
  disc := case when c.kind = 'percent' then round(sub * c.value / 100.0, 2) else least(c.value, sub) end;
  if disc > sub then disc := sub; end if;
  return jsonb_build_object('ok', true, 'code', c.code, 'kind', c.kind, 'value', c.value, 'discount', disc);
end $function$
;

CREATE OR REPLACE FUNCTION public.delete_orders(p_ids bigint[])
 RETURNS TABLE(order_id bigint, order_number text, snapshot jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r text := my_role();
  me text;
  it bigint;
  done bigint[] := '{}';
begin
  if r is distinct from 'owner' then raise exception 'Not allowed'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then raise exception 'No orders selected'; end if;
  if array_length(p_ids, 1) > 100 then raise exception 'At most 100 orders at a time'; end if;
  select email into me from profiles where id = auth.uid();
  for it in select unnest(p_ids) loop
    insert into order_deletions (order_id, order_number, snapshot, deleted_by, deleted_by_email)
      select o.id, o.order_number, to_jsonb(o), coalesce(me, 'owner'), me
      from orders o where o.id = it and o.deleted_at is null;
    if found then
      update orders set deleted_at = now(), deleted_by = coalesce(me, 'owner')
        where id = it and deleted_at is null;
      done := done || it;
    end if;
  end loop;
  return query select d.order_id, d.order_number, d.snapshot
    from order_deletions d
    where d.order_id = any(done) and d.restored_at is null
    order by d.id;
end $function$
;

CREATE OR REPLACE FUNCTION public.count_sizing(p_size text, p_inbody boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s text := lower(coalesce(nullif(p_size,''),''));
begin
  if s not in ('s','m','l','xl','xxl','xxxl') then return; end if;
  insert into public.sizing_stats(day, size, inbody, n) values (current_date, s, coalesce(p_inbody,false), 1)
  on conflict (day, size, inbody) do update set n = least(public.sizing_stats.n + 1, 100000);
end $function$
;

CREATE OR REPLACE FUNCTION public.live_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  if not coalesce(public.admin_tab_allowed('Analytics'),false) then raise exception 'Only an owner, or someone given edit on the Analytics tab, can see this'; end if;
  with l as (select * from live_presence where last_seen > now() - interval '90 seconds')
  select jsonb_build_object('now',(select count(*) from l),
    'ads',(select count(*) from l where channel in ('meta_paid','meta_click')),
    'paid',(select count(*) from l where channel='meta_paid'),
    'organic',(select count(*) from l where channel not in ('meta_paid','meta_click')),
    'pages',(select coalesce(jsonb_agg(x order by (x->>'visitors')::int desc),'[]') from (select jsonb_build_object('path',path,'visitors',count(*),'ads',count(*) filter (where channel in ('meta_paid','meta_click'))) x from l group by path) q),
    'campaigns',(select coalesce(jsonb_agg(x),'[]') from (select jsonb_build_object('campaign',coalesce(utm_campaign,'(no campaign tag)'),'platform',platform,'visitors',count(*)) x from l where channel in ('meta_paid','meta_click') group by utm_campaign,platform) q)
  ) into r; return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_transfer(p_chat bigint, p_to uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats; nm text;
begin
  select * into ch from chats where id = p_chat for update; if not found then raise exception 'Chat not found'; end if;
  if ch.status = 'closed' then raise exception 'This chat is closed'; end if;
  if not (ch.claimed_by = auth.uid() or public.admin_tab_edit('Chat')) then raise exception 'Only the agent who took this chat can transfer it'; end if;
  if not exists (select 1 from profiles where id = p_to and role in ('owner','support') and status = 'approved') then raise exception 'That person cannot take chats'; end if;
  nm := agent_name(p_to);
  update chats set claimed_by = p_to, claimed_name = nm where id = p_chat;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'system', nm, 'Chat transferred to ' || nm);
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_send(p_chat bigint, p_body text, p_as text DEFAULT 'auto'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats; nm text;
begin
  select * into ch from chats where id = p_chat; if not found then raise exception 'Chat not found'; end if;
  if ch.status = 'closed' then raise exception 'This chat is closed'; end if;
  if p_as = 'customer' or (p_as = 'auto' and ch.user_id = auth.uid()) then
    if ch.user_id <> auth.uid() then raise exception 'Not your chat'; end if;
    if (select count(*) from chat_messages m where m.chat_id = p_chat and m.sender_role = 'customer'
          and m.created_at > now() - interval '10 minutes') >= 30 then
      raise exception 'Too many messages in a row. Please wait a moment and try again.';
    end if;
    select coalesce(nullif(full_name,''), split_part(email,'@',1)) into nm from profiles where id = auth.uid();
    insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'customer', nm, left(p_body, 2000));
  else
    if not ((is_staff() or public.admin_tab_edit('Chat')) and ch.claimed_by = auth.uid()) then raise exception 'Only the agent who took this chat can reply'; end if;
    insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'staff', agent_name(auth.uid()), left(p_body, 2000));
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.chat_claim(p_chat bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats; nm text;
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  select * into ch from chats where id = p_chat for update; if not found then raise exception 'Chat not found'; end if;
  if ch.status = 'closed' then raise exception 'This chat is closed'; end if;
  if my_role() = 'support' and coalesce((select status from agent_presence where user_id = auth.uid()), 'offline') <> 'available' then
    raise exception 'Set yourself to Available before taking chats'; end if;
  if ch.claimed_by is not null and ch.claimed_by <> auth.uid() and not public.admin_tab_edit('Chat') then raise exception 'Already taken by %', ch.claimed_name; end if;
  nm := agent_name(auth.uid());
  update chats set status = 'claimed', claimed_by = auth.uid(), claimed_name = nm, claimed_at = coalesce(claimed_at, now()) where id = p_chat;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'system', nm, nm || ' joined the chat');
end $function$
;

CREATE OR REPLACE FUNCTION public.sizing_stats(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d int := greatest(1, least(coalesce(p_days, 30), 365)); r jsonb;
begin
  if not public.admin_tab_allowed('Analytics') then raise exception 'Only an owner, or someone given edit on the Analytics tab, can see this'; end if;
  select jsonb_build_object(
    'total',  (select coalesce(sum(n),0) from public.sizing_stats where day > current_date - d),
    'inbody', (select coalesce(sum(n),0) from public.sizing_stats where day > current_date - d and inbody),
    'days',   (select count(distinct day) from public.sizing_stats where day > current_date - d),
    'bySize', (select coalesce(jsonb_object_agg(size, n), '{}'::jsonb)
                 from (select size, sum(n) as n from public.sizing_stats where day > current_date - d group by size) s)
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.confirm_delivery(p_order bigint, p_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role(); s public.order_secrets; cur text;
begin
  -- coalesce: same null-role hole as set_order_photo - an unapproved account has a null role, and
  -- 'null not in (...)' is null, so the IF was skipped instead of raising.
  if coalesce(r, '') not in ('delivery','owner') then raise exception 'Not allowed'; end if;
  select status into cur from orders where id = p_order;
  if cur is distinct from 'arrived at customer' then raise exception 'Order is not at the customer yet'; end if;
  select * into s from order_secrets where order_id = p_order;
  if s.attempts >= 5 then return 'locked'; end if;
  if s.delivery_code <> trim(p_code) then update order_secrets set attempts = attempts + 1 where order_id = p_order; return 'wrong'; end if;
  update orders set status = 'delivered' where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'delivered', r);
  return 'ok';
end $function$
;

CREATE OR REPLACE FUNCTION public.set_order_photo(p_order bigint, p_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- coalesce: my_role() is null for an account that is not approved yet, and 'null in (...)' is null,
  -- which an IF treats as false. Without the coalesce an unapproved account skipped this check entirely.
  if not (coalesce(my_role(), '') in ('manufacturer','owner') or public.admin_tab_edit('Orders')) then raise exception 'Not allowed'; end if;
  update orders set product_photo = p_url where id = p_order;
end $function$
;

CREATE OR REPLACE FUNCTION public.restore_orders(p_ids bigint[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r text := my_role();
  me text;
  n int := 0;
begin
  if r is distinct from 'owner' then raise exception 'Not allowed'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then raise exception 'No orders selected'; end if;
  select email into me from profiles where id = auth.uid();
  update orders set deleted_at = null, deleted_by = null
    where id = any(p_ids) and deleted_at is not null;
  get diagnostics n = row_count;
  update order_deletions set restored_at = now(), restored_by = coalesce(me, 'owner')
    where order_id = any(p_ids) and restored_at is null;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.track_order(p_order_number text, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o public.orders;
begin
  select * into o from orders
    where order_number = upper(trim(p_order_number)) and deleted_at is null;
  if not found then return null; end if;
  if not coalesce(o.user_id is not null and o.user_id = auth.uid(), false)
     and (nullif(trim(p_email),'') is null or lower(coalesce(o.email,'')) <> lower(trim(p_email))) then
    return null;
  end if;
  return jsonb_build_object(
    'order_number', o.order_number, 'customer_name', o.customer_name, 'delivery_date', o.delivery_date,
    'items', o.items, 'status', o.status,
    'payment_method', o.payment_method, 'payment_status', o.payment_status,
    'cancelled_by', o.cancelled_by, 'cancel_reason', o.cancel_reason,
    'refund_status', o.refund_status, 'refund_amount', o.refund_amount, 'refund_reason', o.refund_reason);
end $function$
;

CREATE OR REPLACE FUNCTION public.staff_orders()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role();
begin
  if r = 'manufacturer' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',id,'order_number',order_number,'status',status,'items',items,
      'delivery_date',delivery_date,'product_photo',product_photo) order by created_at) from orders
      where payment_status <> 'awaiting' and deleted_at is null
        and status in ('new','obtaining material','cutting','assembling','adding product photo','ready for pickup')), '[]');
  elsif r = 'delivery' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',id,'order_number',order_number,'status',status,'customer_name',customer_name,
      'phone',phone,'address',address,'payment_method',payment_method,'total',total,'delivery_date',delivery_date) order by created_at) from orders
      where payment_status <> 'awaiting' and deleted_at is null
        and status in ('ready for pickup','on the way to manufacturer','picked up','on the way to customer','arrived at customer')), '[]');
  end if;
  raise exception 'Not allowed';
end $function$
;

CREATE OR REPLACE FUNCTION public.product_sizes_rollup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid bigint;
begin
  pid := coalesce(new.product_id, old.product_id);
  update products p set stock = coalesce((select sum(s.stock) from product_sizes s where s.product_id = p.id), 0)
   where p.id = pid;
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION public.product_sizes_init()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into product_sizes(product_id, size, stock)
    select new.id, s.size, s.qty from spread_sizes(new.stock) s
    on conflict (product_id, size) do nothing;
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION public.agent_report(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tz text := 'Africa/Cairo';
begin
  if not public.admin_tab_allowed('Agents') then raise exception 'Only an owner, or someone given edit on the Agents tab, can see this'; end if;
  perform presence_sweep();
  return jsonb_build_object(
   'agents', coalesce((select jsonb_agg(x order by x->>'name') from (
     select jsonb_build_object('name', agent_name(p.id), 'role', p.role, 'status', coalesce(ap.status, 'offline'),
       'first_login', (select min(login_at) from agent_logins l where l.user_id = p.id and (l.login_at at time zone tz)::date between p_from and p_to),
       'last_logout', (select max(coalesce(logout_at, last_seen)) from agent_logins l where l.user_id = p.id and (l.login_at at time zone tz)::date between p_from and p_to),
       'online_s', (select coalesce(sum(extract(epoch from coalesce(logout_at, now()) - login_at)), 0) from agent_logins l where l.user_id = p.id and (l.login_at at time zone tz)::date between p_from and p_to),
       'available_s', (select coalesce(sum(extract(epoch from coalesce(ended_at, now()) - started_at)), 0) from presence_log g where g.user_id = p.id and g.status = 'available' and (g.started_at at time zone tz)::date between p_from and p_to),
       'break_s', (select coalesce(sum(extract(epoch from coalesce(ended_at, now()) - started_at)), 0) from presence_log g where g.user_id = p.id and g.status = 'break' and (g.started_at at time zone tz)::date between p_from and p_to),
       'breaks', (select count(*) from presence_log g where g.user_id = p.id and g.status = 'break' and (g.started_at at time zone tz)::date between p_from and p_to),
       'chats', (select count(*) from chats c where c.claimed_by = p.id and (c.created_at at time zone tz)::date between p_from and p_to),
       'avg_rating', (select round(avg(rating), 2) from chats c where c.claimed_by = p.id and (c.created_at at time zone tz)::date between p_from and p_to)) as x
     from profiles p left join agent_presence ap on ap.user_id = p.id where p.role in ('owner','support') and p.status = 'approved') t), '[]'),
   'breaks', coalesce((select jsonb_agg(jsonb_build_object('name', agent_name(g.user_id), 'start', g.started_at, 'end', g.ended_at, 'secs', extract(epoch from coalesce(g.ended_at, now()) - g.started_at)) order by g.started_at desc)
     from (select * from presence_log where status = 'break' and (started_at at time zone tz)::date between p_from and p_to order by started_at desc limit 300) g), '[]'),
   'logins', coalesce((select jsonb_agg(jsonb_build_object('name', agent_name(l.user_id), 'in', l.login_at, 'out', coalesce(l.logout_at, case when l.last_seen < now() - interval '3 minutes' then l.last_seen end), 'secs', extract(epoch from coalesce(l.logout_at, l.last_seen) - l.login_at)) order by l.login_at desc)
     from (select * from agent_logins where (login_at at time zone tz)::date between p_from and p_to order by login_at desc limit 300) l), '[]'));
end $function$
;

CREATE OR REPLACE FUNCTION public.size_request_set_status(p_id uuid, p_status text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare em text;
begin
  if not public.admin_tab_edit('Size') then raise exception 'Only an owner, or someone given edit on the Size tab, can move a size request'; end if;
  if p_status not in ('new','ready','sent','resolved','cancelled') then raise exception 'Unknown status: %', p_status; end if;
  select email into em from public.profiles where id = auth.uid();
  update public.pattern_measures
     set status = p_status, status_at = now(), status_by = auth.uid(), status_by_email = coalesce(em, auth.jwt() ->> 'email')
   where id = p_id;
  if not found then raise exception 'No such request'; end if;
  return jsonb_build_object('ok', true, 'status', p_status);
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_orders_for(p_tab text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.admin_tab_edit(p_tab) then raise exception 'Not allowed'; end if;
  if p_tab = 'Staff speed' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'id', o.id, 'order_number', o.order_number, 'status', o.status,
             'created_at', o.created_at, 'delivered_at', o.delivered_at,
             'cancelled_at', o.cancelled_at, 'deleted_at', o.deleted_at) order by o.id)
           from public.orders o), '[]'::jsonb);
  elsif p_tab = 'Pattern maker' then
    return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
             select jsonb_build_object('id', o.id, 'order_number', o.order_number, 'status', o.status,
               'created_at', o.created_at,
               'items', coalesce((select jsonb_agg(jsonb_build_object('name', i->>'name', 'size', i->'size',
                          'sizeDetail', i->'sizeDetail', 'qty', i->'qty'))
                        from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) i), '[]'::jsonb)) as x
             from public.orders o where o.status <> 'cancelled'
             order by o.created_at desc limit 100) s), '[]'::jsonb);
  elsif p_tab = 'Marketing' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'created_at', o.created_at, 'total', o.total, 'status', o.status,
             'deleted_at', o.deleted_at) order by o.id)
           from (select * from public.orders order by id desc limit 5000) o), '[]'::jsonb);
  elsif p_tab = 'Discounts' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'discount_code', o.discount_code, 'discount_amount', o.discount_amount,
             'cancelled_at', o.cancelled_at) order by o.id)
           from (select * from public.orders
                  where discount_code is not null and deleted_at is null
                  order by id limit 2000) o), '[]'::jsonb);
  end if;
  raise exception 'Unknown view: %', p_tab;
end $function$
;

CREATE OR REPLACE FUNCTION public.refund_order(p_order bigint, p_amount numeric, p_reason text, p_returned boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o orders; it jsonb; q int; sz text;
begin
  if not public.admin_tab_edit('Orders') then raise exception 'Only an owner, or someone given edit on the Orders tab, can refund'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.refund_status = 'refunded' then raise exception 'This order is already refunded'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.total then raise exception 'Refund must be between 1 and the order total (% EGP)', o.total; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short note for the refund'; end if;
  -- STOCK BY SIZE: only when the owner says the item came back, and only when cancelling has not
  -- already returned it. Each line goes back on the size that was taken.
  if coalesce(p_returned, false) and o.status <> 'cancelled' then
    for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
      q := greatest(coalesce((it->>'qty')::int, 1), 1);
      sz := lower(btrim(coalesce(it->>'size', '')));
      if sz <> '' and sz <> 'custom' then
        update product_sizes s set stock = s.stock + q
          from products p
         where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
      end if;
    end loop;
  end if;
  update orders set refund_status = 'refunded', refund_amount = p_amount, refund_reason = left(trim(p_reason), 500), refunded_at = now() where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'refunded', 'owner');
end $function$
;

CREATE OR REPLACE FUNCTION public.set_my_alias(p text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin if not is_staff() then raise exception 'Not allowed'; end if; update profiles set chat_alias = left(trim(p), 30) where id = auth.uid(); end $function$
;

CREATE OR REPLACE FUNCTION public.agent_login()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  perform presence_sweep();
  if exists (select 1 from agent_logins where user_id = auth.uid() and logout_at is null) then
    update agent_logins set last_seen = now() where user_id = auth.uid() and logout_at is null;
  else insert into agent_logins(user_id) values (auth.uid()); end if;
  insert into agent_presence(user_id) values (auth.uid()) on conflict (user_id) do update set last_seen = now();
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_tab_grant(p_email text, p_tabs text[], p_level text DEFAULT 'edit'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid; t text; me uuid := auth.uid(); me_email text; added text[] := '{}';
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  if p_tabs is null or array_length(p_tabs, 1) is null then raise exception 'Choose at least one tab'; end if;
  if p_level not in ('edit','view') then raise exception 'Choose view only or edit'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  foreach t in array p_tabs loop
    if not (t = any(public.admin_tab_keys())) then raise exception 'Unknown tab: %', t; end if;
    insert into public.admin_tab_access(user_id, tab, granted_by, granted_by_email, level)
      values (uid, t, me, me_email, p_level) on conflict (user_id, tab) do nothing;
    if found then
      insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
        values ('grant', t, uid, lower(btrim(p_email)), me, me_email);
      added := added || t;
    end if;
    -- keep the Size tab's original table in step, so nothing that reads it goes quiet
    if t = 'Size' then insert into public.size_tab_access(user_id) values (uid) on conflict do nothing; end if;
  end loop;
  return jsonb_build_object('ok', true, 'added', to_jsonb(added), 'tabs', to_jsonb(public.admin_user_tabs(uid)),
                            'levels', public.admin_user_levels(uid));
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_tab_set_level(p_email text, p_tab text, p_level text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid; me uuid := auth.uid(); me_email text;
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  if p_level not in ('edit','view') then raise exception 'Choose view only or edit'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  update public.admin_tab_access set level = p_level where user_id = uid and tab = p_tab;
  if found then
    insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
      values ('grant', p_tab, uid, lower(btrim(p_email)), me, me_email);
  end if;
  return jsonb_build_object('ok', true, 'levels', public.admin_user_levels(uid));
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_tab_revoke_all(p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid; me uuid := auth.uid(); me_email text; gone text[];
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  select array_agg(tab) into gone from public.admin_tab_access where user_id = uid;
  delete from public.admin_tab_access where user_id = uid;
  delete from public.size_tab_access where user_id = uid;
  if gone is not null then
    insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
      select 'revoke', t, uid, lower(btrim(p_email)), me, me_email from unnest(gone) t;
  end if;
  return jsonb_build_object('ok', true, 'removed', to_jsonb(coalesce(gone,'{}'::text[])));
end $function$
;

CREATE OR REPLACE FUNCTION public.set_order_status(p_order bigint, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role(); f text[] := order_flow(); cur text; photo text; pay text; i int; c int;
begin
  select status, product_photo, payment_status into cur, photo, pay from orders where id = p_order;
  if cur is null then raise exception 'Order not found'; end if;
  if cur = 'cancelled' then raise exception 'This order is cancelled'; end if;
  if pay = 'awaiting' and p_status <> 'cancelled' and p_status is distinct from cur then
    raise exception 'This InstaPay transfer is not confirmed yet. Nothing goes to manufacturing or delivery until you press "Confirm payment received" on this order.';
  end if;
  i := array_position(f, p_status); c := coalesce(array_position(f, cur), 0);
  if public.admin_tab_edit('Orders') then null;
  elsif r = 'manufacturer' and i between 2 and 6 and i = c + 1 then null;
  elsif r = 'delivery'     and i between 7 and 9 and i = c + 1 then null;
  else raise exception 'This step is not allowed from the current status (%).', cur; end if;
  if p_status = 'ready for pickup' and photo is null and not public.admin_tab_edit('Orders') then raise exception 'Upload the product photo first'; end if;
  update orders set status = p_status where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, p_status, r);
end $function$
;

CREATE OR REPLACE FUNCTION public.meta_ads_summary(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare since timestamptz := now() - make_interval(days => least(greatest(p_days,1),365)); r jsonb;
begin
  if not coalesce(public.admin_tab_allowed('Analytics'),false) then raise exception 'Only an owner, or someone given edit on the Analytics tab, can see this'; end if;
  with v as (select * from page_events where event_type='view' and created_at >= since and channel is not null)
  select jsonb_build_object(
    'tracked_views',(select count(*) from v),
    'inapp_views',(select count(*) from v where inapp),
    'channels',(select coalesce(jsonb_agg(x order by (x->>'views')::int desc),'[]') from (select jsonb_build_object('ch',channel,'views',count(*),'visitors',count(distinct visitor_id)) x from v group by channel) q),
    'by_page',(select coalesce(jsonb_agg(x order by (x->>'paid_views')::int desc,(x->>'click_views')::int desc),'[]') from (select jsonb_build_object('page',page,'paid_visitors',count(distinct visitor_id) filter (where channel='meta_paid'),'paid_views',count(*) filter (where channel='meta_paid'),'click_visitors',count(distinct visitor_id) filter (where channel='meta_click'),'click_views',count(*) filter (where channel='meta_click'),'organic_visitors',count(distinct visitor_id) filter (where channel='meta_organic')) x from v where channel like 'meta_%' group by page) q),
    'campaigns',(select coalesce(jsonb_agg(x order by (x->>'views')::int desc),'[]') from (select jsonb_build_object('campaign',coalesce(utm_campaign,'(no campaign tag)'),'source',utm_source,'medium',utm_medium,'content',utm_content,'platform',platform,'ch',channel,'views',count(*),'visitors',count(distinct visitor_id)) x from v where channel in ('meta_paid','meta_click') group by utm_campaign,utm_source,utm_medium,utm_content,platform,channel order by count(*) desc limit 30) q)
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.service_report(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tz text := 'Africa/Cairo';
begin
  if not public.admin_tab_allowed('Service KPIs') then raise exception 'Only an owner, or someone given edit on the Service KPIs tab, can see this'; end if;
  return (with c as (
      select ch.*,
        (select extract(epoch from (min(m.created_at) filter (where m.sender_role = 'staff') - min(m.created_at) filter (where m.sender_role = 'customer'))) from chat_messages m where m.chat_id = ch.id) as frt,
        case when ch.closed_at is not null then extract(epoch from ch.closed_at - coalesce(ch.claimed_at, ch.created_at)) end as aht,
        -- first contact resolution: customer said "resolved" AND did not contact us again within 7 days
        case when ch.resolved is not null and ch.closed_at is not null then
          (ch.resolved and not exists (select 1 from chats x where x.user_id = ch.user_id and x.id <> ch.id and x.created_at > ch.closed_at and x.created_at <= ch.closed_at + interval '7 days')) end as fcr
      from chats ch where (ch.created_at at time zone tz)::date between p_from and p_to)
    select jsonb_build_object(
      'total', (select count(*) from c), 'closed', (select count(*) from c where status = 'closed'), 'surveyed', (select count(*) from c where rating is not null),
      'csat', (select round(avg(rating), 2) from c),
      'csat_pct', (select round(100.0 * count(*) filter (where rating >= 4) / nullif(count(rating), 0)) from c),
      'ease', (select round(avg(ease), 2) from c),
      'ease_pct', (select round(100.0 * count(*) filter (where ease >= 4) / nullif(count(ease), 0)) from c),
      'nps', (select round(100.0 * (count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) / nullif(count(nps), 0)) from c),
      'promoters', (select count(*) from c where nps >= 9), 'passives', (select count(*) from c where nps between 7 and 8), 'detractors', (select count(*) from c where nps <= 6),
      'fcr', (select round(100.0 * count(*) filter (where fcr) / nullif(count(fcr), 0)) from c),
      'aht', (select round(avg(aht)) from c where aht is not null), 'frt', (select round(avg(frt)) from c where frt is not null),
      'by_agent', (select coalesce(jsonb_agg(jsonb_build_object('name', agent_name(claimed_by), 'chats', n, 'aht', aht, 'frt', frt, 'fcr', fcr, 'nps', nps, 'ease', ease, 'csat', csat)), '[]'::jsonb) from (
          select claimed_by, count(*) n, round(avg(aht)) aht, round(avg(frt)) frt,
                 round(100.0 * count(*) filter (where fcr) / nullif(count(fcr), 0)) fcr,
                 round(100.0 * (count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) / nullif(count(nps), 0)) nps,
                 round(avg(ease), 2) ease, round(avg(rating), 2) csat
          from c where claimed_by is not null group by claimed_by) t),
      'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'chats', n, 'csat', a) order by d), '[]'::jsonb) from (select (created_at at time zone tz)::date d, count(*) n, round(avg(rating), 2) a from c group by 1) t),
      'recent', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'customer', customer_name, 'rating', rating, 'nps', nps, 'ease', ease, 'resolved', resolved, 'feedback', feedback, 'agent', claimed_name, 'at', closed_at) order by closed_at desc), '[]'::jsonb)
                 from (select * from c where rating is not null order by closed_at desc limit 50) r2)));
end $function$
;

CREATE OR REPLACE FUNCTION public.customer_lookup(p_q text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q text := btrim(coalesce(p_q,'')); e text; ph text; r jsonb; isb boolean;
begin
  if not coalesce(public.admin_tab_allowed('Customers'),false) then raise exception 'Only an owner, or someone given edit on the Customers tab, can look a customer up'; end if;
  if length(q) < 5 or length(q) > 120 then raise exception 'Enter a full email or phone number'; end if;
  if position('@' in q) > 0 then e := norm_email(q); else ph := norm_phone(q); end if;
  select exists (select 1 from blocked_contacts b where (e is not null and b.kind='email' and b.value=e) or (ph is not null and b.kind='phone' and b.value=ph)) into isb;
  select jsonb_build_object('kind', case when e is not null then 'email' else 'phone' end, 'key', coalesce(e, ph), 'blocked', isb,
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'number',o.order_number,'created_at',o.created_at,'status',o.status,'payment_method',o.payment_method,'total',o.total,'customer_name',o.customer_name,'items',o.items) order by o.created_at desc) from orders o where (e is not null and norm_email(o.email)=e) or (ph is not null and norm_phone(o.phone)=ph)),'[]'::jsonb)) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_tab_revoke(p_email text, p_tabs text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid; t text; me uuid := auth.uid(); me_email text; gone text[] := '{}';
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  if p_tabs is null or array_length(p_tabs, 1) is null then raise exception 'Choose at least one tab'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  foreach t in array p_tabs loop
    delete from public.admin_tab_access where user_id = uid and tab = t;
    if found then
      insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
        values ('revoke', t, uid, lower(btrim(p_email)), me, me_email);
      gone := gone || t;
    end if;
    if t = 'Size' then delete from public.size_tab_access where user_id = uid; end if;
  end loop;
  return jsonb_build_object('ok', true, 'removed', to_jsonb(gone), 'tabs', to_jsonb(public.admin_user_tabs(uid)));
end $function$
;

CREATE OR REPLACE FUNCTION public.public_write_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; lim bigint;
begin
  if tg_table_name = 'reviews' then
    if coalesce(new.kind,'') = 'feedback' then
      select count(*) into n from public.reviews where kind = 'feedback' and created_at > now() - interval '1 hour';
      if n >= 30 then raise exception 'Too many messages from the site right now. Please try again later.'; end if;
    end if;
    lim := 50 * 1024 * 1024;
  elsif tg_table_name = 'page_events' then
    new.session_id := left(coalesce(new.session_id,''), 64);
    new.visitor_id := left(coalesce(new.visitor_id,''), 64);
    new.page       := left(coalesce(new.page,''), 200);
    new.target     := left(coalesce(new.target,''), 120);
    lim := 200 * 1024 * 1024;
  else
    return new;
  end if;
  if pg_total_relation_size(tg_relid) > lim then
    raise exception 'This log has reached its size limit and is not taking new rows.';
  end if;
  return new;
end $function$
;

