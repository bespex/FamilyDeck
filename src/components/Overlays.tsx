// Everything that floats over the window: dialogs, the two menus of the side bar's head, the command
// palette and the toast. Floating panels use the kit's overlay roles (`--sx-overlay`).

import { createElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, Check, ChevronRight, LoaderCircle, Database, FolderInput, History, Info, Keyboard, Layers, MapPin, FolderOpen, FolderPlus, Globe, Monitor, Palette as Swatch, Settings as Gear, Trash2, X } from "lucide-react";
import { Ways } from "../views/Start";
import "@bespex/themes/appearance";
import type { Appearance } from "@bespex/themes";
import { addMediaRoot, defaultProjectsRoot, deleteMediaRoot, mediaRoots, pickFolder, recentProjects, setSetting, type MediaItem, type MediaRoot, type Recent } from "../backend";
import { closeProject, go, importFile, openDemo, openFolder, openRecent, recomputeRooms, rootsChanged, takeIn } from "../actions";
import { data } from "../data";
import { addFilter, life, nm, openPerson, openPlace, setSel as setSelection, setStart, startPerson } from "../select";
import { exportText } from "../views/demo/Notes";
import { assessed, QualityList } from "../views/FileCards";
import { choice, fmt, keyLabel, lang, LOCALE, plural, setLang, t, tError, type LangChoice } from "../i18n";
import { AXES_USED, setAppearance, useAppearance } from "../theme";
import { update, useApp, VIEWS } from "../store";
import { Mark, VIEW_NAME } from "./Frame";
import { size } from "./Viewer";
import { GovSetup } from "./GovSetup";
import { PlaceSheet } from "./PlaceSheet";
import { DecideDlg, WindowDlg } from "./TimeWindow";

