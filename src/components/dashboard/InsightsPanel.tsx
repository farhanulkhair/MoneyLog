"use client";

import type { SpendingInsight } from "@/lib/types";
import { ChevronDown, Lightbulb } from "lucide-react";

interface InsightsPanelProps {
  insights: SpendingInsight[];
  loading?: boolean;
}

const severityStyles = {
  info: "bg-surface-subtle/80 border-border text-foreground",
  warning: "bg-warning-soft border-warning/25 text-warning",
  success: "bg-success-soft border-success/25 text-success",
  danger: "bg-danger-soft border-danger/25 text-danger",
};

export function InsightsPanel({ insights, loading }: InsightsPanelProps) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-surface px-4 py-3.5">
        <div className="flex items-center gap-2 text-xs text-muted mb-3">
          <Lightbulb size={14} className="text-accent" />
          Insight
        </div>
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-12 skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (insights.length === 0) return null;

  return (
    <details className="rounded-2xl border border-border bg-surface group">
      <summary className="list-none cursor-pointer px-4 py-3.5 flex items-center justify-between select-none [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-wider">
          <Lightbulb size={14} className="text-accent" />
          Insight
          <span className="normal-case font-medium text-muted-light">
            ({insights.length})
          </span>
        </span>
        <ChevronDown
          size={17}
          className="text-muted transition-transform shrink-0 group-open:rotate-180"
        />
      </summary>
      <div className="px-4 pb-4 space-y-2 border-t border-border pt-3">
        {insights.map((insight, idx) => (
          <div
            key={idx}
            className={`px-3.5 py-2.5 rounded-xl border text-xs ${severityStyles[insight.severity]}`}
          >
            <p className="font-semibold text-[12px] leading-tight">
              {insight.title}
            </p>
            <p className="text-[11px] mt-0.5 opacity-90 leading-snug">
              {insight.description}
            </p>
          </div>
        ))}
      </div>
    </details>
  );
}
