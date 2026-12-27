// Everything that floats over the window: dialogs, the two menus of the side bar's head, the command
// palette and the toast. Floating panels use the kit's overlay roles (`--sx-overlay`).

import { createElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, Check, ChevronRight, FileInput, FlaskConical, LoaderCircle, Database, History, Info, Keyboard, Layers, MapPin, FolderOpen, Globe, Monitor, Palette as Swatch, Settings as Gear, Glasses, X } from "lucide-react";
import "@bespex/themes/appearance";
import type { Appearance } from "@bespex/themes";
import { defaultProjectsRoot, pickFolder, recentProjects, setSetting, type Recent } from "../backend";
import { closeProject, go, importFile, openDemo, openFolder, openRecent, recomputeRooms } from "../actions";
import { data } from "../data";
import { addFilter, life, nm, openPerson, openPlace, setSel as setSelection, setStart, startPerson } from "../select";
import { choice, fmt, keyLabel, lang, setLang, t, tError, type LangChoice } from "../i18n";
import { AXES_USED, setAppearance, useAppearance } from "../theme";
import { offered, openAi, toast, update, useApp } from "../store";
import { VIEW_NAME } from "./Frame";
import { AiSetup } from "./AiSetup";
import { Dlg } from "./Dlg";
import { GovSetup } from "./GovSetup";
import { PlaceSheet } from "./PlaceSheet";
import { WindowDlg } from "./TimeWindow";
import { GovDlg, MediaRootsDlg, TakeInDlg } from "./dialogs/MediaDialogs";
import { AboutDlg, ExportDlg, KeysDlg, NewDlg, QualityDlg } from "./dialogs/InfoDialogs";
import { TourDlg, TourIcon, ViewIntro } from "./dialogs/TourDialog";

/** The kit's picker, `<sx-appearance>`: a custom element, so made with createElement. */
function AppearancePicker() {
  const ref = useRef<HTMLElement & { value: Appearance }>(null);
  const appearance = useAppearance();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.value = appearance;
    const changed = (e: Event) => setAppearance((e as CustomEvent<Appearance>).detail);
    el.addEventListener("change", changed);
    return () => el.removeEventListener("change", changed);
  }, [appearance]);
  return createElement("sx-appearance", { ref, lang, axes: AXES_USED.join(" ") });
}

/** The settings, in sections: what the window does, how it looks, where projects go, the data FamilyDeck
 *  adds to a file, the online services (planned), and the access to an AI. */
const SECTIONS = [
  ["interface", "Interface", Monitor],
  ["appearance", "Appearance", Swatch],
  ["projects", "Projects", FolderOpen],
  ["data", "Supplementary data", Database],
  ["online", "Online services", Globe],
  ["ai", "AI", Glasses],
] as const;
type Section = (typeof SECTIONS)[number][0];

