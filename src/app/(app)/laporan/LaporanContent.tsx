"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { startOfMonth, endOfMonth, format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  FileDown,
  Eye,
  EyeOff,
  PiggyBank,
  ArrowUpRight,
  TrendingDown,
  ChevronRight,
} from "lucide-react";

import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PeriodSelector } from "@/components/dashboard/PeriodSelector";
import { SpendingDonutChart } from "@/components/dashboard/SpendingDonutChart";
import { CategoryBarChart } from "@/components/dashboard/CategoryBarChart";
import { CategoryList } from "@/components/dashboard/CategoryList";
import { TransactionList } from "@/components/dashboard/TransactionList";
import { BudgetProgress } from "@/components/dashboard/BudgetProgress";
import { InsightsPanel } from "@/components/dashboard/InsightsPanel";
import { CategoryExpensesModal } from "@/components/dashboard/CategoryExpensesModal";
import { EditExpenseModal } from "@/components/dashboard/EditExpenseModal";
import { SavingBreakdownSheet } from "@/components/limits/SavingBreakdownSheet";
import { EditDailyLimitModal } from "@/components/limits/EditDailyLimitModal";
import { SyncIndicator } from "@/components/offline/SyncIndicator";
import {
  DashboardChartSkeleton,
  DashboardTransactionSkeleton,
} from "@/components/ui/Skeleton";

import {
  getCategories,
  getTransfersByDateRange,
  getTransfers,
  getExpensesByDateRange,
  getDailyLimitSettings,
  getDailyLimitsByDateRange,
  saveDailyLimitOverride,
  calculateCategorySummaries,
  deleteExpense,
  updateExpense,
  generateInsights,
  getBudgetStatuses,
  formatRupiah,
} from "@/lib/queries";
import { computeDailySavingBreakdown, toLocalDateString } from "@/lib/limits";
import { generateExpenseReport } from "@/lib/pdf";
import { useHideTotal } from "@/hooks/useHideTotal";
import { createClient } from "@/lib/supabase/client";

import type {
  Category,
  Transfer,
  ExpenseWithCategory,
  CategorySummary,
  PeriodType,
  SpendingInsight,
  BudgetStatus,
  DailyLimitSetting,
  DailyLimitOverride,
  DailySavingEntry,
} from "@/lib/types";

