import { supabase } from "./supabase";
import type {
  Category,
  Transfer,
  ExpenseWithCategory,
  CategorySummary,
  Budget,
  BudgetWithCategory,
  BudgetStatus,
  DailySpending,
  SpendingInsight,
  DailyLimitSetting,
  DailyLimitOverride,
  DebtPerson,
  Debt,
  DebtWithPerson,
  SplitBillParticipant,
  SplitBillRecord,
  WidgetToken,
} from "./types";
import {
  startOfMonth,
  endOfMonth,
  subMonths,
  format,
  differenceInDays,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  getMeta,
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
  idbPutMany,
  isIndexedDBAvailable,
  setMeta,
} from "./offline/db";
import {
  enqueueOutboxOp,
  generateUuid,
  getOutboxItems,
} from "./offline/outbox";
import { flushOutbox, requestBackgroundSync } from "./offline/sync";

function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

// ─── Auth helpers (online & offline-safe) ─────────────────────
async function requireUser() {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  if (isIndexedDBAvailable()) {
    await setMeta("userId", user.id).catch(() => {});
  }
  return user;
}

export async function resolveUserIdOfflineSafe(): Promise<string> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user?.id) {
      if (isIndexedDBAvailable()) {
        await setMeta("userId", session.user.id).catch(() => {});
      }
      return session.user.id;
    }
  } catch {
    // Offline or session lookup failed; fall back to cached userId
  }
  if (isIndexedDBAvailable()) {
    const cached = await getMeta<string>("userId").catch(() => undefined);
    if (cached) return cached;
  }
  throw new Error("Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.");
}

async function hasPendingOutboxFor(
  table: "expenses" | "transfers" | "daily_limit_settings" | "daily_limits"
): Promise<boolean> {
  if (!isIndexedDBAvailable()) return false;
  try {
    const items = await getOutboxItems();
    return items.some((i) => i.table === table && !i.failedPermanent);
  } catch {
    return false;
  }
}

// ─── CATEGORIES ────────────────────────────────────────────────
export async function getCategories(): Promise<Category[]> {
  if (isOnline()) {
    try {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("is_default", { ascending: false })
        .order("name");
      if (!error && data) {
        if (isIndexedDBAvailable()) {
          await idbPutMany("categories", data).catch(() => {});
        }
        return data;
      }
    } catch {
      // Fall back to cache
    }
  }
  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<Category>("categories").catch(() => []);
    return cached.sort((a, b) => {
      if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }
  return [];
}

export async function addCategory(category: {
  name: string;
  icon?: string;
  color?: string;
}): Promise<Category> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from("categories")
    .insert({
      name: category.name.trim(),
      icon: category.icon || "📦",
      color: category.color || "#1f53aa",
      user_id: user.id,
      is_default: false,
    })
    .select()
    .single();
  if (error) throw error;
  if (isIndexedDBAvailable() && data) {
    await idbPut("categories", data).catch(() => {});
  }
  return data;
}

export async function updateCategory(
  id: string,
  updates: { name?: string; icon?: string; color?: string }
): Promise<Category> {
  const clean: Record<string, string> = {};
  if (updates.name) clean.name = updates.name.trim();
  if (updates.icon) clean.icon = updates.icon;
  if (updates.color) clean.color = updates.color;

  const { data, error } = await supabase
    .from("categories")
    .update(clean)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  if (isIndexedDBAvailable() && data) {
    await idbPut("categories", data).catch(() => {});
  }
  return data;
}

export async function deleteCategory(id: string) {
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw error;
  if (isIndexedDBAvailable()) {
    await idbDelete("categories", id).catch(() => {});
  }
}

// ─── TRANSFERS (income) — offline-first ───────────────────────
export async function getTransfers(): Promise<Transfer[]> {
  const pending = await hasPendingOutboxFor("transfers");
  if (isOnline() && !pending) {
    try {
      const { data, error } = await supabase
        .from("transfers")
        .select("*")
        .order("transfer_date", { ascending: false });
      if (!error && data) {
        if (isIndexedDBAvailable()) {
          await idbPutMany("transfers", data).catch(() => {});
        }
        return data;
      }
    } catch {
      // Fall back to cache
    }
  }
  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<Transfer>("transfers").catch(() => []);
    return cached.sort((a, b) => b.transfer_date.localeCompare(a.transfer_date));
  }
  return [];
}

