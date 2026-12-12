// Colours for the canvases (tree, map). A canvas cannot read `var(--sx-…)`, so the roles of the
// theme are resolved to numbers once per appearance; everything drawn is mixed from those.
import { useMemo } from "react";
import { useAppearance } from "../theme";

export type RGB = [number, number, number];
export const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** How many colours a property can show at once; more values fall together as "other values". */
export const MAX_CATS = 16;

let probe: HTMLElement | null = null;
let px1: CanvasRenderingContext2D | null = null;
function role(name: string): RGB {
  if (!probe) {
    probe = document.createElement("i");
    probe.style.display = "none";
    document.body.appendChild(probe);
    px1 = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  }
  probe.style.color = `var(${name})`;
  px1!.clearRect(0, 0, 1, 1);
  px1!.fillStyle = getComputedStyle(probe).color;
  px1!.fillRect(0, 0, 1, 1);
  const d = px1!.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

/** The roles a canvas draws with. */
export interface Roles {
  bg: RGB;
  panel: RGB;
  ink: RGB;
  ink2: RGB;
  ink3: RGB;
  accent: RGB;
  line: RGB;
  series: RGB[];
  ok: RGB;
  warn: RGB;
  danger: RGB;
  info: RGB;
}
function readRoles(): Roles {
  return {
    bg: role("--sx-bg"),
    panel: role("--sx-raised"),
    ink: role("--sx-ink"),
    ink2: role("--sx-ink-2"),
    ink3: role("--sx-ink-3"),
    accent: role("--sx-accent"),
    line: role("--sx-line-strong"),
    series: [1, 2, 3, 4, 5, 6].map((i) => role(`--sx-series-${i}`)),
    ok: role("--sx-ok"),
    warn: role("--sx-warn"),
    danger: role("--sx-danger"),
    info: role("--sx-info"),
  };
}
/** The roles of the theme as numbers, read anew when the appearance changes. */
export function useRoles(): Roles {
  const appearance = useAppearance();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the roles change with the theme
  return useMemo(readRoles, [appearance]);
}
