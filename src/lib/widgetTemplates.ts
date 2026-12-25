export type WidgetThemeOption = "navy" | "dark" | "light";

export function buildWidgetUrls({
  baseUrl,
  token,
  theme = "navy",
}: {
  baseUrl: string;
  token: string;
  theme?: WidgetThemeOption;
}) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const encodedToken = encodeURIComponent(token);
  return {
    appUrl: cleanBase,
    jsonUrl: `${cleanBase}/api/widget?token=${encodedToken}&tz=Asia/Jakarta`,
    smallImageUrl: `${cleanBase}/api/widget/image?token=${encodedToken}&size=small&theme=${theme}&tz=Asia/Jakarta`,
    mediumImageUrl: `${cleanBase}/api/widget/image?token=${encodedToken}&size=medium&theme=${theme}&tz=Asia/Jakarta`,
    largeImageUrl: `${cleanBase}/api/widget/image?token=${encodedToken}&size=large&theme=${theme}&tz=Asia/Jakarta`,
  };
}

export function buildKwgtFormulas({
  baseUrl,
  token,
}: {
  baseUrl: string;
  token: string;
}) {
  const { jsonUrl } = buildWidgetUrls({ baseUrl, token });
  return {
    expense: `$wg("${jsonUrl}", json, .expenseTodayText)$`,
    saving: `$wg("${jsonUrl}", json, .savingTodayText)$`,
    limit: `$wg("${jsonUrl}", json, .limitTodayText)$`,
    date: `$wg("${jsonUrl}", json, .dateLabel)$`,
    lastTxName: `$wg("${jsonUrl}", json, .recentExpenses[0].description)$`,
    lastTxAmount: `$wg("${jsonUrl}", json, .recentExpenses[0].amountText)$`,
  };
}

/**
 * Generates a standalone Scriptable (iOS) JavaScript widget supporting
 * small (square), medium (with Donut Chart), and large (chart + recent expenses).
 */