export async function getTransfersByDateRange(
  startDate: string,
  endDate: string
): Promise<Transfer[]> {
  const pending = await hasPendingOutboxFor("transfers");
  if (isOnline() && !pending) {
    try {
      const { data, error } = await supabase
        .from("transfers")
        .select("*")
        .gte("transfer_date", startDate)
        .lte("transfer_date", endDate)
        .order("transfer_date", { ascending: false });
      if (!error && data) {
        if (isIndexedDBAvailable()) {
          await idbPutMany("transfers", data).catch(() => {});
        }
        return data;
      }
    } catch {
      // Fall back to cache
    }
  }
  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<Transfer>("transfers").catch(() => []);
    return cached
      .filter(
        (t) => t.transfer_date >= startDate && t.transfer_date <= endDate
      )
      .sort((a, b) => b.transfer_date.localeCompare(a.transfer_date));
  }
  return [];
}

export async function addTransfer(transfer: {
  amount: number;
  transfer_date: string;
  notes?: string;
}): Promise<Transfer> {
  if (transfer.amount <= 0) throw new Error("Amount must be positive");
  const userId = await resolveUserIdOfflineSafe();
  const id = generateUuid();
  const nowIso = new Date().toISOString();

  const record: Transfer = {
    id,
    user_id: userId,
    amount: transfer.amount,
    transfer_date: transfer.transfer_date,
    notes: transfer.notes?.trim() || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (isIndexedDBAvailable()) {
    await idbPut("transfers", record);
    await enqueueOutboxOp({
      userId,
      table: "transfers",
      op: "insert",
      recordId: id,
      payload: {
        id,
        user_id: userId,
        amount: record.amount,
        transfer_date: record.transfer_date,
        notes: record.notes,
      },
    });
    if (isOnline()) {
      void flushOutbox();
    } else {
      void requestBackgroundSync();
    }
    return record;
  }

  const { data, error } = await supabase
    .from("transfers")
    .upsert(
      {
        id,
        user_id: userId,
        amount: record.amount,
        transfer_date: record.transfer_date,
        notes: record.notes,
      },
      { onConflict: "id" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTransfer(
  id: string,
  updates: { amount?: number; transfer_date?: string; notes?: string }
): Promise<Transfer> {
  if (updates.amount !== undefined && updates.amount <= 0)
    throw new Error("Amount must be positive");
  const { data, error } = await supabase
    .from("transfers")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  if (isIndexedDBAvailable() && data) {
    await idbPut("transfers", data).catch(() => {});
  }
  return data;
}

export async function deleteTransfer(id: string) {
  const { error } = await supabase.from("transfers").delete().eq("id", id);
  if (error) throw error;
  if (isIndexedDBAvailable()) {
    await idbDelete("transfers", id).catch(() => {});
  }
}

// ─── EXPENSES — offline-first ─────────────────────────────────
async function attachCategoriesLocal(
  rows: ExpenseWithCategory[]
): Promise<ExpenseWithCategory[]> {
  if (!isIndexedDBAvailable()) return rows;
  const cats = await idbGetAll<Category>("categories").catch(() => []);
  const catMap = new Map(cats.map((c) => [c.id, c]));
  return rows.map((r) => ({
    ...r,
    categories: r.category_id ? catMap.get(r.category_id) ?? r.categories ?? null : null,
  }));
}

export async function getExpensesByDateRange(
  startDate: string,
  endDate: string
): Promise<ExpenseWithCategory[]> {
  const pending = await hasPendingOutboxFor("expenses");
  if (isOnline() && !pending) {
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*, categories(*)")
        .gte("expense_date", startDate)
        .lte("expense_date", endDate)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (!error && data) {
        if (isIndexedDBAvailable()) {
          // Reconcile this range in IndexedDB so deletions on other devices are reflected
          const existing = await idbGetAll<ExpenseWithCategory>("expenses").catch(
            () => []
          );
          const remoteIds = new Set(data.map((d) => d.id));
          for (const item of existing) {
            if (
              item.expense_date >= startDate &&
              item.expense_date <= endDate &&
              !remoteIds.has(item.id)
            ) {
              await idbDelete("expenses", item.id).catch(() => {});
            }
          }
          await idbPutMany("expenses", data).catch(() => {});
        }
        return data;
      }
    } catch {
      // Fall back to cache
    }
  }

  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<ExpenseWithCategory>("expenses").catch(
      () => []
    );
    const inRange = cached
      .filter(
        (e) => e.expense_date >= startDate && e.expense_date <= endDate
      )
      .sort((a, b) => {
        const d = b.expense_date.localeCompare(a.expense_date);
        if (d !== 0) return d;
        return (b.created_at ?? "").localeCompare(a.created_at ?? "");
      });
    return attachCategoriesLocal(inRange);
  }
  return [];
}

export async function addExpense(expense: {
  description: string;
  amount: number;
  expense_date: string;
  category_id: string;
  transfer_id?: string | null;
}): Promise<ExpenseWithCategory> {
  if (expense.amount <= 0) throw new Error("Amount must be positive");
  if (!expense.description.trim()) throw new Error("Description is required");

  const userId = await resolveUserIdOfflineSafe();
  const id = generateUuid();
  const nowIso = new Date().toISOString();
  const desc = expense.description.trim();

  const cat = isIndexedDBAvailable()
    ? (await idbGet<Category>("categories", expense.category_id).catch(
        () => undefined
      )) ?? null
    : null;

  const record: ExpenseWithCategory = {
    id,
    user_id: userId,
    description: desc,
    amount: expense.amount,
    expense_date: expense.expense_date,
    category_id: expense.category_id,
    transfer_id: expense.transfer_id ?? null,
    created_at: nowIso,
    updated_at: nowIso,
    categories: cat,
  };

  if (isIndexedDBAvailable()) {
    await idbPut("expenses", record);
    await enqueueOutboxOp({
      userId,
      table: "expenses",
      op: "insert",
      recordId: id,
      payload: {
        id,
        user_id: userId,
        description: desc,
        amount: expense.amount,
        expense_date: expense.expense_date,
        category_id: expense.category_id,
        transfer_id: expense.transfer_id ?? null,
      },
    });
    if (isOnline()) {
      void flushOutbox();
    } else {
      void requestBackgroundSync();
    }
    return record;
  }

  const { data, error } = await supabase
    .from("expenses")
    .upsert(
      {
        id,
        user_id: userId,
        description: desc,
        amount: expense.amount,
        expense_date: expense.expense_date,
        category_id: expense.category_id,
        transfer_id: expense.transfer_id ?? null,
      },
      { onConflict: "id" }
    )
    .select("*, categories(*)")
    .single();
  if (error) throw error;
  return data;
}

export async function updateExpense(
  id: string,
  updates: {
    description?: string;
    amount?: number;
    expense_date?: string;
    category_id?: string;
    transfer_id?: string | null;
  }
): Promise<ExpenseWithCategory> {
  if (updates.amount !== undefined && updates.amount <= 0)
    throw new Error("Amount must be positive");

  const clean: Record<string, unknown> = { ...updates };
  if (typeof clean.description === "string") {
    clean.description = clean.description.trim();
  }

  if (isIndexedDBAvailable()) {
    const userId = await resolveUserIdOfflineSafe();
    const existing = await idbGet<ExpenseWithCategory>("expenses", id).catch(
      () => undefined
    );
    const nextCatId =
      (updates.category_id ?? existing?.category_id) || null;
    const cat = nextCatId
      ? (await idbGet<Category>("categories", nextCatId).catch(
          () => undefined
        )) ?? existing?.categories ?? null
      : null;

    const updated: ExpenseWithCategory = {
      id,
      user_id: existing?.user_id ?? userId,
      description:
        (clean.description as string | undefined) ?? existing?.description ?? "",
      amount: updates.amount ?? existing?.amount ?? 0,
      expense_date: updates.expense_date ?? existing?.expense_date ?? "",
      category_id: nextCatId,
      transfer_id:
        updates.transfer_id !== undefined
          ? updates.transfer_id
          : existing?.transfer_id ?? null,
      created_at: existing?.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
      categories: cat,
    };

    await idbPut("expenses", updated);
    await enqueueOutboxOp({
      userId,
      table: "expenses",
      op: "update",
      recordId: id,
      payload: clean,
    });
    if (isOnline()) {
      void flushOutbox();
    } else {
      void requestBackgroundSync();
    }
    return updated;
  }

  const { data, error } = await supabase
    .from("expenses")
    .update(clean)
    .eq("id", id)
    .select("*, categories(*)")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteExpense(id: string) {
  if (isIndexedDBAvailable()) {
    const userId = await resolveUserIdOfflineSafe();
    await idbDelete("expenses", id);
    await enqueueOutboxOp({
      userId,
      table: "expenses",
      op: "delete",
      recordId: id,
    });
    if (isOnline()) {
      void flushOutbox();
    } else {
      void requestBackgroundSync();
    }
    return;
  }
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) throw error;
}

// ─── DAILY LIMITS & SETTINGS — offline-first ──────────────────
export async function getDailyLimitSettings(): Promise<DailyLimitSetting[]> {
  const pending = await hasPendingOutboxFor("daily_limit_settings");
  if (isOnline() && !pending) {
    try {
      const { data, error } = await supabase
        .from("daily_limit_settings")
        .select("*")
        .order("effective_from", { ascending: true });
      if (!error && data) {
        if (isIndexedDBAvailable()) {
          await idbPutMany("daily_limit_settings", data).catch(() => {});
        }
        return data;
      }
    } catch {
      // Fall back to cache
    }
  }
  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<DailyLimitSetting>(
      "daily_limit_settings"
    ).catch(() => []);
    return cached.sort((a, b) =>
      a.effective_from.localeCompare(b.effective_from)
    );
  }
  return [];
}

export async function saveDailyLimitSetting(input: {
  weekday_amount: number;
  weekend_amount: number;
  effective_from: string;
}): Promise<DailyLimitSetting> {
  if (input.weekday_amount < 0 || input.weekend_amount < 0) {
    throw new Error("Batas tidak boleh negatif");
  }
  const userId = await resolveUserIdOfflineSafe();
  const nowIso = new Date().toISOString();

  // Reuse existing record id if effective_from already exists locally
  let id = generateUuid();
  if (isIndexedDBAvailable()) {
    const all = await idbGetAll<DailyLimitSetting>("daily_limit_settings").catch(
      () => []
    );
    const same = all.find(
      (s) => s.user_id === userId && s.effective_from === input.effective_from
    );
    if (same) id = same.id;
  }

  const record: DailyLimitSetting = {
    id,
    user_id: userId,
    weekday_amount: input.weekday_amount,
    weekend_amount: input.weekend_amount,
    effective_from: input.effective_from,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (isIndexedDBAvailable()) {
    await idbPut("daily_limit_settings", record);
    await enqueueOutboxOp({
      userId,
      table: "daily_limit_settings",
      op: "upsert",
      recordId: `${userId}:${input.effective_from}`,
      payload: {
        user_id: userId,
        weekday_amount: record.weekday_amount,
        weekend_amount: record.weekend_amount,
        effective_from: record.effective_from,
      },
    });
    if (isOnline()) {
      void flushOutbox();
    } else {
      void requestBackgroundSync();
    }
    return record;
  }

  const { data, error } = await supabase
    .from("daily_limit_settings")
    .upsert(
      {
        user_id: userId,
        weekday_amount: record.weekday_amount,
        weekend_amount: record.weekend_amount,
        effective_from: record.effective_from,
      },
      { onConflict: "user_id,effective_from" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getDailyLimitsByDateRange(
  startDate: string,
  endDate: string
): Promise<DailyLimitOverride[]> {
  const pending = await hasPendingOutboxFor("daily_limits");
  if (isOnline() && !pending) {
    try {
      const { data, error } = await supabase
        .from("daily_limits")
        .select("*")
        .gte("limit_date", startDate)
        .lte("limit_date", endDate)
        .order("limit_date", { ascending: false });
      if (!error && data) {
        if (isIndexedDBAvailable()) {
          await idbPutMany("daily_limits", data).catch(() => {});
        }
        return data;
      }
    } catch {
      // Fall back to cache
    }
  }
  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<DailyLimitOverride>("daily_limits").catch(
      () => []
    );
    return cached
      .filter((l) => l.limit_date >= startDate && l.limit_date <= endDate)
      .sort((a, b) => b.limit_date.localeCompare(a.limit_date));
  }
  return [];
}

export async function saveDailyLimitOverride(input: {
  limit_date: string;
  amount: number;
  confirmed?: boolean;
}): Promise<DailyLimitOverride> {
  if (input.amount < 0) throw new Error("Batas tidak boleh negatif");
  const userId = await resolveUserIdOfflineSafe();
  const nowIso = new Date().toISOString();

  let id = generateUuid();
  if (isIndexedDBAvailable()) {
    const all = await idbGetAll<DailyLimitOverride>("daily_limits").catch(
      () => []
    );
    const same = all.find(
      (l) => l.user_id === userId && l.limit_date === input.limit_date
    );
    if (same) id = same.id;
  }

  const record: DailyLimitOverride = {
    id,
    user_id: userId,
    limit_date: input.limit_date,
    amount: input.amount,
    confirmed: input.confirmed ?? true,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (isIndexedDBAvailable()) {
    await idbPut("daily_limits", record);
    await enqueueOutboxOp({
      userId,
      table: "daily_limits",
      op: "upsert",
      recordId: `${userId}:${input.limit_date}`,
      payload: {
        user_id: userId,
        limit_date: record.limit_date,
        amount: record.amount,
        confirmed: record.confirmed,
      },
    });
    if (isOnline()) {
      void flushOutbox();
    } else {
      void requestBackgroundSync();
    }
    return record;
  }

  const { data, error } = await supabase
    .from("daily_limits")
    .upsert(
      {
        user_id: userId,
        limit_date: record.limit_date,
        amount: record.amount,
        confirmed: record.confirmed,
      },
      { onConflict: "user_id,limit_date" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ─── BUDGETS ───────────────────────────────────────────────────
export async function getBudgets(month: string): Promise<BudgetWithCategory[]> {
  if (!isOnline()) return [];
  const { data, error } = await supabase
    .from("budgets")
    .select("*, categories(*)")
    .eq("month", month)
    .order("created_at");
  if (error) throw error;
  return data ?? [];
}

export async function upsertBudget(budget: {
  category_id: string;
  amount: number;
  month: string;
}): Promise<Budget> {
  if (budget.amount <= 0) throw new Error("Budget amount must be positive");

  const user = await requireUser();
  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        user_id: user.id,
        category_id: budget.category_id,
        amount: budget.amount,
        month: budget.month,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,category_id,month" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteBudget(id: string) {
  const { error } = await supabase.from("budgets").delete().eq("id", id);
  if (error) throw error;
}

export async function getBudgetStatuses(month: Date): Promise<BudgetStatus[]> {
  const monthStr = format(startOfMonth(month), "yyyy-MM-dd");
  const start = format(startOfMonth(month), "yyyy-MM-dd");
  const end = format(endOfMonth(month), "yyyy-MM-dd");

  const [budgets, expenses] = await Promise.all([
    getBudgets(monthStr),
    getExpensesByDateRange(start, end),
  ]);

  const spentByCategory = new Map<string, number>();
  for (const e of expenses) {
    if (e.category_id) {
      spentByCategory.set(
        e.category_id,
        (spentByCategory.get(e.category_id) ?? 0) + e.amount
      );
    }
  }

  return budgets.map((b) => {
    const spent = spentByCategory.get(b.category_id) ?? 0;
    const remaining = b.amount - spent;
    return {
      budget: b,
      spent,
      remaining,
      percentage: b.amount > 0 ? (spent / b.amount) * 100 : 0,
      isOver: spent > b.amount,
    };
  });
}

// ─── STATISTICS & INSIGHTS ─────────────────────────────────────
export function calculateCategorySummaries(
  expenses: ExpenseWithCategory[],
  categories: Category[]
): CategorySummary[] {
  const totalAll = expenses.reduce((sum, e) => sum + e.amount, 0);
  const summaryMap = new Map<string, { total: number; count: number }>();

  for (const expense of expenses) {
    const catId = expense.category_id ?? "uncategorized";
    const existing = summaryMap.get(catId) ?? { total: 0, count: 0 };
    existing.total += expense.amount;
    existing.count += 1;
    summaryMap.set(catId, existing);
  }

  const summaries: CategorySummary[] = [];
  for (const category of categories) {
    const data = summaryMap.get(category.id);
    if (data) {
      summaries.push({
        category,
        total: data.total,
        count: data.count,
        percentage: totalAll > 0 ? (data.total / totalAll) * 100 : 0,
      });
    }
  }

  summaries.sort((a, b) => b.total - a.total);
  return summaries;
}

export function calculateDailySpending(
  expenses: ExpenseWithCategory[]
): DailySpending[] {
  const dailyMap = new Map<string, number>();
  for (const e of expenses) {
    dailyMap.set(e.expense_date, (dailyMap.get(e.expense_date) ?? 0) + e.amount);
  }
  return Array.from(dailyMap.entries())
    .map(([date, total]) => ({ date, total }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function getMonthlyComparison(currentDate: Date) {
  const thisStart = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const thisEnd = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const prevMonth = subMonths(currentDate, 1);
  const prevStart = format(startOfMonth(prevMonth), "yyyy-MM-dd");
  const prevEnd = format(endOfMonth(prevMonth), "yyyy-MM-dd");

  const [thisExpenses, prevExpenses, thisTransfers, prevTransfers] =
    await Promise.all([
      getExpensesByDateRange(thisStart, thisEnd),
      getExpensesByDateRange(prevStart, prevEnd),
      getTransfersByDateRange(thisStart, thisEnd),
      getTransfersByDateRange(prevStart, prevEnd),
    ]);

  const thisTotal = thisExpenses.reduce((s, e) => s + e.amount, 0);
  const prevTotal = prevExpenses.reduce((s, e) => s + e.amount, 0);
  const thisIncome = thisTransfers.reduce((s, t) => s + t.amount, 0);
  const prevIncome = prevTransfers.reduce((s, t) => s + t.amount, 0);

  const changePercent =
    prevTotal > 0 ? ((thisTotal - prevTotal) / prevTotal) * 100 : 0;

  return {
    current: {
      month: format(currentDate, "MMMM yyyy", { locale: localeId }),
      expense: thisTotal,
      income: thisIncome,
      balance: thisIncome - thisTotal,
    },
    previous: {
      month: format(prevMonth, "MMMM yyyy", { locale: localeId }),
      expense: prevTotal,
      income: prevIncome,
      balance: prevIncome - prevTotal,
    },
    changePercent,
    isIncrease: thisTotal > prevTotal,
  };
}

export async function generateInsights(
  currentDate: Date,
  expenses: ExpenseWithCategory[],
  categories: Category[]
): Promise<SpendingInsight[]> {
  const insights: SpendingInsight[] = [];

  if (expenses.length === 0) return insights;

  const summaries = calculateCategorySummaries(expenses, categories);
  const totalSpending = expenses.reduce((s, e) => s + e.amount, 0);

  if (summaries.length > 0) {
    const top = summaries[0];
    insights.push({
      type: "highest_category",
      title: `${top.category.icon} ${top.category.name} Paling Banyak`,
      description: `Pengeluaran terbesar di kategori ${top.category.name} sebesar ${formatRupiah(top.total)} (${top.percentage.toFixed(0)}%)`,
      severity: "info",
      value: top.total,
    });
  }

  try {
    const comparison = await getMonthlyComparison(currentDate);
    if (comparison.previous.expense > 0) {
      const pct = Math.abs(comparison.changePercent).toFixed(0);
      insights.push({
        type: "spending_change",
        title: comparison.isIncrease ? "Pengeluaran Naik" : "Pengeluaran Turun",
        description: comparison.isIncrease
          ? `Pengeluaran naik ${pct}% dibanding ${comparison.previous.month}`
          : `Pengeluaran turun ${pct}% dari ${comparison.previous.month}. Bagus!`,
        severity: comparison.isIncrease ? "warning" : "success",
        value: comparison.changePercent,
      });
    }
  } catch {
    // Skip if comparison fails
  }

  try {
    const budgetStatuses = await getBudgetStatuses(currentDate);
    const overBudgets = budgetStatuses.filter((b) => b.isOver);
    if (overBudgets.length > 0) {
      const names = overBudgets.map((b) => b.budget.categories.name).join(", ");
      insights.push({
        type: "budget_warning",
        title: "Budget Terlewati",
        description: `Kamu sudah melebihi budget di: ${names}. Coba kurangi pengeluaran!`,
        severity: "danger",
      });
    }
    const nearBudgets = budgetStatuses.filter(
      (b) => !b.isOver && b.percentage >= 80
    );
    if (nearBudgets.length > 0) {
      const names = nearBudgets.map((b) => b.budget.categories.name).join(", ");
      insights.push({
        type: "budget_warning",
        title: "Hampir Mencapai Budget",
        description: `Budget ${names} sudah dipakai lebih dari 80%. Hati-hati!`,
        severity: "warning",
      });
    }
  } catch {
    // Skip if budget check fails
  }

  const start = startOfMonth(currentDate);
  const end =
    new Date() < endOfMonth(currentDate) ? new Date() : endOfMonth(currentDate);
  const dayCount = Math.max(differenceInDays(end, start), 1);
  const dailyAvg = totalSpending / dayCount;
  insights.push({
    type: "daily_average",
    title: "Rata-rata Harian",
    description: `Rata-rata pengeluaranmu ${formatRupiah(dailyAvg)} per hari pada periode ini`,
    severity: "info",
    value: dailyAvg,
  });

  return insights;
}

// ─── BALANCE ───────────────────────────────────────────────────
export async function getBalanceSummary(month: Date) {
  const start = format(startOfMonth(month), "yyyy-MM-dd");
  const end = format(endOfMonth(month), "yyyy-MM-dd");

  const [transfers, expenses] = await Promise.all([
    getTransfersByDateRange(start, end),
    getExpensesByDateRange(start, end),
  ]);

  const totalIncome = transfers.reduce((s, t) => s + t.amount, 0);
  const totalExpense = expenses.reduce((s, e) => s + e.amount, 0);

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
  };
}

export async function getAllTimeExpenseSum(): Promise<number> {
  if (isOnline()) {
    try {
      const { data, error } = await supabase.from("expenses").select("amount");
      if (!error && data) {
        return data.reduce((sum, e) => sum + e.amount, 0);
      }
    } catch {
      // Fall back to cache
    }
  }
  if (isIndexedDBAvailable()) {
    const cached = await idbGetAll<ExpenseWithCategory>("expenses").catch(
      () => []
    );
    return cached.reduce((sum, e) => sum + e.amount, 0);
  }
  return 0;
}

// ─── FORMATTERS ────────────────────────────────────────────────
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount * 1000));
}

export function formatRupiahShort(amount: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.round(amount * 1000));
}

/** Compact Rupiah axis label: 60 -> "60rb", 1200 -> "1,2jt". */
export function formatRupiahCompact(amountInThousands: number): string {
  const full = amountInThousands * 1000;
  const abs = Math.abs(full);
  const sign = full < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    return `${sign}${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1).replace(".", ",")}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

// ─── DEBTS (Hutang) ────────────────────────────────────────────
export async function getDebtPeople(): Promise<DebtPerson[]> {
  const { data, error } = await supabase
    .from("debt_people")
    .select("*")
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function addDebtPerson(name: string): Promise<DebtPerson> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from("debt_people")
    .insert({ name: name.trim(), user_id: user.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDebtPerson(personId: string): Promise<void> {
  const { error } = await supabase
    .from("debt_people")
    .delete()
    .eq("id", personId);
  if (error) throw error;
}

export async function getDebtsByPerson(personId: string): Promise<Debt[]> {
  const { data, error } = await supabase
    .from("debts")
    .select("*")
    .eq("person_id", personId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getDebtsSummary(): Promise<DebtWithPerson[]> {
  const { data, error } = await supabase
    .from("debts")
    .select("*, debt_people(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addDebt(debt: {
  person_id: string;
  description: string;
  amount: number;
}): Promise<Debt> {
  if (debt.amount <= 0) throw new Error("Amount must be positive");
  if (!debt.description.trim()) throw new Error("Description is required");

  const user = await requireUser();
  const { data, error } = await supabase
    .from("debts")
    .insert({
      person_id: debt.person_id,
      description: debt.description.trim(),
      amount: debt.amount,
      user_id: user.id,
      is_paid: false,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateDebtPaidStatus(
  debtId: string,
  isPaid: boolean
): Promise<Debt> {
  const { data, error } = await supabase
    .from("debts")
    .update({ is_paid: isPaid, updated_at: new Date().toISOString() })
    .eq("id", debtId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function payAllDebtsForPerson(personId: string): Promise<void> {
  const { error } = await supabase
    .from("debts")
    .update({ is_paid: true, updated_at: new Date().toISOString() })
    .eq("person_id", personId)
    .eq("is_paid", false);
  if (error) throw error;
}

export async function deleteDebt(debtId: string): Promise<void> {
  const { error } = await supabase.from("debts").delete().eq("id", debtId);
  if (error) throw error;
}

export async function updateDebt(
  debtId: string,
  updates: { description?: string; amount?: number }
): Promise<Debt> {
  if (updates.amount !== undefined && updates.amount <= 0)
    throw new Error("Amount must be positive");

  const clean: Record<string, unknown> = {};
  if (updates.description) clean.description = updates.description.trim();
  if (updates.amount !== undefined) clean.amount = updates.amount;
  clean.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("debts")
    .update(clean)
    .eq("id", debtId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ─── SPLIT BILLS (Synced CRUD) ─────────────────────────────────
export async function getSplitBills(): Promise<SplitBillRecord[]> {
  const { data, error } = await supabase
    .from("split_bills")
    .select("*")
    .order("bill_date", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...row,
    subtotal: Number(row.subtotal ?? 0),
    tax: Number(row.tax ?? 0),
    total: Number(row.total ?? 0),
    participants: Array.isArray(row.participants) ? row.participants : [],
    raw_results: Array.isArray(row.raw_results) ? row.raw_results : [],
  }));
}

export async function addSplitBill(bill: {
  id?: string;
  title: string;
  bill_date?: string;
  subtotal: number;
  tax: number;
  total: number;
  participants: SplitBillParticipant[];
  raw_results?: unknown[];
}): Promise<SplitBillRecord> {
  const user = await requireUser();
  const payload = {
    ...(bill.id ? { id: bill.id } : {}),
    user_id: user.id,
    title: bill.title.trim() || "Makan-Makan",
    bill_date: bill.bill_date ?? new Date().toISOString(),
    subtotal: bill.subtotal,
    tax: bill.tax,
    total: bill.total,
    participants: bill.participants,
    raw_results: bill.raw_results ?? [],
  };
  const { data, error } = await supabase
    .from("split_bills")
    .upsert(payload, { onConflict: "id" })
    .select()
    .single();
  if (error) throw error;
  return {
    ...data,
    subtotal: Number(data.subtotal ?? 0),
    tax: Number(data.tax ?? 0),
    total: Number(data.total ?? 0),
    participants: Array.isArray(data.participants) ? data.participants : [],
    raw_results: Array.isArray(data.raw_results) ? data.raw_results : [],
  };
}

export async function updateSplitBill(
  id: string,
  updates: {
    title?: string;
    bill_date?: string;
    subtotal?: number;
    tax?: number;
    total?: number;
    participants?: SplitBillParticipant[];
    raw_results?: unknown[];
  }
): Promise<SplitBillRecord> {
  const clean: Record<string, unknown> = { ...updates };
  if (typeof clean.title === "string") {
    clean.title = clean.title.trim() || "Makan-Makan";
  }
  const { data, error } = await supabase
    .from("split_bills")
    .update(clean)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return {
    ...data,
    subtotal: Number(data.subtotal ?? 0),
    tax: Number(data.tax ?? 0),
    total: Number(data.total ?? 0),
    participants: Array.isArray(data.participants) ? data.participants : [],
    raw_results: Array.isArray(data.raw_results) ? data.raw_results : [],
  };
}

export async function deleteSplitBill(id: string): Promise<void> {
  const { error } = await supabase.from("split_bills").delete().eq("id", id);
  if (error) throw error;
}

// ─── WIDGET TOKENS ─────────────────────────────────────────────
function createSecureTokenHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function getWidgetToken(): Promise<WidgetToken | null> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from("widget_tokens")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function generateOrResetWidgetToken(): Promise<WidgetToken> {
  const user = await requireUser();
  const token = createSecureTokenHex(32);
  const { data, error } = await supabase
    .from("widget_tokens")
    .upsert(
      {
        user_id: user.id,
        token,
        enabled: true,
      },
      { onConflict: "user_id" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function setWidgetTokenEnabled(
  enabled: boolean
): Promise<WidgetToken> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from("widget_tokens")
    .update({ enabled })
    .eq("user_id", user.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}
