-- Undo for sql/surveys-bilingual.sql: removes the four columns and restores the earlier function.
begin;
create or replace function public.survey_get(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.surveys; sd public.survey_sends; q jsonb;
begin
  if p_token is null or length(p_token) < 10 then raise exception 'This survey link is not valid.'; end if;
  select * into sd from public.survey_sends where token = p_token;
  if sd.id is null then raise exception 'This survey link is not valid.'; end if;
  select * into s from public.surveys where id = sd.survey_id;
  if s.id is null or not s.active then raise exception 'This survey is no longer open.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', q2.id, 'kind', q2.kind, 'prompt_en', q2.prompt_en,
    'prompt_ar', q2.prompt_ar, 'choices', q2.choices, 'required', q2.required) order by q2.position, q2.id), '[]'::jsonb)
    into q from public.survey_questions q2 where q2.survey_id = s.id;
  return jsonb_build_object('title', s.title, 'intro', s.intro, 'questions', q, 'lang', sd.lang,
    'done', sd.submitted_at is not null, 'name', sd.name);
end $$;
alter table public.surveys drop column if exists title_en;
alter table public.surveys drop column if exists title_ar;
alter table public.surveys drop column if exists intro_en;
alter table public.surveys drop column if exists intro_ar;
commit;
