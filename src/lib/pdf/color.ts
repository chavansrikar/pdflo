import type { RGB } from 'pdf-lib';

const HEX_PATTERN = /^#?([0-9a-fA-F]{6})$/;

/**
 * Parses #RRGGBB into a pdf-lib color. Falls back to ink on bad input.
 *
 * Stays synchronous (callers in sync drawing helpers rely on it), so it
 * builds the plain RGB object pdf-lib's `rgb()` would return instead of
 * importing pdf-lib at runtime: `{ type: 'RGB', red, green, blue }` with
 * components already in the 0-1 range `rgb()` asserts.
 */
export function parseHexColor(value: string, fallback = '#3F463F'): RGB {
  const match = HEX_PATTERN.exec(value.trim());
  if (!match) return parseHexColor(fallback, '#3F463F');
  const int = Number.parseInt(match[1]!, 16);
  return {
    type: 'RGB' as RGB['type'],
    red: ((int >> 16) & 255) / 255,
    green: ((int >> 8) & 255) / 255,
    blue: (int & 255) / 255,
  };
}
