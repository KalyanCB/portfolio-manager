alter table public.alerts
  add column if not exists ai_action text,
  add column if not exists ai_reason text,
  add column if not exists confidence text,
  add column if not exists risk_level text;
