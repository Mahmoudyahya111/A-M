insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyb-docs','kyb-docs', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf','image/jpeg','image/png'];

create policy "owner reads kyb docs" on storage.objects
  for select using (bucket_id = 'kyb-docs' and is_owner());

create policy "owner deletes kyb docs" on storage.objects
  for delete using (bucket_id = 'kyb-docs' and is_owner());

select id, public, file_size_limit from storage.buckets where id = 'kyb-docs';
