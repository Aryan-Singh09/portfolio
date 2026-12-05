-- =============================================================
-- Portfolio client area: run this once in Supabase → SQL Editor.
-- Safe to re-run: it creates what is missing and replaces policies.
-- =============================================================

-- ---------- profiles: one row per signed-up user ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  full_name    text,
  organisation text,
  phone        text,
  role         text not null default 'client' check (role in ('client', 'admin')),
  created_at   timestamptz not null default now()
);

-- create a profile automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- true when the signed-in user is the site admin (you)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- the signed-in user's email, lower-cased
create or replace function public.my_email()
returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- ---------- enquiries: sent from the public form ----------
create table if not exists public.enquiries (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  user_id      uuid references auth.users (id) on delete set null,
  name         text not null check (char_length(name) between 1 and 120),
  email        text not null check (char_length(email) between 3 and 200),
  organisation text check (organisation is null or char_length(organisation) <= 160),
  service      text not null check (char_length(service) between 1 and 120),
  budget       text check (budget is null or char_length(budget) <= 60),
  deadline     date,
  details      text not null check (char_length(details) between 1 and 4000),
  status       text not null default 'new' check (status in ('new', 'reviewing', 'accepted', 'declined', 'done'))
);

-- ---------- projects: created when you accept an enquiry ----------
create table if not exists public.projects (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  client_id    uuid references public.profiles (id) on delete set null,
  client_email text not null,
  enquiry_id   bigint references public.enquiries (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 160),
  status       text not null default 'planning' check (status in ('planning', 'in_progress', 'review', 'delivered', 'paused')),
  progress     int  not null default 0 check (progress between 0 and 100),
  due_date     date
);

-- ---------- project_updates: the progress timeline ----------
create table if not exists public.project_updates (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  project_id bigint not null references public.projects (id) on delete cascade,
  note       text not null check (char_length(note) between 1 and 1000)
);

-- ---------- messages: one thread per client, with you ----------
create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  client_id  uuid not null references public.profiles (id) on delete cascade,
  sender_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000)
);

-- ---------- payments: what a client owes on a project, paid through Razorpay ----------
-- amounts are stored in paise (₹1 = 100), the unit Razorpay uses
create table if not exists public.payments (
  id                  bigint generated always as identity primary key,
  created_at          timestamptz not null default now(),
  project_id          bigint not null references public.projects (id) on delete cascade,
  description         text not null check (char_length(description) between 1 and 160),
  amount              int  not null check (amount between 100 and 50000000),
  status              text not null default 'due' check (status in ('due', 'paid', 'cancelled')),
  method              text check (method is null or char_length(method) <= 40),
  razorpay_order_id   text unique,
  razorpay_payment_id text unique,
  amount_paid         int,
  paid_at             timestamptz
);

-- stamp the time when a payment becomes paid (also when you mark one paid by hand)
create or replace function public.stamp_paid_at()
returns trigger language plpgsql as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;
  return new;
end $$;

drop trigger if exists payments_paid_at on public.payments;
create trigger payments_paid_at
  before update on public.payments
  for each row execute function public.stamp_paid_at();

create index if not exists enquiries_email_idx on public.enquiries (lower(email));
create index if not exists projects_client_idx on public.projects (client_id);
create index if not exists projects_email_idx  on public.projects (lower(client_email));
create index if not exists updates_project_idx on public.project_updates (project_id);
create index if not exists messages_client_idx on public.messages (client_id, created_at);
create index if not exists payments_project_idx on public.payments (project_id);

-- =============================================================
-- Row-level security: clients only ever see their own rows
-- =============================================================
alter table public.profiles        enable row level security;
alter table public.enquiries       enable row level security;
alter table public.projects        enable row level security;
alter table public.project_updates enable row level security;
alter table public.messages        enable row level security;
alter table public.payments        enable row level security;

