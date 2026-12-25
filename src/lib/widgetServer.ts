import { createClient } from "@supabase/supabase-js";
import { resolveCategoryColor } from "@/lib/chartColors";
import type { WidgetSummaryResponse } from "@/lib/types";

interface RpcRawCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  count: number;
  percentage: number;
}

interface RpcRawExpense {
  id: string;
  description: string;
  amount: number;
  category_name: string;
  category_icon: string;
  category_color: string;
}

interface RpcRawSummary {
  date: string;
  is_weekend: boolean;
  expense_today: number;
  limit_today: number | null;
  saving_today: number | null;
  is_override: boolean;
  total_transactions: number;
  categories: RpcRawCategory[];
  recent_expenses: RpcRawExpense[];
}

export function formatRpThousands(amountInThousands: number): string {
  const full = Math.round(amountInThousands * 1000);
  const abs = Math.abs(full);
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  return `${full < 0 ? "-" : ""}Rp ${formatted}`;
}

export function formatRpSigned(amountInThousands: number): string {
  const full = Math.round(amountInThousands * 1000);
  const abs = Math.abs(full);
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  if (full > 0) return `+Rp ${formatted}`;
  if (full < 0) return `-Rp ${formatted}`;
  return "Rp 0";
}

export function resolveSafeTimeZone(tzParam: string | null): string {
  const fallback = "Asia/Jakarta";
  if (!tzParam) return fallback;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tzParam }).format(new Date());
    return tzParam;
  } catch {
    return fallback;
  }
}

export function getTodayInTimeZone(timeZone: string): {
  isoDate: string;
  dateLabel: string;
  timeLabel: string;
} {
  const now = new Date();
  const isoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(now);

  const timeLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  return { isoDate, dateLabel, timeLabel };
}

export function extractWidgetToken(request: Request): string | null {
  const url = new URL(request.url);
  const queryToken = url.searchParams.get("token")?.trim();
  if (queryToken) return queryToken;
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  return null;
}

export async function fetchWidgetSummary(
  token: string,
  timeZone: string
): Promise<WidgetSummaryResponse | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase environment variables are missing");
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { isoDate, dateLabel, timeLabel } = getTodayInTimeZone(timeZone);

  const { data, error } = await supabase.rpc("get_widget_summary", {
    p_token: token,
    p_date: isoDate,
  });

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const raw = data as RpcRawSummary;
  const categories = (raw.categories ?? []).map((c, idx) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    color: resolveCategoryColor(c.color, idx),
    total: Number(c.total ?? 0),
    totalText: formatRpThousands(Number(c.total ?? 0)),
    count: Number(c.count ?? 0),
    percentage: Number(c.percentage ?? 0),
  }));

  const recentExpenses = (raw.recent_expenses ?? []).map((e, idx) => ({
    id: e.id,
    description: e.description,
    amount: Number(e.amount ?? 0),
    amountText: `-${formatRpThousands(Number(e.amount ?? 0))}`,
    categoryName: e.category_name,
    categoryIcon: e.category_icon,
    categoryColor: resolveCategoryColor(e.category_color, idx),
  }));

  const expenseToday = Number(raw.expense_today ?? 0);
  const limitToday =
    raw.limit_today !== null && raw.limit_today !== undefined
      ? Number(raw.limit_today)
      : null;
  const savingToday =
    raw.saving_today !== null && raw.saving_today !== undefined
      ? Number(raw.saving_today)
      : null;

  return {
    date: raw.date ?? isoDate,
    dateLabel,
    updatedAt: timeLabel,
    isWeekend: Boolean(raw.is_weekend),
    sessionLabel: raw.is_weekend ? "Weekend" : "Hari Kerja",
    expenseToday,
    expenseTodayText: formatRpThousands(expenseToday),
    limitToday,
    limitTodayText:
      limitToday !== null ? formatRpThousands(limitToday) : "Belum diatur",
    savingToday,
    savingTodayText:
      savingToday !== null ? formatRpSigned(savingToday) : "Belum diatur",
    savingIsNegative: savingToday !== null && savingToday < 0,
    isOverride: Boolean(raw.is_override),
    totalTransactions: Number(raw.total_transactions ?? 0),
    categories,
    recentExpenses,
  };
}
