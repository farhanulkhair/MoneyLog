"use client";

import { useEffect, useState } from "react";
import { CloudOff, CloudUpload, AlertTriangle, RefreshCw, Trash2 } from "lucide-react";
import {
  getSyncSnapshot,
  removeOutboxItem,
  resetFailedOutboxItem,
  subscribeSyncState,
  type SyncSnapshot,
} from "@/lib/offline/outbox";
import { flushOutbox, initOfflineSync } from "@/lib/offline/sync";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function SyncIndicator() {
  const [state, setState] = useState<SyncSnapshot>(() => getSyncSnapshot());
  const [showFailedSheet, setShowFailedSheet] = useState(false);
  const toast = useToast();

  useEffect(() => {
    const cleanupSync = initOfflineSync();
    const unsub = subscribeSyncState(setState);

    const onSyncError = () => {
      toast.error("Ada data offline yang gagal disinkronkan.", {
        action: {
          label: "Lihat",
          onClick: () => setShowFailedSheet(true),
        },
      });
    };

    window.addEventListener("moneylog:sync-error", onSyncError);
    return () => {
      window.removeEventListener("moneylog:sync-error", onSyncError);
      unsub();
      cleanupSync();
    };
  }, [toast]);

  const hasFailed = state.failedItems.length > 0;
  const hasPending = state.pendingCount > 0;
  const isOffline = !state.online;

  // Completely invisible when online and everything is synced
  if (!isOffline && !hasPending && !hasFailed) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (hasFailed) {
            setShowFailedSheet(true);
          } else if (state.online && hasPending) {
            void flushOutbox();
          }
        }}
        title={
          hasFailed
            ? `${state.failedItems.length} data gagal disinkronkan`
            : isOffline
              ? "Mode offline — perubahan disimpan di perangkat"
              : `Menyinkronkan ${state.pendingCount} perubahan`
        }
        aria-label={
          hasFailed
            ? "Ada data gagal sinkronisasi"
            : isOffline
              ? "Sedang offline"
              : "Menunggu sinkronisasi"
        }
        className={`relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
          hasFailed
            ? "bg-danger-soft text-danger border border-danger/20"
            : isOffline
              ? "bg-surface-subtle text-muted border border-border"
              : "bg-primary-soft text-primary border border-primary/15"
        }`}
      >
        {hasFailed ? (
          <AlertTriangle size={13} />
        ) : isOffline ? (
          <CloudOff size={13} />
        ) : (
          <CloudUpload
            size={13}
            className={state.syncing ? "animate-pulse" : ""}
          />
        )}
        <span className="tabular-nums">
          {hasFailed
            ? `${state.failedItems.length}`
            : hasPending
              ? `${state.pendingCount}`
              : "Offline"}
        </span>
      </button>

      <BottomSheet
        isOpen={showFailedSheet}
        onClose={() => setShowFailedSheet(false)}
        title="Sinkronisasi Gagal"
        subtitle="Data berikut ditolak server. Kamu bisa mencoba ulang atau membuangnya."
      >
        <div className="space-y-3">
          {state.failedItems.map((item) => (
            <div
              key={item.opId}
              className="rounded-xl border border-border bg-surface-subtle/50 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
                  {item.table} · {item.op}
                </span>
                <span className="text-[11px] text-muted font-mono">
                  {item.recordId.slice(0, 8)}
                </span>
              </div>
              {item.lastError && (
                <p className="text-xs text-danger leading-relaxed">
                  {item.lastError}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await resetFailedOutboxItem(item.opId, item.userId);
                    void flushOutbox();
                  }}
                >
                  <RefreshCw size={13} />
                  Coba Lagi
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await removeOutboxItem(item.opId, item.userId);
                    toast.info("Item antrean dibuang.");
                  }}
                >
                  <Trash2 size={13} />
                  Buang
                </Button>
              </div>
            </div>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}