function SettingsDlg() {
  const s = useApp();
  const [at, setAt] = useState<Section>("interface");
  const [root, setRoot] = useState("");
  useEffect(() => {
    void defaultProjectsRoot().then(setRoot);
  }, []);
  const languages: [LangChoice, string][] = [
    ["system", t("As the system")],
    ["en", "English"],
    ["de", "Deutsch"],
  ];
  return (
    <Dlg title={t("Settings")} wide>
      <div className="setl">
        <nav>
          {SECTIONS.map(([id, label, Icon]) => (
            <button key={id} className={at === id ? "on" : ""} onClick={() => setAt(id)}>
              <Icon size={15} /> {t(label)}
            </button>
          ))}
        </nav>
        <div className="setc">
          {at === "interface" && (
            <>
              <h4 className="cap">{t("Language")}</h4>
              <span className="seg" role="radiogroup" aria-label={t("Language")}>
                {languages.map(([v, l]) => (
                  <button key={v} role="radio" aria-checked={choice === v} className={choice === v ? "on" : ""} onClick={() => setLang(v)}>
                    {l}
                  </button>
                ))}
              </span>
              <h4 className="cap">{t("Display")}</h4>
              <Toggles />
              <h4 className="cap">{t("Introduction")}</h4>
              <div className="line">
                <button
                  className="btn"
                  onClick={() => {
                    update({ showHints: true, seenFilter: false, seenViews: [] });
                    void setSetting("showHints", true);
                    void setSetting("seenFilter", false);
                    void setSetting("seenViews", []);
                    toast(t("Introduction hints reactivated for map, tree, review and first filter."));
                  }}
                >
                  {t("Show intro hints again")}
                </button>
                <button className="btn" onClick={() => update({ tourStep: 0, dialog: "tour" })}>
                  {t("Quick tour")}
                </button>
              </div>
            </>
          )}
          {at === "appearance" && <AppearancePicker />}
          {at === "projects" && (
            <>
              <h4 className="cap">{t("New projects")}</h4>
              <div className="line">
                <span className="mute">{t("New projects go to")}</span>
                <span className="mono">{root}</span>
                <button
                  className="btn"
                  onClick={async () => {
                    const dir = await pickFolder(t("Folder for new projects"));
                    if (dir) {
                      await setSetting("projectsRoot", dir);
                      setRoot(dir);
                    }
                  }}
                >
                  {t("Change …")}
                </button>
              </div>
              {s.project && (
                <>
                  <h4 className="cap">{t("Project open now")}</h4>
                  <div className="mono">{s.project.dir}</div>
                </>
              )}
            </>
          )}
          {at === "data" && (
            <>
              <p className="unc" style={{ marginTop: 0 }}>{t("Directories FamilyDeck reads beside your file, without network: they place, name and order the places.")}</p>
              {(
                [
                  [MapPin, "GeoNames", "geonames.org · CC BY 4.0", "Towns, villages and municipalities of Germany, Poland, Czechia, Austria, the Netherlands and Denmark, with coordinates, the districts they lie in and their former names. It puts the places on the map and adds the district or land a place text leaves out."],
                  [Layers, "Wikidata", "wikidata.org · CC0", "States, lands, provinces, districts and landscapes of today and of the past, with the years they existed. It tells what in a place text is the place, the district, the land or the state, and so which spellings mean the same place."],
                ] as const
              ).map(([Icon, name, sub, what]) => (
                <section className="dcard" key={name}>
                  <div className="dch">
                    <Icon size={16} />
                    <b>{name}</b>
                    <span className="unc">{sub}</span>
                    <span className="grow" />
                    <span className="dstate ok">
                      <Check size={13} /> {t("Always there")}
                    </span>
                  </div>
                  <p className="dwhat">{t(what)}</p>
                </section>
              ))}
              <section className="dcard">
                <GovSetup />
              </section>
            </>
          )}
          {at === "ai" && <AiSetup />}
          {at === "online" && (
            <>
              {/* The same switch as in the quick settings of the map: on request, the map section only */}
              <label className="chk" title={t("Sends only the map section, no names and no data of people")}>
                <input type="checkbox" checked={s.mapTiles !== "off"} onChange={(e) => update({ mapTiles: e.target.checked ? "back" : "off" })} /> {t("Map tiles from OpenFreeMap")}
              </label>
              <label className="chk" data-plan={t("Place search with GOV and Nominatim, only on request")}>
                <input type="checkbox" disabled /> {t("Place search online, on request")} <span className="pb">{t("planned")}</span>
              </label>
              <div className="foot">{t("These services never get personal data. Place names go out only if you switch one on.")}</div>
            </>
          )}
        </div>
      </div>
    </Dlg>
  );
}

function Toggles() {
  const s = useApp();
  return (
    <>
      <label className="chk">
        <input
          type="checkbox"
          checked={s.showPlanned}
          onChange={(e) => {
            update({ showPlanned: e.target.checked });
            void setSetting("showPlanned", e.target.checked);
          }}
        />
        {t("Show planned functions")}
      </label>
      <label className="chk">
        <input
          type="checkbox"
          checked={s.showHints}
          onChange={(e) => {
            // Switched on again, the hints of the first time come back too
            update({ showHints: e.target.checked, ...(e.target.checked ? { seenFilter: false, seenViews: [] } : {}) });
            void setSetting("showHints", e.target.checked);
            if (e.target.checked) {
              void setSetting("seenFilter", false);
              void setSetting("seenViews", []);
            }
          }}
        />
        {t("Show hints")}
      </label>
    </>
  );
}

