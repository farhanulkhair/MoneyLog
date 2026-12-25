"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Smartphone,
  Copy,
  RefreshCw,
  Check,
  Power,
  ExternalLink,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  getWidgetToken,
  generateOrResetWidgetToken,
  setWidgetTokenEnabled,
} from "@/lib/queries";
import {
  buildKwgtFormulas,
  buildScriptableCode,
  buildWidgetUrls,
  type WidgetThemeOption,
} from "@/lib/widgetTemplates";
import type { WidgetToken } from "@/lib/types";

type PlatformTab = "ios" | "android";
type PreviewSize = "small" | "medium" | "large";

const emptySubscribe = () => () => {};

export function WidgetSettingsCard() {
  const [tokenRow, setTokenRow] = useState<WidgetToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<PlatformTab>("ios");
  const [previewSize, setPreviewSize] = useState<PreviewSize>("medium");
  const [widgetTheme, setWidgetTheme] = useState<WidgetThemeOption>("navy");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const baseUrl = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );

  const confirm = useConfirm();
  const toast = useToast();

  const loadToken = useCallback(async () => {
    setLoading(true);
    try {
      const row = await getWidgetToken();
      setTokenRow(row);
    } catch {
      setTokenRow(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadToken();
  }, [loadToken]);

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} disalin.`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  };

  const handleActivateOrGenerate = async () => {
    setBusy(true);
    try {
      const row = await generateOrResetWidgetToken();
      setTokenRow(row);
      setPreviewError(false);
      toast.success("Token widget aktif dan siap digunakan.");
    } catch (err) {
      console.error(err);
      toast.error(
        "Gagal membuat token widget. Pastikan tabel widget_tokens sudah dimigrasi di Supabase."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetToken = async () => {
    const ok = await confirm({
      title: "Reset token widget?",
      description:
        "URL dan script widget yang memakai token lama akan langsung berhenti bekerja sampai kamu menggantinya dengan token baru.",
      confirmLabel: "Reset Token",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    await handleActivateOrGenerate();
  };

  const handleToggleEnabled = async () => {
    if (!tokenRow) return;
    setBusy(true);
    try {
      const next = await setWidgetTokenEnabled(!tokenRow.enabled);
      setTokenRow(next);
      setPreviewError(false);
      toast.info(
        next.enabled ? "Widget diaktifkan kembali." : "Widget dinonaktifkan."
      );
    } catch (err) {
      console.error(err);
      toast.error("Gagal mengubah status widget.");
    } finally {
      setBusy(false);
    }
  };

  const urls =
    tokenRow && baseUrl
      ? buildWidgetUrls({ baseUrl, token: tokenRow.token, theme: widgetTheme })
      : null;

  const formulas =
    tokenRow && baseUrl
      ? buildKwgtFormulas({ baseUrl, token: tokenRow.token })
      : null;

  const previewUrl =
    urls && tokenRow?.enabled
      ? previewSize === "small"
        ? urls.smallImageUrl
        : previewSize === "medium"
          ? urls.mediumImageUrl
          : urls.largeImageUrl
      : null;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Smartphone size={18} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              Widget Home Screen (iOS & Android)
            </h3>
            <p className="text-xs text-muted mt-0.5 leading-relaxed">
              Tampilkan pengeluaran, saving, chart kategori, dan riwayat hari ini langsung di layar utama HP via Scriptable (iOS) atau KWGT / Image Widget (Android).
            </p>
          </div>
        </div>
        {tokenRow && (
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
              tokenRow.enabled
                ? "bg-success-soft text-success"
                : "bg-surface-subtle text-muted"
            }`}
          >
            {tokenRow.enabled ? "Aktif" : "Nonaktif"}
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2.5">
          <div className="skeleton h-10 w-full" />
          <div className="skeleton h-28 w-full" />
        </div>
      ) : !tokenRow ? (
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-4 space-y-3">
          <p className="text-xs text-muted leading-relaxed">
            Aktifkan akses widget untuk membuat token read-only pribadi. Token hanya menampilkan ringkasan hari ini dan bisa dinonaktifkan atau di-reset kapan saja.
          </p>
          <Button
            type="button"
            onClick={() => void handleActivateOrGenerate()}
            disabled={busy}
            className="w-full sm:w-auto"
          >
            <Power size={15} />
            {busy ? "Menyiapkan..." : "Aktifkan Widget"}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Controls: Status + Theme + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-surface-subtle rounded-lg border border-border text-[11px] font-medium">
              {(["navy", "dark", "light"] as WidgetThemeOption[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setWidgetTheme(t);
                    setPreviewError(false);
                  }}
                  className={`px-2.5 py-1 rounded-md capitalize transition-colors cursor-pointer ${
                    widgetTheme === t
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {t === "navy" ? "Navy" : t === "dark" ? "Gelap" : "Terang"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleToggleEnabled()}
                disabled={busy}
              >
                <Power size={13} />
                {tokenRow.enabled ? "Nonaktifkan" : "Aktifkan"}
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => void handleResetToken()}
                disabled={busy}
              >
                <RefreshCw size={13} />
                Reset
              </Button>
            </div>
          </div>

          {/* Live Preview */}
          {tokenRow.enabled && previewUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted">
                  Preview Widget
                </span>
                <div className="flex items-center gap-1 p-0.5 bg-surface-subtle rounded-lg border border-border text-[11px] font-medium">
                  {(["small", "medium", "large"] as PreviewSize[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setPreviewSize(s);
                        setPreviewError(false);
                      }}
                      className={`px-2 py-0.5 rounded-md capitalize transition-colors cursor-pointer ${
                        previewSize === s
                          ? "bg-surface text-foreground shadow-xs"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-surface-subtle/50 p-3 flex items-center justify-center overflow-hidden">
                {previewError ? (
                  <p className="text-xs text-muted text-center py-6 px-3">
                    Preview belum bisa dimuat. Pastikan migration{" "}
                    <span className="font-mono">widget_tokens</span> sudah dijalankan di Supabase.
                  </p>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewUrl}
                    alt={`Preview widget ${previewSize}`}
                    onError={() => setPreviewError(true)}
                    className={`rounded-2xl shadow-md border border-border/50 object-contain ${
                      previewSize === "small"
                        ? "w-48 h-48"
                        : previewSize === "medium"
                          ? "w-full max-w-[380px]"
                          : "w-full max-w-[340px]"
                    }`}
                  />
                )}
              </div>
            </div>
          )}

          {/* Platform Tabs: iOS vs Android */}
          <div className="flex gap-1 p-1 bg-surface-subtle rounded-xl">
            <button
              type="button"
              onClick={() => setPlatform("ios")}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                platform === "ios"
                  ? "bg-surface text-foreground shadow-xs ring-1 ring-border"
                  : "text-muted hover:text-foreground"
              }`}
            >
              iOS (Scriptable)
            </button>
            <button
              type="button"
              onClick={() => setPlatform("android")}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                platform === "android"
                  ? "bg-surface text-foreground shadow-xs ring-1 ring-border"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Android (KWGT / Image)
            </button>
          </div>

          {platform === "ios" && urls && (
            <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-foreground">
                  Script Siap Pakai (Small / Medium / Large)
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    void copyText(
                      "ios-script",
                      buildScriptableCode({
                        baseUrl,
                        token: tokenRow.token,
                        theme: widgetTheme,
                      }),
                      "Script Scriptable"
                    )
                  }
                >
                  {copiedKey === "ios-script" ? (
                    <Check size={14} />
                  ) : (
                    <Copy size={14} />
                  )}
                  Salin Script
                </Button>
              </div>
              <ol className="text-xs text-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>
                  Install aplikasi gratis <strong className="text-foreground">Scriptable</strong> dari App Store.
                </li>
                <li>
                  Buka Scriptable, tekan <strong className="text-foreground">+</strong>, tempel script lalu beri nama <span className="font-mono text-foreground">MoneyLog</span>.
                </li>
                <li>
                  Di Home Screen iPhone, tahan layar → <strong className="text-foreground">+</strong> → pilih <strong className="text-foreground">Scriptable</strong> ukuran Small, Medium, atau Large.
                </li>
                <li>
                  Ketuk widget tersebut lalu pilih script <strong className="text-foreground">MoneyLog</strong>.
                </li>
              </ol>
            </div>
          )}

          {platform === "android" && urls && formulas && (
            <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/40 p-3.5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  Cara 1 — Instan 1 URL Gambar (sudah termasuk Chart)
                </p>
                <p className="text-[11px] text-muted leading-relaxed">
                  Tempel URL di bawah ke <strong className="text-foreground">KWGT</strong> (tambah elemen Image → Bitmap → Formula) atau aplikasi <strong className="text-foreground">Image/Photo URL Widget</strong> Android.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["android-sm", "Small 2×2", urls.smallImageUrl],
                      ["android-md", "Medium 4×2", urls.mediumImageUrl],
                      ["android-lg", "Large 4×4", urls.largeImageUrl],
                    ] as const
                  ).map(([key, label, url]) => (
                    <Button
                      key={key}
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void copyText(key, url, `URL ${label}`)}
                      className="w-full"
                    >
                      {copiedKey === key ? (
                        <Check size={13} />
                      ) : (
                        <Copy size={13} />
                      )}
                      {label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">
                    Cara 2 — Rumus JSON untuk KWGT Kustom
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText("json-url", urls.jsonUrl, "URL JSON Widget")
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <ExternalLink size={12} />
                    Salin URL JSON
                  </button>
                </div>

                <div className="space-y-1.5">
                  {(
                    [
                      ["kwgt-exp", "Pengeluaran", formulas.expense],
                      ["kwgt-sav", "Saving", formulas.saving],
                      ["kwgt-lim", "Batas", formulas.limit],
                      ["kwgt-tx", "Transaksi Terakhir", formulas.lastTxName],
                    ] as const
                  ).map(([key, label, formula]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 rounded-lg bg-surface border border-border px-2.5 py-1.5"
                    >
                      <span className="text-[11px] font-medium text-muted shrink-0">
                        {label}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(key, formula, `Rumus KWGT ${label}`)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                      >
                        {copiedKey === key ? (
                          <Check size={12} />
                        ) : (
                          <Copy size={12} />
                        )}
                        Salin rumus
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
