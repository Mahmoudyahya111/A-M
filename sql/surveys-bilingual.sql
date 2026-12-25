-- TELEGANT - the bilingual half of the survey schema, on its own so it can be applied whether or
-- not sql/surveys.sql has already run. Safe to run twice: every statement is "if not exists".
-- Applied: no. Written 25 Dec 2026. Undo: sql/surveys-bilingual-undo.sql
begin;
alter table public.surveys add column if not exists title_en text;
alter table public.surveys add column if not exists title_ar text;
alter table public.surveys add column if not exists intro_en text;
alter table public.surveys add column if not exists intro_ar text;
update public.surveys set title_en = coalesce(title_en, title) where title_en is null;
update public.surveys set intro_en = coalesce(intro_en, intro) where intro_en is null;

create or replace function public.survey_get(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.surveys; sd public.survey_sends; q jsonb;
begin
  if p_token is null or length(p_token) < 10 then raise exception 'This survey link is not valid.'; end if;
  select * into sd from public.survey_sends where token = p_token;
  if sd.id is null then raise exception 'This survey link is not valid.'; end if;
  select * into s from public.surveys where id = sd.survey_id;
  if s.id is null or not s.active then raise exception 'This survey is no longer open.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q2.id, 'kind', q2.kind, 'prompt_en', q2.prompt_en, 'prompt_ar', q2.prompt_ar,
           'choices', q2.choices, 'required', q2.required) order by q2.position, q2.id), '[]'::jsonb)
    into q from public.survey_questions q2 where q2.survey_id = s.id;
  return jsonb_build_object(
    'title_en', coalesce(s.title_en, s.title), 'title_ar', s.title_ar,
    'intro_en', coalesce(s.intro_en, s.intro), 'intro_ar', s.intro_ar,
    'title', coalesce(s.title_en, s.title), 'intro', coalesce(s.intro_en, s.intro),
    'questions', q, 'lang', sd.lang, 'done', sd.submitted_at is not null, 'name', sd.name);
end $$;
revoke all on function public.survey_get(text) from public;
grant execute on function public.survey_get(text) to anon, authenticated;
commit;
