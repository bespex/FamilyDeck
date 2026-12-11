// Each module with what works it out and what draws it.

import type { FC } from "react";
import { CheckFigure } from "./figures/Check";
import { CmpFigure } from "./figures/Cmp";
import { KinFigure } from "./figures/Kin";
import { LifeFigure } from "./figures/Life";
import { MediaFigure } from "./figures/Media";
import { WhenFigure } from "./figures/When";
import { WhereFigure } from "./figures/Where";
import { WhoFigure } from "./figures/Who";
import type { Build, ModuleId } from "./model";
import { check } from "./modules/check";
import { cmp } from "./modules/cmp";
import { kin } from "./modules/kin";
import { life } from "./modules/life";
import { media } from "./modules/media";
import { when } from "./modules/when";
import { where } from "./modules/where";
import { who } from "./modules/who";

export interface Entry<P> {
  build: Build<P>;
  Figure: FC<{ pic: P; large: boolean }>;
}
const entry = <P,>(build: Build<P>, Figure: FC<{ pic: P; large: boolean }>): Entry<unknown> => ({ build, Figure }) as Entry<unknown>;

export const REGISTRY: Record<ModuleId, Entry<unknown>> = {
  when: entry(when, WhenFigure),
  who: entry(who, WhoFigure),
  life: entry(life, LifeFigure),
  check: entry(check, CheckFigure),
  cmp: entry(cmp, CmpFigure),
  where: entry(where, WhereFigure),
  kin: entry(kin, KinFigure),
  media: entry(media, MediaFigure),
};
