"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { Category, Transfer } from "@/lib/types";
import { format } from "date-fns";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  transfers: Transfer[];
  onSubmit: (data: {
    description: string;
    amount: number;
    expense_date: string;
    category_id: string;
    transfer_id: string | null;
  }) => Promise<void>;
}

const inputClass =
  "w-full px-3.5 py-2.5 text-sm bg-surface-subtle/60 border border-border rounded-xl text-foreground placeholder:text-muted-light focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-shadow";

export function AddExpenseModal({
  isOpen,
  onClose,
  categories,
  transfers,
  onSubmit,
}: AddExpenseModalProps) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [categoryId, setCategoryId] = useState("");
  const [transferId, setTransferId] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount || !categoryId) return;

    setLoading(true);
    try {
      await onSubmit({
        description: description.toLowerCase(),
        amount: Number(amount),
        expense_date: date,
        category_id: categoryId,
        transfer_id: transferId || null,
      });
      setDescription("");
      setAmount("");
      setCategoryId("");
      setTransferId("");
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tambah Pengeluaran">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">
            Deskripsi
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="contoh: makan siang"
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">
            Jumlah (ribu Rp)
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="contoh: 15 (= Rp 15.000)"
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
            Kategori
          </label>
          <div className="grid grid-cols-3 gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border transition-all text-center cursor-pointer ${categoryId === cat.id
                    ? "border-primary bg-primary-soft ring-1 ring-primary/30"
                    : "border-border bg-surface-subtle/50 hover:border-border-strong"
                  }`}
              >
                <span className="text-lg">{cat.icon}</span>
                <span className="text-[11px] font-medium text-foreground leading-tight truncate max-w-full">
                  {cat.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">
            Transfer (opsional)
          </label>
          <select
            value={transferId}
            onChange={(e) => setTransferId(e.target.value)}
            className={inputClass}
          >
            <option value="">-- Pilih transfer --</option>
            {transfers.map((t) => (
              <option key={t.id} value={t.id}>
                {format(new Date(t.transfer_date), "d MMM yyyy")} - {t.amount}rb
              </option>
            ))}
          </select>
        </div>

        <Button
          type="submit"
          disabled={loading || !description || !amount || !categoryId}
          className="w-full"
          size="lg"
        >
          {loading ? "Menyimpan..." : "Simpan"}
        </Button>
      </form>
    </Modal>
  );
}