/** Asks before media from outside are moved into the project (D9). */
/** What the written paths of the media not found have in common at their start: the folder that moved. */
function AskDlg() {
  const s = useApp();
  const a = s.ask!;
  const [input, setInput] = useState(a.input?.value ?? "");
  // A following question (e.g. "other folder") brings its own value
  useEffect(() => setInput(a.input?.value ?? ""), [a]);
  const primary = a.options.find((o) => o.primary);
  return (
    <Dlg title={a.title} onClose={() => update({ ask: null })} foot={
      <>
        <button className="btn" onClick={() => update({ ask: null })} style={{ marginRight: "auto" }}>
          {t("Cancel")}
        </button>
        {a.options.map((o) => (
          <button key={o.label} className={`btn ${o.primary ? "pri" : ""} opt`} onClick={() => o.run(input)} title={o.hint} disabled={!!a.input && !input.trim()}>
            {o.label}
          </button>
        ))}
      </>
    }>
      <div className="ask">
        <p style={{ marginTop: 0 }}>{a.text}</p>
        {a.input && (
          <label className="askin">
            <span className="cap">{a.input.label}</span>
            <span className="line">
              <input
                className="field mono"
                autoFocus
                spellCheck={false}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && input.trim() && primary?.run(input)}
              />
              {a.input.browse && (
                <button className="btn" onClick={async () => {
                  const picked = await a.input!.browse!(input);
                  if (picked) setInput(picked);
                }}>
                  {a.input.browseLabel ?? t("Change …")}
                </button>
              )}
            </span>
            {s.error && <span className="err">{tError(s.error)}</span>}
          </label>
        )}
        {a.options.some((o) => o.hint) && (
          <div className="kv">
            {a.options
              .filter((o) => o.hint)
              .map((o) => (
                <span key={o.label} className="kvp">
                  <span>{o.label}</span>
                  <span className="mono">{o.hint}</span>
                </span>
              ))}
          </div>
        )}
      </div>
    </Dlg>
  );
}

interface Cmd {
  kind: string;
  label: string;
  sub?: string;
  run: () => void;
  /** Hands the words to the AI. */
  ai?: true;
}