export function buildScriptableCode({
  baseUrl,
  token,
  theme = "navy",
}: {
  baseUrl: string;
  token: string;
  theme?: WidgetThemeOption;
}): string {
  const { appUrl, jsonUrl } = buildWidgetUrls({ baseUrl, token, theme });

  return `// Variables used by Scriptable.
// icon-color: deep-blue; icon-glyph: wallet;
// MoneyLog Home Screen Widget (Small / Medium / Large)

const APP_URL = ${JSON.stringify(appUrl)};
const API_URL = ${JSON.stringify(jsonUrl)};
const THEME = ${JSON.stringify(theme)}; // "navy" | "dark" | "light"

const PALETTES = {
  navy: {
    bg: "#243673",
    card: "#2E4387",
    text: "#F4F8FD",
    muted: "#B6D2EF",
    expense: "#FCA5A5",
    savingPos: "#4ADE80",
    savingNeg: "#FCA5A5",
    track: "#3B5299",
  },
  dark: {
    bg: "#172342",
    card: "#203059",
    text: "#F0F5FC",
    muted: "#9EB4D4",
    expense: "#F87171",
    savingPos: "#4ADE80",
    savingNeg: "#F87171",
    track: "#2A3E70",
  },
  light: {
    bg: "#FFFFFF",
    card: "#F4F7FB",
    text: "#181129",
    muted: "#525D73",
    expense: "#DC2626",
    savingPos: "#15803D",
    savingNeg: "#DC2626",
    track: "#E2EAF4",
  },
};

const C = PALETTES[THEME] || PALETTES.navy;

async function loadSummary() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), "moneylog-widget-cache.json");
  try {
    const req = new Request(API_URL);
    req.timeoutInterval = 10;
    const data = await req.loadJSON();
    if (data && !data.error) {
      fm.writeString(cachePath, JSON.stringify(data));
      return { data, offline: false };
    }
    throw new Error(data?.error || "Invalid response");
  } catch (err) {
    if (fm.fileExists(cachePath)) {
      const cached = JSON.parse(fm.readString(cachePath));
      return { data: cached, offline: true };
    }
    return { data: null, offline: true, error: String(err) };
  }
}

function drawDonutImage(categories, total, size) {
  const ctx = new DrawContext();
  ctx.size = new Size(size, size);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const stroke = Math.round(size * 0.17);
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - stroke) / 2 - 2;

  function drawArc(startAngle, endAngle, hexColor) {
    const steps = Math.max(8, Math.ceil(Math.abs(endAngle - startAngle) * 28));
    const path = new Path();
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / steps;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) path.move(new Point(x, y));
      else path.addLine(new Point(x, y));
    }
    ctx.addPath(path);
    ctx.setStrokeColor(new Color(hexColor));
    ctx.setLineWidth(stroke);
    ctx.strokePath();
  }

  // Base track
  drawArc(0, Math.PI * 2, C.track);

  if (total > 0 && categories && categories.length > 0) {
    let angle = -Math.PI / 2;
    for (const cat of categories) {
      const frac = (cat.total || 0) / total;
      if (frac <= 0) continue;
      const sweep = frac * Math.PI * 2;
      drawArc(angle, angle + sweep, cat.color || "#3F84C8");
      angle += sweep;
    }
  }

  // Center label
  ctx.setFont(Font.boldSystemFont(Math.round(size * 0.12)));
  ctx.setTextColor(new Color(C.muted));
  ctx.setTextAlignedCenter();
  const centerLabel = total > 0 && categories ? categories.length + " Kat." : "Kosong";
  ctx.drawTextInRect(centerLabel, new Rect(0, cy - size * 0.08, size, size * 0.2));

  return ctx.getImage();
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function addDot(stack, hexColor, size) {
  const dot = stack.addStack();
  dot.size = new Size(size, size);
  dot.cornerRadius = size / 2;
  dot.backgroundColor = new Color(hexColor || "#3F84C8");
}

async function buildWidget() {
  const { data, offline } = await loadSummary();
  const family = config.widgetFamily || "medium";

  const w = new ListWidget();
  w.backgroundColor = new Color(C.bg);
  w.url = APP_URL;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  w.setPadding(14, 15, 14, 15);

  if (!data) {
    const t = w.addText("MoneyLog");
    t.font = Font.boldSystemFont(14);
    t.textColor = new Color(C.text);
    w.addSpacer(6);
    const e = w.addText("Gagal memuat data. Cek koneksi atau token widget di Profil.");
    e.font = Font.systemFont(11);
    e.textColor = new Color(C.muted);
    return w;
  }

  const savingColor =
    data.savingToday === null
      ? C.muted
      : data.savingIsNegative
        ? C.savingNeg
        : C.savingPos;

  // ── SMALL (Persegi) ─────────────────────────────────────────
  if (family === "small") {
    const top = w.addStack();
    top.layoutHorizontally();
    top.centerAlignContent();
    const brand = top.addText("MoneyLog");
    brand.font = Font.boldSystemFont(12);
    brand.textColor = new Color(C.text);
    top.addSpacer();
    const upd = top.addText(offline ? "Cache" : data.updatedAt);
    upd.font = Font.mediumSystemFont(10);
    upd.textColor = new Color(C.muted);

    const dateTxt = w.addText(data.dateLabel);
    dateTxt.font = Font.mediumSystemFont(10);
    dateTxt.textColor = new Color(C.muted);

    w.addSpacer(8);

    const expLbl = w.addText("Pengeluaran");
    expLbl.font = Font.mediumSystemFont(10);
    expLbl.textColor = new Color(C.muted);

    const expVal = w.addText(data.expenseTodayText);
    expVal.font = Font.boldSystemFont(18);
    expVal.textColor = new Color(C.expense);
    expVal.minimumScaleFactor = 0.7;
    expVal.lineLimit = 1;

    w.addSpacer(8);

    const box = w.addStack();
    box.backgroundColor = new Color(C.card);
    box.cornerRadius = 10;
    box.setPadding(6, 8, 6, 8);
    box.layoutVertically();
    const savLbl = box.addText("Saving");
    savLbl.font = Font.mediumSystemFont(9);
    savLbl.textColor = new Color(C.muted);
    const savVal = box.addText(data.savingTodayText);
    savVal.font = Font.boldSystemFont(13);
    savVal.textColor = new Color(savingColor);
    savVal.minimumScaleFactor = 0.75;
    savVal.lineLimit = 1;

    w.addSpacer();
    const lim = w.addText("Batas: " + data.limitTodayText);
    lim.font = Font.mediumSystemFont(9);
    lim.textColor = new Color(C.muted);
    lim.lineLimit = 1;
    return w;
  }

  // ── MEDIUM (Chart) & LARGE (Chart + Riwayat) ───────────────
  const header = w.addStack();
  header.layoutHorizontally();
  header.centerAlignContent();
  const title = header.addText("MoneyLog");
  title.font = Font.boldSystemFont(13);
  title.textColor = new Color(C.text);
  header.addSpacer(6);
  const dTxt = header.addText(data.dateLabel + " · " + data.sessionLabel);
  dTxt.font = Font.mediumSystemFont(10);
  dTxt.textColor = new Color(C.muted);
  dTxt.lineLimit = 1;
  header.addSpacer();
  const timeTxt = header.addText(offline ? "Cache" : data.updatedAt);
  timeTxt.font = Font.mediumSystemFont(10);
  timeTxt.textColor = new Color(C.muted);

  w.addSpacer(10);

  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();

  // Left summary column
  const left = row.addStack();
  left.layoutVertically();

  const expLbl = left.addText("Pengeluaran Hari Ini");
  expLbl.font = Font.mediumSystemFont(10);
  expLbl.textColor = new Color(C.muted);

  const expVal = left.addText(data.expenseTodayText);
  expVal.font = Font.boldSystemFont(21);
  expVal.textColor = new Color(C.expense);
  expVal.minimumScaleFactor = 0.7;
  expVal.lineLimit = 1;

  left.addSpacer(8);

  const pills = left.addStack();
  pills.layoutHorizontally();
  pills.spacing = 6;

  const savCard = pills.addStack();
  savCard.layoutVertically();
  savCard.backgroundColor = new Color(C.card);
  savCard.cornerRadius = 10;
  savCard.setPadding(6, 8, 6, 8);
  const sL = savCard.addText("Saving");
  sL.font = Font.mediumSystemFont(9);
  sL.textColor = new Color(C.muted);
  const sV = savCard.addText(data.savingTodayText);
  sV.font = Font.boldSystemFont(12);
  sV.textColor = new Color(savingColor);
  sV.minimumScaleFactor = 0.75;
  sV.lineLimit = 1;

  const limCard = pills.addStack();
  limCard.layoutVertically();
  limCard.backgroundColor = new Color(C.card);
  limCard.cornerRadius = 10;
  limCard.setPadding(6, 8, 6, 8);
  const lL = limCard.addText("Batas");
  lL.font = Font.mediumSystemFont(9);
  lL.textColor = new Color(C.muted);
  const lV = limCard.addText(data.limitTodayText);
  lV.font = Font.boldSystemFont(12);
  lV.textColor = new Color(C.text);
  lV.minimumScaleFactor = 0.75;
  lV.lineLimit = 1;

  row.addSpacer(10);

  // Right chart column
  const right = row.addStack();
  right.layoutVertically();
  right.centerAlignContent();
  right.backgroundColor = new Color(C.card);
  right.cornerRadius = 12;
  right.setPadding(8, 10, 8, 10);

  const donutImg = drawDonutImage(data.categories, data.expenseToday, 120);
  const imgEl = right.addImage(donutImg);
  imgEl.imageSize = new Size(64, 64);
  imgEl.centerAlignImage();

  const topCats = (data.categories || []).slice(0, 2);
  if (topCats.length > 0) {
    right.addSpacer(4);
    for (const cat of topCats) {
      const cRow = right.addStack();
      cRow.layoutHorizontally();
      cRow.centerAlignContent();
      cRow.spacing = 4;
      addDot(cRow, cat.color, 6);
      const cn = cRow.addText(cat.name);
      cn.font = Font.mediumSystemFont(9);
      cn.textColor = new Color(C.text);
      cn.lineLimit = 1;
      cRow.addSpacer(4);
      const cp = cRow.addText(Math.round(cat.percentage) + "%");
      cp.font = Font.boldSystemFont(9);
      cp.textColor = new Color(C.muted);
    }
  }

  // ── LARGE ONLY: Recent Expense History ──────────────────────
  if (family === "large") {
    w.addSpacer(12);

    const listBox = w.addStack();
    listBox.layoutVertically();
    listBox.backgroundColor = new Color(C.card);
    listBox.cornerRadius = 12;
    listBox.setPadding(10, 12, 10, 12);

    const lh = listBox.addStack();
    lh.layoutHorizontally();
    const lTitle = lh.addText("Riwayat Pengeluaran Hari Ini");
    lTitle.font = Font.boldSystemFont(11);
    lTitle.textColor = new Color(C.text);
    lh.addSpacer();
    const lCount = lh.addText(data.totalTransactions + " transaksi");
    lCount.font = Font.mediumSystemFont(10);
    lCount.textColor = new Color(C.muted);

    listBox.addSpacer(8);

    const items = (data.recentExpenses || []).slice(0, 5);
    if (items.length === 0) {
      const empty = listBox.addText("Belum ada pengeluaran tercatat hari ini.");
      empty.font = Font.systemFont(11);
      empty.textColor = new Color(C.muted);
    } else {
      for (let i = 0; i < items.length; i++) {
        const exp = items[i];
        const eRow = listBox.addStack();
        eRow.layoutHorizontally();
        eRow.centerAlignContent();
        eRow.spacing = 6;

        addDot(eRow, exp.categoryColor, 7);

        const nameCol = eRow.addStack();
        nameCol.layoutVertically();
        const desc = nameCol.addText(capitalize(exp.description));
        desc.font = Font.semiboldSystemFont(11);
        desc.textColor = new Color(C.text);
        desc.lineLimit = 1;
        const catSub = nameCol.addText(exp.categoryName);
        catSub.font = Font.mediumSystemFont(9);
        catSub.textColor = new Color(C.muted);
        catSub.lineLimit = 1;

        eRow.addSpacer();

        const amt = eRow.addText(exp.amountText);
        amt.font = Font.boldSystemFont(11);
        amt.textColor = new Color(C.expense);
        amt.lineLimit = 1;

        if (i < items.length - 1) listBox.addSpacer(6);
      }

      const extra = Math.max((data.totalTransactions || 0) - items.length, 0);
      if (extra > 0) {
        listBox.addSpacer(6);
        const more = listBox.addText("+" + extra + " transaksi lainnya di MoneyLog");
        more.font = Font.mediumSystemFont(9);
        more.textColor = new Color(C.muted);
      }
    }
  }

  return w;
}

const widget = await buildWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
`;
}
