"use client";

import {
  format,
  subMonths,
  startOfMonth,
  endOfMonth,
  parseISO,
  isAfter,
  isBefore,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PeriodType } from "@/lib/types";

interface PeriodSelectorProps {
  periodType: PeriodType;
  onPeriodTypeChange: (type: PeriodType) => void;
  currentDate: Date;
  onDateChange: (date: Date) => void;
  customStart: string;
  customEnd: string;
  onCustomRangeChange: (start: string, end: string) => void;
}

const periodOptions: { value: PeriodType; label: string }[] = [
  { value: "month", label: "Bulan" },
  { value: "custom", label: "Rentang Tanggal" },
];

export function PeriodSelector({
  periodType,
  onPeriodTypeChange,
  currentDate,
  onDateChange,
  customStart,
  customEnd,
  onCustomRangeChange,
}: PeriodSelectorProps) {
  const handlePrev = () => {
    if (periodType === "month") {
      onDateChange(subMonths(currentDate, 1));
    }
  };

  const handleNext = () => {
    if (periodType === "month") {
      onDateChange(subMonths(currentDate, -1));
    }
  };

  const getLabel = () => {
    if (periodType === "month") {
      return format(currentDate, "MMMM yyyy", { locale: localeId });
    }
    const a = parseISO(customStart);
    const b = parseISO(customEnd);
    return `${format(a, "d MMM yyyy", { locale: localeId })} – ${format(b, "d MMM yyyy", { locale: localeId })}`;
  };

  const handleTabChange = (next: PeriodType) => {
    if (next === "custom" && periodType === "month") {
      onCustomRangeChange(
        format(startOfMonth(currentDate), "yyyy-MM-dd"),
        format(endOfMonth(currentDate), "yyyy-MM-dd")
      );
    }
    onPeriodTypeChange(next);
  };

  const setStart = (v: string) => {
    if (!v) return;
    const end = parseISO(customEnd);
    const start = parseISO(v);
    if (isAfter(start, end)) {
      onCustomRangeChange(v, v);
    } else {
      onCustomRangeChange(v, customEnd);
    }
  };

  const setEnd = (v: string) => {
    if (!v) return;
    const start = parseISO(customStart);
    const end = parseISO(v);
    if (isBefore(end, start)) {
      onCustomRangeChange(v, v);
    } else {
      onCustomRangeChange(customStart, v);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-1 bg-surface-subtle rounded-xl p-1">
        {periodOptions.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => handleTabChange(opt.value)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              periodType === opt.value
                ? "bg-surface text-foreground shadow-sm ring-1 ring-border"
                : "text-muted hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {periodType === "custom" ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-muted mb-1">
                Dari tanggal
              </label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setStart(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-surface-subtle/60 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted mb-1">
                Sampai tanggal
              </label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-surface-subtle/60 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>
          </div>
          <p className="text-[11px] text-muted text-center">{getLabel()}</p>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Bulan sebelumnya"
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="text-sm font-semibold text-foreground capitalize text-center px-2">
            {getLabel()}
          </span>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Bulan berikutnya"
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
