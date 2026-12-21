
export const SLIP = { w: 132, h: 168 };
export const PERSPECTIVE = 900;

// monospace + fixed line heights, so wrapping/height can be computed instead of measured.
// Must match the .slip__head / .slip__note / .slip__point rules in styles.css.
export const TEXT = { cols: 17, line: 14 };
export const NOTE = { cols: 20, line: 11, gap: 5 };
export const CHECK = { cols: 17, line: 12, gap: 3, charW: 5.7 };
const BASE = 105; // paddings, brand, meta, two rules, footer

export function wrapLines(text, cols) {
  const words = String(text).split(/(?<=-)|\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let w of words) {
    while (w.length > cols) {
      if (cur) { lines.push(cur); cur = ''; }
      lines.push(w.slice(0, cols));
      w = w.slice(cols);
    }
    const joiner = cur && !cur.endsWith('-') ? ' ' : '';
    if ((cur + joiner + w).length <= cols) cur += joiner + w;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export function isChecklist(t) { return !!(t && t.items && t.items.length); }

export function pointH(text) { return wrapLines(text, CHECK.cols).length * CHECK.line; }

export function slipH(t) {
  if (!t) return SLIP.h;
  let h = BASE + wrapLines(t.text, TEXT.cols).length * TEXT.line;
  if (t.note) h += NOTE.gap + wrapLines(t.note, NOTE.cols).length * NOTE.line;
  if (isChecklist(t)) {
    h += 12;
    t.items.forEach((it, i) => { h += pointH(it.text) + (i ? CHECK.gap : 0); });
  }
  return Math.max(SLIP.h, Math.ceil(h));
}

export const PRINTER = { w: 244, lidH: 44, frontH: 156 };
export const PRINTER_H = PRINTER.lidH + PRINTER.frontH;
export const SLOT_W = 156;
export const SLOT_OFFSET = 16;

// relative to the centre of the base
export const SPIKE = {
  baseRx: 58, baseRy: 17, baseDepth: 14,
  height: 338,
  rod: 6,
};

export const FLAT = { rotateX: 64, scale: 0.8 };
export const STACK_GAP = 2.3;
export const STACK_VISIBLE = 90;
const EDGE = 8;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
export function spinFor(id) { return (hash(id) * 2 - 1) * 38; }
function nudgeFor(id) { return { dx: (hash(id + 'x') * 2 - 1) * 4, dy: (hash(id + 'y') * 2 - 1) * 2 }; }

export function slotOf(p) { return { cx: p.x + PRINTER.w / 2, y: p.y + SLOT_OFFSET }; }
export function emergedOf(p, h = SLIP.h) { const s = slotOf(p); return { x: s.cx - SLIP.w / 2, y: s.y - h }; }
export function printerBox(p) {
  return { x: p.x - 6, y: p.y - SLIP.h - 20, w: PRINTER.w + 12, h: PRINTER_H + SLIP.h + 34 };
}
export function clampPrinter(p, W, H) {
  return {
    x: Math.round(Math.min(Math.max(p.x, EDGE), W - PRINTER.w - EDGE)),
    y: Math.round(Math.min(Math.max(p.y, SLIP.h + 24), H - PRINTER_H - 14)),
  };
}

export function tipYOf(s) { return s.baseY - SPIKE.height; }
export function spikeBox(s) {
  return { x: s.cx - 80, y: tipYOf(s) - 10, w: 160, h: SPIKE.height + 44 };
}
export function clampSpike(s, W, H) {
  return {
    cx: Math.round(Math.min(Math.max(s.cx, 80), W - 80)),
    baseY: Math.round(Math.min(Math.max(s.baseY, SPIKE.height + 140), H - 36)),
  };
}

export function stackPose(k, id, s, h = SLIP.h) {
  const { dx, dy } = nudgeFor(id);
  const cy = s.baseY - 7 - k * STACK_GAP;
  return {
    x: s.cx - SLIP.w / 2 + dx,
    y: cy - h / 2 + dy,
    rotateZ: spinFor(id),
    rotateX: FLAT.rotateX,
    scale: FLAT.scale,
  };
}
export function stackTopY(count, s) {
  if (!count) return s.baseY - 6;
  return s.baseY - 7 - (Math.min(count, STACK_VISIBLE) - 1) * STACK_GAP;
}

export function clampSlip(p, W, H) {
  return {
    x: Math.round(Math.min(Math.max(p.x, EDGE - 20), W - SLIP.w + 20 - EDGE)),
    y: Math.round(Math.min(Math.max(p.y, EDGE), H - 60)),
  };
}
export function deskPose(t) {
  return { x: t.x, y: t.y, rotateZ: (t.tilt || 0) * 3.2, rotateX: 0, scale: 1 };
}

function overlaps(a, b, m = 0) {
  return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
}

// nearest free spot around the printer
export function findSlipSpot({ printer, spike, slips, W, H, h = SLIP.h, extra = [] }) {
  const blockers = [printerBox(printer), spikeBox(spike), ...extra, ...slips.map((s) => ({ x: s.x, y: s.y, w: SLIP.w, h: slipH(s) }))];
  const origin = emergedOf(printer);
  const stepX = SLIP.w + 14;
  const stepY = Math.round(SLIP.h * 0.62);
  const cands = [];
  for (let gy = -12; gy <= 12; gy++) {
    for (let gx = -14; gx <= 14; gx++) {
      const x = origin.x + gx * stepX + (gy % 2 ? stepX / 2 : 0);
      const y = printer.y + PRINTER_H - h + gy * stepY;
      if (x < EDGE || y < EDGE || x + SLIP.w > W - EDGE || y + h > H - EDGE) continue;
      const r = { x, y, w: SLIP.w, h };
      if (blockers.some((b) => overlaps(r, b, 6))) continue;
      const d = Math.hypot(x - origin.x, (y - origin.y) * 1.3);
      cands.push({ x, y, d });
    }
  }
  cands.sort((a, b) => a.d - b.d);
  if (cands.length) return { x: Math.round(cands[0].x), y: Math.round(cands[0].y) };
  // no room left, just cascade
  const n = slips.length % 12;
  return clampSlip({ x: printer.x - SLIP.w - 20 - n * 10, y: printer.y - 40 + n * 14 }, W, H);
}

export function defaultLayout(W, H) {
  const spike = clampSpike({ cx: W - 110, baseY: H - 46 }, W, H);
  const printer = clampPrinter({ x: W - 250 - PRINTER.w, y: H - PRINTER_H - 30 }, W, H);
  return { printer, spike };
}

export function isOverSpike(pt, s) {
  return Math.abs(pt.x - s.cx) < 70 && pt.y > tipYOf(s) - 20 && pt.y < s.baseY + 20;
}
