import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import plugin from "tailwindcss/plugin";
import colors from "tailwindcss/colors";

type RGB = [number, number, number];
type Rules = Record<string, Record<string, string>>;
const scope = 'html[data-operations-theme="dark"]';
const palette = colors as unknown as Record<string, Record<string, string> | string>;
const navy: Record<string, string> = { "50": "#eef6ff", "100": "#d9ebff", "500": "#1f5f99", "700": "#123f67", "800": "#102e50", "900": "#08233d" };
const neutral = new Set(["slate", "gray", "zinc", "neutral", "stone", "navy"]);
const states: Record<string, string> = { hover: ":hover", focus: ":focus", "focus-visible": ":focus-visible", "focus-within": ":focus-within", active: ":active", disabled: ":disabled" };

function parseHex(value: string): RGB | null {
  let hex = value.replace(/^#/, "");
  if (hex.length === 3) hex = hex.split("").map((char) => char + char).join("");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16)) as RGB;
}
function luminance(rgb: RGB) {
  const linear = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}
function contrast(a: RGB, b: RGB) {
  const l = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l[0] + .05) / (l[1] + .05);
}
function mix(rgb: RGB, target: RGB, amount: number): RGB {
  return rgb.map((channel, index) => Math.round(channel + (target[index] - channel) * amount)) as RGB;
}
function css(rgb: RGB) { return "rgb(" + rgb.join(", ") + ")"; }
const panel: RGB = [22, 34, 56];
const raised: RGB = [38, 61, 93];

function resolveColor(token: string): { rgb: RGB; neutral: boolean } | null {
  const arbitrary = /^\[(#[0-9a-f]{3,6})\]$/i.exec(token);
  if (arbitrary) {
    const rgb = parseHex(arbitrary[1]);
    if (!rgb) return null;
    const high = Math.max(...rgb), low = Math.min(...rgb);
    // Blue-gray and navy are foreground neutrals; saturated accents keep their hue.
    return { rgb, neutral: high - low < 42 || (rgb[2] >= rgb[1] && rgb[1] >= rgb[0] && high - low < 95 && rgb[0] < 150) };
  }
  if (token === "white" || token === "black") return { rgb: token === "white" ? [255,255,255] : [0,0,0], neutral: true };
  const named = /^([a-z]+)-(\d+)$/.exec(token);
  if (!named) return null;
  const family = named[1], shade = named[2];
  const familyColors = palette[family];
  const value = family === "navy" ? navy[shade] : typeof familyColors === "object" ? familyColors[shade] : undefined;
  const rgb = value ? parseHex(value) : null;
  return rgb ? { rgb, neutral: neutral.has(family) } : null;
}

function mappedColor(kind: string, token: string, opacity?: string): string | null {
  const color = resolveColor(token);
  if (!color) return null;
  const { rgb } = color;
  const lightness = luminance(rgb);
  const alpha = opacity ? Number(opacity) / 100 : 1;
  if (!Number.isFinite(alpha) || alpha <= 0) return null;
  if (kind === "text" || kind === "placeholder") {
    // Keep already readable foregrounds, including white labels on primary actions.
    if (contrast(rgb, raised) >= 4.5) return null;
    if (color.neutral) return lightness < .13 && kind === "text" ? "var(--operations-text-strong)" : "var(--operations-text-muted)";
    let adjusted = rgb;
    for (let i = 1; i <= 20 && contrast(adjusted, raised) < 4.5; i++) adjusted = mix(rgb, [255,255,255], i / 20);
    return css(adjusted);
  }
  if (kind === "bg") {
    // Keep saturated action colors, dark navigation, and low-opacity decoration.
    if (lightness < .55 || alpha < .28) return null;
    if (color.neutral) return lightness > .86 ? "var(--operations-surface)" : "var(--operations-surface-raised)";
    return css(mix(panel, rgb, .19));
  }
  if (lightness < .38 || alpha < .28) return null;
  return color.neutral ? "var(--operations-border)" : css(mix(raised, rgb, .38));
}

function filesAt(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesAt(path) : entry.isFile() && /\.(tsx|ts|jsx|js)$/.test(entry.name) ? [path] : [];
  });
}

export function operationsThemeRules(sources: string[]): Rules {
  const rules: Rules = {};
  // Match complete literal Tailwind color utilities only. Do not rewrite font sizes,
  // arbitrary selectors, layout utilities, inline styles, or React-owned DOM.
  const pattern = /(?:^|[\s"'`])((?:[a-z-]+:)?(text|bg|border|divide|placeholder)-(\[#[0-9a-fA-F]{3,6}\]|[a-z]+-\d+|white|black)(?:\/(\d+))?)(?=$|[\s"'`])/gm;
  const seen = new Set<string>();
  for (const source of sources) {
    for (const match of source.matchAll(pattern)) {
      const [ , full, kind, token, opacity ] = match;
      if (seen.has(full)) continue;
      seen.add(full);
      const variant = full.includes(":") ? full.split(":")[0] : "";
      if (variant && !states[variant]) continue;
      const value = mappedColor(kind, token, opacity);
      if (!value) continue;
      let selector = scope + ' [class~="' + full + '"]' + (variant ? states[variant] : "");
      if (kind === "placeholder") selector += "::placeholder";
      if (kind === "divide") selector += " > :not([hidden]) ~ :not([hidden])";
      const property = kind === "bg" ? "background-color" : kind === "border" || kind === "divide" ? "border-color" : "color";
      rules[selector] = { [property]: value };
    }
  }
  return rules;
}

export default plugin(({ addBase }) => {
  const root = resolve(__dirname, "..");
  const sources = ["app", "components"].flatMap((directory) => filesAt(join(root, directory))).map((path) => readFileSync(path, "utf8"));
  addBase(operationsThemeRules(sources));
});
