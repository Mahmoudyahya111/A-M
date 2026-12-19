-- TELEGANT - caps on what a stranger can write, 19 Dec 2026
--
-- Found in the second security pass of 19 Dec 2026 (public write surfaces). Three places accept
-- writes from anyone holding the public key, with no limit on how big or how many:
--
--   reviews      - the survey/feedback box (kind 'feedback', hidden until the owner shows it).
--                  A 200,000-character body and a 10,000-character name were accepted, five such
--                  rows took 977 kB, and there was no limit on how many rows could be added. On a
--                  free-plan database (500 MB) that is a way to fill the store's database from
--                  outside and take orders down with it.
--   page_events  - the visitor log, written straight from the page and by track_ping(). Same story,
--                  plus it is the owner's analytics, so anyone can also flood it with fake views.
--   chat_messages- a signed-in account can send as many messages as it likes into its own chat.
--
-- After this file:
--   * a feedback row is at most 120 characters of name and 4,000 of text, and no more than 30
--     feedback rows an hour can be added in total (the store gets a handful a month);
--   * the visitor log keeps its columns to a sane length;
--   * both tables stop accepting new rows once they reach a hard size (50 MB for feedback,
--     200 MB for the visitor log), so a flood can never fill the database and the orders keep
--     working - only the table that was flooded stops growing;
--   * a customer can send at most 30 chat messages in 10 minutes;
--   * the size-guide counter stops counting at 100,000 per size per day.
--
-- Nothing existing is deleted or changed: the new rules only apply to new rows, and every existing
-- row already fits inside them (the reviews table is empty, and the visitor log rows are short).
--
-- Run once in Supabase > SQL Editor. Safe to re-run.


alter table public.reviews drop constraint if exists reviews_author_len;
alter table public.reviews add constraint reviews_author_len check (char_length(coalesce(author,'')) <= 120);
alter table public.reviews drop constraint if exists reviews_body_len;
alter table public.reviews add constraint reviews_body_len check (char_length(coalesce(body,'')) <= 4000);

create or replace function public.public_write_guard()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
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
end $function$;

drop trigger if exists reviews_public_guard on public.reviews;
create trigger reviews_public_guard before insert on public.reviews
  for each row execute function public.public_write_guard();

drop trigger if exists page_events_public_guard on public.page_events;
create trigger page_events_public_guard before insert on public.page_events
  for each row execute function public.public_write_guard();

create or replace function public.count_sizing(p_size text, p_inbody boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare s text := lower(coalesce(nullif(p_size,''),''));
begin
  if s not in ('s','m','l','xl','xxl','xxxl') then return; end if;
  insert into public.sizing_stats(day, size, inbody, n) values (current_date, s, coalesce(p_inbody,false), 1)
  on conflict (day, size, inbody) do update set n = least(public.sizing_stats.n + 1, 100000);
end $function$;

create or replace function public.chat_send(p_chat bigint, p_body text, p_as text default 'auto'::text)
returns void language plpgsql security definer set search_path to 'public' as $function$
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
end $function$;


-- UNDO:
--   drop trigger if exists reviews_public_guard on public.reviews;
--   drop trigger if exists page_events_public_guard on public.page_events;
--   drop function if exists public.public_write_guard();
--   alter table public.reviews drop constraint if exists reviews_author_len;
--   alter table public.reviews drop constraint if exists reviews_body_len;
-- and put back the two functions this file replaced (count_sizing without the least(), chat_send
-- without the 30-messages rule) from the versions in the repository before this file.
