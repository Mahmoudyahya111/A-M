-- Undo for sql/surveys.sql. Drops the two functions and the four tables, and with them every
-- survey, every send and every answer. Take a copy first if any answer is worth keeping.
begin;
drop function if exists public.survey_submit(text, jsonb);
drop function if exists public.survey_get(text);
drop table if exists public.survey_responses;
drop table if exists public.survey_sends;
drop table if exists public.survey_questions;
drop table if exists public.surveys;
commit;
