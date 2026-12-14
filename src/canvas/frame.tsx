// What the canvases (tree, map) share around the drawing: the buttons of the floating bar, putting
// the controls away, and which keys belong to the canvas at all.
import { Check, Eye, EyeOff, Filter, Info, RefreshCw, Settings2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { data, setPlaceMode, setRegionLevel, setRooms, type PlaceMode, type RegionLevel } from "../data";
import type { RoomFine } from "../backend";
import { recomputeRooms } from "../actions";
import { t } from "../i18n";
import { get, update, useApp } from "../store";

/** A button of the floating bar; `k`: its key, named in the tooltip. */
export function Tool({ k, title, on, run, children }: { k?: string; title: string; on?: boolean; run: () => void; children: ReactNode }) {
  return (
    <button className={`ib ${on ? "on" : ""}`} onClick={run} title={k ? `${t(title)} (${k})` : t(title)}>
      {children}
    </button>
  );
}

/** The first button of the bar: the panel "colour and filter" it opens lies on the left too. */
export function PanelToggle() {
  const s = useApp();
  return (
    <Tool k="K" title="Colour and filter" on={s.canvasPanel} run={() => update({ canvasPanel: !s.canvasPanel })}>
      <Filter size={16} />
    </Tool>
  );
}

/** The last button of the bar: all controls away. */
export function PanelTools() {
  return (
    <>
      <Tool k="B" title="Put all controls away" run={() => update({ canvasBare: true })}>
        <EyeOff size={16} />
      </Tool>
    </>
  );
}

/** What stays when all controls are put away: the way back. */
export function BareBack() {
  const s = useApp();
  if (!s.canvasBare) return null;
  return (
    <button className="tfloat tback ib" onClick={() => update({ canvasBare: false })} title={`${t("Show the controls again")} (B)`}>
      <Eye size={16} />
    </button>
  );
}

/** The keys every canvas knows. */
export const CANVAS_KEYS: Record<string, () => void> = {
  k: () => update((st) => ({ canvasPanel: !st.canvasPanel })),
  b: () => update((st) => ({ canvasBare: !st.canvasBare })),
};

/** Whether a key press is the canvas's: not while a dialog is open or a field has the focus. */
export function keyIsFree(): boolean {
  const app = get();
  if (app.dialog || app.ask || app.menu || app.viewer != null) return false;
  return !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement | null)?.tagName ?? "");
}

/** Escape takes back one thing at a time: the controls, the open details, the chosen person. */
export function escapeCanvas() {
  const app = get();
  if (app.canvasBare) update({ canvasBare: false });
  else if (app.canvasInsp) update({ canvasInsp: false });
  else if (app.inspect) update({ inspect: null });
}

/** Quick settings of a canvas: one button in the bar, under it a small menu. What is needed
 *  seldom lives here, so the bar stays short and every choice has room to say what it does. */
export function Quick({ title, children, icon, on, k, left }: { title: string; children: ReactNode; icon?: ReactNode; on?: boolean; k?: string; left?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), setOpen(false));
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", esc, true);
    return () => (window.removeEventListener("mousedown", away), window.removeEventListener("keydown", esc, true));
  }, [open]);
  return (
    <span className="tquick" ref={box}>
      <Tool k={k} title={title} on={open || on} run={() => setOpen(!open)}>
        {icon ?? <Settings2 size={16} />}
      </Tool>
      {open && <div className={`tfloat qmenu ${left ? "left" : ""}`}>{children}</div>}
    </span>
  );
}

/** One category of the quick settings: its name, then the choices; a line parts it from the
 *  category before. What it is about sits behind a small sign beside the name, so that the menu
 *  stays short. */
export function QGroup({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="qgroup">
      <h4>
        {t(title)}
        {note && (
          <span className="qnote" title={t(note)}>
            <Info size={12} />
          </span>
        )}
      </h4>
      {children}
    </section>
  );
}

/** Choices of one kind in a row of buttons, where a list would be long for little: each with a
 *  tooltip on what it does. */
export function QSeg<K extends string>({ value, options, pick }: { value: K; options: [K, string, string][]; pick: (k: K) => void }) {
  return (
    <span className="seg qseg">
      {options.map(([k, name, hint]) => (
        <button key={k} className={value === k ? "on" : ""} title={t(hint)} onClick={() => pick(k)}>
          {t(name)}
        </button>
      ))}
    </span>
  );
}

/** One choice of the quick settings: a tick, what it is called, and a line on what it does.
 *  `k` is the key that switches it without the menu. */
export function QRow({ on, off, title, hint, k, run }: { on: boolean; off?: boolean; title: string; hint: string; k?: string; run: () => void }) {
  return (
    <button className={`qrow ${on ? "on" : ""}`} disabled={off} onClick={run} title={hint ? t(hint) : undefined}>
      <Check size={14} />
      <span>
        <b>
          {t(title)}
          {k && <kbd>{k}</kbd>}
        </b>
      </span>
    </button>
  );
}

/** How places are read: which spellings are one place, and what counts as a region. Both hold
 *  for every view. */
export function PlaceSettings({ children }: { children?: ReactNode }) {
  const s = useApp();
  const original = !!data().original;
  const mode = (m: PlaceMode) => (update({ placeMode: m }), setPlaceMode(m), update({}));
  const level = (l: RegionLevel) => (update({ regionLevel: l, levelChosen: true }), setRegionLevel(l), update({}));
  const fine = (f: RoomFine) => (update({ roomFine: f }), setRooms(), update({}));
  return (
    <Quick title="How places are read">
      <QGroup title="Spellings of a place" note={s.demo ? "The demo's places are invented: there is no file to show" : undefined}>
      <QRow on={s.placeMode === "curated"} off={s.demo} title="Merged into one place" hint="“Musterfehn” and “Musterfehn, Kr. Leer” are one circle" run={() => mode("curated")} />
      <QRow on={s.placeMode === "original"} off={s.demo} title="As the file writes them" hint="Every spelling is a place of its own, without regions" run={() => mode("original")} />
      </QGroup>
      <QGroup title="What counts as a region" note="Regions are what “Region of birth”, the filter by region and the moves between regions count. Both choices hold in every view.">
      <QRow on={s.regionLevel === "room"} off={original || !data().places.some((p) => p.room)} title="Area around a place" hint="Places close together, named after the most frequent; across borders" run={() => level("room")} />
      <QRow on={s.regionLevel === "region"} off={original} title="District or landscape" hint="The narrower level, such as a Landkreis" run={() => level("region")} />
      <QRow on={s.regionLevel === "land"} off={original} title="Province" hint="The wider level: a federal state or province, such as Niedersachsen or Silesia" run={() => level("land")} />
      </QGroup>
      {s.regionLevel === "room" && (
        <QGroup title="Size of an area" note="Areas are computed once and kept; compute them anew when places got coordinates.">
          <div className="qline">
            <QSeg
              value={s.roomFine}
              pick={fine}
              options={[
                ["tight", "Tight", "Every place within 6 km of the main place"],
                ["mid", "Mid-sized", "Every place within 10 km of the main place"],
                ["wide", "Wide", "Every place within 18 km of the main place"],
              ]}
            />
            {/* A sign, not a text: the menu stays narrow; the tooltip says what it does */}
            <button className={`ib qre ${data().rooms?.stale ? "warn" : ""}`} title={`${t(data().rooms?.stale ? "Compute anew: the places changed" : "Compute anew")} · ${t("Takes the coordinates as they are now")}`} onClick={() => void recomputeRooms()}>
              <RefreshCw size={14} />
            </button>
          </div>
        </QGroup>
      )}
      {children}
    </Quick>
  );
}
