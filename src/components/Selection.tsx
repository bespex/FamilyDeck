// The selection in the head of every view: a summary while something is filtered, the conditions
// and the tools to change them behind a click. Folded, the right side bar keeps a strip with the
// name of what is shown.
//
// Every kind of condition has one mark, the same wherever the kind appears: in the head
// and in the menu "+ Condition". All marks share the accent; a turned-round condition
// ("not") is drawn hollow.

import { Baby, BadgeCheck, Bookmark, Briefcase, CalendarRange, ChevronDown, CircleDashed, Flag, Glasses, Copy, GitFork, GitMerge, ListFilter, FunnelX, Locate, Map as MapIcon, MapPin, PanelRightOpen, Plus, RefreshCw, Route, SquareDashed, Tag, Type, Undo2, Users, Waypoints, X, type LucideIcon, MapPinned } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { data, setPlaceMode, setRegionLevel, setRooms, type PlaceMode, type RegionLevel } from "../data";
import type { RoomFine } from "../backend";
import { recomputeRooms } from "../actions";
import { ROOM_KM } from "../moves";
import { addFilter, atLevel, chips, dropCond, flipCond, followsFilter, from, keys, VIEW_FILTER, VIEW_NAME, resting, LEVEL_NAME, life, nm, regionName, saveGroup, selected, setSel, startPerson, STATUS, twice, undo } from "../select";
import { fmt, keyLabel, t } from "../i18n";
import { CANVAS_VIEWS, offered, openAi, update, useApp, type Sel, type SelKey, type View } from "../store";
import { go } from "../actions";

export const SEL_ICON: Record<SelKey, LucideIcon> = {
  range: CalendarRange,
  born: Baby,
  move: Route,
  line: Waypoints,
  place: MapPin,
  area: SquareDashed,
  trip: Route,
  near: Locate,
  spots: MapPinned,
  list: Glasses,
  region: MapIcon,
  sex: Users,
  branch: GitFork,
  anc: GitMerge,
  surname: Type,
  quality: CircleDashed,
  tree: Copy,
  status: BadgeCheck,
  tag: Tag,
  occ: Briefcase,
};

const KIND_NAME: Record<SelKey, string> = {
  line: "Line",
  range: "Lived",
  born: "Born",
  move: "Moved",
  place: "Place",
  region: "Region",
  sex: "Sex",
  branch: "Descendants of",
  anc: "Ancestors of",
  surname: "Surname",
  quality: "Gaps",
  tree: "In the tree",
  area: "Area of the map",
  trip: "Moved",
  near: "Near a place",
  spots: "Places of the map",
  list: "Found",
  status: "Status",
  tag: "Tag",
  occ: "Occupation",
};

/** Gegend or Land, for every view at once: the views always count the same regions. */
export function LevelSwitch() {
  const { regionLevel, demo } = useApp();
  const off = !!data().original;
  // Rooms come from the coordinates of a real project (docs/raeume.md); the demo has none
  const rooms = !off && data().places.some((p) => p.room);
  const set = (level: RegionLevel) => {
    update({ regionLevel: level, levelChosen: true });
    setRegionLevel(level);
    update({});
  };
  return (
    <>
      <span
        className={`seg ${off ? "off" : ""}`}
        title={off ? t("Places as written have no regions: switch to “Curated”") : demo ? t("The demo's invented places know one region only") : t("Regions on this level, in every view")}
      >
        {(["room", "region", "land"] as const).map((l) => {
          const no = off || (l === "room" && !rooms);
          return (
            <button key={l} className={regionLevel === l && !off ? "on" : ""} disabled={no} onClick={() => set(l)} title={l === "room" ? (rooms ? t("Places close together, named after the most frequent: “~ X”") : t("Areas need places with coordinates")) : undefined}>
              {t(LEVEL_NAME[l])}
            </button>
          );
        })}
      </span>
      {regionLevel === "room" && rooms && <RoomFineSwitch />}
    </>
  );
}

