/* Color parsing, conversion, WCAG contrast, and ramp math.
   Pure functions only — no DOM. */

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function parseHex(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16)
  };
}

export function parseColor(input) {
  if (input == null) return null;
  const s = String(input).trim().toLowerCase();
  if (!s) return null;

  if (s.startsWith('#') || /^[0-9a-f]{3}$|^[0-9a-f]{6}$/.test(s)) return parseHex(s);

  const rgbMatch = s.match(/^rgba?\(([^)]+)\)$/);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length < 3) return null;
    if (parts.length > 3 && !isOpaqueAlpha(parts[3])) return null;
    const channels = parts.slice(0, 3).map((p) => {
      const n = parseFloat(p);
      return p.endsWith('%') ? n * 2.55 : n;
    });
    if (channels.some((n) => !Number.isFinite(n))) return null;
    const [r, g, b] = channels.map((n) => clamp(Math.round(n), 0, 255));
    return { r, g, b };
  }

  const hslMatch = s.match(/^hsla?\(([^)]+)\)$/);
  if (hslMatch) {
    const parts = hslMatch[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length < 3) return null;
    if (parts.length > 3 && !isOpaqueAlpha(parts[3])) return null;
    const h = parseFloat(parts[0]);
    const sat = parseFloat(parts[1]);
    const light = parseFloat(parts[2]);
    if (![h, sat, light].every(Number.isFinite)) return null;
    return hslToRgb({ h, s: sat, l: light });
  }

  return null;
}

/** Alpha is only accepted when it is fully opaque; transparency is unsupported. */
function isOpaqueAlpha(raw) {
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) return false;
  return raw.endsWith('%') ? value >= 100 : value >= 1;
}

export function rgbToHex({ r, g, b }) {
  const hex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

export function hslToRgb({ h, s, l }) {
  const hue = ((h % 360) + 360) % 360 / 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;

  if (sat === 0) {
    const v = Math.round(light * 255);
    return { r: v, g: v, b: v };
  }

  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat;
  const p = 2 * light - q;
  const channel = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  return {
    r: Math.round(channel(hue + 1 / 3) * 255),
    g: Math.round(channel(hue) * 255),
    b: Math.round(channel(hue - 1 / 3) * 255)
  };
}

export function formatRgb({ r, g, b }) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function formatHsl(rgb) {
  const { h, s, l } = rgbToHsl(rgb);
  return `hsl(${h}, ${s}%, ${l}%)`;
}

export function relLuminance({ r, g, b }) {
  const channel = (v) => {
    const c = clamp(v, 0, 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a, b) {
  const la = relLuminance(a);
  const lb = relLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export function mix(a, b, t) {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t)
  };
}

/** 9-step ramp: black mixes on the left, white mixes on the right. */
export function colorRamp(base, steps = 9) {
  const black = { r: 0, g: 0, b: 0 };
  const white = { r: 255, g: 255, b: 255 };
  const out = [];
  for (let i = 0; i < steps; i++) {
    const p = steps === 1 ? 0 : (i / (steps - 1)) * 2 - 1;
    const mixed = p < 0 ? mix(base, black, -p * 0.85) : mix(base, white, p * 0.85);
    out.push(rgbToHex(mixed));
  }
  return out;
}

/**
 * Find the nearest lightness of `fg` that reaches `target` contrast on `bg`.
 * Keeps hue and saturation, only moves lightness.
 */
export function suggestContrast(fg, bg, target = 4.5) {
  if (contrastRatio(fg, bg) >= target) return rgbToHex(fg);
  const { h, s, l } = rgbToHsl(fg);

  for (let delta = 1; delta <= 100; delta++) {
    for (const next of [l - delta, l + delta]) {
      if (next < 0 || next > 100) continue;
      const candidate = hslToRgb({ h, s, l: next });
      if (contrastRatio(candidate, bg) >= target) return rgbToHex(candidate);
    }
  }

  const black = { r: 0, g: 0, b: 0 };
  const white = { r: 255, g: 255, b: 255 };
  return contrastRatio(black, bg) >= contrastRatio(white, bg) ? '#000000' : '#ffffff';
}
