// The answer to a change of the filter (docs/filter-rueckmeldung.md): the sign of the condition flies
// from where it was set to the filter in the head (B1), a receipt there says in words what happened and
// offers the list and Back (B2), and the first time a larger bubble says what the filter is (B6).
// The navigation (B3) and the views (B5) answer in their own places, from the same `selFx`.

import { Filter, List, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { data } from "../data";
import { setSetting } from "../backend";
import { fmt, keyLabel, t } from "../i18n";
import { chips, from, sameSel, selected, setSel, undo, VIEW_FILTER } from "../select";
import { MIN_GROUP } from "../overview/model";
import { get, update, useApp, type SelFx } from "../store";
import { Mark } from "./Selection";

/** How long the receipt stays (decision 2). */
const STAYS = 6000;
/** Opens the filter in the head (B4), from the receipt or the band of a view. */
export const openFilter = () => window.dispatchEvent(new Event("familydeck:open-filter"));

const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Where the pointer last went down: the flight starts at the click that set the filter (a menu item
// lies where the right click was)
let pointer: { x: number; y: number; at: number } | null = null;
if (typeof window !== "undefined") window.addEventListener("pointerdown", (e) => (pointer = { x: e.clientX, y: e.clientY, at: Date.now() }), true);

/** The summary of the filter in the head: where the sign flies to and what lights up. */
const target = () => document.querySelector<HTMLElement>(".selbar .selsum");

/** B1: the sign of the condition flies along a bow from the click to the filter, which then lights up
 *  once. Without motion (the system asks for less) only the light. */
function fly(fx: SelFx) {
  const to = target();
  if (!to) return;
  const glow = () => {
    to.classList.remove("fxglow");
    void to.offsetWidth;
    to.classList.add("fxglow");
  };
  const start = pointer && Date.now() - pointer.at < 3000 ? pointer : null;
  if (still() || !start || (!fx.key && !fx.crit)) return glow();
  const r = to.getBoundingClientRect(), x1 = r.left + 14, y1 = r.top + r.height / 2;
  const host = document.createElement("div");
  host.className = "fxfly";
  document.body.appendChild(host);
  const root = createRoot(host);
  root.render(<Mark k={fx.key ?? "range"} c={fx.crit ?? undefined} />);
  // A bow, higher the farther it goes; no bounce at the end
  const dx = x1 - start.x, dy = y1 - start.y, lift = Math.min(160, Math.hypot(dx, dy) * 0.3);
  const at = (u: number) => `translate(${start.x + dx * u - 11}px, ${start.y + dy * u - 11 - Math.sin(Math.PI * u) * lift}px)`;
  const a = host.animate(
    [0, 0.25, 0.5, 0.75, 1].map((u) => ({ transform: `${at(u)} scale(${1.3 - 0.3 * u})`, opacity: u < 0.9 ? 1 : 0.6 })),
    { duration: 420, easing: "cubic-bezier(.3,.1,.3,1)" },
  );
  a.onfinish = a.oncancel = () => {
    root.unmount();
    host.remove();
    glow();
  };
}

/** What the change says in words: the condition added or changed, as its chip writes it. */
function what(fx: SelFx): string | null {
  const { sel, groups } = get();
  if (fx.origin === "group") return groups.find((g) => sameSel(g.sel, sel))?.name ?? null;
  const c = chips(sel).find((x) => (fx.crit ? x.c === fx.crit : x.k === fx.key && !x.c));
  return c ? `${c.not ? `${t("not")} ` : ""}${c.parts.filter(Boolean).join(" ")}` : null;
}

export function FilterFx() {
  const s = useApp();
  const fx = s.selFx;
  const [shown, setShown] = useState<SelFx | null>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The first time, with hints on, the receipt carries the explanation and waits for "Got it"
  const first = s.showHints && !s.seenFilter;
  const close = () => (clearTimeout(timer.current), setShown(null));
  const wait = () => {
    clearTimeout(timer.current);
    if (!first) timer.current = setTimeout(() => setShown(null), STAYS);
  };

  useEffect(() => {
    if (!fx) return;
    if (fx.origin === "outside" || fx.origin === "group") fly(fx);
    const tells = fx.origin === "outside" || fx.origin === "group" || fx.origin === "undo" || fx.origin === "reset";
    // In the filter itself one sees what one does; the first time it is still worth a word
    if (!tells && !(first && fx.after < data().P.length)) return close();
    const r = target()?.closest(".selbar")?.getBoundingClientRect();
    setAt(r ? { x: r.left + r.width / 2, y: r.bottom + 8 } : null);
    setShown(fx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx?.n]);
  useEffect(() => {
    if (!shown) return;
    wait();
    const key = (e: KeyboardEvent) => e.key === "Escape" && !first && close();
    const down = (e: PointerEvent) => !first && !box.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.(".selbar") && close();
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", down);
    return () => (window.removeEventListener("keydown", key), window.removeEventListener("pointerdown", down), clearTimeout(timer.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, first]);
  if (!shown || !at || !s.people) return null;

  const all = data().P.length;
  const seen = () => {
    update({ seenFilter: true });
    void setSetting("seenFilter", true);
    close();
  };
  const list = () => {
    close();
    // The same filter, opened as the list; Back returns to the view one came from
    from("bar", () => setSel({ ...get().sel }, "people"));
  };
  const back = () => (close(), undo());
  let head: ReactNode, line: string | null = null, acts: ReactNode = null;
  if (shown.origin === "reset" || shown.after === all) {
    head = t("Filter reset: all {n} people", { n: fmt(all) });
  } else if (shown.origin === "undo") {
    head = t("Taken back: {n} of {all} people", { n: fmt(shown.after), all: fmt(all) });
  } else if (shown.after === 0) {
    head = t("Nobody fits");
    line = t("The last condition leaves no one in the filter.");
    acts = (
      <button className="btn pri" onClick={back}>
        <Undo2 size={14} /> {t("Back")} <kbd>{keyLabel("Ctrl+Z")}</kbd>
      </button>
    );
  } else {
    head = t("Filtered: {n} of {all} people", { n: fmt(shown.after), all: fmt(all) });
    line = what(shown);
    acts = (
      <>
        {get().view !== "people" && (
          <button className="btn pri" onClick={list}>
            <List size={14} /> {t("Show as a list")}
          </button>
        )}
        <button className="btn" onClick={() => (close(), openFilter())}>
          {t("Where does it act?")}
        </button>
        <button className="btn" onClick={back} title={keyLabel("Ctrl+Z")}>
          <Undo2 size={14} /> {t("Back")}
        </button>
      </>
    );
  }
  return (
    <div
      ref={box}
      className={`fxnote pop ${first ? "first" : ""}`}
      style={{ left: at.x, top: at.y }}
      role="status"
      onMouseEnter={() => clearTimeout(timer.current)}
      onMouseLeave={wait}
    >
      <div className="fxh">
        <b>{head}</b>
        {!first && (
          <button className="ib" onClick={close} title={t("Close")}>
            <X size={14} />
          </button>
        )}
      </div>
      {line && <div className="fxl">{line}</div>}
      {first && (
        <p className="fxfirst">
          {t("This is the filter. It holds in every view but Review and Consolidate until you reset it. A click here opens it, × resets it, Ctrl+Z takes back the last step.")}
        </p>
      )}
      {(acts || first) && (
        <div className="fxa">
          {acts}
          {first && (
            <button className="btn" onClick={seen}>
              {t("Got it")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** B5: the view says itself whether it follows the filter, at the top of its content: the eye reads
 *  there, not in the head. Canvases say it in their footer. */
export function FilterBand() {
  const s = useApp();
  if (!s.people || !Object.keys(s.sel).length) return null;
  const n = selected().people.length, all = data().P.length;
  const [use, says] = VIEW_FILTER[s.view];
  if (use === "none")
    return (
      <div className="fband none">
        <Filter size={13} />
        {t("Shows all people; the filter does not hold here.")}
      </div>
    );
  const thin = (use === "only" || use === "a") && s.view !== "map" && s.view !== "media" && n < MIN_GROUP;
  return (
    <div className="fband">
      <button className="lnk" onClick={openFilter} title={t("Open the filter: its conditions and where it acts")}>
        <Filter size={13} />
        <b>{t("Filtered: {n} of {all} people", { n: fmt(n), all: fmt(all) })}</b>
      </button>
      <span className="dim">· {t(says)}</span>
      {thin && <span className="warn">· {t("Sound from {n} people", { n: MIN_GROUP })}</span>}
      <span className="sp" />
      <button className="ib" onClick={() => from("bar", () => setSel({}))} title={t("Reset: all people")}>
        <X size={14} />
      </button>
    </div>
  );
}
