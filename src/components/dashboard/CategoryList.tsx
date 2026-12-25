"use client";

import { ChevronRight } from "lucide-react";
import type { CategorySummary } from "@/lib/types";
import { formatRupiah } from "@/lib/queries";
import { resolveCategoryColor } from "@/lib/chartColors";

interface CategoryListProps {
  summaries: CategorySummary[];
  maxTotal: number;
  activeIndex: number | null;
  onActiveIndexChange?: (index: number | null) => void;
  onCategoryClick?: (summary: CategorySummary) => void;
}

export function CategoryList({
  summaries,
  maxTotal,
  activeIndex,
  onActiveIndexChange,
  onCategoryClick,
}: CategoryListProps) {
  if (summaries.length === 0) {
    return (
      <p className="text-center text-sm text-muted py-6">
        Belum ada pengeluaran
      </p>
    );
  }

  return (
    <div className="space-y-1.5 w-full min-w-0">
      {summaries.map((summary, index) => {
        const isActive = activeIndex === index;
        const isAnyActive = activeIndex !== null;
        const barColor = resolveCategoryColor(summary.category.color, index);

        return (
          <CategoryRow
            key={summary.category.id}
            summary={summary}
            maxTotal={maxTotal}
            barColor={barColor}
            isActive={isActive}
            isAnyActive={isAnyActive}
            onClick={() => {
              if (isActive) {
                onCategoryClick?.(summary);
              } else {
                onActiveIndexChange?.(index);
              }
            }}
            onDetailClick={
              onCategoryClick
                ? (e) => {
                    e.stopPropagation();
                    onCategoryClick(summary);
                  }
                : undefined
            }
          />
        );
      })}
    </div>
  );
}

function CategoryRow({
  summary,
  maxTotal,
  barColor,
  isActive,
  isAnyActive,
  onClick,
  onDetailClick,
}: {
  summary: CategorySummary;
  maxTotal: number;
  barColor: string;
  isActive: boolean;
  isAnyActive: boolean;
  onClick: () => void;
  onDetailClick?: (e: React.MouseEvent) => void;
}) {
  const barWidth = maxTotal > 0 ? (summary.total / maxTotal) * 100 : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      style={
        isActive
          ? {
              backgroundColor: `${barColor}12`,
              borderColor: `${barColor}40`,
            }
          : undefined
      }
      className={`flex items-center gap-3 w-full min-w-0 text-left rounded-xl p-2 border border-transparent transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer ${
        isAnyActive && !isActive ? "opacity-50 hover:opacity-85" : "opacity-100"
      } ${isActive ? "" : "hover:bg-surface-subtle/70"}`}
      aria-label={`Pilih kategori ${summary.category.name}`}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 ring-1 ring-black/5 dark:ring-white/10"
        style={{ backgroundColor: `${barColor}20` }}
      >
        {summary.category.icon}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1 gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: barColor }}
              aria-hidden
            />
            <span
              className="text-sm font-medium text-foreground truncate"
              title={summary.category.name}
            >
              {summary.category.name}
            </span>
          </div>
          <span className="text-sm font-semibold text-foreground shrink-0 tabular-nums ml-2">
            {formatRupiah(summary.total)}
          </span>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <div className="flex-1 h-1.5 bg-surface-subtle rounded-full overflow-hidden min-w-0">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${barWidth}%`,
                backgroundColor: barColor,
              }}
            />
          </div>
          <span className="text-[11px] text-muted tabular-nums w-8 text-right shrink-0">
            {summary.count}x
          </span>
        </div>
      </div>

      {onDetailClick && (
        <button
          type="button"
          onClick={onDetailClick}
          className="p-1 rounded-lg text-muted-light hover:text-foreground hover:bg-surface-subtle transition-colors shrink-0 cursor-pointer"
          aria-label={`Lihat riwayat ${summary.category.name}`}
        >
          <ChevronRight size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
