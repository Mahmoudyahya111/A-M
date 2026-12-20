-- Signup makes a customer and nothing else.
--
-- Before this, handle_new_user() read `requested_role` from the signup request and could create a
-- profile as manufacturer, delivery or support (pending approval). The public Create account form
-- offered those roles as buttons. The owner's rule: signup is a customer, full stop, and a role is
-- given later in admin > Users. So the role asked for in the signup request is ignored here, on
-- purpose. The owner email is the only exception and keeps its owner profile.
--
-- admin > Users still creates staff accounts: it calls auth.admin.createUser (which lands here as a
-- customer) and then sets the role and status on the profile row itself, with the service role.
--
-- Apply: run this file in the Supabase SQL editor, or POST it to the Management API database/query.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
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
end $function$;
