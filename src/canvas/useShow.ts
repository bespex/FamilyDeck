// What a canvas (tree, map) knows about colouring and filtering, in one place: who is in the
// filter, what the people are coloured by, and what the pointer in the panel looks ahead at.
import { useMemo, useState } from "react";
import { data, dataRev } from "../data";
import { match, narrows } from "../select";
import { useApp, type Show } from "../store";
import { useRoles } from "./color";
import type { Live } from "./Panel";
import { shownOf } from "./show";

/** `rests`: the view colours by something of its own for now (the family trees), so the property
 *  that is set waits. */
export function useShow(rests = false) {
  const s = useApp();
  const d = data(), rev = dataRev();
  const roles = useRoles();
  // What the pointer is on in the panel: a property to look ahead at, or a value or range to see alone
  const [peek, setPeek] = useState<Show | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const narrowed = narrows(s.sel);
  // Per person: in the filter. The legend counts these
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const within = useMemo(() => (narrowed ? Uint8Array.from(d.P, (p) => (match(p, s.sel) ? 1 : 0)) : null), [rev, s.sel, s.regionLevel, s.rev]);
  const set = rests ? null : s.show, show = rests ? null : (peek ?? s.show);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => shownOf(show, d, roles, within, s.hideBlank), [rev, show?.id, show?.ref, show?.ref2, roles, within, s.regionLevel, s.rev, s.hideBlank]);
  // The panel keeps showing what is set while the pointer looks ahead at another property, or its
  // rows would move under the pointer
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fixed = useMemo(() => (peek ? shownOf(set, d, roles, within, s.hideBlank) : shown), [shown, peek, set?.id, set?.ref, set?.ref2]);
  return { roles, narrowed, within, shown, fixed, live, setPeek, setLive };
}
