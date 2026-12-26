create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  initial_value_cents integer not null check (initial_value_cents > 0),
  num_deposits integer not null check (num_deposits between 1 and 365),
  final_date date not null,
  total_cents bigint not null,
  created_at timestamptz not null default now()
);
create table if not exists deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references goals on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  created_at timestamptz not null default now()
);
alter table goals alter column user_id set default auth.uid();
alter table deposits alter column user_id set default auth.uid();
alter table goals enable row level security;
alter table deposits enable row level security;
drop view if exists goal_status;
drop policy if exists own_goals on goals;
create policy own_goals on goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists own_deposits on deposits;
create policy own_deposits on deposits for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from goals g where g.id = goal_id and g.user_id = auth.uid()));