/** How large a room may grow, and the rooms computed anew: they are kept, as they hardly change. */
export function RoomFineSwitch() {
  const { roomFine } = useApp();
  const st = data().rooms;
  const set = (f: RoomFine) => {
    update({ roomFine: f });
    setRooms();
    update({});
  };
  return (
    <span className="seg">
      {(["tight", "mid", "wide"] as const).map((f) => (
        <button key={f} className={roomFine === f ? "on" : ""} onClick={() => set(f)} title={t("Every place within {km} km of the main place of its area", { km: ROOM_KM[f] })}>
          {t(ROOM_FINE[f])}
        </button>
      ))}
      {/* Computing anew lives in the project dialog; here only a word when the rooms are older than the places */}
      {st?.stale && (
        <button className="ib warn" onClick={() => void recomputeRooms()} title={t("The places changed since the areas were computed: compute them anew")}>
          <RefreshCw size={14} />
        </button>
      )}
    </span>
  );
}
export const ROOM_FINE: Record<RoomFine, string> = { tight: "tight", mid: "medium", wide: "wide" };

/** Data reading: Original, Curated by FamilyDeck, or Corrected with user fixes (`usr_fix`, T71, D31). */
export function PlaceModeSwitch() {
  const { placeMode, demo } = useApp();
  const set = (mode: PlaceMode) => {
    update({ placeMode: mode });
    setPlaceMode(mode);
    update({});
  };
  return (
    <span className="seg" title={demo ? t("The demo's places are invented: there is no file to show") : t("Data reading: original, curated by FamilyDeck, or with your corrections")}>
      {(["original", "curated", "corrected"] as const).map((m) => (
        <button key={m} className={placeMode === m ? "on" : ""} disabled={demo} onClick={() => set(m)}>
          {t(m === "original" ? "Original" : m === "curated" ? "Curated" : "Corrected")}
        </button>
      ))}
    </span>
  );
}

/** `c`: the condition is on a criterion of the register; those share one sign. */
export function Mark({ k, c, not, small }: { k: SelKey; c?: string; not?: boolean; small?: boolean }) {
  const Icon = c ? ListFilter : SEL_ICON[k];
  return (
    <span className={`smark ${not ? "not" : ""} ${small ? "small" : ""}`}>
      <Icon size={small ? 12 : 13} strokeWidth={2.4} />
    </span>
  );
}

/** Rows shown before "+n more": most selections have one to three conditions. */
const SHOWN = 3;

/** The glasses in the head of every view, also where nothing is filtered (graph). */
export function AiButton({ onOpen }: { onOpen?: () => void }) {
  const { ai, aiOpen } = useApp();
  if (!ai) return null;
  const says = t("Filter or ask in your own words, with the AI");
  return (
    <button className={`ib ai ${aiOpen ? "on" : ""}`} onClick={() => (onOpen?.(), openAi())} title={says} aria-label={says}>
      <Glasses size={16} />
    </button>
  );
}

/** The selection in the head of every view: how many people it leaves and by which conditions, the
 *  reset beside it, the conditions themselves behind a click. Without conditions only the way in. */
export function SelBar() {
  return useApp().people ? <Bar /> : null;
}

