-- Plate: delete account support.
-- Paste into Supabase: SQL Editor -> New query -> Run. Run it once.

-- If the person who made a circle deletes their account,
-- keep the circle for everyone else instead of deleting it.
alter table public.circles alter column created_by drop not null;
alter table public.circles drop constraint circles_created_by_fkey;
alter table public.circles
  add constraint circles_created_by_fkey
  foreign key (created_by) references auth.users on delete set null;

-- Deletes the signed-in user. Their profile, meals, workouts,
-- circle memberships and reactions are removed with it.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
