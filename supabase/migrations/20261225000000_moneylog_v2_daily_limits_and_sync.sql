-- MoneyLog v2: Daily limits (non-retroactive settings + per-day overrides) & offline sync updated_at
-- 100% additive: zero DROP TABLE, zero TRUNCATE, zero data deletion.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.daily_limit_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  weekday_amount integer not null check (weekday_amount >= 0),
  weekend_amount integer not null check (weekend_amount >= 0),
  effective_from date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_limit_settings_user_effective_unique unique (user_id, effective_from)
);

create table if not exists public.daily_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  limit_date date not null,
  amount integer not null check (amount >= 0),
  confirmed boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_limits_user_date_unique unique (user_id, limit_date)
);

alter table public.expenses
  add column if not exists updated_at timestamptz not null default now();

alter table public.transfers
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_daily_limit_settings_updated_at') then
    create trigger trg_daily_limit_settings_updated_at
      before update on public.daily_limit_settings
      for each row execute function public.set_updated_at();
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'trg_daily_limits_updated_at') then
    create trigger trg_daily_limits_updated_at
      before update on public.daily_limits
      for each row execute function public.set_updated_at();
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'trg_expenses_updated_at') then
    create trigger trg_expenses_updated_at
      before update on public.expenses
      for each row execute function public.set_updated_at();
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'trg_transfers_updated_at') then
    create trigger trg_transfers_updated_at
      before update on public.transfers
      for each row execute function public.set_updated_at();
  end if;
end $$;

alter table public.daily_limit_settings enable row level security;
alter table public.daily_limits enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limit_settings' and policyname = 'Users can view own daily_limit_settings'
  ) then
    create policy "Users can view own daily_limit_settings"
      on public.daily_limit_settings for select
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limit_settings' and policyname = 'Users can insert own daily_limit_settings'
  ) then
    create policy "Users can insert own daily_limit_settings"
      on public.daily_limit_settings for insert
      to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limit_settings' and policyname = 'Users can update own daily_limit_settings'
  ) then
    create policy "Users can update own daily_limit_settings"
      on public.daily_limit_settings for update
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limit_settings' and policyname = 'Users can delete own daily_limit_settings'
  ) then
    create policy "Users can delete own daily_limit_settings"
      on public.daily_limit_settings for delete
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limits' and policyname = 'Users can view own daily_limits'
  ) then
    create policy "Users can view own daily_limits"
      on public.daily_limits for select
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limits' and policyname = 'Users can insert own daily_limits'
  ) then
    create policy "Users can insert own daily_limits"
      on public.daily_limits for insert
      to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limits' and policyname = 'Users can update own daily_limits'
  ) then
    create policy "Users can update own daily_limits"
      on public.daily_limits for update
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_limits' and policyname = 'Users can delete own daily_limits'
  ) then
    create policy "Users can delete own daily_limits"
      on public.daily_limits for delete
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

create index if not exists idx_daily_limit_settings_user_effective
  on public.daily_limit_settings (user_id, effective_from desc);

create index if not exists idx_daily_limits_user_date
  on public.daily_limits (user_id, limit_date desc);

create index if not exists idx_expenses_user_date
  on public.expenses (user_id, expense_date desc);

create index if not exists idx_transfers_user_date
  on public.transfers (user_id, transfer_date desc);