function Palette() {
  const s = useApp();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const items = useMemo<Cmd[]>(() => {
    const query = q.toLowerCase().trim();
    const out: Cmd[] = [];
    const close = (f: () => void) => () => {
      update({ dialog: null });
      f();
    };
    if (s.project) offered(s).forEach((v) => (!query || t(VIEW_NAME[v]).toLowerCase().includes(query)) && out.push({ kind: t("View"), label: t(VIEW_NAME[v]), run: close(() => go(v)) }));
    const cmds: [string, () => void][] = [
      [t("Open folder"), () => void openFolder()],
      [t("Import GEDCOM"), () => void importFile()],
      [t("Settings"), () => update({ dialog: "settings" })],
      [t("Keyboard shortcuts"), () => update({ dialog: "keys" })],
    ];
    if (s.project && !s.demo) cmds.push([t("Compute the areas anew"), () => void recomputeRooms()]);
    cmds.push([t("Demo project"), () => void openDemo()]);
    if (s.project) cmds.push([t("Close project"), () => void closeProject()]);
    if (s.people) cmds.push([t("Clear the filter"), () => setSelection({})]);
    cmds.forEach(([l, run]) => (!query || l.toLowerCase().includes(query)) && out.push({ kind: t("Command"), label: l, run: close(run) }));
    if (query.length >= 2 && s.media) {
      s.media.items
        .filter((i) => `${i.title ?? ""} ${i.name}`.toLowerCase().includes(query))
        .slice(0, 8)
        .forEach((i) => out.push({ kind: t("Medium"), label: i.title || i.name, sub: i.rel ?? undefined, run: close(() => update({ view: "media", mediaTab: "all", mediaKind: "all", mediaYears: null, inspect: { type: "media", id: i.id }, inspOpen: true })) }));
    }
    if (query.length >= 2 && s.people) {
      // Surnames narrow the selection, places and people open in the side bar (P9)
      const { P, places } = data();
      [...new Set(P.map((p) => p.sur))].filter((n) => n.toLowerCase().startsWith(query)).slice(0, 3).forEach((n) => out.push({ kind: t("Name"), label: n, sub: t("as filter"), run: close(() => addFilter("surname", n)) }));
      places.filter((p) => p.name.toLowerCase().startsWith(query)).slice(0, 3).forEach((p) => out.push({ kind: t("Place"), label: p.name, sub: p.region, run: close(() => openPlace(p.id)) }));
      P.filter((p) => nm(p).toLowerCase().includes(query)).slice(0, 9).forEach((p) => out.push({ kind: t("Person"), label: nm(p), sub: life(p), run: close(() => openPerson(p.id)) }));
    }
    const found = out.slice(0, 18);
    // The last line hands the words on; they go out only from the window it opens (T135)
    if (s.ai && s.people && query.length >= 3) found.push({ kind: t("AI"), label: t("Filter in your own words"), sub: q.trim(), ai: true, run: () => openAi(q.trim(), "filter") }, { kind: t("AI"), label: t("Ask about the family tree"), sub: q.trim(), ai: true, run: () => openAi(q.trim(), "ask") });
    return found;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, s.project, s.media, s.people, s.ai]);
  const cur = Math.min(sel, Math.max(0, items.length - 1));
  return (
    <div className="veil" onClick={() => update({ dialog: null })}>
      <section className="dlg pal" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          placeholder={s.people ? t("Person, place, surname, view or command …") : t("View, command or medium …")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setSel(Math.min(cur + 1, items.length - 1));
            else if (e.key === "ArrowUp") setSel(Math.max(cur - 1, 0));
            else if (e.key === "Enter") items[cur]?.run();
            else return;
            e.preventDefault();
          }}
        />
        <div style={{ padding: "5px 0" }}>
          {items.map((it, i) => (
            <div key={i} className={`it ${i === cur ? "on" : ""}`} onClick={it.run} onMouseEnter={() => setSel(i)}>
              <span className="k">{it.ai ? <Glasses size={14} className="ai" /> : it.kind}</span>
              {it.label}
              <span className="s">{it.sub}</span>
            </div>
          ))}
          {!items.length && <div className="it unc">{t("Nothing found")}</div>}
        </div>
        <div className="foot" style={{ padding: "6px 18px 10px", margin: 0, borderTop: "1px solid var(--sx-overlay-line)" }}>
          {s.people ? t("↑↓ choose · Enter run · Esc close") : t("This file has no people to find; the demo project shows the search.")}
        </div>
      </section>
    </div>
  );
}

/**
 * Chooses a person, and only a person, for one purpose: the start of the project (ancestor fan) or the
 * person the graph is drawn for. The general search (Ctrl+K) lists places, views and commands too and
 * only opens the details, so it cannot serve here.
 */
