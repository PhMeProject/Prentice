-- Run this in the Supabase SQL editor to set up the Prentice schema

create table if not exists funds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  capital_amount integer not null,
  capital_deployed integer not null default 0,
  thesis text,
  tag_geography text,
  tag_stage text,
  tag_industry text,
  created_at timestamptz not null default now()
);

create table if not exists companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  canonical_domain text unique not null,
  website_url text,
  github_url text,
  producthunt_url text,
  last_known_valuation integer,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create table if not exists investments (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid references funds not null,
  company_id uuid references companies not null,
  amount integer not null,
  note text,
  created_at timestamptz not null default now(),
  unique (fund_id, company_id)
);

create table if not exists funding_announcements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies not null,
  announced_by uuid references auth.users not null,
  round_type text not null,
  new_valuation integer,
  source_url text,
  status text not null default 'pending',
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Row Level Security

alter table funds enable row level security;
create policy "funds_public_read" on funds for select using (true);
create policy "funds_owner_insert" on funds for insert with check (auth.uid() = user_id);
create policy "funds_owner_update" on funds for update using (auth.uid() = user_id);

alter table companies enable row level security;
create policy "companies_public_read" on companies for select using (true);
create policy "companies_auth_insert" on companies for insert with check (auth.uid() is not null);

alter table funding_announcements enable row level security;
create policy "fa_public_read" on funding_announcements for select using (true);
create policy "fa_auth_insert" on funding_announcements for insert with check (auth.uid() is not null);
create policy "fa_auth_update" on funding_announcements for update using (true);

alter table investments enable row level security;
create policy "investments_public_read" on investments for select using (true);
create policy "investments_fund_owner_insert" on investments for insert
  with check (
    auth.uid() = (select user_id from funds where id = fund_id)
  );
