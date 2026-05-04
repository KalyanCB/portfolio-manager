create extension if not exists "pgcrypto";

create table if not exists public.portfolio (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  quantity numeric not null,
  buy_price numeric not null,
  stop_loss numeric null,
  target_price numeric null,
  time_horizon text null,
  notes text null,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  type text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_portfolio_created_at on public.portfolio (created_at desc);
create index if not exists idx_alerts_created_at on public.alerts (created_at desc);
