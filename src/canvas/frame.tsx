// What the canvases (tree, map) share around the drawing: the buttons of the floating bar, putting
// the controls away, and which keys belong to the canvas at all.
import { Check, ChevronDown, Eye, EyeOff, Filter, Info, Palette, RefreshCw, Settings2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { data, setPlaceMode, setRooms, type PlaceMode } from "../data";
import type { RoomFine } from "../backend";
import { recomputeRooms } from "../actions";
import { t } from "../i18n";
import { get, update, useApp } from "../store";

/** A button of the floating bar; `k`: its key, named in the tooltip. */
/** A button of the bar; `label` writes its name beside the sign, for what one should find at once. */
export function Tool({ k, title, on, run, label, after, children }: { k?: string; title: string; on?: boolean; run: () => void; label?: string; after?: ReactNode; children: ReactNode }) {
  return (
    <button className={`ib ${label ? "txt lbl" : ""} ${on ? "on" : ""}`} onClick={run} title={k ? `${t(title)} (${k})` : t(title)}>
      {children}
      {label && <span>{t(label)}</span>}
      {after}
    </button>
  );
}

/** The left bar's button: the filter panel below it (docs/leinwand-leisten.md). */
export function FilterToggle() {
  const s = useApp();
  return (
    <Tool k="K" title="Filter: who counts, in every view" label="Filtering" on={s.canvasFilter} run={() => update({ canvasFilter: !s.canvasFilter })}>
      <Filter size={16} />
    </Tool>
  );
}

/** The right bar's button: the colour panel below it. */
export function ColourToggle() {
  const s = useApp();
  return (
    <Tool k="E" title="Colour: how the canvas looks; changes no number" label="Colouring" on={s.canvasColour} run={() => update({ canvasColour: !s.canvasColour })}>
      <Palette size={16} />
    </Tool>
  );
}

/** Three bars in one line over the canvas: filtering on the left, how it is drawn in the middle,
 *  colouring on the right. The line ends where the open details begin, so nothing lies under them. */
export function Bars({ left, mid, right }: { left: ReactNode; mid: ReactNode; right: ReactNode }) {
  return (
    <div className="tbars">
      <div className="tfloat tbar2">{left}</div>
      <div className="tfloat tbar2 mid">{mid}</div>
      <div className="tfloat tbar2">{right}</div>
    </div>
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
  k: () => update((st) => ({ canvasFilter: !st.canvasFilter })),
  e: () => update((st) => ({ canvasColour: !st.canvasColour })),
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
export function Quick({ title, children, icon, on, k, left, label }: { title: string; children: ReactNode; icon?: ReactNode; on?: boolean; k?: string; left?: boolean; label?: string }) {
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
      {/* With a name it is a button like the selects beside it: the arrow says a menu opens */}
      <Tool k={k} title={title} on={open || on} run={() => setOpen(!open)} label={label} after={label ? <ChevronDown className="qchev" size={13} /> : null}>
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
/** `count`: a number to the row, right-aligned in its own column like the years of the person search. */
export function QRow({ on, off, title, hint, k, count, run }: { on: boolean; off?: boolean; title: string; hint: string; k?: string; count?: string; run: () => void }) {
  return (
    <button className={`qrow ${on ? "on" : ""}`} disabled={off} onClick={run} title={hint ? t(hint) : undefined}>
      <Check size={14} />
      <span>
        <b>
          {t(title)}
          {k && <kbd>{k}</kbd>}
        </b>
      </span>
      {count != null && <i className="qn">{count}</i>}
    </button>
  );
}

/** The size of an area (docs/raeume.md section 3), where a menu offers areas: for every view. */
export function RoomSize() {
  const s = useApp();
  const fine = (f: RoomFine) => (update({ roomFine: f }), setRooms(), update({}));
  return (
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
      {data().rooms?.stale && <div className="qwarn">{t("The places changed since the areas were computed: compute them anew.")}</div>}
    </QGroup>
  );
}

/** How places are read: which spellings are one place. Holds for every view. What counts as a region
 *  is not asked here: it changes neither circles nor arrows of the map. */
export function PlaceSettings({ children }: { children?: ReactNode }) {
  const s = useApp();
  const mode = (m: PlaceMode) => (update({ placeMode: m }), setPlaceMode(m), update({}));
  return (
    <Quick title="How places are read">
      <QGroup title="Spellings of a place" note={s.demo ? "The demo's places are invented: there is no file to show" : undefined}>
      <QRow on={s.placeMode === "curated"} off={s.demo} title="Merged into one place" hint="“Musterfehn” and “Musterfehn, Kr. Leer” are one circle" run={() => mode("curated")} />
      <QRow on={s.placeMode === "original"} off={s.demo} title="As the file writes them" hint="Every spelling is a place of its own, without regions" run={() => mode("original")} />
      </QGroup>
      {children}
    </Quick>
  );
}
