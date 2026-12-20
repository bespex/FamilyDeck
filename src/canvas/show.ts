// What the tree canvas shows about the people (docs/baum-filter.md section 3): one criterion of
// the register, turned into colours per person, a legend to click, and marks. How it shows follows
// from the kind of the criterion and its scale (docs/leinwand-kriterien.md section 6): categories in
// colours, a figure as a run of two hues, a rating red to green, a yes as a mark seen far out too.

import { criterion, field, type Criterion } from "../criteria/model";
import type { Data } from "../data";
import { t } from "../i18n";
import type { CritCond, Show } from "../store";
import { MAX_CATS, mix, type RGB } from "./color";
import { rateColour, runColour, type ScaleColors } from "./scale";

export interface ShowCat {
  label: string;
  rgb: RGB;
  /** People of the narrowing with this value. */
  n: number;
  /** What a click narrows the selection to. */
  v?: CritCond["v"];
  /** The value is not on record: not "does not apply", which a criterion names with `none`. */
  blank?: true;
}
export interface Shown {
  crit: Criterion | null;
  ref?: string;
  ref2?: string;
  /** Per person the number of its colour in `cats`. */
  cat: Uint8Array;
  cats: ShowCat[];
  /** Per person: carries a mark. `null` where the criterion is not one for marks. */
  marks: Uint8Array | null;
  /** A figure: its values, their bounds in the narrowing and how they spread, for the slider. */
  num?: { values: Float64Array; lo: number; hi: number; hist: number[] };
}
export type ShowColors = ScaleColors;
/** How many values of a category get a colour of their own; more nobody tells apart. */
const TOP = 6;
/** Steps of a run from light to strong, and bars of the spread behind the slider. */
const STEPS = 5, BARS = 24;

export const KIND_WORD = { cat: "Colours", num: "Run", flag: "Mark" } as const;

