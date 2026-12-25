import { ImageResponse } from "next/og";
import {
  extractWidgetToken,
  fetchWidgetSummary,
  resolveSafeTimeZone,
} from "@/lib/widgetServer";
import type { WidgetCategoryItem, WidgetSummaryResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type WidgetSize = "small" | "medium" | "large";
type WidgetTheme = "navy" | "dark" | "light";

interface ThemeColors {
  bg: string;
  cardBg: string;
  border: string;
  text: string;
  muted: string;
  expense: string;
  savingPos: string;
  savingNeg: string;
  pillBg: string;
  pillText: string;
  donutTrack: string;
}

const THEMES: Record<WidgetTheme, ThemeColors> = {
  navy: {
    bg: "#243673",
    cardBg: "rgba(255, 255, 255, 0.08)",
    border: "rgba(212, 234, 248, 0.16)",
    text: "#F4F8FD",
    muted: "#B6D2EF",
    expense: "#FCA5A5",
    savingPos: "#4ADE80",
    savingNeg: "#FCA5A5",
    pillBg: "rgba(212, 234, 248, 0.14)",
    pillText: "#D4EAF8",
    donutTrack: "rgba(255, 255, 255, 0.12)",
  },
  dark: {
    bg: "#172342",
    cardBg: "rgba(255, 255, 255, 0.06)",
    border: "rgba(134, 185, 225, 0.16)",
    text: "#F0F5FC",
    muted: "#9EB4D4",
    expense: "#F87171",
    savingPos: "#4ADE80",
    savingNeg: "#F87171",
    pillBg: "rgba(63, 132, 200, 0.22)",
    pillText: "#86B9E1",
    donutTrack: "rgba(255, 255, 255, 0.10)",
  },
  light: {
    bg: "#FFFFFF",
    cardBg: "#F4F7FB",
    border: "#DCE4F0",
    text: "#181129",
    muted: "#525D73",
    expense: "#DC2626",
    savingPos: "#15803D",
    savingNeg: "#DC2626",
    pillBg: "#D4EAF8",
    pillText: "#1F53AA",
    donutTrack: "#E2EAF4",
  },
};

function parseSize(raw: string | null): WidgetSize {
  if (raw === "small" || raw === "medium" || raw === "large") return raw;
  return "medium";
}

function parseTheme(raw: string | null): WidgetTheme {
  if (raw === "navy" || raw === "dark" || raw === "light") return raw;
  return "navy";
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

function capitalize(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function DonutSvg({
  categories,
  total,
  size,
  colors,
}: {
  categories: WidgetCategoryItem[];
  total: number;
  size: number;
  colors: ThemeColors;
}) {
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * radius;

  const hasData = total > 0 && categories.length > 0;
  const segments = hasData
    ? categories.reduce<
        { id: string; color: string; dash: number; offset: number }[]
      >((acc, cat) => {
        const prevUsed = acc.reduce((sum, item) => sum + item.dash, 0);
        const fraction = cat.total / total;
        const dash = Math.max(fraction * circumference, 2);
        acc.push({
          id: cat.id,
          color: cat.color,
          dash,
          offset: -prevUsed,
        });
        return acc;
      }, [])
    : [];

  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: "rotate(-90deg)" }}
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={colors.donutTrack}
          strokeWidth={strokeWidth}
        />
        {segments.map((seg) => (
          <circle
            key={seg.id}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${seg.dash} ${circumference}`}
            strokeDashoffset={seg.offset}
            strokeLinecap="butt"
          />
        ))}
      </svg>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "absolute",
          inset: 0,
        }}
      >
        <span style={{ fontSize: 13, color: colors.muted, fontWeight: 600 }}>
          {hasData ? `${categories.length} Kat.` : "Kosong"}
        </span>
      </div>
    </div>
  );
}

function SmallLayout({
  data,
  colors,
}: {
  data: WidgetSummaryResponse;
  colors: ThemeColors;
}) {
  const savingColor =
    data.savingToday === null
      ? colors.muted
      : data.savingIsNegative
        ? colors.savingNeg
        : colors.savingPos;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: colors.bg,
        color: colors.text,
        padding: 28,
        fontFamily: "sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.3 }}>
            MoneyLog
          </span>
          <span style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>
            {data.dateLabel}
          </span>
        </div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            backgroundColor: colors.pillBg,
            color: colors.pillText,
            padding: "5px 10px",
            borderRadius: 999,
          }}
        >
          {data.sessionLabel}
        </span>
      </div>

      {/* Main Metrics */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 13, color: colors.muted, fontWeight: 600 }}>
            Pengeluaran Hari Ini
          </span>
          <span
            style={{
              fontSize: 34,
              fontWeight: 800,
              color: colors.expense,
              marginTop: 4,
              letterSpacing: -0.8,
            }}
          >
            {data.expenseTodayText}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: colors.cardBg,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            padding: "12px 16px",
          }}
        >
          <span style={{ fontSize: 13, color: colors.muted, fontWeight: 600 }}>
            Saving
          </span>
          <span style={{ fontSize: 20, fontWeight: 800, color: savingColor }}>
            {data.savingTodayText}
          </span>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 12,
          color: colors.muted,
        }}
      >
        <span>Batas: {data.limitTodayText}</span>
        <span>{data.updatedAt}</span>
      </div>
    </div>
  );
}

function MediumLayout({
  data,
  colors,
}: {
  data: WidgetSummaryResponse;
  colors: ThemeColors;
}) {
  const savingColor =
    data.savingToday === null
      ? colors.muted
      : data.savingIsNegative
        ? colors.savingNeg
        : colors.savingPos;
  const topCats = data.categories.slice(0, 4);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        backgroundColor: colors.bg,
        color: colors.text,
        padding: 28,
        gap: 24,
        fontFamily: "sans-serif",
      }}
    >
      {/* Left column: Summary */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          flex: 1,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>MoneyLog</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              backgroundColor: colors.pillBg,
              color: colors.pillText,
              padding: "4px 10px",
              borderRadius: 999,
            }}
          >
            {data.dateLabel}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 13, color: colors.muted, fontWeight: 600 }}>
              Pengeluaran Hari Ini
            </span>
            <span
              style={{
                fontSize: 36,
                fontWeight: 800,
                color: colors.expense,
                marginTop: 2,
                letterSpacing: -0.8,
              }}
            >
              {data.expenseTodayText}
            </span>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                backgroundColor: colors.cardBg,
                border: `1px solid ${colors.border}`,
                borderRadius: 14,
                padding: "10px 14px",
              }}
            >
              <span style={{ fontSize: 12, color: colors.muted }}>Saving</span>
              <span
                style={{
                  fontSize: 19,
                  fontWeight: 800,
                  color: savingColor,
                  marginTop: 2,
                }}
              >
                {data.savingTodayText}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                backgroundColor: colors.cardBg,
                border: `1px solid ${colors.border}`,
                borderRadius: 14,
                padding: "10px 14px",
              }}
            >
              <span style={{ fontSize: 12, color: colors.muted }}>Batas</span>
              <span
                style={{
                  fontSize: 19,
                  fontWeight: 700,
                  color: colors.text,
                  marginTop: 2,
                }}
              >
                {data.limitTodayText}
              </span>
            </div>
          </div>
        </div>

        <span style={{ fontSize: 12, color: colors.muted }}>
          {data.totalTransactions} transaksi · Update {data.updatedAt}
        </span>
      </div>

      {/* Right column: Donut Chart + Top Categories */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
          width: 260,
          backgroundColor: colors.cardBg,
          border: `1px solid ${colors.border}`,
          borderRadius: 20,
          padding: 16,
        }}
      >
        <DonutSvg
          categories={data.categories}
          total={data.expenseToday}
          size={136}
          colors={colors}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            gap: 6,
            marginTop: 10,
          }}
        >
          {topCats.length === 0 ? (
            <span
              style={{
                fontSize: 12,
                color: colors.muted,
                textAlign: "center",
              }}
            >
              Belum ada pengeluaran
            </span>
          ) : (
            topCats.map((cat) => (
              <div
                key={cat.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 999,
                      backgroundColor: cat.color,
                    }}
                  />
                  <span style={{ color: colors.text, fontWeight: 600 }}>
                    {truncateText(cat.name, 14)}
                  </span>
                </div>
                <span style={{ color: colors.muted, fontWeight: 700 }}>
                  {Math.round(cat.percentage)}%
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function LargeLayout({
  data,
  colors,
}: {
  data: WidgetSummaryResponse;
  colors: ThemeColors;
}) {
  const savingColor =
    data.savingToday === null
      ? colors.muted
      : data.savingIsNegative
        ? colors.savingNeg
        : colors.savingPos;
  const topCats = data.categories.slice(0, 4);
  const recent = data.recentExpenses.slice(0, 5);
  const extraCount = Math.max(data.totalTransactions - recent.length, 0);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: colors.bg,
        color: colors.text,
        padding: 30,
        gap: 20,
        fontFamily: "sans-serif",
      }}
    >
      {/* Top half: Summary + Chart */}
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          gap: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 19, fontWeight: 800 }}>MoneyLog</span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                backgroundColor: colors.pillBg,
                color: colors.pillText,
                padding: "4px 12px",
                borderRadius: 999,
              }}
            >
              {data.dateLabel} · {data.sessionLabel}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 18,
            }}
          >
            <span style={{ fontSize: 14, color: colors.muted, fontWeight: 600 }}>
              Pengeluaran Hari Ini
            </span>
            <span
              style={{
                fontSize: 42,
                fontWeight: 800,
                color: colors.expense,
                marginTop: 4,
                letterSpacing: -1,
              }}
            >
              {data.expenseTodayText}
            </span>
          </div>

          <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                backgroundColor: colors.cardBg,
                border: `1px solid ${colors.border}`,
                borderRadius: 16,
                padding: "12px 16px",
              }}
            >
              <span style={{ fontSize: 13, color: colors.muted }}>Saving</span>
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: savingColor,
                  marginTop: 4,
                }}
              >
                {data.savingTodayText}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                backgroundColor: colors.cardBg,
                border: `1px solid ${colors.border}`,
                borderRadius: 16,
                padding: "12px 16px",
              }}
            >
              <span style={{ fontSize: 13, color: colors.muted }}>Batas</span>
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: colors.text,
                  marginTop: 4,
                }}
              >
                {data.limitTodayText}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Donut + Top categories */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            width: 240,
            backgroundColor: colors.cardBg,
            border: `1px solid ${colors.border}`,
            borderRadius: 20,
            padding: 16,
          }}
        >
          <DonutSvg
            categories={data.categories}
            total={data.expenseToday}
            size={134}
            colors={colors}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              gap: 6,
              marginTop: 10,
            }}
          >
            {topCats.length === 0 ? (
              <span
                style={{
                  fontSize: 12,
                  color: colors.muted,
                  textAlign: "center",
                }}
              >
                Belum ada pengeluaran
              </span>
            ) : (
              topCats.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 12,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <div
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 999,
                        backgroundColor: cat.color,
                      }}
                    />
                    <span style={{ color: colors.text, fontWeight: 600 }}>
                      {truncateText(cat.name, 13)}
                    </span>
                  </div>
                  <span style={{ color: colors.muted, fontWeight: 700 }}>
                    {Math.round(cat.percentage)}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom half: Recent Expenses List */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          backgroundColor: colors.cardBg,
          border: `1px solid ${colors.border}`,
          borderRadius: 20,
          padding: "18px 20px",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 700 }}>
            Riwayat Pengeluaran Hari Ini
          </span>
          <span style={{ fontSize: 12, color: colors.muted }}>
            {data.totalTransactions} transaksi · {data.updatedAt}
          </span>
        </div>

        {recent.length === 0 ? (
          <div
            style={{
              display: "flex",
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              color: colors.muted,
              fontSize: 15,
            }}
          >
            Belum ada pengeluaran tercatat hari ini
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              flex: 1,
            }}
          >
            {recent.map((exp) => (
              <div
                key={exp.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: 8,
                  borderBottom: `1px solid ${colors.border}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: exp.categoryColor,
                    }}
                  />
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: colors.text,
                      }}
                    >
                      {truncateText(capitalize(exp.description), 34)}
                    </span>
                    <span style={{ fontSize: 12, color: colors.muted }}>
                      {exp.categoryName}
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: colors.expense,
                  }}
                >
                  {exp.amountText}
                </span>
              </div>
            ))}
            {extraCount > 0 && (
              <span
                style={{
                  fontSize: 12,
                  color: colors.muted,
                  textAlign: "right",
                }}
              >
                +{extraCount} transaksi lainnya di MoneyLog
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const token = extractWidgetToken(request);
  const url = new URL(request.url);
  const size = parseSize(url.searchParams.get("size"));
  const theme = parseTheme(url.searchParams.get("theme"));
  const timeZone = resolveSafeTimeZone(url.searchParams.get("tz"));
  const colors = THEMES[theme];

  const dimensions: Record<WidgetSize, { width: number; height: number }> = {
    small: { width: 400, height: 400 },
    medium: { width: 760, height: 360 },
    large: { width: 760, height: 760 },
  };
  const { width, height } = dimensions[size];

  if (!token) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.bg,
            color: colors.text,
            padding: 28,
            fontFamily: "sans-serif",
            textAlign: "center",
          }}
        >
          <span style={{ fontSize: 20, fontWeight: 800 }}>MoneyLog Widget</span>
          <span style={{ fontSize: 14, color: colors.muted, marginTop: 8 }}>
            Token widget belum diisi atau tidak valid.
          </span>
        </div>
      ),
      {
        width,
        height,
        status: 401,
        headers: { "Cache-Control": "no-store, private, max-age=0" },
      }
    );
  }

  try {
    const data = await fetchWidgetSummary(token, timeZone);
    if (!data) {
      return new ImageResponse(
        (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.bg,
              color: colors.text,
              padding: 28,
              fontFamily: "sans-serif",
              textAlign: "center",
            }}
          >
            <span style={{ fontSize: 20, fontWeight: 800 }}>
              MoneyLog Widget
            </span>
            <span style={{ fontSize: 14, color: colors.muted, marginTop: 8 }}>
              Token tidak aktif. Aktifkan di Profil → Personalisasi.
            </span>
          </div>
        ),
        {
          width,
          height,
          status: 401,
          headers: { "Cache-Control": "no-store, private, max-age=0" },
        }
      );
    }

    const element =
      size === "small" ? (
        <SmallLayout data={data} colors={colors} />
      ) : size === "medium" ? (
        <MediumLayout data={data} colors={colors} />
      ) : (
        <LargeLayout data={data} colors={colors} />
      );

    return new ImageResponse(element, {
      width,
      height,
      headers: { "Cache-Control": "no-store, private, max-age=0" },
    });
  } catch (err) {
    console.error("Widget Image API error:", err);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.bg,
            color: colors.text,
            padding: 28,
            fontFamily: "sans-serif",
          }}
        >
          <span style={{ fontSize: 18, fontWeight: 700 }}>
            Gagal memuat data widget
          </span>
        </div>
      ),
      {
        width,
        height,
        status: 500,
        headers: { "Cache-Control": "no-store, private, max-age=0" },
      }
    );
  }
}