-- Table access for the website's public key. Newer Supabase projects
-- don't grant this automatically, and older ones grant everything, so
-- reset it to exactly what the site uses. The policies below still
-- decide which rows each person can see or change.
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.enquiries, public.projects,
              public.project_updates, public.messages, public.payments from anon, authenticated;

grant insert on public.enquiries to anon;                       -- the public enquiry form
grant select on public.profiles to authenticated;
grant update (full_name, organisation, phone) on public.profiles to authenticated;  -- never role or email
grant select, insert, update, delete on public.enquiries, public.projects,
                                        public.project_updates to authenticated;
grant select, insert on public.messages to authenticated;
grant select, delete on public.payments to authenticated;
grant insert (project_id, description, amount) on public.payments to authenticated;   -- only you, see the policies
grant update (description, amount, status, method) on public.payments to authenticated; -- never the Razorpay ids

-- the Razorpay server function (supabase/functions/razorpay) uses the secret key,
-- which acts as service_role: it reads payments and marks them paid
grant usage on schema public to service_role;
grant select, update on public.payments to service_role;
grant execute on function public.is_admin(), public.my_email() to authenticated;

-- profiles
drop policy if exists "read own profile or admin" on public.profiles;
create policy "read own profile or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- enquiries
drop policy if exists "anyone can send an enquiry" on public.enquiries;
create policy "anyone can send an enquiry" on public.enquiries
  for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));
drop policy if exists "read own enquiries or admin" on public.enquiries;
create policy "read own enquiries or admin" on public.enquiries
  for select to authenticated
  using (user_id = auth.uid() or lower(email) = public.my_email() or public.is_admin());
drop policy if exists "admin updates enquiries" on public.enquiries;
create policy "admin updates enquiries" on public.enquiries
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes enquiries" on public.enquiries;
create policy "admin deletes enquiries" on public.enquiries
  for delete to authenticated using (public.is_admin());

-- projects
drop policy if exists "read own projects or admin" on public.projects;
create policy "read own projects or admin" on public.projects
  for select to authenticated
  using (client_id = auth.uid() or lower(client_email) = public.my_email() or public.is_admin());
drop policy if exists "admin writes projects" on public.projects;
create policy "admin writes projects" on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- project updates
drop policy if exists "read own updates or admin" on public.project_updates;
create policy "read own updates or admin" on public.project_updates
  for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.projects p
    where p.id = project_id and (p.client_id = auth.uid() or lower(p.client_email) = public.my_email())
  ));
drop policy if exists "admin writes updates" on public.project_updates;
create policy "admin writes updates" on public.project_updates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- messages
drop policy if exists "read own thread or admin" on public.messages;
create policy "read own thread or admin" on public.messages
  for select to authenticated using (client_id = auth.uid() or public.is_admin());
drop policy if exists "send in own thread or admin" on public.messages;
create policy "send in own thread or admin" on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and (client_id = auth.uid() or public.is_admin()));

-- payments: clients see the ones on their own projects; only you create or change them.
-- They are marked paid by the Razorpay server function, never by the browser.
drop policy if exists "read own payments or admin" on public.payments;
create policy "read own payments or admin" on public.payments
  for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.projects p
    where p.id = project_id and (p.client_id = auth.uid() or lower(p.client_email) = public.my_email())
  ));
drop policy if exists "admin creates payments" on public.payments;
create policy "admin creates payments" on public.payments
  for insert to authenticated with check (public.is_admin() and status = 'due');
drop policy if exists "admin changes unpaid payments" on public.payments;
create policy "admin changes unpaid payments" on public.payments
  for update to authenticated
  using (public.is_admin() and status <> 'paid') with check (public.is_admin());
drop policy if exists "admin deletes unpaid payments" on public.payments;
create policy "admin deletes unpaid payments" on public.payments
  for delete to authenticated using (public.is_admin() and status <> 'paid');

-- live chat
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- =============================================================
-- LAST STEP (after you have signed up on your own site):
-- make your own account the admin. Replace the email first.
--
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- =============================================================