/** `within`: per person whether it is in the narrowing (1); `null`: everybody is. */
/** `quietBlank`: those without a value on record recede, so the known values stand out. */
export function shownOf(show: Show | null, d: Data, c: ShowColors, within: Uint8Array | null, quietBlank = false): Shown {
  const n = d.P.length, cat = new Uint8Array(n);
  const crit = show ? criterion(show.id) : undefined;
  const inside = (i: number) => !within || within[i] === 1;
  if (!crit) {
    let all = 0;
    for (let i = 0; i < n; i++) if (inside(i)) all++;
    return { crit: null, cat, cats: [{ label: t("all"), rgb: c.ink3, n: all }], marks: null };
  }
  const f = field(crit, d, show!.ref, show!.ref2);
  // A criterion that names its none ("no finding", "the connected tree") says it does not apply:
  // that is a value and never recedes
  const unknown = !crit.none;
  const none: ShowCat = { label: t(crit.none ?? "not given"), rgb: mix(c.bg, c.ink3, unknown && quietBlank ? 0.18 : 0.55), n: 0, ...(unknown ? { blank: true as const } : {}) };
  if (f.cat) {
    const count = new Map<string, number>();
    for (let i = 0; i < n; i++) if (f.cat[i] != null && inside(i)) count.set(f.cat[i]!, (count.get(f.cat[i]!) ?? 0) + 1);
    // A rating lists its values from bad to good, like the run of a rated figure, each in the
    // colour of its grade
    const rate = crit.rate;
    const top = rate ? [...count].filter(([v]) => rate[v] != null).sort((a, b) => rate[a[0]] - rate[b[0]]) : [...count].sort((a, b) => b[1] - a[1]).slice(0, TOP);
    const at = new Map(top.map(([v], k) => [v, k]));
    const cats: ShowCat[] = top.map(([v], k) => ({ label: crit.label ? crit.label(v) : v, rgb: rate ? rateColour(c, rate[v]) : c.series[k % c.series.length], n: 0, v }));
    const other = cats.push({ label: t("other values"), rgb: c.ink3, n: 0 }) - 1, blank = cats.push(none) - 1;
    for (let i = 0; i < n; i++) {
      cat[i] = f.cat[i] == null ? blank : (at.get(f.cat[i]!) ?? other);
      if (inside(i)) cats[cat[i]].n++;
    }
    // "Other values" and "not given" only where somebody of the narrowing has them
    const to = new Uint8Array(cats.length), kept: ShowCat[] = [];
    cats.forEach((x, k) => (to[k] = x.n > 0 || k < other ? kept.push(x) - 1 : 0));
    for (let i = 0; i < n; i++) cat[i] = Math.min(to[cat[i]], MAX_CATS - 1);
    return { crit, ref: show!.ref, ref2: show!.ref2, cat, cats: kept, marks: null };
  }
  if (f.num) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) if (!Number.isNaN(f.num[i]) && inside(i)) (lo = Math.min(lo, f.num[i])), (hi = Math.max(hi, f.num[i]));
    if (lo === Infinity) lo = hi = 0;
    const width = Math.max(1, Math.ceil((hi - lo + 1) / STEPS));
    const cats: ShowCat[] = [];
    for (let k = 0; k < STEPS && lo + k * width <= hi; k++) {
      const a = lo + k * width, b = Math.min(hi, a + width - 1);
      const at = k / (STEPS - 1);
      cats.push({ label: a === b ? `${a}` : `${a}–${b}`, rgb: crit.better ? rateColour(c, crit.better === "high" ? at : 1 - at) : runColour(c, at), n: 0, v: [a, b] });
    }
    const blank = cats.push(none) - 1, hist = new Array<number>(BARS).fill(0);
    for (let i = 0; i < n; i++) {
      const v = f.num[i];
      cat[i] = Number.isNaN(v) ? blank : Math.max(0, Math.min(blank - 1, Math.floor((v - lo) / width)));
      if (!inside(i)) continue;
      cats[cat[i]].n++;
      if (!Number.isNaN(v)) hist[Math.min(BARS - 1, Math.floor(((v - lo) / Math.max(1, hi - lo + 1)) * BARS))]++;
    }
    return { crit, ref: show!.ref, ref2: show!.ref2, cat, cats, marks: null, num: { values: f.num, lo, hi, hist } };
  }
  const cats: ShowCat[] = [{ label: t("applies"), rgb: crit.bad ? c.danger : c.warn, n: 0, v: true }, { label: t("the others"), rgb: c.ink3, n: 0 }];
  let all = 0;
  for (let i = 0; i < n; i++) {
    cat[i] = f.flag![i] ? 0 : 1;
    if (inside(i)) cats[cat[i]].n++, all++;
  }
  // Few among many are not found by colour alone; half of everybody needs no ring each
  return { crit, ref: show!.ref, ref2: show!.ref2, cat, cats, marks: cats[0].n * 3 <= all ? f.flag! : null };
}

/** The values of a property to filter by, without showing it: every value with its count, or the
 *  bounds of a figure with how the values spread. */
export function valuesOf(crit: Criterion, d: Data, ref: string | null, within: Uint8Array | null): { cats?: { v: string; label: string; n: number }[]; num?: { lo: number; hi: number; hist: number[]; blanks: number } } {
  const f = field(crit, d, ref), n = d.P.length;
  const inside = (i: number) => !within || within[i] === 1;
  if (f.cat) {
    const count = new Map<string, number>();
    for (let i = 0; i < n; i++) if (f.cat[i] != null && inside(i)) count.set(f.cat[i]!, (count.get(f.cat[i]!) ?? 0) + 1);
    return { cats: [...count].sort((a, b) => b[1] - a[1]).map(([v, k]) => ({ v, label: crit.label ? crit.label(v) : v, n: k })) };
  }
  if (!f.num) return {};
  let lo = Infinity, hi = -Infinity, blanks = 0;
  for (let i = 0; i < n; i++) if (inside(i)) Number.isNaN(f.num[i]) ? blanks++ : ((lo = Math.min(lo, f.num[i])), (hi = Math.max(hi, f.num[i])));
  if (lo === Infinity) lo = hi = 0;
  const hist = new Array<number>(BARS).fill(0);
  for (let i = 0; i < n; i++) if (inside(i) && !Number.isNaN(f.num[i])) hist[Math.min(BARS - 1, Math.floor(((f.num[i] - lo) / Math.max(1, hi - lo + 1)) * BARS))]++;
  return { num: { lo, hi, hist, blanks } };
}
