-- MoneyLog: widget_tokens table & read-only get_widget_summary RPC for iOS/Android widgets
-- 100% additive: zero DROP, zero data deletion.

create table if not exists public.widget_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  token text not null unique,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_widget_tokens_updated_at') then
    create trigger trg_widget_tokens_updated_at
      before update on public.widget_tokens
      for each row execute function public.set_updated_at();
  end if;
end $$;

alter table public.widget_tokens enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'widget_tokens' and policyname = 'Users can view own widget_token'
  ) then
    create policy "Users can view own widget_token"
      on public.widget_tokens for select
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'widget_tokens' and policyname = 'Users can insert own widget_token'
  ) then
    create policy "Users can insert own widget_token"
      on public.widget_tokens for insert
      to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'widget_tokens' and policyname = 'Users can update own widget_token'
  ) then
    create policy "Users can update own widget_token"
      on public.widget_tokens for update
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'widget_tokens' and policyname = 'Users can delete own widget_token'
  ) then
    create policy "Users can delete own widget_token"
      on public.widget_tokens for delete
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

create index if not exists idx_widget_tokens_token_enabled
  on public.widget_tokens (token) where enabled = true;

-- Read-only SECURITY DEFINER RPC validated strictly by active widget token
create or replace function public.get_widget_summary(p_token text, p_date date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_expense_today integer := 0;
  v_total_transactions integer := 0;
  v_limit_today integer := null;
  v_is_override boolean := false;
  v_is_weekend boolean := false;
  v_weekday_amount integer;
  v_weekend_amount integer;
  v_saving_today integer := null;
  v_categories jsonb := '[]'::jsonb;
  v_recent jsonb := '[]'::jsonb;
begin
  if p_token is null or length(trim(p_token)) < 16 then
    return null;
  end if;

  select wt.user_id
    into v_user_id
  from public.widget_tokens wt
  where wt.token = p_token
    and wt.enabled = true
  limit 1;

  if v_user_id is null then
    return null;
  end if;

  v_is_weekend := extract(dow from p_date) in (0, 6);

  select coalesce(sum(e.amount), 0)::integer, count(*)::integer
    into v_expense_today, v_total_transactions
  from public.expenses e
  where e.user_id = v_user_id
    and e.expense_date = p_date;

  -- Check per-day override first
  select dl.amount
    into v_limit_today
  from public.daily_limits dl
  where dl.user_id = v_user_id
    and dl.limit_date = p_date
  limit 1;

  if found then
    v_is_override := true;
  else
    -- Fall back to latest non-retroactive default setting effective on or before p_date
    select dls.weekday_amount, dls.weekend_amount
      into v_weekday_amount, v_weekend_amount
    from public.daily_limit_settings dls
    where dls.user_id = v_user_id
      and dls.effective_from <= p_date
    order by dls.effective_from desc
    limit 1;

    if found then
      v_limit_today := case when v_is_weekend then v_weekend_amount else v_weekday_amount end;
    end if;
  end if;

  if v_limit_today is not null then
    v_saving_today := v_limit_today - v_expense_today;
  end if;

  -- Category breakdown for p_date
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', cat.cat_id,
        'name', cat.cat_name,
        'icon', cat.cat_icon,
        'color', cat.cat_color,
        'total', cat.total_amount,
        'count', cat.tx_count,
        'percentage', case when v_expense_today > 0 then round((cat.total_amount::numeric / v_expense_today::numeric) * 100, 1) else 0 end
      )
      order by cat.total_amount desc
    ),
    '[]'::jsonb
  )
  into v_categories
  from (
    select
      coalesce(c.id::text, 'uncategorized') as cat_id,
      coalesce(c.name, 'Lainnya') as cat_name,
      coalesce(c.icon, '📦') as cat_icon,
      coalesce(c.color, '#1f53aa') as cat_color,
      sum(e.amount)::integer as total_amount,
      count(*)::integer as tx_count
    from public.expenses e
    left join public.categories c on c.id = e.category_id
    where e.user_id = v_user_id
      and e.expense_date = p_date
    group by c.id, c.name, c.icon, c.color
  ) cat;

  -- Up to 6 most recent transactions for p_date
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'description', r.description,
        'amount', r.amount,
        'category_name', r.category_name,
        'category_icon', r.category_icon,
        'category_color', r.category_color
      )
    ),
    '[]'::jsonb
  )
  into v_recent
  from (
    select
      e.id,
      e.description,
      e.amount,
      coalesce(c.name, 'Lainnya') as category_name,
      coalesce(c.icon, '📦') as category_icon,
      coalesce(c.color, '#1f53aa') as category_color
    from public.expenses e
    left join public.categories c on c.id = e.category_id
    where e.user_id = v_user_id
      and e.expense_date = p_date
    order by e.created_at desc
    limit 6
  ) r;

  return jsonb_build_object(
    'date', to_char(p_date, 'YYYY-MM-DD'),
    'is_weekend', v_is_weekend,
    'expense_today', v_expense_today,
    'limit_today', v_limit_today,
    'saving_today', v_saving_today,
    'is_override', v_is_override,
    'total_transactions', v_total_transactions,
    'categories', v_categories,
    'recent_expenses', v_recent
  );
end;
$$;

grant execute on function public.get_widget_summary(text, date) to anon, authenticated;
