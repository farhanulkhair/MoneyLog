"use client";

import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Pencil, PiggyBank } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatRupiah } from "@/lib/queries";
import type { DailySavingEntry } from "@/lib/types";

interface SavingBreakdownSheetProps {
  isOpen: boolean;
  onClose: () => void;
  periodLabel: string;
  entries: DailySavingEntry[];
  totalSaving: number;
  onEditDateLimit: (entry: DailySavingEntry) => void;
}

export function SavingBreakdownSheet({
  isOpen,
  onClose,
  periodLabel,
  entries,
  totalSaving,
  onEditDateLimit,
}: SavingBreakdownSheetProps) {
  const isNegative = totalSaving < 0;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Rincian Saving Harian"
      subtitle={`${periodLabel} · ${entries.length} hari dihitung`}
      maxWidthClass="max-w-xl"
    >
      {entries.length === 0 ? (
        <EmptyState
          icon={<PiggyBank size={36} />}
          title="Belum ada data saving"
          description="Atur batas harian Hari Kerja & Weekend di Profil terlebih dahulu agar saving mulai dihitung."
        />
      ) : (
        <div className="space-y-4">
          {/* Summary strip */}
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle/60 px-4 py-3">
            <div>
              <p className="text-xs text-muted">Total Saving Periode</p>
              <p className="text-[11px] text-muted-light mt-0.5">
                Jumlah saving dari {entries.length} hari
              </p>
            </div>
            <p
              className={`text-lg font-bold tabular-nums ${
                isNegative ? "text-danger" : "text-success"
              }`}
            >
              {totalSaving > 0 ? "+" : ""}
              {formatRupiah(totalSaving)}
            </p>
          </div>

          {/* Per-day list */}
          <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {entries.map((entry) => {
              const neg = entry.saving < 0;
              return (
                <div
                  key={entry.date}
                  className="flex items-center gap-3 px-3.5 py-3 bg-surface hover:bg-surface-subtle/40 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground capitalize truncate">
                        {format(parseISO(entry.date), "EEE, d MMM yyyy", {
                          locale: localeId,
                        })}
                      </p>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-surface-subtle text-muted shrink-0">
                        {entry.isWeekend ? "Weekend" : "Kerja"}
                      </span>
                      {entry.isOverride && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-primary-soft text-primary shrink-0">
                          Ubah
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted mt-0.5 tabular-nums">
                      Batas {formatRupiah(entry.limit)} · Keluar{" "}
                      {formatRupiah(entry.spent)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        neg ? "text-danger" : "text-success"
                      }`}
                    >
                      {entry.saving > 0 ? "+" : ""}
                      {formatRupiah(entry.saving)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditDateLimit(entry)}
                      className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                      aria-label={`Ubah batas ${entry.date}`}
                      title="Ubah batas tanggal ini"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

