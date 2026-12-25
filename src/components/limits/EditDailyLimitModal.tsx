"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { formatRupiah } from "@/lib/queries";
import { isWeekendDate } from "@/lib/limits";

interface EditDailyLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  dateStr: string;
  currentAmount: number | null;
  onSave: (dateStr: string, amount: number) => Promise<void>;
}

export function EditDailyLimitModal({
  isOpen,
  onClose,
  dateStr,
  currentAmount,
  onSave,
}: EditDailyLimitModalProps) {
  const [amountInput, setAmountInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAmountInput(currentAmount !== null ? String(currentAmount) : "");
    }
  }, [isOpen, currentAmount, dateStr]);

  const parsed = Number(amountInput);
  const valid = amountInput.trim() !== "" && !Number.isNaN(parsed) && parsed >= 0;

  const formattedDate = dateStr
    ? format(parseISO(dateStr), "EEEE, d MMMM yyyy", { locale: localeId })
    : "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      await onSave(dateStr, Math.round(parsed));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ubah Batas Harian">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl bg-surface-subtle/70 border border-border px-3.5 py-2.5">
          <p className="text-xs font-medium text-foreground capitalize">
            {formattedDate}
          </p>
          <p className="text-[11px] text-muted mt-0.5">
            {dateStr && isWeekendDate(dateStr) ? "Weekend" : "Hari Kerja"} · Perubahan hanya berlaku untuk tanggal ini.
          </p>
        </div>

        <div>
          <label
            htmlFor="edit-daily-limit"
            className="block text-xs font-medium text-muted mb-1.5"
          >
            Batas pengeluaran (ribu Rp)
          </label>
          <input
            id="edit-daily-limit"
            type="number"
            min={0}
            step={1}
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="Contoh: 60 (= Rp 60.000)"
            className="w-full px-3.5 py-2.5 text-base font-semibold tabular-nums bg-surface-subtle/50 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            required
            autoFocus
          />
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            Setara dengan{" "}
            <span className="font-semibold text-foreground">
              {valid ? formatRupiah(Math.round(parsed)) : "Rp 0"}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            className="flex-1"
            onClick={onClose}
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={!valid || saving}
          >
            {saving ? "Menyimpan..." : "Simpan Batas"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

