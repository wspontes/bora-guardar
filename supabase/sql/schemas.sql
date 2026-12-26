-- SQL schemas for Bora Guardar PWA

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Goals table - metas de economia
create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  initial_value_cents integer not null, -- V: valor inicial em centavos
  num_deposits integer not null, -- N: quantidade de depósitos/quadrados
  final_date date not null, -- Data final da meta
  total_cents integer not null, -- V × N × (N+1) / 2: total da meta
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Row Level Security: usuários veem só suas próprias metas
enable row level security on goals;
create policy "Usuários veem só suas metas" on goals
  for all using (auth.uid() = user_id);

-- Deposits table - histórico de depósitos
create table if not exists deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  goal_id uuid not null references goals on delete cascade,
  amount_cents integer not null, -- Valor do depósito em centavos (inteiros)
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Row Level Security: usuários veem só seus depósitos
enable row level security on deposits;
create policy "Usuários veem só seus depósitos" on deposits
  for all using (auth.uid() = user_id);

-- Index for performance
create index if not exists idx_deposits_goal_id on deposits(goal_id);
create index if not exists idx_deposits_user_id on deposits(user_id);
create index if not exists idx_goals_user_id on goals(user_id);

-- Comment: Lógica de cálculo de quadrados é feita no frontend/aplicação
-- baseada no histórico de depósitos. Cada depósito é distribuído pelos quadrados
-- seguindo as 3 regras definidas no algoritmo.

-- View for goal status (calculated based on deposits)
create or replace view goal_status as
select 
  g.id as goal_id,
  g.user_id,
  g.initial_value_cents as V,
  g.num_deposits as N,
  g.final_date,
  g.total_cents as total_meta,
  coalesce(sum(d.amount_cents), 0) as total_depositado,
  (g.total_cents - coalesce(sum(d.amount_cents), 0)) as restante,
  case 
    when coalesce(sum(d.amount_cents), 0) >= g.total_cents then 'concluido'
    else 'em_andamento'
  end as status
from goals g
left join deposits d on d.goal_id = g.id and d.user_id = g.user_id
group by g.id, g.initial_value_cents, g.num_deposits, g.final_date, g.total_cents;