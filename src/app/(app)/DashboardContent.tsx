"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Plus, Wallet, BarChart3 } from "lucide-react";

import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { SpendingDonutChart } from "@/components/dashboard/SpendingDonutChart";
import { CategoryList } from "@/components/dashboard/CategoryList";
import { TransactionList } from "@/components/dashboard/TransactionList";
import { SummaryCards } from "@/components/dashboard/SummaryCards";
import { AddExpenseModal } from "@/components/dashboard/AddExpenseModal";
import { AddTransferModal } from "@/components/dashboard/AddTransferModal";
import { EditExpenseModal } from "@/components/dashboard/EditExpenseModal";
import { QuickAddSheet } from "@/components/dashboard/QuickAddSheet";
import { CategoryExpensesModal } from "@/components/dashboard/CategoryExpensesModal";
import { DailyLimitPrompt } from "@/components/limits/DailyLimitPrompt";
import { EditDailyLimitModal } from "@/components/limits/EditDailyLimitModal";
import { SyncIndicator } from "@/components/offline/SyncIndicator";
import {
  DashboardChartSkeleton,
  DashboardTransactionSkeleton,
} from "@/components/ui/Skeleton";

import {
  getCategories,
  getTransfers,
  getExpensesByDateRange,
  getDailyLimitSettings,
  getDailyLimitsByDateRange,
  saveDailyLimitOverride,
  calculateCategorySummaries,
  addExpense,
  addTransfer,
  deleteExpense,
  updateExpense,
} from "@/lib/queries";
import {
  getDefaultLimitForDate,
  isWeekendDate,
  resolveLimitForDate,
  sortSettingsAsc,
  toLocalDateString,
} from "@/lib/limits";
import { createClient } from "@/lib/supabase/client";

import type {
  Category,
  Transfer,
  ExpenseWithCategory,
  CategorySummary,
  DailyLimitSetting,
  DailyLimitOverride,
} from "@/lib/types";

