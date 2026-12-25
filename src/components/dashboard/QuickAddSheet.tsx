"use client";

import { Receipt, ArrowDownToLine, ChevronRight } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";

interface QuickAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onPickExpense: () => void;
  onPickTransfer: () => void;
}

export function QuickAddSheet({
  isOpen,
  onClose,
  onPickExpense,
  onPickTransfer,
}: QuickAddSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Tambah Catatan"
      subtitle="Pilih jenis pencatatan"
    >
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onPickExpense();
          }}
          className="w-full flex items-center gap-3.5 p-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle/70 text-left transition-colors cursor-pointer active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Receipt size={20} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Pengeluaran
            </span>
            <span className="block text-xs text-muted mt-0.5">
              Catat belanja, tagihan, atau pengeluaran lain
            </span>
          </span>
          <ChevronRight size={18} className="text-muted-light shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onPickTransfer();
          }}
          className="w-full flex items-center gap-3.5 p-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle/70 text-left transition-colors cursor-pointer active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <ArrowDownToLine size={20} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Uang Masuk
            </span>
            <span className="block text-xs text-muted mt-0.5">
              Catat transfer atau pemasukan ke dompet
            </span>
          </span>
          <ChevronRight size={18} className="text-muted-light shrink-0" />
        </button>
      </div>
    </BottomSheet>
  );
}