export function LaporanContent() {
  const [periodType, setPeriodType] = useState<PeriodType>("month");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [customStart, setCustomStart] = useState(() =>
    format(startOfMonth(new Date()), "yyyy-MM-dd")
  );
  const [customEnd, setCustomEnd] = useState(() =>
    format(endOfMonth(new Date()), "yyyy-MM-dd")
  );

  const [categories, setCategories] = useState<Category[]>([]);
  const [allTransfers, setAllTransfers] = useState<Transfer[]>([]);
  const [periodTransfers, setPeriodTransfers] = useState<Transfer[]>([]);
  const [expenses, setExpenses] = useState<ExpenseWithCategory[]>([]);
  const [summaries, setSummaries] = useState<CategorySummary[]>([]);
  const [limitSettings, setLimitSettings] = useState<DailyLimitSetting[]>([]);
  const [periodOverrides, setPeriodOverrides] = useState<DailyLimitOverride[]>(
    []
  );
  const [insights, setInsights] = useState<SpendingInsight[]>([]);
  const [budgetStatuses, setBudgetStatuses] = useState<BudgetStatus[]>([]);
  const [userName, setUserName] = useState("");
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number | null>(
    null
  );

  const [loading, setLoading] = useState(true);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [categoryDetailSummary, setCategoryDetailSummary] =
    useState<CategorySummary | null>(null);
  const [editingExpense, setEditingExpense] =
    useState<ExpenseWithCategory | null>(null);
  const [showSavingSheet, setShowSavingSheet] = useState(false);
  const [editingLimitEntry, setEditingLimitEntry] =
    useState<DailySavingEntry | null>(null);

  const { hidden, toggle } = useHideTotal();
  const confirm = useConfirm();
  const toast = useToast();

  useEffect(() => {
    const supabase = createClient();
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        const u = session?.user;
        if (u) {
          setUserName(u.user_metadata?.full_name ?? u.email ?? "");
        }
      })
      .catch(() => { });
  }, []);

  const dateRange = useMemo(() => {
    if (periodType === "custom") {
      return { start: customStart, end: customEnd };
    }
    return {
      start: format(startOfMonth(currentDate), "yyyy-MM-dd"),
      end: format(endOfMonth(currentDate), "yyyy-MM-dd"),
    };
  }, [periodType, currentDate, customStart, customEnd]);

  const insightReferenceDate = useMemo(
    () => (periodType === "custom" ? parseISO(customEnd) : currentDate),
    [periodType, customEnd, currentDate]
  );

  const periodLabel = useMemo(() => {
    if (periodType === "month") {
      return format(currentDate, "MMMM yyyy", { locale: localeId });
    }
    return `${format(parseISO(customStart), "d MMM yyyy", { locale: localeId })} – ${format(parseISO(customEnd), "d MMM yyyy", { locale: localeId })}`;
  }, [periodType, currentDate, customStart, customEnd]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setActiveCategoryIndex(null);
    try {
      const [cats, allTrans, pTrans, exps, settings, overrides] =
        await Promise.all([
          getCategories(),
          getTransfers(),
          getTransfersByDateRange(dateRange.start, dateRange.end),
          getExpensesByDateRange(dateRange.start, dateRange.end),
          getDailyLimitSettings(),
          getDailyLimitsByDateRange(dateRange.start, dateRange.end),
        ]);

      setCategories(cats);
      setAllTransfers(allTrans);
      setPeriodTransfers(pTrans);
      setExpenses(exps);
      setSummaries(calculateCategorySummaries(exps, cats));
      setLimitSettings(settings);
      setPeriodOverrides(overrides);

      setInsightsLoading(true);
      Promise.all([
        generateInsights(insightReferenceDate, exps, cats),
        getBudgetStatuses(insightReferenceDate),
      ])
        .then(([ins, budgets]) => {
          setInsights(ins);
          setBudgetStatuses(budgets);
        })
        .catch(() => { })
        .finally(() => setInsightsLoading(false));
    } catch (err) {
      console.error("Error fetching laporan data:", err);
    } finally {
      setLoading(false);
    }
  }, [dateRange.start, dateRange.end, insightReferenceDate]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    const onSynced = () => {
      void fetchData();
    };
    window.addEventListener("moneylog:synced", onSynced);
    return () => window.removeEventListener("moneylog:synced", onSynced);
  }, [fetchData]);

  const totalSpending = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalIncome = periodTransfers.reduce((sum, t) => sum + t.amount, 0);

  const savingBreakdown = useMemo(
    () =>
      computeDailySavingBreakdown({
        startDate: dateRange.start,
        endDate: dateRange.end,
        todayStr: toLocalDateString(),
        settings: limitSettings,
        overrides: periodOverrides,
        expenses,
      }),
    [dateRange.start, dateRange.end, limitSettings, periodOverrides, expenses]
  );

  const maxCategoryTotal =
    summaries.length > 0 ? Math.max(...summaries.map((s) => s.total)) : 0;

  const categoryDetailExpenses = useMemo(() => {
    if (!categoryDetailSummary) return [];
    return expenses.filter(
      (e) => e.category_id === categoryDetailSummary.category.id
    );
  }, [expenses, categoryDetailSummary]);

  const handleUpdateExpense = async (
    id: string,
    data: {
      description?: string;
      amount?: number;
      expense_date?: string;
      category_id?: string;
      transfer_id?: string | null;
    }
  ) => {
    await updateExpense(id, data);
    toast.success("Pengeluaran diperbarui.");
    await fetchData();
  };

  const handleDeleteExpense = async (id: string) => {
    const ok = await confirm({
      title: "Hapus pengeluaran ini?",
      description: "Transaksi yang dihapus tidak dapat dikembalikan.",
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    await deleteExpense(id);
    toast.success("Pengeluaran dihapus.");
    await fetchData();
  };

  const handleSavePastLimit = async (dateStr: string, amount: number) => {
    await saveDailyLimitOverride({
      limit_date: dateStr,
      amount,
      confirmed: true,
    });
    toast.success("Batas tanggal tersebut diperbarui.");
    await fetchData();
  };

  const handleExportPDF = () => {
    generateExpenseReport({
      expenses,
      summaries,
      totalSpending,
      periodLabel,
      userName: userName || "Pengguna",
    });
    toast.success("Laporan PDF berhasil diunduh.");
  };

  const savingNegative = savingBreakdown.totalSaving < 0;

  return (
    <>
      {/* Header */}
      <header className="bg-surface/95 backdrop-blur-sm border-b border-border sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 md:px-6 py-3.5 md:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold text-foreground tracking-[-0.01em] truncate">
              Laporan
            </h1>
            <p className="text-xs text-muted capitalize truncate">
              {periodLabel}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SyncIndicator />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportPDF}
              disabled={expenses.length === 0}
            >
              <FileDown size={15} />
              <span className="hidden sm:inline">Export PDF</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 md:px-6 py-4 sm:py-5 space-y-4">
        {/* Period Selector */}
        <Card>
          <PeriodSelector
            periodType={periodType}
            onPeriodTypeChange={setPeriodType}
            currentDate={currentDate}
            onDateChange={setCurrentDate}
            customStart={customStart}
            customEnd={customEnd}
            onCustomRangeChange={(s, e) => {
              setCustomStart(s);
              setCustomEnd(e);
            }}
          />
        </Card>

        {/* Summary: Hero Total Pengeluaran + Saving + Uang Masuk */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-hero-bg text-hero-fg border border-white/10 p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/20 text-red-300 shrink-0">
                  <TrendingDown size={15} />
                </span>
                <span className="text-xs font-medium text-hero-muted truncate">
                  Total Pengeluaran Periode
                </span>
              </div>
              <button
                type="button"
                onClick={toggle}
                aria-pressed={hidden}
                aria-label={
                  hidden
                    ? "Tampilkan nominal pengeluaran"
                    : "Sembunyikan nominal pengeluaran"
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/8 text-hero-muted hover:text-hero-fg hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              >
                {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <div className="mt-3.5">
              <p className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] tabular-nums truncate">
                {hidden ? "Rp ••••••" : formatRupiah(totalSpending)}
              </p>
              <p className="text-xs text-hero-muted mt-1 capitalize truncate">
                {periodLabel} · {expenses.length} transaksi
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Total Saving (tappable -> breakdown sheet) */}
            <button
              type="button"
              onClick={() => setShowSavingSheet(true)}
              className="bg-surface rounded-2xl p-3.5 sm:p-4 border border-border hover:border-border-strong text-left flex flex-col justify-between min-h-[90px] transition-colors cursor-pointer min-w-0 group"
            >
              <div className="flex items-center justify-between mb-1.5 gap-1 w-full">
                <span className="text-xs font-medium text-muted truncate">
                  Total Saving
                </span>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-lg shrink-0 ${!savingBreakdown.hasSettings
                      ? "bg-surface-subtle text-muted"
                      : savingNegative
                        ? "bg-danger-soft text-danger"
                        : "bg-success-soft text-success"
                    }`}
                >
                  <PiggyBank size={13} />
                </span>
              </div>

              {savingBreakdown.hasSettings ? (
                <div className="w-full min-w-0">
                  <p
                    className={`text-base sm:text-lg font-bold truncate tabular-nums ${savingNegative ? "text-danger" : "text-success"
                      }`}
                  >
                    {savingBreakdown.totalSaving > 0 ? "+" : ""}
                    {formatRupiah(savingBreakdown.totalSaving)}
                  </p>
                  <p className="text-[10px] text-muted mt-0.5 flex items-center gap-0.5">
                    <span className="truncate">
                      Rincian {savingBreakdown.entries.length} hari
                    </span>
                    <ChevronRight size={11} className="shrink-0" />
                  </p>
                </div>
              ) : (
                <Link
                  href="/profil?tab=personalisasi"
                  onClick={(e) => e.stopPropagation()}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Atur batas di Profil →
                </Link>
              )}
            </button>

            {/* Uang Masuk Periode */}
            <div className="bg-surface rounded-2xl p-3.5 sm:p-4 border border-border flex flex-col justify-between min-h-[90px] min-w-0">
              <div className="flex items-center justify-between mb-1.5 gap-1">
                <span className="text-xs font-medium text-muted truncate">
                  Uang Masuk
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
                  <ArrowUpRight size={13} />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-bold text-foreground truncate tabular-nums">
                  {formatRupiah(totalIncome)}
                </p>
                <p className="text-[10px] text-muted mt-0.5 truncate">
                  {periodTransfers.length} pemasukan
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bar Chart — full width for clarity */}
        <Card>
          <CardHeader>
            <CardTitle>Pengeluaran per Kategori (Grafik Batang)</CardTitle>
            <span className="text-xs text-muted">Rp</span>
          </CardHeader>
          {loading ? (
            <div className="skeleton h-[240px] w-full" />
          ) : (
            <CategoryBarChart
              summaries={summaries}
              onCategoryClick={setCategoryDetailSummary}
            />
          )}
        </Card>

        {/* Two-column: Donut + Categories + Anggaran/Insight | Riwayat */}
        <div className="grid md:grid-cols-2 gap-4 min-w-0">
          <div className="space-y-4 min-w-0">
            <Card>
              <CardHeader>
                <CardTitle>Proporsi Kategori</CardTitle>
              </CardHeader>
              {loading ? (
                <DashboardChartSkeleton />
              ) : (
                <>
                  <SpendingDonutChart
                    summaries={summaries}
                    totalSpending={totalSpending}
                    activeIndex={activeCategoryIndex}
                    onActiveIndexChange={setActiveCategoryIndex}
                    onViewDetails={setCategoryDetailSummary}
                  />
                  {summaries.length > 0 && (
                    <p className="text-[11px] text-muted mt-3 mb-2 px-0.5">
                      Ketuk kategori untuk melihat daftar transaksinya.
                    </p>
                  )}
                  <div className="mt-1">
                    <CategoryList
                      summaries={summaries}
                      maxTotal={maxCategoryTotal}
                      activeIndex={activeCategoryIndex}
                      onActiveIndexChange={setActiveCategoryIndex}
                      onCategoryClick={setCategoryDetailSummary}
                    />
                  </div>
                </>
              )}
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Anggaran</CardTitle>
              </CardHeader>
              <BudgetProgress statuses={budgetStatuses} />
            </Card>

            <InsightsPanel insights={insights} loading={insightsLoading} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Riwayat Pengeluaran</CardTitle>
              <span className="text-xs text-muted tabular-nums">
                {expenses.length} transaksi
              </span>
            </CardHeader>
            <div className="max-h-[680px] overflow-y-auto overflow-x-hidden px-0.5">
              {loading ? (
                <DashboardTransactionSkeleton />
              ) : (
                <TransactionList
                  expenses={expenses}
                  onDelete={handleDeleteExpense}
                  onEdit={setEditingExpense}
                />
              )}
            </div>
          </Card>
        </div>
      </div>

      <SavingBreakdownSheet
        isOpen={showSavingSheet}
        onClose={() => setShowSavingSheet(false)}
        periodLabel={periodLabel}
        entries={savingBreakdown.entries}
        totalSaving={savingBreakdown.totalSaving}
        onEditDateLimit={(entry) => setEditingLimitEntry(entry)}
      />

      <EditDailyLimitModal
        isOpen={!!editingLimitEntry}
        onClose={() => setEditingLimitEntry(null)}
        dateStr={editingLimitEntry?.date ?? ""}
        currentAmount={editingLimitEntry?.limit ?? null}
        onSave={handleSavePastLimit}
      />

      <CategoryExpensesModal
        isOpen={!!categoryDetailSummary}
        onClose={() => setCategoryDetailSummary(null)}
        categoryName={categoryDetailSummary?.category.name ?? ""}
        categoryIcon={categoryDetailSummary?.category.icon ?? "📦"}
        total={categoryDetailSummary?.total ?? 0}
        count={categoryDetailSummary?.count ?? 0}
        expenses={categoryDetailExpenses}
        onDelete={handleDeleteExpense}
        onEdit={(expense) => setEditingExpense(expense)}
      />

      <EditExpenseModal
        isOpen={!!editingExpense}
        onClose={() => setEditingExpense(null)}
        expense={editingExpense}
        categories={categories}
        transfers={allTransfers}
        onSubmit={handleUpdateExpense}
      />
    </>
  );
}

