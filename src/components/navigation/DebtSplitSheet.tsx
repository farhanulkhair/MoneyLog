"use client";

import { useRouter } from "next/navigation";
import { Receipt, Users, ChevronRight } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";

interface DebtSplitSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DebtSplitSheet({ isOpen, onClose }: DebtSplitSheetProps) {
  const router = useRouter();

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Hutang & Split Bill"
      subtitle="Pilih fitur yang ingin dibuka"
    >
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => navigate("/hutang")}
          className="w-full flex items-center gap-3.5 p-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle/70 text-left transition-colors cursor-pointer active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Receipt size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Catatan Hutang
            </span>
            <span className="block text-xs text-muted mt-0.5">
              Catat dan pantau hutang piutang per orang
            </span>
          </span>
          <ChevronRight size={18} className="text-muted-light shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/split-bill")}
          className="w-full flex items-center gap-3.5 p-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle/70 text-left transition-colors cursor-pointer active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Users size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Split Bill
            </span>
            <span className="block text-xs text-muted mt-0.5">
              Bagi tagihan makan atau patungan bareng teman
            </span>
          </span>
          <ChevronRight size={18} className="text-muted-light shrink-0" />
        </button>
      </div>
    </BottomSheet>
  );
}

