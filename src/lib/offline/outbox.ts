"use client";

import { idbDelete, idbGetAll, idbPut } from "./db";

export type OutboxTable =
  | "expenses"
  | "transfers"
  | "daily_limit_settings"
  | "daily_limits";

export type OutboxOpType = "insert" | "update" | "delete" | "upsert";

export interface OutboxItem {
  opId: string;
  userId: string;
  table: OutboxTable;
  op: OutboxOpType;
  recordId: string;
  payload?: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  failedPermanent?: boolean;
  lastError?: string;
}

export interface SyncSnapshot {
  online: boolean;
  syncing: boolean;
  pendingCount: number;
  failedItems: OutboxItem[];
}

type Listener = (snapshot: SyncSnapshot) => void;
const listeners = new Set<Listener>();

let currentSnapshot: SyncSnapshot = {
  online: typeof navigator !== "undefined" ? navigator.onLine : true,
  syncing: false,
  pendingCount: 0,
  failedItems: [],
};

export function getSyncSnapshot(): SyncSnapshot {
  return currentSnapshot;
}

export function subscribeSyncState(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentSnapshot);
  return () => {
    listeners.delete(listener);
  };
}

export function updateSyncSnapshot(partial: Partial<SyncSnapshot>) {
  currentSnapshot = { ...currentSnapshot, ...partial };
  for (const l of listeners) {
    l(currentSnapshot);
  }
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getOutboxItems(userId?: string): Promise<OutboxItem[]> {
  const all = await idbGetAll<OutboxItem>("outbox");
  const filtered = userId ? all.filter((item) => item.userId === userId) : all;
  return filtered.sort((a, b) => a.createdAt - b.createdAt);
}

export async function refreshOutboxCounts(userId?: string): Promise<OutboxItem[]> {
  const items = await getOutboxItems(userId);
  const failedItems = items.filter((i) => i.failedPermanent);
  const pendingCount = items.filter((i) => !i.failedPermanent).length;
  updateSyncSnapshot({ pendingCount, failedItems });
  return items;
}

/**
 * Enqueue an operation with per-recordId compaction so offline edits/deletes
 * never produce duplicates or stale overwrites.
 */
export async function enqueueOutboxOp(params: {
  userId: string;
  table: OutboxTable;
  op: OutboxOpType;
  recordId: string;
  payload?: Record<string, unknown>;
}): Promise<void> {
  const all = await getOutboxItems(params.userId);
  const existing = all.find(
    (item) =>
      item.table === params.table &&
      item.recordId === params.recordId &&
      !item.failedPermanent
  );

  if (existing) {
    if (existing.op === "insert" && params.op === "update") {
      await idbPut<OutboxItem>("outbox", {
        ...existing,
        payload: { ...(existing.payload ?? {}), ...(params.payload ?? {}) },
      });
      await refreshOutboxCounts(params.userId);
      return;
    }

    if (existing.op === "insert" && params.op === "delete") {
      // Never reached server — cancel both!
      await idbDelete("outbox", existing.opId);
      await refreshOutboxCounts(params.userId);
      return;
    }

    if (existing.op === "update" && params.op === "update") {
      await idbPut<OutboxItem>("outbox", {
        ...existing,
        payload: { ...(existing.payload ?? {}), ...(params.payload ?? {}) },
      });
      await refreshOutboxCounts(params.userId);
      return;
    }

    if (existing.op === "update" && params.op === "delete") {
      await idbPut<OutboxItem>("outbox", {
        ...existing,
        op: "delete",
        payload: undefined,
      });
      await refreshOutboxCounts(params.userId);
      return;
    }

    if (existing.op === "upsert" && params.op === "upsert") {
      await idbPut<OutboxItem>("outbox", {
        ...existing,
        payload: { ...(existing.payload ?? {}), ...(params.payload ?? {}) },
      });
      await refreshOutboxCounts(params.userId);
      return;
    }
  }

  const item: OutboxItem = {
    opId: generateUuid(),
    userId: params.userId,
    table: params.table,
    op: params.op,
    recordId: params.recordId,
    payload: params.payload,
    createdAt: Date.now(),
    attempts: 0,
  };
  await idbPut("outbox", item);
  await refreshOutboxCounts(params.userId);
}

export async function removeOutboxItem(opId: string, userId?: string): Promise<void> {
  await idbDelete("outbox", opId);
  await refreshOutboxCounts(userId);
}

export async function resetFailedOutboxItem(opId: string, userId?: string): Promise<void> {
  const all = await getOutboxItems(userId);
  const found = all.find((i) => i.opId === opId);
  if (!found) return;
  await idbPut<OutboxItem>("outbox", {
    ...found,
    attempts: 0,
    failedPermanent: false,
    lastError: undefined,
  });
  await refreshOutboxCounts(userId);
}

