"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatRupiah } from "@/lib/queries";
import { isWeekendDate } from "@/lib/limits";

interface DailyLimitPromptProps {
  isOpen: boolean;
  dateStr: string;
  defaultAmount: number;
  onConfirm: (amount: number) => Promise<void>;
  onDismiss: () => void;
}

export function DailyLimitPrompt({
  isOpen,
  dateStr,
  defaultAmount,
  onConfirm,
  onDismiss,
}: DailyLimitPromptProps) {
  const [amountInput, setAmountInput] = useState(String(defaultAmount));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAmountInput(String(defaultAmount));
  }, [defaultAmount, isOpen]);

  if (!isOpen) return null;

  const isWeekend = isWeekendDate(dateStr);
  const parsed = Number(amountInput);
  const valid = amountInput.trim() !== "" && !Number.isNaN(parsed) && parsed >= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      await onConfirm(Math.round(parsed));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-limit-prompt-title"
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onDismiss}
      />
      <div className="relative w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-border bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl animate-slide-up sm:animate-scale-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <CalendarCheck size={20} />
            </div>
            <div>
              <h2
                id="daily-limit-prompt-title"
                className="text-base font-semibold text-foreground"
              >
                Batas Pengeluaran Hari Ini
              </h2>
              <span className="inline-block mt-0.5 text-[11px] font-medium text-primary bg-primary-soft px-2 py-0.5 rounded-full">
                {isWeekend ? "Sesi Weekend (Sab–Min)" : "Sesi Hari Kerja (Sen–Jum)"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-3 text-xs text-muted leading-relaxed">
          Konfirmasi batas maksimal pengeluaran hari ini. Kamu bisa mengubah nominalnya khusus untuk hari ini tanpa mengubah nilai default.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="prompt-limit-amount"
              className="block text-xs font-medium text-muted mb-1.5"
            >
              Nominal batas (ribu Rp)
            </label>
            <input
              id="prompt-limit-amount"
              type="number"
              min={0}
              step={1}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full px-3.5 py-2.5 text-base font-semibold tabular-nums bg-surface-subtle/60 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              required
            />
            <p className="mt-1.5 text-xs text-muted tabular-nums">
              Setara dengan{" "}
              <span className="font-semibold text-foreground">
                {valid ? formatRupiah(Math.round(parsed)) : "Rp 0"}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              className="flex-1"
              onClick={onDismiss}
              disabled={saving}
            >
              Pakai Default
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={!valid || saving}
            >
              {saving ? "Menyimpan..." : "Ya, Konfirmasi"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

