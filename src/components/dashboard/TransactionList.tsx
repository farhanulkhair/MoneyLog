"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Trash2, Pencil, Receipt, X } from "lucide-react";
import type { ExpenseWithCategory } from "@/lib/types";
import { formatRupiahShort } from "@/lib/queries";
import { normalizeHexColor } from "@/lib/chartColors";
import { EmptyState } from "@/components/ui/EmptyState";

interface TransactionListProps {
  expenses: ExpenseWithCategory[];
  onDelete?: (id: string) => void;
  onEdit?: (expense: ExpenseWithCategory) => void;
  showDate?: boolean;
  showCategorySubline?: boolean;
}

export function TransactionList({
  expenses,
  onDelete,
  onEdit,
  showDate = true,
  showCategorySubline = true,
}: TransactionListProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={<Receipt size={36} />}
        title="Belum ada transaksi"
        description="Ketuk tombol + untuk mencatat pengeluaran."
      />
    );
  }

  const grouped = groupByDate(expenses);

  return (
    <div className="space-y-4 w-full min-w-0">
      {Object.entries(grouped).map(([date, items]) => (
        <div key={date} className="min-w-0">
          {showDate && (
            <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-1.5 px-1 truncate">
              {format(parseISO(date), "EEE, d MMM yyyy", {
                locale: localeId,
              })}
            </p>
          )}
          <div className="space-y-0.5 min-w-0">
            {items.map((expense) => (
              <TransactionRow
                key={expense.id}
                expense={expense}
                onDelete={onDelete}
                onEdit={onEdit}
                showCategorySubline={showCategorySubline}
                isActive={activeId === expense.id}
                onToggle={() =>
                  setActiveId(activeId === expense.id ? null : expense.id)
                }
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function TransactionRow({
  expense,
  onDelete,
  onEdit,
  showCategorySubline,
  isActive,
  onToggle,
}: {
  expense: ExpenseWithCategory;
  onDelete?: (id: string) => void;
  onEdit?: (expense: ExpenseWithCategory) => void;
  showCategorySubline: boolean;
  isActive: boolean;
  onToggle: () => void;
}) {
  const hasActions = Boolean(onEdit || onDelete);
  const catColor = normalizeHexColor(expense.categories?.color) ?? "#1f53aa";

  return (
    <div className="relative overflow-hidden rounded-xl w-full min-w-0">
      <div
        className="flex items-center gap-2.5 py-2.5 px-2 rounded-xl hover:bg-surface-subtle/70 transition-colors cursor-pointer w-full min-w-0"
        onClick={hasActions ? onToggle : undefined}
      >
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 ring-1 ring-black/5 dark:ring-white/10"
          style={{ backgroundColor: `${catColor}1c` }}
        >
          {expense.categories?.icon ?? "💰"}
        </div>
        <div className="flex-1 min-w-0 overflow-hidden">
          <p
            className="text-[13px] font-medium text-foreground truncate capitalize"
            title={expense.description}
          >
            {expense.description}
          </p>
          {showCategorySubline && (
            <p
              className="text-[11px] text-muted leading-tight truncate"
              title={expense.categories?.name ?? "Lainnya"}
            >
              {expense.categories?.name ?? "Lainnya"}
            </p>
          )}
        </div>
        <span className="text-[13px] font-semibold text-danger tabular-nums shrink-0 ml-2">
          -{formatRupiahShort(expense.amount)}
        </span>
      </div>

      {isActive && hasActions && (
        <div className="flex items-center gap-1.5 px-2 pb-2 animate-fade-in w-full min-w-0 flex-wrap sm:flex-nowrap">
          {onEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(expense);
                onToggle();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-soft text-primary text-xs font-medium hover:bg-primary/15 transition-colors cursor-pointer"
            >
              <Pencil size={12} />
              Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(expense.id);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-danger-soft text-danger text-xs font-medium hover:bg-danger/15 transition-colors cursor-pointer"
            >
              <Trash2 size={12} />
              Hapus
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            aria-label="Tutup aksi"
            className="ml-auto p-1.5 rounded-lg text-muted hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function groupByDate(
  expenses: ExpenseWithCategory[]
): Record<string, ExpenseWithCategory[]> {
  const groups: Record<string, ExpenseWithCategory[]> = {};
  for (const expense of expenses) {
    const date = expense.expense_date;
    if (!groups[date]) groups[date] = [];
    groups[date].push(expense);
  }
  return groups;
}
