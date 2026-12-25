import { addDays, format, parseISO } from "date-fns";
import type {
  DailyLimitOverride,
  DailyLimitSetting,
  DailySavingEntry,
  Expense,
} from "@/lib/types";

/** Format local Date as yyyy-MM-dd (device local timezone, e.g. Asia/Jakarta). */
export function toLocalDateString(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

/** Saturday (6) or Sunday (0) in local calendar date. */
export function isWeekendDate(dateStr: string): boolean {
  const day = parseISO(dateStr).getDay();
  return day === 0 || day === 6;
}

/** Returns settings sorted ascending by effective_from. */
export function sortSettingsAsc(
  settings: DailyLimitSetting[]
): DailyLimitSetting[] {
  return [...settings].sort((a, b) =>
    a.effective_from.localeCompare(b.effective_from)
  );
}

/** Latest default setting whose effective_from <= dateStr (non-retroactive). */
export function getEffectiveSettingForDate(
  dateStr: string,
  settingsAsc: DailyLimitSetting[]
): DailyLimitSetting | null {
  let effective: DailyLimitSetting | null = null;
  for (const s of settingsAsc) {
    if (s.effective_from <= dateStr) {
      effective = s;
    } else {
      break;
    }
  }
  return effective;
}

/** Default daily limit (in ribu Rp) for a date, or null if no setting was active yet. */
export function getDefaultLimitForDate(
  dateStr: string,
  settingsAsc: DailyLimitSetting[]
): number | null {
  const setting = getEffectiveSettingForDate(dateStr, settingsAsc);
  if (!setting) return null;
  return isWeekendDate(dateStr)
    ? setting.weekend_amount
    : setting.weekday_amount;
}

/** Current latest setting (most recent effective_from). */
export function getLatestSetting(
  settings: DailyLimitSetting[]
): DailyLimitSetting | null {
  if (settings.length === 0) return null;
  const sorted = sortSettingsAsc(settings);
  return sorted[sorted.length - 1];
}

/** Effective limit for a specific date (override wins over default). */
export function resolveLimitForDate(
  dateStr: string,
  settings: DailyLimitSetting[],
  overrides: DailyLimitOverride[]
): { limit: number | null; isOverride: boolean; confirmed: boolean } {
  const override = overrides.find((o) => o.limit_date === dateStr);
  if (override) {
    return {
      limit: override.amount,
      isOverride: true,
      confirmed: override.confirmed,
    };
  }
  const settingsAsc = sortSettingsAsc(settings);
  const defaultLimit = getDefaultLimitForDate(dateStr, settingsAsc);
  return {
    limit: defaultLimit,
    isOverride: false,
    confirmed: false,
  };
}

export interface SavingBreakdownResult {
  entries: DailySavingEntry[];
  totalSaving: number;
  totalLimit: number;
  totalSpent: number;
  hasSettings: boolean;
}

/**
 * Compute per-day saving breakdown for [startDate, endDate], clamped to:
 * - max end: todayStr (future days are never counted)
 * - min start: earliest effective_from (or earliest override if before settings)
 * Days with 0 spending get full saving (= limit).
 */
export function computeDailySavingBreakdown({
  startDate,
  endDate,
  todayStr = toLocalDateString(),
  settings,
  overrides,
  expenses,
}: {
  startDate: string;
  endDate: string;
  todayStr?: string;
  settings: DailyLimitSetting[];
  overrides: DailyLimitOverride[];
  expenses: Pick<Expense, "expense_date" | "amount">[];
}): SavingBreakdownResult {
  const settingsAsc = sortSettingsAsc(settings);
  const hasSettings = settingsAsc.length > 0 || overrides.length > 0;
  if (!hasSettings) {
    return {
      entries: [],
      totalSaving: 0,
      totalLimit: 0,
      totalSpent: 0,
      hasSettings: false,
    };
  }

  const effectiveEnd = endDate < todayStr ? endDate : todayStr;
  if (effectiveEnd < startDate) {
    return {
      entries: [],
      totalSaving: 0,
      totalLimit: 0,
      totalSpent: 0,
      hasSettings: true,
    };
  }

  const overrideMap = new Map<string, DailyLimitOverride>();
  for (const o of overrides) {
    overrideMap.set(o.limit_date, o);
  }

  const spentByDate = new Map<string, number>();
  for (const e of expenses) {
    spentByDate.set(e.expense_date, (spentByDate.get(e.expense_date) ?? 0) + e.amount);
  }

  // Earliest date where any limit rule exists
  let earliestRuleDate: string | null =
    settingsAsc.length > 0 ? settingsAsc[0].effective_from : null;
  for (const o of overrides) {
    if (!earliestRuleDate || o.limit_date < earliestRuleDate) {
      earliestRuleDate = o.limit_date;
    }
  }

  const effectiveStart =
    earliestRuleDate && earliestRuleDate > startDate
      ? earliestRuleDate
      : startDate;

  if (effectiveStart > effectiveEnd) {
    return {
      entries: [],
      totalSaving: 0,
      totalLimit: 0,
      totalSpent: 0,
      hasSettings: true,
    };
  }

  const entries: DailySavingEntry[] = [];
  let cursor = parseISO(effectiveStart);
  const endObj = parseISO(effectiveEnd);
  let totalSaving = 0;
  let totalLimit = 0;
  let totalSpent = 0;

  while (cursor <= endObj) {
    const dateStr = format(cursor, "yyyy-MM-dd");
    const override = overrideMap.get(dateStr);
    const limit = override
      ? override.amount
      : getDefaultLimitForDate(dateStr, settingsAsc);

    if (limit !== null) {
      const spent = spentByDate.get(dateStr) ?? 0;
      const saving = limit - spent;
      entries.push({
        date: dateStr,
        isWeekend: isWeekendDate(dateStr),
        limit,
        spent,
        saving,
        isOverride: !!override,
        confirmed: override?.confirmed ?? false,
      });
      totalSaving += saving;
      totalLimit += limit;
      totalSpent += spent;
    }

    cursor = addDays(cursor, 1);
  }

  // Newest first for display
  entries.reverse();

  return {
    entries,
    totalSaving,
    totalLimit,
    totalSpent,
    hasSettings: true,
  };
}

