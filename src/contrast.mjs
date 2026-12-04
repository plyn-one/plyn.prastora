// Whether the coloured text of a palette reads on every surface it is set on, in both schemes: the accent and the
// tones (danger, ok, warn) on the paper and on a raised surface, the accent also on an accent surface, the on-accent text on a solid band of the accent, each at 4.5:1
// at least (WCAG AA for text of any size). variants.mjs builds no core whose palette fails, so a site that takes a
// palette of Prastora gets text that passes, and a site's own palette is held to the same by check.mjs on its pages.
//   failures(cssText)  the pairs under 4.5:1 of the base tokens with the palette's values laid over them

const toLinear = ([L, C, h]) => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map(v => Math.min(1, Math.max(0, v)));
};
const encode = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const decode = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = oklch => toLinear(oklch).map(encode);
// a colour with alpha laid over another, as a browser composites it (in encoded sRGB)
const over = (top, alpha, under) => top.map((v, i) => v * alpha + under[i] * (1 - alpha));
const luminance = c => { const [r, g, b] = c.map(decode); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (x, y) => { const [a, b] = [luminance(x), luminance(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };

// --name: light-dark(oklch(L C h), oklch(L C h)) of the text, the last value of each name winning, var(--hue) resolved
function tokens(css) {
  const hue = /--hue:\s*([\d.]+)/.exec(css)?.[1] ?? '0';
  const out = {};
  const value = String.raw`oklch\(((?:[^()]|\([^()]*\))*)\)`;
  const re = new RegExp(String.raw`--([a-z-]+):\s*light-dark\(\s*${value}\s*,\s*${value}\s*\)`, 'g');
  for (const m of css.matchAll(re)) {
    const parse = s => s.replaceAll('var(--hue)', hue).trim().split(/\s+/).map(Number);
    out[m[1]] = [parse(m[2]), parse(m[3])];
  }
  return out;
}

export function failures(css) {
  const t = tokens(css), out = [];
  // a raised surface at its strongest veil, 8 % of the ink (4.5 % unless the reader asks for more contrast)
  const veil = 0.08;
  for (const [scheme, i] of [['light', 0], ['dark', 1]]) {
    const paper = srgb(t.paper[i]), ink = srgb(t.ink[i]);
    const surfaces = { paper, raised: over(ink, veil, paper) };
    for (const tone of ['accent', 'danger', 'ok', 'warn']) {
      if (!t[tone]) continue;
      const text = srgb(t[tone][i]);
      const on = tone === 'accent' ? { ...surfaces, accent: over(text, 0.10, paper) } : surfaces;
      for (const [surface, ground] of Object.entries(on)) {
        const r = ratio(text, ground);
        if (r < 4.5) out.push(`${tone} on ${surface}, ${scheme}: ${r.toFixed(2)} < 4.5`);
      }
    }
    // a solid band: the accent as paper, on-accent as its text
    if (t['on-accent']) {
      const r = ratio(srgb(t['on-accent'][i]), srgb(t.accent[i]));
      if (r < 4.5) out.push(`on-accent on solid, ${scheme}: ${r.toFixed(2)} < 4.5`);
    }
  }
  return out;
}