export function DashboardContent() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [todayExpenses, setTodayExpenses] = useState<ExpenseWithCategory[]>([]);
  const [summaries, setSummaries] = useState<CategorySummary[]>([]);
  const [limitSettings, setLimitSettings] = useState<DailyLimitSetting[]>([]);
  const [todayOverrides, setTodayOverrides] = useState<DailyLimitOverride[]>([]);
  const [userName, setUserName] = useState("");
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number | null>(
    null
  );

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddTransfer, setShowAddTransfer] = useState(false);
  const [showEditLimit, setShowEditLimit] = useState(false);
  const [showDailyPrompt, setShowDailyPrompt] = useState(false);
  const [editingExpense, setEditingExpense] =
    useState<ExpenseWithCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryDetailSummary, setCategoryDetailSummary] =
    useState<CategorySummary | null>(null);

  const confirm = useConfirm();
  const toast = useToast();

  const todayStr = useMemo(() => toLocalDateString(new Date()), []);
  const todayLabel = useMemo(
    () => format(new Date(), "EEEE, d MMMM yyyy", { locale: localeId }),
    []
  );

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

  useEffect(() => {
    const onOpenExpense = () => setShowAddExpense(true);
    const onOpenTransfer = () => setShowAddTransfer(true);
    const onOpenQuickAdd = () => setShowQuickAdd(true);
    window.addEventListener("moneylog:open-expense", onOpenExpense);
    window.addEventListener("moneylog:open-transfer", onOpenTransfer);
    window.addEventListener("moneylog:open-quick-add", onOpenQuickAdd);
    return () => {
      window.removeEventListener("moneylog:open-expense", onOpenExpense);
      window.removeEventListener("moneylog:open-transfer", onOpenTransfer);
      window.removeEventListener("moneylog:open-quick-add", onOpenQuickAdd);
    };
  }, []);

  const fetchData = useCallback(async () => {
    setActiveCategoryIndex(null);
    try {
      const [cats, trans, exps, settings, overrides] = await Promise.all([
        getCategories(),
        getTransfers(),
        getExpensesByDateRange(todayStr, todayStr),
        getDailyLimitSettings(),
        getDailyLimitsByDateRange(todayStr, todayStr),
      ]);
      setCategories(cats);
      setTransfers(trans);
      setTodayExpenses(exps);
      setSummaries(calculateCategorySummaries(exps, cats));
      setLimitSettings(settings);
      setTodayOverrides(overrides);

      // Show daily confirmation popup once per day if default exists & today not confirmed
      const defaultLimit = getDefaultLimitForDate(
        todayStr,
        sortSettingsAsc(settings)
      );
      const hasTodayOverride = overrides.some((o) => o.limit_date === todayStr);
      const promptKey = `moneylog:limit-prompt:${todayStr}`;
      let alreadyDismissed = false;
      try {
        alreadyDismissed = localStorage.getItem(promptKey) === "1";
      } catch {
        alreadyDismissed = false;
      }

      if (defaultLimit !== null && !hasTodayOverride && !alreadyDismissed) {
        setShowDailyPrompt(true);
      }
    } catch (err) {
      console.error("Error fetching today dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }, [todayStr]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // Silent refresh after offline outbox completes syncing
  useEffect(() => {
    const onSynced = () => {
      void fetchData();
    };
    window.addEventListener("moneylog:synced", onSynced);
    return () => window.removeEventListener("moneylog:synced", onSynced);
  }, [fetchData]);

  const handleAddExpense = async (data: {
    description: string;
    amount: number;
    expense_date: string;
    category_id: string;
    transfer_id: string | null;
  }) => {
    await addExpense(data);
    toast.success("Pengeluaran dicatat.");
    await fetchData();
  };

  const handleAddTransfer = async (data: {
    amount: number;
    transfer_date: string;
    notes?: string;
  }) => {
    await addTransfer(data);
    toast.success("Uang masuk dicatat.");
    await fetchData();
  };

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

  const handleConfirmDailyLimit = async (amount: number) => {
    await saveDailyLimitOverride({
      limit_date: todayStr,
      amount,
      confirmed: true,
    });
    try {
      localStorage.setItem(`moneylog:limit-prompt:${todayStr}`, "1");
    } catch {
      // ignore
    }
    setShowDailyPrompt(false);
    toast.success("Batas pengeluaran hari ini dikonfirmasi.");
    await fetchData();
  };

  const handleDismissDailyPrompt = () => {
    try {
      localStorage.setItem(`moneylog:limit-prompt:${todayStr}`, "1");
    } catch {
      // ignore
    }
    setShowDailyPrompt(false);
  };

  const handleSaveEditedLimit = async (dateStr: string, amount: number) => {
    await saveDailyLimitOverride({
      limit_date: dateStr,
      amount,
      confirmed: true,
    });
    try {
      localStorage.setItem(`moneylog:limit-prompt:${dateStr}`, "1");
    } catch {
      // ignore
    }
    toast.success("Batas hari ini diperbarui.");
    await fetchData();
  };

  const expenseToday = todayExpenses.reduce((sum, e) => sum + e.amount, 0);
  const { limit: todayLimit, isOverride: isTodayOverride } = useMemo(
    () => resolveLimitForDate(todayStr, limitSettings, todayOverrides),
    [todayStr, limitSettings, todayOverrides]
  );

  const defaultTodayAmount = useMemo(
    () =>
      getDefaultLimitForDate(todayStr, sortSettingsAsc(limitSettings)) ?? 0,
    [todayStr, limitSettings]
  );

  const maxCategoryTotal =
    summaries.length > 0 ? Math.max(...summaries.map((s) => s.total)) : 0;

  const categoryDetailExpenses = useMemo(() => {
    if (!categoryDetailSummary) return [];
    return todayExpenses.filter(
      (e) => e.category_id === categoryDetailSummary.category.id
    );
  }, [todayExpenses, categoryDetailSummary]);

  return (
    <>
      {/* Mobile Header */}
      <header className="md:hidden bg-surface/95 backdrop-blur-sm border-b border-border sticky top-0 z-40">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-primary text-primary-foreground rounded-xl flex items-center justify-center shrink-0">
              <Wallet size={16} />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-foreground leading-tight tracking-[-0.01em] truncate">
                MoneyLog
              </h1>
              {userName && (
                <p className="text-[11px] text-muted leading-tight truncate">
                  Halo, {userName.split(" ")[0]}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SyncIndicator />
            <Link
              href="/laporan"
              className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-subtle transition-colors"
              aria-label="Buka Laporan"
              title="Laporan Bulanan & Rentang"
            >
              <BarChart3 size={18} />
            </Link>
          </div>
        </div>
      </header>

      {/* Desktop Header */}
      <header className="hidden md:block bg-surface/95 backdrop-blur-sm border-b border-border sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-foreground tracking-[-0.01em]">
              Beranda · Hari Ini
            </h1>
            <p className="text-xs text-muted capitalize mt-0.5">
              {todayLabel}
              {userName ? ` · ${userName}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <SyncIndicator />
            <Button size="sm" onClick={() => setShowQuickAdd(true)}>
              <Plus size={15} />
              Tambah
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 md:px-6 py-4 sm:py-5 space-y-4">
        <SummaryCards
          expenseToday={expenseToday}
          dailyLimit={todayLimit}
          isOverride={isTodayOverride}
          isWeekend={isWeekendDate(todayStr)}
          dateLabel={todayLabel}
          onEditLimit={() => setShowEditLimit(true)}
        />

        <div className="grid md:grid-cols-2 gap-4 min-w-0">
          {/* Donut Chart + Categories Today */}
          <Card>
            <CardHeader>
              <CardTitle>Pengeluaran Hari Ini</CardTitle>
              <span className="text-xs text-muted tabular-nums">
                {summaries.length} kategori
              </span>
            </CardHeader>
            {loading ? (
              <DashboardChartSkeleton />
            ) : (
              <>
                <SpendingDonutChart
                  summaries={summaries}
                  totalSpending={expenseToday}
                  activeIndex={activeCategoryIndex}
                  onActiveIndexChange={setActiveCategoryIndex}
                  onViewDetails={setCategoryDetailSummary}
                />
                {summaries.length > 0 && (
                  <p className="text-[11px] text-muted mt-3 mb-2 px-0.5">
                    Ketuk kategori untuk melihat riwayat hari ini.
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

          {/* Today's Transactions */}
          <Card>
            <CardHeader>
              <CardTitle>Riwayat Hari Ini</CardTitle>
              <span className="text-xs text-muted tabular-nums">
                {todayExpenses.length} transaksi
              </span>
            </CardHeader>
            <div className="max-h-[540px] overflow-y-auto overflow-x-hidden px-0.5">
              {loading ? (
                <DashboardTransactionSkeleton />
              ) : (
                <TransactionList
                  expenses={todayExpenses}
                  showDate={false}
                  onDelete={handleDeleteExpense}
                  onEdit={setEditingExpense}
                />
              )}
            </div>
          </Card>
        </div>
      </div>

      <DailyLimitPrompt
        isOpen={showDailyPrompt}
        dateStr={todayStr}
        defaultAmount={defaultTodayAmount}
        onConfirm={handleConfirmDailyLimit}
        onDismiss={handleDismissDailyPrompt}
      />

      <EditDailyLimitModal
        isOpen={showEditLimit}
        onClose={() => setShowEditLimit(false)}
        dateStr={todayStr}
        currentAmount={todayLimit}
        onSave={handleSaveEditedLimit}
      />

      <QuickAddSheet
        isOpen={showQuickAdd}
        onClose={() => setShowQuickAdd(false)}
        onPickExpense={() => setShowAddExpense(true)}
        onPickTransfer={() => setShowAddTransfer(true)}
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

      <AddExpenseModal
        isOpen={showAddExpense}
        onClose={() => setShowAddExpense(false)}
        categories={categories}
        transfers={transfers}
        onSubmit={handleAddExpense}
      />
      <AddTransferModal
        isOpen={showAddTransfer}
        onClose={() => setShowAddTransfer(false)}
        onSubmit={handleAddTransfer}
      />
      <EditExpenseModal
        isOpen={!!editingExpense}
        onClose={() => setEditingExpense(null)}
        expense={editingExpense}
        categories={categories}
        transfers={transfers}
        onSubmit={handleUpdateExpense}
      />
    </>
  );
}
