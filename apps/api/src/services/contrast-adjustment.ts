type Rgb = { r: number; g: number; b: number };
type Hsl = { h: number; s: number; l: number };

const BLACK_HEX = '000000';
const WHITE_HEX = 'FFFFFF';

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function hexToRgb(hex: string): Rgb | null {
  const normalized = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function rgbToHex(rgb: Rgb): string {
  const toHex = (value: number) => value.toString(16).padStart(2, '0').toUpperCase();
  return `${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

function rgbToHsl(rgb: Rgb): Hsl {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case r:
      h = (g - b) / d + (g < b ? 6 : 0);
      break;
    case g:
      h = (b - r) / d + 2;
      break;
    default:
      h = (r - g) / d + 4;
      break;
  }
  return { h: h * 60, s, l };
}

function hslToRgb(hsl: Hsl): Rgb {
  const h = hsl.h / 360;
  const s = hsl.s;
  const l = hsl.l;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number): number => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };

  return {
    r: Math.round(hue2rgb(h + 1 / 3) * 255),
    g: Math.round(hue2rgb(h) * 255),
    b: Math.round(hue2rgb(h - 1 / 3) * 255),
  };
}

function toLinearChannel(value: number): number {
  const normalized = value / 255;
  if (normalized <= 0.03928) return normalized / 12.92;
  return ((normalized + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hexColor: string): number {
  const rgb = hexToRgb(hexColor);
  if (!rgb) return 0;
  const r = toLinearChannel(rgb.r);
  const g = toLinearChannel(rgb.g);
  const b = toLinearChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const fg = relativeLuminance(foregroundHex);
  const bg = relativeLuminance(backgroundHex);
  const lighter = Math.max(fg, bg);
  const darker = Math.min(fg, bg);
  return (lighter + 0.05) / (darker + 0.05);
}

function isLargeText(rPrFragment: string): boolean {
  const sizeMatch = rPrFragment.match(/\bsz="(\d+)"/);
  const size = sizeMatch?.[1] ? parseInt(sizeMatch[1], 10) : 0;
  const isBold = /\bb="1"/.test(rPrFragment);
  if (isBold) return size >= 1400;
  return size >= 1800;
}

function pickContrastFallback(backgroundHex: string): string {
  const blackRatio = contrastRatio(BLACK_HEX, backgroundHex);
  const whiteRatio = contrastRatio(WHITE_HEX, backgroundHex);
  return blackRatio >= whiteRatio ? BLACK_HEX : WHITE_HEX;
}

export function adjustHexForContrast(foregroundHex: string, backgroundHex: string, minRatio: number): string {
  const fgRgb = hexToRgb(foregroundHex);
  const bgRgb = hexToRgb(backgroundHex);
  if (!fgRgb || !bgRgb) return foregroundHex.toUpperCase();

  const currentRatio = contrastRatio(foregroundHex, backgroundHex);
  if (currentRatio >= minRatio) return foregroundHex.toUpperCase();

  const baseHsl = rgbToHsl(fgRgb);
  const direction = relativeLuminance(backgroundHex) >= relativeLuminance(foregroundHex) ? -1 : 1;
  let bestHex: string | null = null;
  let bestDelta = Number.POSITIVE_INFINITY;

  const tryDirection = (dir: 1 | -1) => {
    for (let step = 1; step <= 100; step++) {
      const nextLightness = clamp01(baseHsl.l + dir * step * 0.01);
      const candidateHex = rgbToHex(hslToRgb({ ...baseHsl, l: nextLightness }));
      const ratio = contrastRatio(candidateHex, backgroundHex);
      if (ratio >= minRatio) {
        const delta = Math.abs(nextLightness - baseHsl.l);
        if (delta < bestDelta) {
          bestDelta = delta;
          bestHex = candidateHex;
        }
        break;
      }
    }
  };

  tryDirection(direction as 1 | -1);
  tryDirection((direction * -1) as 1 | -1);

  if (bestHex) return bestHex;
  return pickContrastFallback(backgroundHex);
}

function adjustShapeTextContrast(shapeXml: string): string {
  const shapeProperties = shapeXml.match(/<p:spPr\b[\s\S]*?<\/p:spPr>/)?.[0];
  if (!shapeProperties) return shapeXml;
  const backgroundMatch = shapeProperties.match(
    /<a:solidFill>\s*<a:srgbClr[^>]*\bval="([0-9A-Fa-f]{6})"[^>]*\/>\s*<\/a:solidFill>/,
  );
  const backgroundHex = backgroundMatch?.[1]?.toUpperCase();
  if (!backgroundHex) return shapeXml;

  return shapeXml.replace(/<a:rPr\b[\s\S]*?<\/a:rPr>|<a:rPr\b[^>]*\/>/g, (rPrXml) => {
    const foregroundMatch = rPrXml.match(
      /<a:solidFill>\s*<a:srgbClr[^>]*\bval="([0-9A-Fa-f]{6})"[^>]*\/>\s*<\/a:solidFill>/,
    );
    const foregroundHex = foregroundMatch?.[1]?.toUpperCase();
    if (!foregroundHex) return rPrXml;

    const minRatio = isLargeText(rPrXml) ? 3 : 4.5;
    const nextHex = adjustHexForContrast(foregroundHex, backgroundHex, minRatio);
    if (nextHex === foregroundHex) return rPrXml;

    return rPrXml.replace(
      /(<a:solidFill>\s*<a:srgbClr[^>]*\bval=")([0-9A-Fa-f]{6})("[^>]*\/>\s*<\/a:solidFill>)/,
      `$1${nextHex}$3`,
    );
  });
}

export function applyContrastAdjustmentToSlideXml(slideXml: string): string {
  return slideXml.replace(/<p:sp\b[\s\S]*?<\/p:sp>/g, (shapeXml) => adjustShapeTextContrast(shapeXml));
}

export const __contrastTestUtils = {
  isLargeText,
};