function Bar() {
  const s = useApp();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // The receipt and the band of a view open it: "Where does it act?"
  useEffect(() => {
    // With `add`, straight to "+ Narrow down": the filter panel of a canvas points here
    const show = (e: Event) => (setOpen(true), (e as CustomEvent<{ add?: boolean }>).detail?.add && setAdding(true));
    window.addEventListener("familydeck:open-filter", show);
    return () => window.removeEventListener("familydeck:open-filter", show);
  }, []);
  useEffect(() => {
    if (!open) return;
    // A click anywhere else puts the conditions away again
    const down = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open]);
  const list = chips(s.sel);
  const n = selected().people.length;
  const of = data().P.length;
  const counted = useCount(n);
  return (
    <div className="selbar" ref={box}>
      {list.length ? (
        <>
          <button className={`selsum ${open ? "on" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open} title={list.map((c) => `${c.not ? `${t("not")} ` : ""}${c.parts.filter(Boolean).join(" ")}`).join("\n")}>
            <span className="minis">
              {list.map((c) => (
                <Mark key={c.c ?? c.k} k={c.k} c={c.c} not={c.not} small />
              ))}
            </span>
            <b>{fmt(counted)}</b>
            <span className="of">
              {t("of")} {fmt(of)}
            </span>
            <ChevronDown size={14} />
          </button>
          <button className="ib" onClick={() => (from("bar", () => setSel({})), setOpen(false))} title={t("Reset: all people")}>
            <FunnelX size={15} />
          </button>
        </>
      ) : (
        <button className={`selsum none ${open ? "on" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open} title={t("Narrow down: filter the people by a detail")}>
          <Plus size={14} />
          {t("Filter")}
        </button>
      )}
      <AiButton onOpen={() => setOpen(false)} />
      {open && (
        <section className="selp pop">
          {/* The word of the context menus, "Narrow down", heads the list and the adding too */}
          <div className="selp-head">{list.length && !adding ? t("Narrowed down to") : t("Narrow down by")}</div>
          {list.length > 0 && <CondList />}
          {(adding || !list.length) && <AddCondition sel={s.sel} done={() => setAdding(false)} />}
          {list.length > 0 && !adding && <FilterReach close={() => setOpen(false)} />}
          {list.length > 0 && (
            <div className="selp-tools">
              <button className={`add ${adding ? "on" : ""}`} onClick={() => setAdding(!adding)}>
                <Plus size={14} />
                {t("Narrow down")}
              </button>
              <span className="sp" />
              <button className="ib" onClick={undo} title={`${t("Back")} (${keyLabel("Ctrl+Z")})`}>
                <Undo2 size={16} />
              </button>
              <button className="ib" onClick={saveGroup} title={t("Save as group")}>
                <Bookmark size={16} />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/** The conditions that hold, a row each with its sign, "not" and ×: in the opened filter of the head
 *  and on top of the filter panel of the canvases (docs/leinwand-leisten.md). */
export function CondList() {
  const s = useApp();
  const [all, setAll] = useState(false);
  const list = chips(s.sel);
  if (!list.length) return null;
  const rows = all ? list : list.slice(0, SHOWN);
  return (
    <div className="selp-list">
      {rows.map((c) => (
        <div
          className={`cond ${c.not ? "isnot" : ""} ${!c.c && resting(c.k) ? "rest" : ""}`}
          key={c.c ?? c.k}
          title={!c.c && resting(c.k) ? t("Rests while the places are shown as written: they have no regions") : c.c ? c.parts.filter(Boolean).join(": ") : `${t(KIND_NAME[c.k])}: ${c.parts.filter(Boolean).join(" ")}`}
        >
          <Mark k={c.k} c={c.c} not={c.not} />
          <span className="v">
            {c.not && <i>{t("not")} </i>}
            {c.parts[1] ? (
              <>
                <span className="k">{c.parts[0]}</span> {c.parts[1]}
              </>
            ) : (
              c.parts[0]
            )}
          </span>
          <button className="neg" onClick={() => from("bar", () => flipCond(c))} title={c.not ? t("Fit the condition again") : t("Everyone but these")}>
            {t("not")}
          </button>
          <button className="ib" onClick={() => from("bar", () => dropCond(c))} title={t("Remove")}>
            <X size={14} />
          </button>
        </div>
      ))}
      {list.length > SHOWN && (
        <button className="more" onClick={() => setAll(!all)}>
          {all ? t("fewer") : t("+{n} more", { n: list.length - SHOWN })}
        </button>
      )}
    </div>
  );
}

/** The number of the summary counts from the old to the new (B1, docs/filter-rueckmeldung.md), so the
 *  eye sees that it changed; at once where the system asks for less motion. */
function useCount(n: number): number {
  const [shown, setShown] = useState(n);
  const from = useRef(n);
  useEffect(() => {
    const a = from.current;
    from.current = n;
    if (a === n || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setShown(n);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / 300);
      setShown(Math.round(a + (n - a) * (1 - (1 - u) ** 3)));
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return shown;
}

/** Where the filter acts (B4): a line per view, a click opens it; the views that show everybody below. */
function FilterReach({ close }: { close: () => void }) {
  const s = useApp();
  const n = selected().people.length;
  const views = offered(s);
  // Views that act alike share a line, each name a link: one line per way of acting keeps it short
  const lines: [View[], string][] = [];
  for (const v of views.filter(followsFilter)) {
    const says = v === "people" ? `${t(VIEW_FILTER[v][1])} (${fmt(n)})` : t(VIEW_FILTER[v][1]);
    const same = lines.find((l) => l[1] === says);
    if (same) same[0].push(v);
    else lines.push([[v], says]);
  }
  const names = (vs: View[]) =>
    vs.map((v, i) => (
      <span key={v}>
        {i > 0 && ", "}
        <button className={`lnk ${s.view === v ? "on" : ""}`} onClick={() => (go(v), close())}>
          {t(VIEW_NAME[v])}
        </button>
      </span>
    ));
  const off = views.filter((v) => !followsFilter(v));
  return (
    <div className="selp-reach reach">
      <div className="selp-head">{t("Acts in")}</div>
      {lines.map(([vs, says]) => (
        <div key={says} className="rl">
          <b>{names(vs)}</b>
          <span title={says}>{says}</span>
        </div>
      ))}
      <div className="selp-head">{t("Not in")}</div>
      <div className="rl">
        <b>{names(off)}</b>
        <span>{t("show everybody")}</span>
      </div>
    </div>
  );
}

/** The kinds a condition can be added by here; a move comes from the migrations it is drawn in. */
const ADDABLE: SelKey[] = ["surname", "born", "range", "place", "region", "sex", "branch", "occ", "tag", "status", "quality", "tree"];

/** "+ Condition": first the kind, then its value; values are those the people have, most first. */
function AddCondition({ sel, done }: { sel: Sel; done: () => void }) {
  const [kind, setKind] = useState<SelKey | null>(null);
  const add = <K extends SelKey>(k: K, v: Sel[K]) => {
    from("bar", () => addFilter(k, v));
    done();
  };
  if (!kind)
    return (
      <div className="selp-menu">
        {ADDABLE.filter((k) => !keys(sel).includes(k) && !resting(k)).map((k) => (
          <button
            key={k}
            onClick={() => {
              if (k === "branch") {
                update({ dialog: "pick-branch" });
                done();
              } else setKind(k);
            }}
          >
            <Mark k={k} small />
            {t(KIND_NAME[k])}
          </button>
        ))}
      </div>
    );
  if (kind === "born" || kind === "range") return <Years kind={kind} add={(v) => add(kind, v)} back={() => setKind(null)} />;
  if (kind === "region") return <Values kind={kind} add={(v) => add("region", atLevel(v))} back={() => setKind(null)} />;
  return <Values kind={kind} add={(v) => add(kind, v as never)} back={() => setKind(null)} />;
}

function Years({ kind, add, back }: { kind: "born" | "range"; add: (v: [number, number]) => void; back: () => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const ok = /^\d{3,4}$/.test(a) && /^\d{3,4}$/.test(b) && +a <= +b;
  return (
    <form
      className="selp-menu one"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) add([+a, +b]);
      }}
    >
      <div className="selp-kind" onClick={back}>
        <Mark k={kind} small />
        {t(KIND_NAME[kind])}
      </div>
      <div className="line">
        <input className="field" autoFocus inputMode="numeric" placeholder={t("from")} value={a} onChange={(e) => setA(e.target.value)} />
        –
        <input className="field" inputMode="numeric" placeholder={t("to")} value={b} onChange={(e) => setB(e.target.value)} />
        <button className="btn" disabled={!ok}>
          {t("Add")}
        </button>
      </div>
    </form>
  );
}

/** The values of a kind among all people, with how many have each. */
function valuesOf(kind: SelKey): [string, string, number][] {
  const { P, PLACES } = data();
  const count = new Map<string, number>();
  const bump = (v: string | null | undefined) => v && count.set(v, (count.get(v) ?? 0) + 1);
  const two = kind === "tree" ? twice() : null;
  for (const p of P) {
    if (kind === "surname") bump(p.sur);
    else if (two) two.has(p.id) && bump("twice");
    else if (kind === "occ") bump(p.occ);
    else if (kind === "status") bump(p.status);
    else if (kind === "sex") bump(p.sex === "M" || p.sex === "F" ? p.sex : null);
    else if (kind === "tag") p.tags.forEach(bump);
    else if (kind === "region") p.regions.forEach(bump);
    else if (kind === "place") p.places.forEach(bump);
    else if (kind === "quality") {
      if (p.bq === "none") bump("nobirth");
      if (!p.bp) bump("noplace");
    }
  }
  const label = (v: string) =>
    kind === "region"
      ? regionName(v)
      : kind === "place"
      ? (PLACES[v]?.name ?? "?")
      : kind === "status"
        ? t(STATUS[v] ?? v)
        : kind === "sex"
          ? v === "M"
            ? t("Men")
            : t("Women")
          : kind === "tree"
            ? t("twice in the tree")
            : kind === "quality"
            ? v === "nobirth"
              ? t("without date of birth")
              : t("without place of birth")
            : v;
  return [...count].map(([v, n]) => [v, label(v), n] as [string, string, number]).sort((x, y) => y[2] - x[2] || x[1].localeCompare(y[1]));
}

function Values({ kind, add, back }: { kind: SelKey; add: (v: string) => void; back: () => void }) {
  const [q, setQ] = useState("");
  const all = useMemo(() => valuesOf(kind), [kind]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all.filter(([, l]) => words.every((w) => l.toLowerCase().includes(w))).slice(0, 60);
  return (
    <div className="selp-menu one">
      <div className="selp-kind" onClick={back} title={t("Another kind")}>
        <Mark k={kind} small />
        {t(KIND_NAME[kind])}
      </div>
      {all.length > 8 && (
        <input
          className="field"
          autoFocus
          placeholder={t("Find …")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && shown[0]) add(shown[0][0]);
          }}
        />
      )}
      <div className="selp-vals">
        {shown.map(([v, l, n]) => (
          <button key={v} onClick={() => add(v)}>
            <span>{l}</span>
            <small>{fmt(n)}</small>
          </button>
        ))}
        {!shown.length && <div className="unc">{t("Nothing found.")}</div>}
      </div>
    </div>
  );
}

/** The folded side bar: open it again, the name of what is shown, the marks of the selection. */
export function SideStrip() {
  const s = useApp();
  const { PI, PLACES } = data();
  const start = s.people ? startPerson() : null;
  const shown =
    s.inspect?.type === "person" && PI[s.inspect.id]
      ? [nm(PI[s.inspect.id]), life(PI[s.inspect.id])]
      : s.inspect?.type === "place" && PLACES[s.inspect.id]
        ? [PLACES[s.inspect.id].name, PLACES[s.inspect.id].region]
        : s.inspect?.type === "media"
          ? [t("Medium"), ""]
          : s.inspect?.type === "note"
            ? [t("Annotation"), ""]
            : null;
  return (
    <div className="sstrip" onClick={() => update(CANVAS_VIEWS.includes(s.view) ? { canvasInsp: true } : { inspOpen: true })} title={t("Unfold the side bar")}>
      <button className="ib" title={t("Unfold the side bar")}>
        <PanelRightOpen size={16} />
      </button>
      {s.aiOpen && s.ai && (
        <button className="ib ai on" onClick={(e) => (e.stopPropagation(), openAi())} title={t("Ask the AI")} aria-label={t("Ask the AI")}>
          <Glasses size={16} />
        </button>
      )}
      {start && (
        <button
          className={`ib flag ${start.chosen ? "chosen" : "auto"}`}
          onClick={(e) => (e.stopPropagation(), update({ dialog: "pick-start" }))}
          title={`${t("Home person: {name}", { name: nm(PI[start.id]) })} · ${t("Choose another home person")}`}
          aria-label={t("Home person: {name}", { name: nm(PI[start.id]) })}
        >
          <Flag size={15} />
        </button>
      )}
      <div className="name">
        {shown && (
          <>
            {shown[0]}
            {shown[1] && <small>{shown[1]}</small>}
          </>
        )}
      </div>
    </div>
  );
}
