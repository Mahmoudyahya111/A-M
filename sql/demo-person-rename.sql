-- TELEGANT - the demo payroll person must not read like a real person
-- Applied: no. Written 25 Dec 2026. Undo: sql/demo-person-rename-undo.sql
-- The person is id 18. Their payslip lines are matched by person_id, not by run, so a line in any
-- run (this month, last month, or a run built later) carries the same name. Nothing else is touched.
begin;
update public.pay_people
   set name_en = 'DEMO - Delivery', name_ar = 'ديمو - توصيل'
 where id = 18;
update public.pay_lines
   set name_en = 'DEMO - Delivery', name_ar = 'ديمو - توصيل'
 where person_id = 18;
commit;
