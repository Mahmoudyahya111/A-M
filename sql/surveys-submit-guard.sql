-- TELEGANT - two guards on survey_submit
-- Applied live 25 Dec 2026, proved with the publishable key only: with the survey switched off, a
-- valid token gets "This survey is no longer open." at submit; the second of two simultaneous
-- submits gets "This survey has already been answered." with exactly one row in survey_responses.
-- Undo: sql/surveys-submit-guard-undo.sql
--
-- 1. A survey switched off must stop answering. survey_get already refuses an inactive survey, but
--    survey_submit did not, so an old link still saved answers to a survey he had closed.
-- 2. Two submits arriving together both pass the "already answered" test, and the second one used to
--    fail on the unique key with a raw violation. It now raises the same sentence a customer can read.
-- The row count was already right: one response per send, enforced by the key. Only the message changes.

begin;

create or replace function public.survey_submit(p_token text, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sd public.survey_sends; s public.surveys; r public.survey_responses; avg numeric; missing int;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then raise exception 'Nothing to save.'; end if;
  select * into sd from public.survey_sends where token = p_token;
  if sd.id is null then raise exception 'This survey link is not valid.'; end if;
  if sd.submitted_at is not null then raise exception 'This survey has already been answered.'; end if;
  select * into s from public.surveys where id = sd.survey_id;
  if s.id is null or not s.active then raise exception 'This survey is no longer open.'; end if;
  select count(*) into missing from public.survey_questions q
   where q.survey_id = sd.survey_id and q.required
     and coalesce(btrim(p_answers ->> q.id::text), '') = '';
  if missing > 0 then raise exception 'Please answer every question.'; end if;
  select avg((a.value #>> '{}')::numeric) into avg
    from jsonb_each(p_answers) a
    join public.survey_questions q on q.id::text = a.key and q.kind = 'rating'
   where (a.value #>> '{}') ~ '^[1-5]$';
  begin
    insert into public.survey_responses (send_id, survey_id, email, answers, rating_avg)
      values (sd.id, sd.survey_id, sd.email, p_answers, avg) returning * into r;
  exception when unique_violation then
    raise exception 'This survey has already been answered.';
  end;
  update public.survey_sends set submitted_at = now(), response_id = r.id where id = sd.id;
  return jsonb_build_object('ok', true, 'response_id', r.id);
end $$;

revoke all on function public.survey_submit(text, jsonb) from public;
grant execute on function public.survey_submit(text, jsonb) to anon, authenticated;

commit;
