// What a canvas (tree, map) knows about colouring and filtering, in one place: who is in the
// filter, what the people are coloured by, and what the pointer in the panel looks ahead at.
import { useMemo, useState } from "react";
import { data, dataRev } from "../data";
import { match, narrows } from "../select";
import { useApp } from "../store";
import { useRoles } from "./color";
import type { Live } from "./Panel";
import { shownOf } from "./show";

/** `rests`: the view colours by something of its own for now (the family trees), so the property
 *  that is set waits. */
export function useShow(rests = false) {
  const s = useApp();
  const d = data(), rev = dataRev();
  const roles = useRoles();
  // What the pointer is on in the legend: a value or range to see alone. A property is no longer
  // looked ahead at under the pointer: it came without its legend (user, 2026-12-20)
  const [live, setLive] = useState<Live | null>(null);
  const narrowed = narrows(s.sel);
  // Per person: in the filter. The legend counts these
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const within = useMemo(() => (narrowed ? Uint8Array.from(d.P, (p) => (match(p, s.sel) ? 1 : 0)) : null), [rev, s.sel, s.regionLevel, s.rev]);
  const show = rests ? null : s.show;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => shownOf(show, d, roles, within, s.hideBlank), [rev, show?.id, show?.ref, show?.ref2, roles, within, s.regionLevel, s.rev, s.hideBlank]);
  // `fixed`: what the panel shows; the same as the canvas since nothing is looked ahead at
  return { roles, narrowed, within, shown, fixed: shown, live, setLive };
}
