"use client";

import { useSyncExternalStore } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import type { CategorySummary } from "@/lib/types";
import { formatRupiah, formatRupiahCompact } from "@/lib/queries";
import { resolveCategoryColor } from "@/lib/chartColors";

interface CategoryBarChartProps {
  summaries: CategorySummary[];
  onCategoryClick?: (summary: CategorySummary) => void;
}

interface BarTooltipPayload {
  payload?: {
    name: string;
    icon: string;
    total: number;
    count: number;
    percentage: number;
    color: string;
  };
}

function CustomBarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: BarTooltipPayload[];
}) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-hero-bg text-hero-fg px-3.5 py-2.5 rounded-xl shadow-xl border border-white/10 text-xs pointer-events-none min-w-[145px]">
      <div className="flex items-center gap-2 mb-1">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.icon}</span>
        <p className="font-semibold truncate max-w-[130px]">{item.name}</p>
      </div>
      <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-white/10 text-[11px]">
        <span className="font-bold tabular-nums">{formatRupiah(item.total)}</span>
        <span className="text-hero-muted tabular-nums">
          {item.count}x · {item.percentage.toFixed(0)}%
        </span>
      </div>
    </div>
  );
}

const emptySubscribe = () => () => { };

export function CategoryBarChart({
  summaries,
  onCategoryClick,
}: CategoryBarChartProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (summaries.length === 0) {
    return (
      <p className="text-center text-sm text-muted py-10">
        Belum ada pengeluaran di periode ini
      </p>
    );
  }

  const data = summaries.map((s, i) => ({
    id: s.category.id,
    name: s.category.name,
    shortName:
      s.category.name.length > 10
        ? `${s.category.name.slice(0, 9)}…`
        : s.category.name,
    icon: s.category.icon,
    total: s.total,
    count: s.count,
    percentage: s.percentage,
    color: resolveCategoryColor(s.category.color, i),
    summary: s,
  }));

  const needsScroll = data.length > 6;
  const minChartWidth = needsScroll ? data.length * 76 : undefined;

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div
        className="h-[240px] sm:h-[260px]"
        style={{
          minWidth: minChartWidth ? `${minChartWidth}px` : "100%",
        }}
      >
        {mounted && (
          <ResponsiveContainer width="100%" height={240} minWidth={1} minHeight={240}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: -8, bottom: 8 }}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="shortName"
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                interval={0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickFormatter={(v: number) => formatRupiahCompact(v)}
                width={54}
              />
              <Tooltip
                cursor={{ fill: "var(--surface-subtle)", opacity: 0.6 }}
                content={<CustomBarTooltip />}
              />
              <Bar
                dataKey="total"
                radius={[8, 8, 0, 0]}
                maxBarSize={44}
                animationDuration={450}
                onClick={(_, index) => {
                  const target = data[index];
                  if (target && onCategoryClick) {
                    onCategoryClick(target.summary);
                  }
                }}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.id}
                    fill={entry.color}
                    style={{
                      cursor: onCategoryClick ? "pointer" : "default",
                    }}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      {needsScroll && (
        <p className="text-[11px] text-muted text-center mt-1">
          Geser ke samping untuk melihat semua kategori
        </p>
      )}
    </div>
  );
}

