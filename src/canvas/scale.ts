// The scales a colouring runs on (docs/leinwand-kriterien.md section 6). Mixed from the roles of the
// theme: a run of one hue is hard to read in small marks, so a run changes hue and brightness, and a
// rating says good and bad in the colours everybody reads so.

import { mix, type RGB } from "./color";

export interface ScaleColors {
  bg: RGB;
  ink3: RGB;
  accent: RGB;
  ok: RGB;
  warn: RGB;
  danger: RGB;
  info: RGB;
  series: RGB[];
}

/** A figure without a judgement, `at` from 0 (least) to 1 (most): from a dim cool hue to a bright
 *  warm one, so the order holds in grey and for weak colour sight too. The accent is no end: some
 *  themes make it cool. */
export function runColour(c: ScaleColors, at: number): RGB {
  const from = mix(c.bg, c.series[0], 0.5);
  return mix(from, c.warn, Math.max(0, Math.min(1, at)));
}

/** A rating, `at` from 0 (bad) over 0.5 (doubtful) to 1 (good): the colours of danger, warning and
 *  all right, which every theme gives. */
export function rateColour(c: ScaleColors, at: number): RGB {
  const x = Math.max(0, Math.min(1, at));
  const stops = [c.danger, c.warn, c.ok];
  const k = Math.min(stops.length - 2, Math.floor(x * (stops.length - 1)));
  return mix(stops[k], stops[k + 1], x * (stops.length - 1) - k);
}

/** A figure around a middle, `at` from -1 to 1: one hue below, another above, the middle quiet. No
 *  judgement in it, so neither red nor green. */
export function splitColour(c: ScaleColors, at: number): RGB {
  if (at === 0) return mix(c.bg, c.ink3, 0.8);
  const hue = at < 0 ? c.info : c.accent;
  return mix(mix(c.bg, hue, 0.45), hue, Math.min(1, Math.abs(at)));
}
