-- Undo for sql/demo-person-rename.sql
update public.pay_people set name_en = 'Mohammad', name_ar = 'محمد' where id = 18;
update public.pay_lines  set name_en = 'Mohammad', name_ar = 'محمد' where person_id = 18;
