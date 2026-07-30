-- Run this in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run
-- This creates its own project, separate from Growthpath and Kindred.

-- Every signed-up user gets a profile row. Role defaults to 'investor' and
-- is set by the app on signup — you promote specific accounts to
-- 'admin' or 'partner' manually afterward (instructions in README).
create table ledger_profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  email text,
  role text check (role in ('admin', 'partner', 'investor')) default 'investor',
  created_at timestamptz default now()
);

-- One row per investor. Created by the admin. user_id starts empty and
-- gets filled in automatically the first time that person logs in with
-- the matching email — that's how their account "claims" their record.
create table investors (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users,
  full_name text not null,
  email text not null,
  phone text,
  amount_invested numeric not null,
  monthly_payout numeric not null,
  investment_date date not null,
  created_at timestamptz default now()
);

-- 6 monthly return payouts + 1 principal repayment, auto-generated
-- whenever an admin adds a new investor.
create table payouts (
  id bigint generated always as identity primary key,
  investor_id bigint references investors on delete cascade,
  due_date date not null,
  amount numeric not null,
  type text check (type in ('return', 'principal')) default 'return',
  status text check (status in ('pending', 'paid')) default 'pending',
  paid_date date
);

alter table ledger_profiles enable row level security;
alter table investors enable row level security;
alter table payouts enable row level security;

-- PROFILES: everyone can see their own; admins/partners can see everyone's
create policy "Users view own profile"
  on ledger_profiles for select to authenticated
  using (auth.uid() = id);

create policy "Admins and partners view all ledger_profiles"
  on ledger_profiles for select to authenticated
  using (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role in ('admin', 'partner')));

create policy "Users create own profile on signup"
  on ledger_profiles for insert to authenticated
  with check (auth.uid() = id);

-- INVESTORS: admins/partners see everyone; investors see only their own row
create policy "Admins and partners view all investors"
  on investors for select to authenticated
  using (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role in ('admin', 'partner')));

create policy "Investors view own record"
  on investors for select to authenticated
  using (user_id = auth.uid());

create policy "Admins add investors"
  on investors for insert to authenticated
  with check (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "Admins update investors"
  on investors for update to authenticated
  using (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role = 'admin'));

-- Lets a newly-signed-up investor "claim" the record an admin already
-- created for their email — matched against their verified login email,
-- not anything the app sends, so it can't be spoofed.
create policy "Investors claim their own unclaimed record"
  on investors for update to authenticated
  using (email = auth.jwt() ->> 'email' and user_id is null)
  with check (user_id = auth.uid());

-- PAYOUTS: admins/partners see everyone's; investors see only their own
create policy "Admins and partners view all payouts"
  on payouts for select to authenticated
  using (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role in ('admin', 'partner')));

create policy "Investors view own payouts"
  on payouts for select to authenticated
  using (exists (select 1 from investors i where i.id = payouts.investor_id and i.user_id = auth.uid()));

create policy "Admins add payouts"
  on payouts for insert to authenticated
  with check (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "Admins update payouts"
  on payouts for update to authenticated
  using (exists (select 1 from ledger_profiles p where p.id = auth.uid() and p.role = 'admin'));
