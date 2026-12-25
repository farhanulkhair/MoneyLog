"use client";

import Link from "next/link";
import {
  Calendar,
  Eye,
  EyeOff,
  PiggyBank,
  SlidersHorizontal,
  TrendingDown,
  Pencil,
} from "lucide-react";
import { formatRupiah } from "@/lib/queries";
import { useHideTotal } from "@/hooks/useHideTotal";

interface SummaryCardsProps {
  expenseToday: number;
  dailyLimit: number | null;
  isOverride: boolean;
  isWeekend: boolean;
  dateLabel: string;
  onEditLimit: () => void;
}

export function SummaryCards({
  expenseToday,
  dailyLimit,
  isOverride,
  isWeekend,
  dateLabel,
  onEditLimit,
}: SummaryCardsProps) {
  const { hidden, toggle } = useHideTotal();

  const hasLimit = dailyLimit !== null;
  const savingToday = hasLimit ? dailyLimit - expenseToday : null;
  const isNegative = savingToday !== null && savingToday < 0;

  return (
    <div className="space-y-3 w-full min-w-0">
      {/* Today's Date Bar — clearly readable context above hero, subordinate to main metric */}
      <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface border border-border text-primary shrink-0">
            <Calendar size={14} />
          </span>
          <p className="text-sm sm:text-[15px] font-semibold text-foreground capitalize truncate tracking-[-0.01em]">
            {dateLabel}
          </p>
        </div>
        <span className="text-[11px] font-medium text-muted bg-surface border border-border px-2.5 py-1 rounded-full shrink-0">
          {isWeekend ? "Weekend" : "Hari Kerja"}
        </span>
      </div>

      {/* Hero Card: Total Pengeluaran Hari Ini + Eye Toggle */}
      <div className="rounded-2xl bg-hero-bg text-hero-fg border border-white/10 p-5 sm:p-6 shadow-sm min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/20 text-red-300 shrink-0">
              <TrendingDown size={15} />
            </span>
            <span className="text-xs font-medium text-hero-muted truncate text-white">
              Total Pengeluaran Hari Ini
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
            title={hidden ? "Tampilkan nominal" : "Sembunyikan nominal"}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/8 text-hero-muted hover:text-hero-fg hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <div className="mt-3.5 min-w-0">
          <p className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] tabular-nums truncate">
            {hidden ? "Rp ••••••" : formatRupiah(expenseToday)}
          </p>
        </div>
      </div>

      {/* Sub-cards: Saving Hari Ini & Batas Hari Ini */}
      <div className="grid grid-cols-2 gap-3 min-w-0">
        {/* Saving Hari Ini */}
        <div className="bg-surface rounded-2xl p-3.5 sm:p-4 border border-border flex flex-col justify-between min-h-[88px] min-w-0">
          <div className="flex items-center justify-between mb-1.5 gap-1 min-w-0">
            <span className="text-xs font-medium text-muted truncate">
              Hemat / Saving
            </span>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-lg shrink-0 ${!hasLimit
                ? "bg-surface-subtle text-muted"
                : isNegative
                  ? "bg-danger-soft text-danger"
                  : "bg-success-soft text-success"
                }`}
            >
              <PiggyBank size={13} />
            </span>
          </div>

          {hasLimit && savingToday !== null ? (
            <p
              className={`text-base sm:text-lg font-bold truncate tabular-nums ${isNegative ? "text-danger" : "text-success"
                }`}
            >
              {savingToday > 0 ? "+" : ""}
              {formatRupiah(savingToday)}
            </p>
          ) : (
            <Link
              href="/profil?tab=personalisasi"
              className="text-xs font-semibold text-primary hover:underline mt-1"
            >
              Atur batas di Profil →
            </Link>
          )}
        </div>

        {/* Batas Hari Ini (clickable to edit today's limit) */}
        <button
          type="button"
          onClick={onEditLimit}
          className="bg-surface rounded-2xl p-3.5 sm:p-4 border border-border hover:border-border-strong text-left flex flex-col justify-between min-h-[88px] transition-colors cursor-pointer min-w-0 group"
        >
          <div className="flex items-center justify-between mb-1.5 gap-1 w-full min-w-0">
            <span className="text-xs font-medium text-muted truncate">
              Batas Hari Ini
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0 group-hover:bg-primary/20 transition-colors">
              {hasLimit ? <Pencil size={12} /> : <SlidersHorizontal size={12} />}
            </span>
          </div>

          <div className="min-w-0 w-full">
            <p className="text-base sm:text-lg font-bold text-foreground truncate tabular-nums">
              {hasLimit && dailyLimit !== null
                ? formatRupiah(dailyLimit)
                : "Belum diatur"}
            </p>
            {hasLimit && (
              <p className="text-[10px] text-muted mt-0.5 truncate">
                {isOverride ? "Diubah khusus hari ini" : "Sesuai default · ketuk ubah"}
              </p>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}
