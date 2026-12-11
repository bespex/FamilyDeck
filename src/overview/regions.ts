// Where the people lived one after the other: the most frequent region of each generation, the same
// region in a row taken together. The band of the module "where" and the head of the profile read it.

import { NO_REGION, type Data, type Person } from "../data";
import { bornIn, MIN_GROUP } from "./model";

/** A generation in years, where the file numbers none. */
export const GENERATION = 30;

export interface Epoch {
  region: string;
  /** First and last year of birth the epoch covers. */
  from: number;
  to: number;
}

export function regionSequence(people: Person[], d: Data): Epoch[] {
  const by: Record<number, Record<string, number>> = {};
  people.forEach((p) => {
    const y = bornIn(p);
    // Where a person was born says most about where the family was; else where they lived
    // Places without a region on the level asked stand for none: the band shows named regions only
    const named = (r?: string) => (r && r !== NO_REGION ? r : undefined);
    const region = named(p.bp ? d.PLACES[p.bp]?.region : undefined) ?? [...p.regions].find((r) => named(r));
    if (y == null || !region) return;
    const g = (by[Math.floor(y / GENERATION) * GENERATION] ??= {});
    g[region] = (g[region] ?? 0) + 1;
  });
  const out: Epoch[] = [];
  Object.keys(by).map(Number).sort((a, b) => a - b).forEach((g) => {
    const [region] = Object.entries(by[g]).sort((a, b) => b[1] - a[1])[0];
    // A thin generation stands for no region: a handful of people would make the band flicker
    if (Object.values(by[g]).reduce((a, b) => a + b, 0) < MIN_GROUP) return;
    const last = out[out.length - 1];
    if (last?.region === region) last.to = g + GENERATION - 1;
    else {
      // An epoch lasts until the next begins, also over a generation too thin to count
      if (last) last.to = g - 1;
      out.push({ region, from: g, to: g + GENERATION - 1 });
    }
  });
  // One generation elsewhere between two of the same region is a ripple, not a move of the family
  for (let i = 1; i < out.length - 1; i++) {
    if (out[i - 1].region !== out[i + 1].region || out[i].to - out[i].from >= GENERATION) continue;
    out[i - 1].to = out[i + 1].to;
    out.splice(i, 2);
    i = Math.max(0, i - 2);
  }
  return out;
}