function PersonPicker({ purpose }: { purpose: "start" | "graph" | "branch" }) {
  const s = useApp();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const start = startPerson();
  const items = useMemo(() => {
    const { P } = data();
    // Every word must be found in the name or the years: "anna 1871" finds the right Anna
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = (p: (typeof P)[number]) => `${nm(p)} ${p.by ?? ""} ${p.dy ?? ""}`.toLowerCase();
    const found = words.length ? P.filter((p) => words.every((w) => hay(p).includes(w))) : [...P].sort((a, b) => (b.by ?? -Infinity) - (a.by ?? -Infinity));
    return found.slice(0, 40);
  }, [q]);
  const cur = Math.min(sel, Math.max(0, items.length - 1));
  const choose = (id: string) => {
    update({ dialog: null });
    if (purpose === "start") setStart(id);
    else if (purpose === "branch") addFilter("branch", id);
    else update({ focus: id });
  };
  const youngest = purpose === "start" && start?.chosen;
  // The first choice of a home person is offered by FamilyDeck itself and has its own way out below
  return (
    <div className="veil" onClick={purpose === "start" && !start?.chosen ? undefined : () => update({ dialog: null })}>
      <section className="dlg pal" onClick={(e) => e.stopPropagation()}>
        {purpose === "start" && (
          <div className="pal-intro">
            <b>{t("Choose home person")}</b>
            <span>{t("Ancestors, descendants, relationships, the graph and the tree are read from this person. You can change it any time in the top right.")}</span>
          </div>
        )}
        <input
          autoFocus
          placeholder={purpose === "start" ? t("Choose the home person …") : purpose === "branch" ? t("Descendants of …") : t("Draw the graph for …")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setSel(Math.min(cur + 1, items.length - 1));
            else if (e.key === "ArrowUp") setSel(Math.max(cur - 1, 0));
            else if (e.key === "Enter" && items[cur]) choose(items[cur].id);
            else return;
            e.preventDefault();
          }}
        />
        <div style={{ padding: "5px 0", maxHeight: "50vh", overflow: "auto" }}>
          {items.map((p, i) => {
            const now = purpose === "start" ? start?.id === p.id : s.focus === p.id;
            return (
              <div key={p.id} className={`it ${i === cur ? "on" : ""}`} onClick={() => choose(p.id)} onMouseEnter={() => setSel(i)}>
                {nm(p)}
                <span className="s">
                  {life(p)}
                  {now ? ` · ${t("shown now")}` : ""}
                </span>
              </div>
            );
          })}
          {!items.length && <div className="it unc">{t("Nothing found")}</div>}
        </div>
        <div className="foot" style={{ padding: "6px 18px 10px", margin: 0, borderTop: "1px solid var(--sx-overlay-line)", display: "flex", gap: 12 }}>
          <span>{q ? t("↑↓ choose · Enter take") : t("The youngest first; type a name or a year")}</span>
          {youngest ? (
            <span
              className="lnk"
              style={{ marginLeft: "auto" }}
              onClick={() => {
                update({ dialog: null });
                setStart(null);
              }}
            >
              {t("Back to the centre of the tree")}
            </span>
          ) : purpose === "start" ? (
            <span className="lnk" style={{ marginLeft: "auto" }} onClick={() => update({ dialog: null })}>
              {t("Keep automatic choice")}
            </span>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function Menus() {
  const s = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!s.menu) return;
    const away = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (!ref.current?.contains(el) && !el.closest(".shead") && !el.closest(".row.proj")) update({ menu: null });
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [s.menu]);
  if (!s.menu) return null;
  const close = (f: () => void) => () => {
    update({ menu: null });
    f();
  };
  return (
    <div className="menu" ref={ref} style={{ left: s.menu.x, top: s.menu.y }}>
      {s.menu.kind === "quick" ? (
        <>
          <div className="cap">{t("Quick settings")}</div>
          <div className="mi">
            {t("Language")}
            <select className="field" value={choice} onChange={(e) => setLang(e.target.value as LangChoice)}>
              <option value="system">{t("As the system")}</option>
              <option value="de">Deutsch</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="cap">{t("Display")}</div>
          <div style={{ padding: "0 10px" }}>
            <Toggles />
          </div>
          <hr />
          <button onClick={close(() => update({ dialog: "settings" }))}>
            <Gear size={15} />
            {t("All settings …")}
            <span className="s">{keyLabel("Ctrl+,")}</span>
          </button>
        </>
      ) : s.menu.kind === "project" ? (
        <>
          <button onClick={close(() => void importFile())}>
            <FileInput size={15} />
            {t("Open GEDCOM file …")}
          </button>
          <button onClick={close(() => void openFolder())}>
            <FolderOpen size={15} />
            {t("Open project folder …")}
          </button>
          <RecentMenu close={() => update({ menu: null })} />
          {!s.demo && (
            <button onClick={close(() => void openDemo())}>
              <FlaskConical size={15} />
              {t("Demo project")}
            </button>
          )}
          <hr />
          <button onClick={close(() => update({ dialog: "about" }))}>
            <Info size={15} />
            {t("Project info")}
          </button>
          <button onClick={close(() => void closeProject())}>
            <X size={15} />
            {t("Close project")}
          </button>
        </>
      ) : (
        <>
          <button onClick={close(() => void importFile())}>
            <FileInput size={15} />
            {t("Open GEDCOM file …")}
          </button>
          <button onClick={close(() => void openFolder())}>
            <FolderOpen size={15} />
            {t("Open project folder …")}
          </button>
          <RecentMenu close={() => update({ menu: null })} />
          {!s.demo && (
            <button onClick={close(() => void openDemo())}>
              <FlaskConical size={15} />
              {t("Demo project")}
            </button>
          )}
          <hr />
          <button disabled={!s.project || !s.people} onClick={close(() => update({ dialog: "window" }))}>
            <CalendarClock size={15} />
            {t("Time window …")}
          </button>
          <button disabled={!s.project} onClick={close(() => void closeProject())}>
            <X size={15} />
            {t("Close project")}
          </button>
          <hr />
          <button onClick={close(() => update({ tourStep: 0, dialog: "tour" }))}>
            <TourIcon size={15} />
            {t("Quick tour")}
          </button>
          <button onClick={close(() => update({ dialog: "keys" }))}>
            <Keyboard size={15} />
            {t("Keyboard shortcuts")}
            <span className="s">F1</span>
          </button>
          <button onClick={close(() => update({ dialog: "about" }))}>
            <Info size={15} />
            {t("About FamilyDeck")}
          </button>
        </>
      )}
    </div>
  );
}

/** "Recent projects" with its list beside it, opened by pointing at it or by a click. */
function RecentMenu({ close }: { close: () => void }) {
  const [recent, setRecent] = useState<Recent[] | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void recentProjects().then(setRecent);
  }, []);
  const dir = useApp().project?.dir;
  const list = (recent ?? []).filter((r) => r.dir !== dir);
  return (
    <div className="sub" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button className={open ? "on" : ""} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <History size={15} />
        {t("Recent projects")}
        <ChevronRight size={14} className="s" />
      </button>
      {open && (
        <div className="menu submenu">
          {recent && !list.length && <div className="mi mute">{t("None yet")}</div>}
          {list.map((r) => (
            <button
              key={r.dir}
              disabled={!r.exists}
              title={r.dir}
              onClick={() => {
                close();
                void openRecent(r.dir);
              }}
            >
              <span className="l">
                {r.name}
                <span className="s">{r.exists ? r.dir : `${r.dir} · ${t("not found")}`}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Over the whole window while a project loads: a large file takes some seconds. */
/** What loads and the step under way; a countable step shows how far it is, as a number and a bar. */
/** How well loading goes so far, from the tally of the core: the places found, and letters the file
 *  lost before it came here. Nothing while nothing is counted. */
function LoadTally({ tally }: { tally: [string, number][] }) {
  const v = Object.fromEntries(tally);
  const placed = (v.sure ?? 0) + (v.open ?? 0) + (v.none ?? 0);
  const share = placed ? Math.round((100 * (v.sure ?? 0)) / placed) : 0;
  return (
    <>
      {placed > 0 && (
        <span className="ldtally">
          {t("Places: {sure} sure ({share} %) · {open} to decide · {none} without location", {
            sure: fmt(v.sure ?? 0),
            share,
            open: fmt(v.open ?? 0),
            none: fmt(v.none ?? 0),
          })}
        </span>
      )}
      {(v.lost ?? 0) > 0 && <span className="ldtally warn">{t("{n} characters were lost in the file before it came here", { n: fmt(v.lost) })}</span>}
      {(v.undecodable ?? 0) > 0 && <span className="ldtally warn">{t("{n} bytes could not be read", { n: fmt(v.undecodable) })}</span>}
    </>
  );
}

function LoadingVeil({ name, step, fun, n, of, tally }: { name: string; step: string; fun?: string; n?: number; of?: number; tally?: [string, number][] }) {
  const counted = n != null && of != null && of > 0;
  const count = counted ? ` ${t("{n} of {of}", { n: fmt(n), of: fmt(of) })}` : "";
  return (
    <div className="veil loading" role="status" aria-live="polite">
      <div className="ldbox">
        <LoaderCircle size={26} className="spin" />
        <div>
          <b>{t("Opening {name}", { name })}</b>
          {fun && <span className="ldfun">{fun}{counted && !fun.endsWith("…") ? `:${count}` : ""}</span>}
          <span className={fun ? "ldstep" : undefined}>{fun ? step : counted ? `${step}:${count}` : step}</span>
          {counted && (
            <span className="ldbar">
              <i style={{ width: `${Math.round((100 * n) / of)}%` }} />
            </span>
          )}
          {tally && <LoadTally tally={tally} />}
        </div>
      </div>
    </div>
  );
}

/** After the import of a new file: what was read and how good it is for the views (`quality.ts`). */
function ContextMenu() {
  const ctx = useApp().ctx;
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // Kept inside the window: measured once drawn, before the eye sees it
  useLayoutEffect(() => {
    if (!ctx || !ref.current) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(ctx.x, innerWidth - r.width - 8)), top: Math.max(8, Math.min(ctx.y, innerHeight - r.height - 8)) });
  }, [ctx]);
  useEffect(() => {
    if (!ctx) return;
    const away = (e: Event) => !ref.current?.contains(e.target as Node) && update({ ctx: null });
    document.addEventListener("mousedown", away);
    window.addEventListener("blur", away);
    return () => {
      document.removeEventListener("mousedown", away);
      window.removeEventListener("blur", away);
    };
  }, [ctx]);
  if (!ctx) return null;
  return (
    <div className="menu" role="menu" ref={ref} style={{ left: pos?.left ?? ctx.x, top: pos?.top ?? ctx.y, visibility: pos ? "visible" : "hidden" }}>
      {ctx.items.map((it, i) =>
        "hr" in it ? (
          <hr key={i} />
        ) : "head" in it ? (
          <div className="cap" key={i}>
            {it.head}
          </div>
        ) : (
          <button
            key={i}
            role="menuitem"
            data-plan={it.plan ? it.label : undefined}
            style={it.plan ? { opacity: 0.6 } : undefined}
            onClick={() => {
              update({ ctx: null });
              if (!it.plan) it.run?.();
            }}
          >
            {it.label}
            {it.plan && <span className="pb">{t("planned")}</span>}
            {it.hint && <span className="s">{it.hint}</span>}
          </button>
        ),
      )}
    </div>
  );
}

export function Overlays() {
  const s = useApp();
  return (
    <>
      {s.dialog === "quality" && <QualityDlg />}
      {s.dialog === "settings" && <SettingsDlg />}
      {s.dialog === "new" && <NewDlg />}
      {s.dialog === "gov" && <GovDlg />}
      {s.dialog === "place" && s.sheetPlace && <PlaceSheet id={s.sheetPlace} />}
      {s.dialog === "takein" && <TakeInDlg />}
      {s.dialog === "mediaroots" && <MediaRootsDlg />}
      {s.dialog === "window" && <WindowDlg Dlg={Dlg} />}
      {s.dialog === "keys" && <KeysDlg />}
      {s.dialog === "about" && <AboutDlg />}
      {s.dialog === "tour" && <TourDlg />}
      <ViewIntro />
      {s.dialog === "palette" && <Palette />}
      {s.dialog === "pick-start" && <PersonPicker purpose="start" />}
      {s.dialog === "pick-graph" && <PersonPicker purpose="graph" />}
      {s.dialog === "pick-branch" && <PersonPicker purpose="branch" />}
      {(s.dialog === "export-md" || s.dialog === "export-ai") && <ExportDlg forAi={s.dialog === "export-ai"} />}
      {s.ask && <AskDlg />}
      {s.loading && <LoadingVeil name={s.loading.name} step={s.loading.step} fun={s.loading.fun} n={s.loading.n} of={s.loading.of} tally={s.loading.tally} />}
      <Menus />
      <ContextMenu />
      <div id="toast" className={s.toast ? "show" : ""}>
        <span>{s.toast?.text}</span>
        {s.toast?.undo && (
          <button
            className="btn"
            style={{ marginLeft: 10, padding: "2px 8px", fontSize: 12 }}
            onClick={() => {
              const run = s.toast?.undo;
              update({ toast: null });
              run?.();
            }}
          >
            {t("Undo")}
          </button>
        )}
      </div>
    </>
  );
}
