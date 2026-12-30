export interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseColor(input: string): RgbColor | null {
  if (!input || input === "transparent") return null;
  const s = input.trim();

  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: 1,
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: 1,
      };
    }
    if (hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: parseInt(hex.slice(6, 8), 16) / 255,
      };
    }
  }

  const rgbMatch = s.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i
  );
  if (rgbMatch) {
    return {
      r: Math.min(255, Math.max(0, Number(rgbMatch[1]))),
      g: Math.min(255, Math.max(0, Number(rgbMatch[2]))),
      b: Math.min(255, Math.max(0, Number(rgbMatch[3]))),
      a: rgbMatch[4] !== undefined ? Math.min(1, Math.max(0, Number(rgbMatch[4]))) : 1,
    };
  }

  return null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.min(255, Math.max(0, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function compositeOver(fg: RgbColor, bg: RgbColor): RgbColor {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

/** WCAG 2.1 sRGB relative luminance (0.0 .. 1.0) */
export function getRelativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}

/** WCAG 2.1 Contrast Ratio (1.0 .. 21.0) */
export function getContrastRatio(fgColor: string, bgColor: string): number {
  const bg = parseColor(bgColor) ?? { r: 248, g: 250, b: 252, a: 1 };
  const rawFg = parseColor(fgColor);
  if (!rawFg) return 1;
  const fg = rawFg.a < 1 ? compositeOver(rawFg, bg) : rawFg;
  const l1 = getRelativeLuminance(fg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

/**
 * Adjusts fgColor lightness (preserving hue) until its WCAG contrast ratio
 * against bgColor meets `minRatio` (default 4.5:1 for AA readability).
 */
export function ensureContrastColor(
  fgColor: string,
  bgColor: string,
  minRatio = 4.5
): string {
  const fg = parseColor(fgColor);
  const bg = parseColor(bgColor);
  if (!fg || !bg) return fgColor;
  if (getContrastRatio(fgColor, bgColor) >= minRatio) return fgColor;

  const bgLum = getRelativeLuminance(bg);
  const [h, s] = rgbToHsl(fg.r, fg.g, fg.b);

  // Move toward white if background is dark, or toward black if background is light
  const goLighter = bgLum < 0.35;
  let low = goLighter ? 0.5 : 0.02;
  let high = goLighter ? 0.98 : 0.55;
  let bestHex = goLighter ? "#f8fafc" : "#0f172a";

  // Check if moving toward the chosen pole can achieve minRatio; otherwise pick opposite pole
  const testExtreme = hslToRgb(h, s, goLighter ? 0.98 : 0.04);
  const extremeHex = rgbToHex(testExtreme.r, testExtreme.g, testExtreme.b);
  if (getContrastRatio(extremeHex, bgColor) < minRatio) {
    return bgLum < 0.45 ? "#f8fafc" : "#0f172a";
  }

  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    const candidate = hslToRgb(h, Math.min(0.92, s), mid);
    const hex = rgbToHex(candidate.r, candidate.g, candidate.b);
    const ratio = getContrastRatio(hex, bgColor);
    if (ratio >= minRatio) {
      bestHex = hex;
      if (goLighter) high = mid;
      else low = mid;
    } else {
      if (goLighter) low = mid;
      else high = mid;
    }
  }
  return bestHex;
}

const BASE_INK_HUES = [
  { hex: "#0f172a", name: "Ink" },
  { hex: "#0F5C3A", name: "Forest Emerald" },
  { hex: "#2563eb", name: "Cobalt Blue" },
  { hex: "#dc2626", name: "Crimson Red" },
  { hex: "#d97706", name: "Amber Gold" },
  { hex: "#7c3aed", name: "Violet" },
  { hex: "#0891b2", name: "Teal Cyan" },
  { hex: "#db2777", name: "Magenta" },
];

export function getAdaptiveStrokePalette(
  bgColor: string,
  minRatio = 4.5
): { hex: string; name: string; ratio: number }[] {
  const seen = new Set<string>();
  const out: { hex: string; name: string; ratio: number }[] = [];

  // Always include crisp primary contrast pole (dark ink or chalk white) first
  const primary = ensureContrastColor("#0f172a", bgColor, 7);
  seen.add(primary.toLowerCase());
  out.push({
    hex: primary,
    name: primary === "#f8fafc" ? "Chalk White" : "Slate Ink",
    ratio: Number(getContrastRatio(primary, bgColor).toFixed(1)),
  });

  for (const item of BASE_INK_HUES.slice(1)) {
    const adapted = ensureContrastColor(item.hex, bgColor, minRatio);
    const key = adapted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      hex: adapted,
      name: item.name,
      ratio: Number(getContrastRatio(adapted, bgColor).toFixed(1)),
    });
  }
  return out;
}
