import { rgb, type RGB } from 'pdf-lib';

const HEX_PATTERN = /^#?([0-9a-fA-F]{6})$/;

/** Parses #RRGGBB into a pdf-lib color. Falls back to ink on bad input. */
export function parseHexColor(value: string, fallback = '#3F463F'): RGB {
  const match = HEX_PATTERN.exec(value.trim());
  if (!match) return parseHexColor(fallback, '#3F463F');
  const int = Number.parseInt(match[1]!, 16);
  return rgb(((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255);
}
