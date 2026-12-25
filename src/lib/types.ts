export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
  user_id: string | null;
  created_at: string;
}

export interface Transfer {
  id: string;
  user_id: string;
  amount: number;
  transfer_date: string;
  notes: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Expense {
  id: string;
  user_id: string;
  transfer_id: string | null;
  category_id: string | null;
  description: string;
  amount: number;
  expense_date: string;
  created_at: string;
  updated_at?: string;
}

export interface ExpenseWithCategory extends Expense {
  categories: Category | null;
}

export interface CategorySummary {
  category: Category;
  total: number;
  count: number;
  percentage: number;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  amount: number;
  month: string;
  created_at: string;
  updated_at: string;
}

export interface BudgetWithCategory extends Budget {
  categories: Category;
}

export interface BudgetStatus {
  budget: BudgetWithCategory;
  spent: number;
  remaining: number;
  percentage: number;
  isOver: boolean;
}

export interface MonthlyStats {
  month: string;
  totalExpense: number;
  totalIncome: number;
  balance: number;
  categoryBreakdown: CategorySummary[];
}

export interface SpendingInsight {
  type:
    | "highest_category"
    | "spending_change"
    | "budget_warning"
    | "saving_streak"
    | "daily_average";
  title: string;
  description: string;
  severity: "info" | "warning" | "success" | "danger";
  value?: number;
}

export interface DailySpending {
  date: string;
  total: number;
}

export interface DailyLimitSetting {
  id: string;
  user_id: string;
  weekday_amount: number;
  weekend_amount: number;
  effective_from: string; // yyyy-MM-dd
  created_at?: string;
  updated_at?: string;
}

export interface DailyLimitOverride {
  id: string;
  user_id: string;
  limit_date: string; // yyyy-MM-dd
  amount: number;
  confirmed: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface DailySavingEntry {
  date: string; // yyyy-MM-dd
  isWeekend: boolean;
  limit: number;
  spent: number;
  saving: number;
  isOverride: boolean;
  confirmed: boolean;
}

export type PeriodType = "month" | "custom";

export interface DebtPerson {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at?: string;
}

export interface Debt {
  id: string;
  user_id: string;
  person_id: string;
  description: string;
  amount: number;
  is_paid: boolean;
  created_at: string;
  updated_at?: string;
}

export interface DebtWithPerson extends Debt {
  debt_people: DebtPerson | null;
}

export interface SplitBillParticipant {
  name: string;
  items: string[];
  subtotal: number;
  tax: number;
  total: number;
}

export interface SplitBillRecord {
  id: string;
  user_id: string;
  title: string;
  bill_date: string;
  subtotal: number;
  tax: number;
  total: number;
  participants: SplitBillParticipant[];
  raw_results: unknown[];
  created_at?: string;
  updated_at?: string;
}

export interface WidgetToken {
  user_id: string;
  token: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WidgetCategoryItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  totalText: string;
  count: number;
  percentage: number;
}

export interface WidgetExpenseItem {
  id: string;
  description: string;
  amount: number;
  amountText: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

export interface WidgetSummaryResponse {
  date: string;
  dateLabel: string;
  updatedAt: string;
  isWeekend: boolean;
  sessionLabel: string;
  expenseToday: number;
  expenseTodayText: string;
  limitToday: number | null;
  limitTodayText: string;
  savingToday: number | null;
  savingTodayText: string;
  savingIsNegative: boolean;
  isOverride: boolean;
  totalTransactions: number;
  categories: WidgetCategoryItem[];
  recentExpenses: WidgetExpenseItem[];
}
