"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { format } from "date-fns";

interface AddTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    amount: number;
    transfer_date: string;
    notes?: string;
  }) => Promise<void>;
}

const inputClass =
  "w-full px-3.5 py-2.5 text-sm bg-surface-subtle/60 border border-border rounded-xl text-foreground placeholder:text-muted-light focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-shadow";

export function AddTransferModal({
  isOpen,
  onClose,
  onSubmit,
}: AddTransferModalProps) {
  const [amount, setAmount] = useState("600");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount) return;

    setLoading(true);
    try {
      await onSubmit({
        amount: Number(amount),
        transfer_date: date,
        notes: notes || undefined,
      });
      setAmount("600");
      setNotes("");
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Catat Uang Masuk">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">
            Jumlah (ribu Rp)
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="contoh: 600 (= Rp 600.000)"
            min={1}
            className={`${inputClass} tabular-nums`}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">
            Tanggal
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">
            Catatan (opsional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="contoh: Transfer bulanan"
            className={inputClass}
          />
        </div>

        <Button
          type="submit"
          disabled={loading || !amount}
          className="w-full"
          size="lg"
        >
          {loading ? "Menyimpan..." : "Simpan Uang Masuk"}
        </Button>
      </form>
    </Modal>
  );
}
