import { NextResponse } from "next/server";
import {
  extractWidgetToken,
  fetchWidgetSummary,
  resolveSafeTimeZone,
} from "@/lib/widgetServer";

export const dynamic = "force-dynamic";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "Access-Control-Allow-Origin": "*",
};

export async function GET(request: Request) {
  const token = extractWidgetToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Token widget diperlukan." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  const url = new URL(request.url);
  const timeZone = resolveSafeTimeZone(url.searchParams.get("tz"));

  try {
    const summary = await fetchWidgetSummary(token, timeZone);
    if (!summary) {
      return NextResponse.json(
        { error: "Token widget tidak valid atau dinonaktifkan." },
        { status: 401, headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json(summary, {
      status: 200,
      headers: NO_CACHE_HEADERS,
    });
  } catch (err) {
    console.error("Widget API error:", err);
    return NextResponse.json(
      { error: "Gagal memuat ringkasan widget." },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
