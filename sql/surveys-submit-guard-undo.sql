-- Undo for sql/surveys-submit-guard.sql: back to the version without the active check and without
-- the unique-violation catch.
begin;
create or replace function public.survey_submit(p_token text, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sd public.survey_sends; r public.survey_responses; avg numeric; missing int;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then raise exception 'Nothing to save.'; end if;
  select * into sd from public.survey_sends where token = p_token;
  if sd.id is null then raise exception 'This survey link is not valid.'; end if;
  if sd.submitted_at is not null then raise exception 'This survey has already been answered.'; end if;
  select count(*) into missing from public.survey_questions q
   where q.survey_id = sd.survey_id and q.required
     and coalesce(btrim(p_answers ->> q.id::text), '') = '';
  if missing > 0 then raise exception 'Please answer every question.'; end if;
  select avg((a.value #>> '{}')::numeric) into avg
    from jsonb_each(p_answers) a
    join public.survey_questions q on q.id::text = a.key and q.kind = 'rating'
   where (a.value #>> '{}') ~ '^[1-5]$';
  insert into public.survey_responses (send_id, survey_id, email, answers, rating_avg)
    values (sd.id, sd.survey_id, sd.email, p_answers, avg) returning * into r;
  update public.survey_sends set submitted_at = now(), response_id = r.id where id = sd.id;
  return jsonb_build_object('ok', true, 'response_id', r.id);
end $$;
commit;
