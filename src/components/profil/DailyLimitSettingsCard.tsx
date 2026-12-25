"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  getDailyLimitSettings,
  saveDailyLimitSetting,
  formatRupiah,
} from "@/lib/queries";
import { getLatestSetting, toLocalDateString } from "@/lib/limits";

export function DailyLimitSettingsCard() {
  const [weekday, setWeekday] = useState("");
  const [weekend, setWeekend] = useState("");
  const [effectiveSince, setEffectiveSince] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    getDailyLimitSettings()
      .then((rows) => {
        if (!active) return;
        const latest = getLatestSetting(rows);
        if (latest) {
          setWeekday(String(latest.weekday_amount));
          setWeekend(String(latest.weekend_amount));
          setEffectiveSince(latest.effective_from);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const wNum = Number(weekday);
  const weNum = Number(weekend);
  const valid =
    weekday.trim() !== "" &&
    weekend.trim() !== "" &&
    !Number.isNaN(wNum) &&
    !Number.isNaN(weNum) &&
    wNum >= 0 &&
    weNum >= 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      const todayStr = toLocalDateString();
      await saveDailyLimitSetting({
        weekday_amount: Math.round(wNum),
        weekend_amount: Math.round(weNum),
        effective_from: todayStr,
      });
      setEffectiveSince(todayStr);
      toast.success("Batas harian default disimpan (berlaku mulai hari ini).");
    } catch (err) {
      console.error(err);
      toast.error("Gagal menyimpan batas harian default.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-start gap-3 mb-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <SlidersHorizontal size={18} />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">
            Batas Pengeluaran Harian
          </h3>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">
            Dipakai sebagai nilai awal di popup harian dan dasar hitung saving. Perubahan berlaku mulai hari ini (tidak mengubah riwayat sebelumnya).
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-10 w-full" />
          <div className="skeleton h-10 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="limit-weekday"
                className="block text-xs font-medium text-muted mb-1.5"
              >
                Hari Kerja (Sen–Jum) · ribu Rp
              </label>
              <input
                id="limit-weekday"
                type="number"
                min={0}
                step={1}
                value={weekday}
                onChange={(e) => setWeekday(e.target.value)}
                placeholder="Contoh: 60"
                className="w-full rounded-xl border border-border bg-surface-subtle/50 px-3 py-2.5 text-sm font-semibold tabular-nums text-foreground placeholder:text-muted-light focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                required
              />
              <p className="mt-1 text-[11px] text-muted tabular-nums">
                {weekday && !Number.isNaN(wNum) && wNum >= 0
                  ? formatRupiah(Math.round(wNum))
                  : "Rp 0"}
              </p>
            </div>

            <div>
              <label
                htmlFor="limit-weekend"
                className="block text-xs font-medium text-muted mb-1.5"
              >
                Weekend (Sab–Min) · ribu Rp
              </label>
              <input
                id="limit-weekend"
                type="number"
                min={0}
                step={1}
                value={weekend}
                onChange={(e) => setWeekend(e.target.value)}
                placeholder="Contoh: 100"
                className="w-full rounded-xl border border-border bg-surface-subtle/50 px-3 py-2.5 text-sm font-semibold tabular-nums text-foreground placeholder:text-muted-light focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                required
              />
              <p className="mt-1 text-[11px] text-muted tabular-nums">
                {weekend && !Number.isNaN(weNum) && weNum >= 0
                  ? formatRupiah(Math.round(weNum))
                  : "Rp 0"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {effectiveSince ? (
              <span className="text-[11px] text-muted">
                Aktif sejak <span className="font-medium text-foreground">{effectiveSince}</span>
              </span>
            ) : (
              <span className="text-[11px] text-muted">Belum diatur</span>
            )}
            <Button type="submit" disabled={!valid || saving}>
              {saving ? "Menyimpan..." : "Simpan Batas"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