export function Dlg({ title, wide, className, head, children, foot, onClose }: { title: string; wide?: boolean; className?: string; head?: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode; onClose?: () => void }) {
  const close = onClose ?? (() => update({ dialog: null, ask: null }));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);
  return (
    <div className="veil" onClick={close}>
      <section className={`dlg ${wide ? "wide" : ""} ${className ?? ""}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="dh">
          <h2>{title}</h2>
          <span className="sp" />
          {head}
          <button className="ib" onClick={close} title={`${t("Close")} (Esc)`}>
            <X size={16} />
          </button>
        </div>
        <div className="db">{children}</div>
        {foot && <div className="df">{foot}</div>}
      </section>
    </div>
  );
}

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
 *  adds to a file, and the online services (planned). */
const SECTIONS = [
  ["interface", "Interface", Monitor],
  ["appearance", "Appearance", Swatch],
  ["projects", "Projects", FolderOpen],
  ["data", "Supplementary data", Database],
  ["online", "Online services", Globe],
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
          {at === "online" && (
            <>
              {/* The same switch as in the quick settings of the map: on request, the map section only */}
              <label className="chk" title={t("Sends only the map section, no names and no data of people")}>
                <input type="checkbox" checked={s.mapTiles !== "off"} onChange={(e) => update({ mapTiles: e.target.checked ? "back" : "off" })} /> {t("Map tiles from OpenFreeMap")}
              </label>
              <label className="chk" data-plan={t("Place search with GOV and Nominatim, only on request (E5)")}>
                <input type="checkbox" disabled /> {t("Place search online, on request")} <span className="pb">E5</span>
              </label>
              <div className="foot">{t("Personal data never leave the computer. Place names only if you switch a service on.")}</div>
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
            update({ showHints: e.target.checked, ...(e.target.checked ? { seenFilter: false } : {}) });
            void setSetting("showHints", e.target.checked);
            if (e.target.checked) void setSetting("seenFilter", false);
          }}
        />
        {t("Show hints")}
      </label>
    </>
  );
}

/** Asks before media from outside are moved into the project (D9). */
/** What the written paths of the media not found have in common at their start: the folder that moved. */
function commonStart(items: MediaItem[]): string {
  const paths = items
    .filter((i) => (i.status === "missing" || i.status === "ambiguous") && (i.refKind === "absolute-windows" || i.refKind === "absolute-unix"))
    .map((i) => i.originals[0] ?? "");
  if (!paths.length) return "";
  const sep = paths[0].includes("\\") ? "\\" : "/";
  let parts = paths[0].split(sep).slice(0, -1);
  for (const p of paths) {
    const q = p.split(sep);
    let n = 0;
    while (n < parts.length && n < q.length - 1 && parts[n].toLowerCase() === q[n].toLowerCase()) n++;
    parts = parts.slice(0, n);
  }
  // A drive or the root alone says nothing
  return parts.filter(Boolean).length > 1 ? parts.join(sep) : "";
}

/** Where else the media of the project lie (docs/gedcom.md, section 6): folders that are searched, and
 *  replacements for paths written on another computer. Kept with the project's own data. */
/** Once at the first start: the Mini-GOV, before the first project's places are computed. */
function GovDlg() {
  const [done, setDone] = useState(false);
  const close = () => {
    void setSetting("govAsked", true);
    update({ dialog: null });
  };
  return (
    <Dlg title={t("Set up the place directory")} onClose={close} foot={
        <button className={`btn ${done ? "pri" : ""}`} onClick={close}>
          {done ? t("Done") : t("Later")}
        </button>
      }
    >
      <GovSetup onChange={setDone} />
      <div className="foot">{t("You can do this later at any time in the settings.")}</div>
    </Dlg>
  );
}

function MediaRootsDlg() {
  const s = useApp();
  const [roots, setRoots] = useState<MediaRoot[] | null>(null);
  const [from, setFrom] = useState(() => commonStart(s.media?.items ?? []));
  const [busy, setBusy] = useState(false);
  const read = () => mediaRoots().then(setRoots, () => setRoots([]));
  useEffect(() => void read(), []);
  const m = s.project?.media;
  const open = m ? m.missing + m.ambiguous : 0;
  const change = async (what: () => ReturnType<typeof addMediaRoot>) => {
    setBusy(true);
    await rootsChanged(what());
    await read();
    setBusy(false);
  };
  const add = async (kind: MediaRoot["kind"]) => {
    const dir = await pickFolder(kind === "folder" ? t("Folder with media") : t("Folder that stands for the written path"));
    if (dir) await change(() => addMediaRoot(kind, kind === "replace" ? from.trim() : null, dir));
  };
  return (
    <Dlg
      title={t("Media folders")}
      wide
      foot={
        <button className="btn pri" onClick={() => update({ dialog: null })}>
          {t("Close")}
        </button>
      }
    >
      <p style={{ marginTop: 0 }}>
        {t("FamilyDeck looks for media in the project folder and in the folder the GEDCOM file came from: as written, without regard to case, by the end of the path, by name. Name further places here. Nothing is moved or copied.")}
      </p>
      <p className={open ? "warn" : "mute"}>{open ? t("Not found at the moment: {n}", { n: plural(open, "medium", "media") }) : t("All media that name a file are found.")}</p>
      <div className="card" style={{ padding: "4px 10px", maxHeight: "30vh", overflow: "auto" }}>
        {roots === null ? (
          <div className="mute" style={{ padding: "8px 0" }}>{t("Reading …")}</div>
        ) : roots.length ? (
          roots.map((r) => (
            <div key={r.id} className="mrow" style={{ gridTemplateColumns: "110px minmax(0,1fr) 28px" }}>
              <span className="mute">{r.kind === "folder" ? t("Folder") : t("Replacement")}</span>
              <span className="mono">{r.kind === "replace" ? `${r.from ?? ""} → ${r.to}` : r.to}</span>
              <button className="ib" title={t("Remove")} disabled={busy} onClick={() => void change(() => deleteMediaRoot(r.id))}>
                <Trash2 size={14} />
              </button>
            </div>
          ))
        ) : (
          <div className="mute" style={{ padding: "8px 0" }}>{t("No further folders yet.")}</div>
        )}
      </div>
      <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>{t("Add a folder")}</h3>
      <p className="mute" style={{ marginTop: 0 }}>
        {t("The folder is searched with its subfolders, like the folder of the GEDCOM file.")}
      </p>
      <button className="btn" disabled={busy} onClick={() => void add("folder")}>
        <FolderPlus size={14} />
        {t("Choose folder …")}
      </button>
      <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>{t("Replace the start of a path")}</h3>
      <p className="mute" style={{ marginTop: 0 }}>
        {t("For paths written on another computer: what they begin with there, and the folder that is here. Use it when files of the same name lie in several folders.")}
      </p>
      <div className="line">
        <input className="field mono" style={{ flex: 1 }} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="C:\\Ahnen\\Medien" spellCheck={false} />
        <button className="btn" disabled={busy || !from.trim()} onClick={() => void add("replace")}>
          <FolderPlus size={14} />
          {t("lies in …")}
        </button>
      </div>
    </Dlg>
  );
}

function TakeInDlg() {
  const s = useApp();
  const outside = s.media?.items.filter((i) => i.status === "outside") ?? [];
  const [copy, setCopy] = useState(false);
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(outside.map((i) => i.id)));
  const [busy, setBusy] = useState(false);
  const total = outside.filter((i) => chosen.has(i.id)).reduce((a, i) => a + (i.size ?? 0), 0);
  return (
    <Dlg
      title={t("Take media into the project")}
      wide
      foot={
        <>
          <label className="chk" style={{ marginRight: "auto" }}>
            <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />
            {t("Copy instead of move")}
          </label>
          <button className="btn" onClick={() => update({ dialog: null })}>
            {t("Cancel")}
          </button>
          <button
            className="btn pri"
            disabled={!chosen.size || busy}
            onClick={async () => {
              setBusy(true);
              await takeIn([...chosen], copy ? "copy" : "move");
            }}
          >
            <FolderInput size={14} />
            {copy ? t("Copy {n}", { n: chosen.size }) : t("Move {n}", { n: chosen.size })}
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        {t("These files lie outside the project folder. FamilyDeck moves them to media/ in the project. The GEDCOM file stays unchanged; FamilyDeck remembers where each reference leads now.")}
      </p>
      <p className="mute">
        {t("Another program that points to the old place will not find them after a move. Copy keeps the originals.")}
      </p>
      <div className="card" style={{ padding: "4px 10px", maxHeight: "40vh", overflow: "auto" }}>
        {outside.map((i) => (
          <label key={i.id} className="mrow" style={{ gridTemplateColumns: "22px minmax(0,1fr) minmax(0,1.6fr) 70px" }}>
            <input
              type="checkbox"
              checked={chosen.has(i.id)}
              onChange={(e) => {
                const next = new Set(chosen);
                if (e.target.checked) next.add(i.id);
                else next.delete(i.id);
                setChosen(next);
              }}
            />
            <span>{i.name}</span>
            <span className="mono mute">{i.path}</span>
            <span className="mute" style={{ textAlign: "right" }}>
              {size(i.size)}
            </span>
          </label>
        ))}
      </div>
      <div className="foot">
        {t("{n} files, {size} · to: {dir}/media/", { n: chosen.size, size: size(total), dir: s.project?.dir ?? "" })}
      </div>
    </Dlg>
  );
}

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

function KeysDlg() {
  const keys: [string, string][] = [
    ["Ctrl+K", "Search and commands"],
    ["Alt+1 … 0", "Switch view"],
    ["Ctrl+,", "Settings"],
    ["F1", "Keyboard shortcuts"],
    ["Ctrl+Z", "Narrow down: take back the last step"],
    ["← →", "Previous and next medium in the viewer"],
    ["Enter", "Show the medium large"],
    ["Esc", "Close"],
    ["Click", "set a filter"],
    ["Shift+click", "narrow down and show the people"],
    ["Right click", "more: map, compare, annotate"],
    ["Double click on the time bar", "all years"],
    ["Tree: + − 0 1", "larger, smaller, the whole tree, size to read"],
    ["Tree: Z · Shift+drag", "draw a rectangle and zoom into it"],
    ["Tree: ← ↑ ↓ →", "move; with Ctrl from the chosen person to parents, child, neighbours"],
    ["Tree: Backspace", "previous view"],
    ["Tree: H · L · G", "fill the height, lines, men above and women below"],
  ];
  return (
    <Dlg title={t("Keyboard shortcuts")}>
      <div className="kv">
        {keys.map(([k, v]) => (
          <span key={k} className="kvp">
            <span>
              <kbd>{keyLabel(t(k))}</kbd>
            </span>
            <span>{t(v)}</span>
          </span>
        ))}
      </div>
    </Dlg>
  );
}

function AboutDlg() {
  // The rooms are kept (docs/raeume.md): computed anew here, on the user's word
  const rooms = data().rooms;
  const p = useApp().project;
  return (
    <Dlg
      title={p ? p.name : t("About FamilyDeck")}
      foot={
        <>
          {/* Closing the project sits apart on the left, the plain "Close" on the right where the eye
              looks to dismiss: the two were too easy to mix up when "Close project" stood alone. */}
          {p && (
            <button className="btn" style={{ marginRight: "auto" }} onClick={() => { update({ dialog: null }); void closeProject(); }}>
              <X size={14} />
              {t("Close project")}
            </button>
          )}
          <button className="btn pri" autoFocus onClick={() => update({ dialog: null })}>
            {t("Close")}
          </button>
        </>
      }
    >
      <div className="line" style={{ gap: 12 }}>
        <span className="tile" style={{ width: 40, height: 40, borderRadius: 9 }}>
          <Mark size={24} />
        </span>
        <div>
          <b style={{ fontSize: 16 }}>FamilyDeck</b>
          <div className="unc">{t("Version {v} · part of be spex", { v: "0.1.0" })}</div>
        </div>
      </div>
      <p>{t("An analytical viewer for genealogy data from GEDCOM files: dashboard, statistics, map and time instead of a family tree.")}</p>
      <p className="unc" style={{ fontSize: 12 }}>
        {t("Places: coordinates and place names from GeoNames (geonames.org), licensed under CC BY 4.0; levels of places from Wikidata, CC0.")}{" "}
        {t("With the Mini-GOV: GOV, the Geschichtliches Ortsverzeichnis of the Verein für Computergenealogie (gov.genealogy.net), CC BY-ND 4.0.")}
      </p>
      {p && (
        <div className="kv">
          <span>{t("Project folder")}</span>
          <span className="mono">{p.dir}</span>
          <span>{t("GEDCOM file")}</span>
          <span className="mono">{p.gedcom}</span>
          <span>{t("Project id")}</span>
          <span className="mono">{p.id}</span>
          {rooms?.computed && (
            <>
              <span>{t("Areas of places")}</span>
              <span>
                {rooms.at ? t("computed {date}", { date: new Date(rooms.at * 1000).toLocaleDateString(LOCALE) }) : t("computed")}
                {rooms.stale && <span className="warn-t"> · {t("the places changed since")}</span>}{" "}
                <button className="lnk" onClick={() => void recomputeRooms()} title={t("Areas are computed once and kept; compute them anew when places got coordinates.")}>
                  {t("Compute anew")}
                </button>
              </span>
            </>
          )}
        </div>
      )}
    </Dlg>
  );
}

interface Cmd {
  kind: string;
  label: string;
  sub?: string;
  run: () => void;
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
    if (s.project) VIEWS.forEach((v) => (!query || t(VIEW_NAME[v]).toLowerCase().includes(query)) && out.push({ kind: t("View"), label: t(VIEW_NAME[v]), run: close(() => go(v)) }));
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
    return out.slice(0, 18);
  }, [q, s.project, s.media, s.people]);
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
              <span className="k">{it.kind}</span>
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
  return (
    <div className="veil" onClick={() => update({ dialog: null })}>
      <section className="dlg pal" onClick={(e) => e.stopPropagation()}>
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
          {youngest && (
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
          )}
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
      if (!ref.current?.contains(el) && !el.closest(".shead")) update({ menu: null });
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
      ) : (
        <>
          <button onClick={close(() => update({ dialog: "new" }))}>
            <FolderPlus size={15} />
            {t("New project …")}
          </button>
          <hr />
          <button onClick={close(() => void openFolder())}>
            <FolderOpen size={15} />
            {t("Open project folder …")}
          </button>
          <RecentMenu close={() => update({ menu: null })} />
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
function QualityDlg() {
  const { project: p, windowAsk } = useApp();
  const a = assessed();
  if (!p || !a) return null;
  const c = p.import!.counts;
  const title = t("{name} is read", { name: p.name });
  const summary = (
    <>
      <p className="unc" style={{ marginTop: 0 }}>
        {t("{people} people, {families} families, {places} place names, {media} media references.", {
          people: fmt(c.people),
          families: fmt(c.families),
          places: fmt(c.places),
          media: fmt(c.media),
        })}
      </p>
      <QualityList a={a} onGo={() => update({ dialog: null })} />
      <p className="unc" style={{ marginBottom: 0 }}>
        {t("The file stays as it is. The summary stays in the profile under “Quality”.")}
      </p>
    </>
  );
  if (windowAsk)
    return (
      <DecideDlg Dlg={Dlg} title={title}>
        {summary}
      </DecideDlg>
    );
  return (
    <Dlg
      title={title}
      foot={
        <button className="btn pri" autoFocus onClick={() => update({ dialog: null })}>
          {t("Close")}
        </button>
      }
    >
      {summary}
    </Dlg>
  );
}

function NewDlg() {
  return (
    <Dlg title={t("New project")} wide>
      <p className="unc" style={{ marginTop: 0 }}>
        {t("FamilyDeck reads GEDCOM files and never changes them. A project is a folder: the file, its media and what FamilyDeck adds.")}
      </p>
      <Ways inDialog />
    </Dlg>
  );
}

/** The menu of the right mouse button (P3, T8): what can be done with the thing under the pointer.
 *  Entries that are not built yet are faded and say their stage. */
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
            data-plan={it.plan ? `${it.label} (${it.plan})` : undefined}
            style={it.plan ? { opacity: 0.6 } : undefined}
            onClick={() => {
              update({ ctx: null });
              if (!it.plan) it.run?.();
            }}
          >
            {it.label}
            {it.plan && <span className="pb">{it.plan}</span>}
            {it.hint && <span className="s">{it.hint}</span>}
          </button>
        ),
      )}
    </div>
  );
}

function ExportDlg({ forAi }: { forAi: boolean }) {
  const text = useMemo(() => exportText(forAi), [forAi]);
  return (
    <Dlg
      title={forAi ? t("Export for an AI") : t("Export as Markdown")}
      wide
      foot={
        <button
          className="btn pri"
          onClick={() => {
            void navigator.clipboard?.writeText(text);
            update({ dialog: null });
          }}
        >
          {t("Copy and close")}
        </button>
      }
    >
      <pre className="exp">{text}</pre>
      <div className="foot">{forAi ? t("Nothing is sent anywhere: the text only goes to the clipboard, and you decide where it goes from there.") : t("Saving as a file follows with E6.")}</div>
    </Dlg>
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
