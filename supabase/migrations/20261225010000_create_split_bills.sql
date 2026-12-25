-- MoneyLog: split_bills table for cross-device synced Split Bill CRUD
-- 100% additive: zero DROP, zero data deletion.

create table if not exists public.split_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null,
  bill_date timestamptz not null default now(),
  subtotal numeric not null default 0 check (subtotal >= 0),
  tax numeric not null default 0 check (tax >= 0),
  total numeric not null default 0 check (total >= 0),
  participants jsonb not null default '[]'::jsonb,
  raw_results jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_split_bills_updated_at') then
    create trigger trg_split_bills_updated_at
      before update on public.split_bills
      for each row execute function public.set_updated_at();
  end if;
end $$;

alter table public.split_bills enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'split_bills' and policyname = 'Users can view own split_bills'
  ) then
    create policy "Users can view own split_bills"
      on public.split_bills for select
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'split_bills' and policyname = 'Users can insert own split_bills'
  ) then
    create policy "Users can insert own split_bills"
      on public.split_bills for insert
      to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'split_bills' and policyname = 'Users can update own split_bills'
  ) then
    create policy "Users can update own split_bills"
      on public.split_bills for update
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'split_bills' and policyname = 'Users can delete own split_bills'
  ) then
    create policy "Users can delete own split_bills"
      on public.split_bills for delete
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

create index if not exists idx_split_bills_user_date
  on public.split_bills (user_id, bill_date desc);

