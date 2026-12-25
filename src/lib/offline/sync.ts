"use client";

import { supabase } from "@/lib/supabase";
import { idbPut, setMeta } from "./db";
import {
  getOutboxItems,
  refreshOutboxCounts,
  removeOutboxItem,
  updateSyncSnapshot,
  type OutboxItem,
} from "./outbox";

let isFlushing = false;
let initialized = false;
let intervalId: number | null = null;

function isNetworkOrTransientError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (!err || typeof err !== "object") return true;
  const e = err as { status?: number; code?: string; message?: string };
  if (typeof e.status === "number") {
    if (e.status === 0 || e.status >= 500 || e.status === 408 || e.status === 429) {
      return true;
    }
    if (e.status >= 400 && e.status < 500) {
      return false;
    }
  }
  const msg = (e.message ?? "").toLowerCase();
  if (
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("load failed") ||
    msg.includes("timeout")
  ) {
    return true;
  }
  // Postgres constraint / validation codes (22xxx, 23xxx, 42xxx) -> permanent 4xx
  if (e.code && /^(22|23|42|PGRST)/.test(e.code)) {
    return false;
  }
  return true;
}

async function executeOutboxItem(item: OutboxItem): Promise<void> {
  const { table, op, recordId, payload } = item;

  if (table === "expenses") {
    if (op === "insert" || op === "upsert") {
      if (!payload) return;
      const { error } = await supabase
        .from("expenses")
        .upsert(payload, { onConflict: "id" });
      if (error) throw error;
      return;
    }
    if (op === "update") {
      if (!payload) return;
      const { error } = await supabase
        .from("expenses")
        .update(payload)
        .eq("id", recordId);
      if (error) throw error;
      return;
    }
    if (op === "delete") {
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", recordId);
      if (error) throw error;
      return;
    }
  }

  if (table === "transfers") {
    if (op === "insert" || op === "upsert") {
      if (!payload) return;
      const { error } = await supabase
        .from("transfers")
        .upsert(payload, { onConflict: "id" });
      if (error) throw error;
      return;
    }
    if (op === "update") {
      if (!payload) return;
      const { error } = await supabase
        .from("transfers")
        .update(payload)
        .eq("id", recordId);
      if (error) throw error;
      return;
    }
    if (op === "delete") {
      const { error } = await supabase
        .from("transfers")
        .delete()
        .eq("id", recordId);
      if (error) throw error;
      return;
    }
  }

  if (table === "daily_limit_settings") {
    if (!payload) return;
    const { error } = await supabase
      .from("daily_limit_settings")
      .upsert(payload, { onConflict: "user_id,effective_from" });
    if (error) throw error;
    return;
  }

  if (table === "daily_limits") {
    if (!payload) return;
    const { error } = await supabase
      .from("daily_limits")
      .upsert(payload, { onConflict: "user_id,limit_date" });
    if (error) throw error;
    return;
  }
}

export async function requestBackgroundSync(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const syncMgr = (reg as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    }).sync;
    if (syncMgr) {
      await syncMgr.register("moneylog-sync");
    }
  } catch {
    // Background Sync API not supported in all browsers; fallback handles it
  }
}

export async function flushOutbox(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!navigator.onLine) {
    updateSyncSnapshot({ online: false, syncing: false });
    return;
  }
  if (isFlushing) return;

  isFlushing = true;
  updateSyncSnapshot({ online: true, syncing: true });

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) {
      // Session expired or logged out — keep queue intact until user logs in again
      await refreshOutboxCounts();
      return;
    }

    const items = (await getOutboxItems(userId)).filter(
      (i) => !i.failedPermanent
    );
    if (items.length === 0) {
      await refreshOutboxCounts(userId);
      return;
    }

    let syncedAny = false;

    for (const item of items) {
      if (!navigator.onLine) break;
      try {
        await executeOutboxItem(item);
        await removeOutboxItem(item.opId, userId);
        syncedAny = true;
      } catch (err) {
        if (isNetworkOrTransientError(err)) {
          const nextAttempts = item.attempts + 1;
          await idbPut<OutboxItem>("outbox", {
            ...item,
            attempts: nextAttempts,
            lastError:
              err instanceof Error ? err.message : "Koneksi terputus saat sync",
          });
          await refreshOutboxCounts(userId);
          // Stop FIFO flush on network failure so order is preserved
          break;
        } else {
          // Permanent 4xx validation error — do NOT silently drop
          const msg =
            err && typeof err === "object" && "message" in err
              ? String((err as { message: unknown }).message)
              : "Data ditolak oleh server";
          await idbPut<OutboxItem>("outbox", {
            ...item,
            attempts: item.attempts + 1,
            failedPermanent: true,
            lastError: msg,
          });
          await refreshOutboxCounts(userId);
          window.dispatchEvent(
            new CustomEvent("moneylog:sync-error", { detail: { item, message: msg } })
          );
        }
      }
    }

    const remaining = (await getOutboxItems(userId)).filter(
      (i) => !i.failedPermanent
    );
    if (syncedAny && remaining.length === 0) {
      await setMeta("lastSyncAt", Date.now());
      window.dispatchEvent(new CustomEvent("moneylog:synced"));
    }
  } finally {
    isFlushing = false;
    updateSyncSnapshot({ syncing: false });
  }
}

export function initOfflineSync(): () => void {
  if (typeof window === "undefined") return () => {};
  if (initialized) return () => {};
  initialized = true;

  const onOnline = () => {
    updateSyncSnapshot({ online: true });
    void flushOutbox();
  };
  const onOffline = () => {
    updateSyncSnapshot({ online: false, syncing: false });
  };
  const onVisible = () => {
    if (document.visibilityState === "visible" && navigator.onLine) {
      void flushOutbox();
    }
  };
  const onSwMessage = (event: MessageEvent) => {
    if (event.data?.type === "MONEYLOG_SYNC_TRIGGER") {
      void flushOutbox();
    }
  };

  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisible);
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", onSwMessage);
  }

  // Initial count refresh & startup flush
  void refreshOutboxCounts().then(() => {
    if (navigator.onLine) void flushOutbox();
  });

  // Periodic retry every 30s when there are pending items
  intervalId = window.setInterval(() => {
    if (navigator.onLine) {
      void getOutboxItems().then((items) => {
        if (items.some((i) => !i.failedPermanent)) {
          void flushOutbox();
        }
      });
    }
  }, 30_000);

  return () => {
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    document.removeEventListener("visibilitychange", onVisible);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.removeEventListener("message", onSwMessage);
    }
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    initialized = false;
  };
}

