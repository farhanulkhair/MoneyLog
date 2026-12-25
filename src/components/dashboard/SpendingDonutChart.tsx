"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import type { CategorySummary } from "@/lib/types";
import { formatRupiah } from "@/lib/queries";
import { resolveCategoryColor } from "@/lib/chartColors";

interface SpendingDonutChartProps {
  summaries: CategorySummary[];
  totalSpending: number;
  activeIndex: number | null;
  onActiveIndexChange: (index: number | null) => void;
  onViewDetails?: (summary: CategorySummary) => void;
}

interface TooltipPayloadItem {
  payload?: {
    name: string;
    icon: string;
    value: number;
    color: string;
  };
}

function CustomDonutTooltip({
  active,
  payload,
  totalSpending,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  totalSpending: number;
}) {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0]?.payload;
  if (!data || data.name === "Kosong") return null;

  const percentage =
    totalSpending > 0 ? ((data.value / totalSpending) * 100).toFixed(1) : "0";

  return (
    <div className="bg-hero-bg text-hero-fg px-3.5 py-2.5 rounded-xl shadow-xl border border-white/10 text-xs pointer-events-none z-50 min-w-[140px]">
      <div className="flex items-center gap-2 mb-1">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: data.color }}
        />
        <span className="text-sm">{data.icon}</span>
        <p className="font-semibold truncate max-w-[120px]">{data.name}</p>
      </div>
      <div className="flex items-baseline justify-between gap-3 text-[11px] pt-1 border-t border-white/10">
        <span className="font-bold tabular-nums">{formatRupiah(data.value)}</span>
        <span className="text-hero-muted font-medium tabular-nums">
          {percentage}%
        </span>
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};

export function SpendingDonutChart({
  summaries,
  totalSpending,
  activeIndex,
  onActiveIndexChange,
  onViewDetails,
}: SpendingDonutChartProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const hasData = summaries.length > 0 && totalSpending > 0;

  const chartData = hasData
    ? summaries.map((s, i) => ({
        id: s.category.id,
        name: s.category.name,
        icon: s.category.icon,
        value: s.total,
        count: s.count,
        color: resolveCategoryColor(s.category.color, i),
        originalSummary: s,
      }))
    : [
        {
          id: "empty",
          name: "Kosong",
          icon: "💰",
          value: 1,
          count: 0,
          color: "var(--border)",
          originalSummary: null,
        },
      ];

  const effectiveIndex = hoveredIndex !== null ? hoveredIndex : activeIndex;
  const activeItem =
    effectiveIndex !== null && hasData ? chartData[effectiveIndex] : null;

  const handlePieClick = (_: unknown, index: number) => {
    if (!hasData) return;
    onActiveIndexChange(activeIndex === index ? null : index);
  };

  return (
    <div className="relative w-full flex flex-col items-center justify-center min-w-0">
      <div className="relative w-full h-[220px] sm:h-[236px] flex items-center justify-center">
        {mounted && (
          <ResponsiveContainer width="100%" height={220} minWidth={1} minHeight={220}>
            <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <Tooltip
                content={<CustomDonutTooltip totalSpending={totalSpending} />}
                wrapperStyle={{ outline: "none", zIndex: 50 }}
              />
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={62}
                outerRadius={88}
                paddingAngle={hasData && chartData.length > 1 ? 2.5 : 0}
                cornerRadius={hasData && chartData.length > 1 ? 4 : 0}
                dataKey="value"
                strokeWidth={hasData ? 2 : 0}
                stroke="var(--surface)"
                onClick={handlePieClick}
                onMouseEnter={(_, index) => hasData && setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                animationDuration={500}
                animationEasing="ease-out"
                isAnimationActive={true}
              >
                {chartData.map((entry, index) => {
                  const isActive = effectiveIndex === index && hasData;
                  const isAnyActive = effectiveIndex !== null && hasData;
                  const opacity = isAnyActive ? (isActive ? 1 : 0.35) : 1;

                  return (
                    <Cell
                      key={`cell-${entry.id || index}`}
                      fill={entry.color}
                      opacity={opacity}
                      style={{
                        cursor: hasData ? "pointer" : "default",
                        transform: isActive ? "scale(1.03)" : "scale(1)",
                        transformOrigin: "center center",
                        transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
                        outline: "none",
                      }}
                    />
                  );
                })}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        )}

        {/* Center Hole Content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          {activeItem ? (
            <div className="flex flex-col items-center justify-center max-w-[120px]">
              <span className="text-lg mb-0.5">{activeItem.icon}</span>
              <p className="text-[11px] font-semibold text-foreground truncate max-w-[110px] leading-tight">
                {activeItem.name}
              </p>
              <p className="text-xs font-bold text-primary tabular-nums mt-0.5">
                {formatRupiah(activeItem.value)}
              </p>
              <span className="text-[10px] font-medium text-muted tabular-nums">
                {((activeItem.value / totalSpending) * 100).toFixed(0)}%
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center max-w-[125px]">
              <span className="text-[10px] uppercase font-semibold text-muted tracking-wider">
                Total
              </span>
              <p className="text-sm sm:text-base font-bold text-foreground tabular-nums truncate max-w-[120px] leading-tight mt-0.5">
                {hasData ? formatRupiah(totalSpending) : "Rp 0"}
              </p>
              <span className="text-[10px] text-muted font-medium mt-0.5">
                {hasData ? `${summaries.length} Kategori` : "Kosong"}
              </span>
            </div>
          )}
        </div>
      </div>

      {activeIndex !== null &&
        hasData &&
        summaries[activeIndex] &&
        onViewDetails && (
          <button
            type="button"
            onClick={() => onViewDetails(summaries[activeIndex])}
            className="mt-2 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors px-3.5 py-1.5 bg-primary-soft rounded-full border border-primary/15 flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
          >
            <span>{summaries[activeIndex].category.icon}</span>
            <span className="truncate max-w-[160px]">
              Lihat {summaries[activeIndex].category.name}
            </span>
            <span className="font-bold tabular-nums">
              ({summaries[activeIndex].percentage.toFixed(0)}%)
            </span>
          </button>
        )}
    </div>
  );
}
