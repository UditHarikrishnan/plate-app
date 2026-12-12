-- Plate database setup.
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run once on a new project.

create extension if not exists pgcrypto;

-- ============ TABLES ============

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'You',
  college text not null default 'DCU',
  protein_goal int not null default 120,
  kcal_goal int not null default 2000,
  weekly_budget numeric not null default 60,
  created_at timestamptz not null default now()
);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  meal text not null,
  name text not null,
  cost numeric not null default 0,
  protein numeric not null default 0,
  kcal numeric not null default 0,
  photo_path text,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index meals_user_date on public.meals (user_id, date);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  type text not null,
  minutes int not null default 0,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index workouts_user_date on public.workouts (user_id, date);

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table public.reactions (
  meal_id uuid not null references public.meals on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('Looks good', 'Recipe?', 'Making this')),
  created_at timestamptz not null default now(),
  primary key (meal_id, user_id)
);

-- New sign-ups get a profile automatically.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, college)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), 'You'),
    coalesce(nullif(new.raw_user_meta_data ->> 'college', ''), 'DCU')
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ HELPERS ============

create or replace function public.is_member(p_circle uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from circle_members where circle_id = p_circle and user_id = auth.uid()
  );
$$;

-- True if the signed-in user may see this meal in a feed.
create or replace function public.can_see_meal(p_meal uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from meals m
    join circle_members theirs on theirs.user_id = m.user_id
    join circle_members mine on mine.circle_id = theirs.circle_id and mine.user_id = auth.uid()
    where m.id = p_meal and m.shared
  );
$$;

-- Days in a row with at least one meal (counts up to yesterday if today is empty).
create or replace function public.user_streak(p_user uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare
  d date := current_date;
  n int := 0;
begin
  if not exists (select 1 from meals where user_id = p_user and date = d) then
    d := d - 1;
  end if;
  while exists (select 1 from meals where user_id = p_user and date = d) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end $$;

-- ============ CIRCLE ACTIONS ============

create or replace function public.create_circle(p_name text)
returns public.circles language plpgsql security definer set search_path = public as $$
declare c circles;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into circles (name, created_by) values (trim(p_name), auth.uid()) returning * into c;
  insert into circle_members (circle_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

create or replace function public.join_circle(p_code text)
returns public.circles language plpgsql security definer set search_path = public as $$
declare c circles;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into c from circles where code = upper(trim(p_code));
  if c.id is null then raise exception 'No circle with that code'; end if;
  insert into circle_members (circle_id, user_id) values (c.id, auth.uid())
    on conflict do nothing;
  return c;
end $$;

-- Friends see photo, name, price and streak. Never protein or calories.
create or replace function public.circle_feed(p_circle uuid)
returns table (
  id uuid, user_id uuid, author text, meal text, name text, cost numeric,
  photo_path text, created_at timestamptz, streak int, reactions jsonb, my_reaction text
) language sql stable security definer set search_path = public as $$
  select
    m.id, m.user_id, p.name, m.meal, m.name, m.cost, m.photo_path, m.created_at,
    user_streak(m.user_id),
    coalesce((
      select jsonb_object_agg(x.kind, x.n)
      from (select r.kind, count(*) as n from reactions r where r.meal_id = m.id group by r.kind) x
    ), '{}'::jsonb),
    (select r.kind from reactions r where r.meal_id = m.id and r.user_id = auth.uid())
  from meals m
  join circle_members cm on cm.user_id = m.user_id and cm.circle_id = p_circle
  join profiles p on p.id = m.user_id
  where is_member(p_circle)
    and m.shared
    and m.photo_path is not null
    and m.created_at > now() - interval '7 days'
  order by m.created_at desc
  limit 50;
$$;

create or replace function public.circle_people(p_circle uuid)
returns table (user_id uuid, name text, streak int, posted_today boolean)
language sql stable security definer set search_path = public as $$
  select
    cm.user_id, p.name, user_streak(cm.user_id),
    exists (select 1 from meals m where m.user_id = cm.user_id and m.date = current_date)
  from circle_members cm
  join profiles p on p.id = cm.user_id
  where cm.circle_id = p_circle and is_member(p_circle)
  order by cm.joined_at;
$$;

-- ============ SECURITY (row level security) ============

alter table public.profiles enable row level security;
alter table public.meals enable row level security;
alter table public.workouts enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.reactions enable row level security;

create policy "own profile" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy "own meals" on public.meals
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own workouts" on public.workouts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "see my circles" on public.circles
  for select using (public.is_member(id));

create policy "see members of my circles" on public.circle_members
  for select using (public.is_member(circle_id));

create policy "leave a circle" on public.circle_members
  for delete using (user_id = auth.uid());

create policy "see reactions I can see" on public.reactions
  for select using (public.can_see_meal(meal_id));

create policy "react to friends" on public.reactions
  for insert with check (user_id = auth.uid() and public.can_see_meal(meal_id));

create policy "change my reaction" on public.reactions
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "remove my reaction" on public.reactions
  for delete using (user_id = auth.uid());

grant select, insert, update, delete on public.profiles, public.meals, public.workouts,
  public.circles, public.circle_members, public.reactions to authenticated;
grant execute on function public.create_circle(text), public.join_circle(text),
  public.circle_feed(uuid), public.circle_people(uuid), public.is_member(uuid),
  public.can_see_meal(uuid), public.user_streak(uuid) to authenticated;

-- ============ PHOTO STORAGE ============
-- Photos are stored in a public bucket under random file names.
-- Each person can only upload or delete files in their own folder.

insert into storage.buckets (id, name, public)
values ('plates', 'plates', true)
on conflict (id) do nothing;

create policy "upload own photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plates' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "delete own photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'plates' and (storage.foldername(name))[1] = auth.uid()::text);
