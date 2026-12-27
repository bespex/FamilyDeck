// What the user starts: opening a folder, bringing in a GEDCOM file, taking media into the project.
// The rules for project folders are in docs/architektur.md, section 2 (D9).

import * as be from "./backend";
import { t, tError, plural } from "./i18n";
import { data, fromCore, setData, setPlaceMode, setRooms, setWindow, type Person, type RegionLevel } from "./data";
import { nm } from "./select";
import { DECEASED_RULE, DECEASED_VERSION, deceasedFingerprint, deceasedKey } from "./share/living";
import { fingerprintOf, REVIEW_RULE_VERSION, type ReviewItem } from "./review";
import { parseRelease, type Release } from "./ai/release";
import { parseReports, type Report } from "./ai/report";
import { DEFAULT_PLACE_RULE, parsePlaceRule, type PlaceRule } from "./placeRule";
import { offer } from "./window";
import type { Sel } from "./store";
import { get, toast, update, type AppState, type View } from "./store";

/** What belongs to one project and must not carry over into the next. */
const FRESH: Partial<AppState> = { demo: false, people: false, askStart: false, sel: {}, hist: [], navHist: [], inspectHist: [], groups: [], notes: [], focus: null, graphHist: [], graphMode: "ancestors", graphTarget: null, start: null, overviewLayout: "compact", overviewAnchor: null, pq: "", reviewKind: null, reviewArea: "places", reviewRuleId: null, reviewHitId: null, reviewScopeSel: false, consolidateTab: "places", consolidatePlace: null, placeRule: DEFAULT_PLACE_RULE, aiRelease: null, aiOpen: false, aiWords: "", aiTask: "filter", aiFinding: null, look: null, anchor: null, reports: [], reportId: null, inspect: null, viewer: null, ctx: null, media: null };

/** The start page shows the error in place; with a project open nothing would, so it comes as a toast. */
function failed(e: unknown) {
  const error = String(e);
  update({ busy: false, loading: null, error });
  if (get().project) toast(tError(error));
}

/** Rooms are the default level where most places have one (docs/raeume.md, D39): they cut no
 *  family apart at a district border. Without rooms the district, as before. A level the user picked
 *  stays, unless the project has no rooms for it. */
export function defaultLevel(raw: be.Dataset): RegionLevel {
  const s = get();
  const places = raw.places.filter((p) => p.kind !== "region");
  const rooms = places.filter((p) => p.rooms && Object.keys(p.rooms).length).length;
  const can = rooms > 0 && rooms >= places.length / 2;
  if (s.levelChosen) return s.regionLevel === "room" && !can ? "region" : s.regionLevel;
  return can ? "room" : "region";
}

/** Groups saved before areas were called "~ X" name them "Raum um X" or "around X", in the language
 *  of that day: read as today's name, or they would find nobody. */
export function readSel(sel: Sel): Sel {
  const named = <T,>(v: T): T => (typeof v === "string" ? (v.replace(/^(Raum um|around) /, "~ ") as T) : Array.isArray(v) ? (v.map(named) as T) : v);
  const out: Sel = { ...sel };
  if (out.region) out.region = named(out.region);
  if (out.move) out.move = named(out.move);
  const born = out.crit?.["birth-region"];
  if (born) out.crit = { ...out.crit, "birth-region": { ...born, v: named(born.v) } };
  return out;
}

/** The people from the project's database, for the views to work on (D15). Without them (the import
 *  failed) the project still opens with what the file says. */
async function loadPeople(fresh = false): Promise<Partial<AppState>> {
  setData(null);
  try {
    const raw = await be.dataset();
    if (!raw) return {};
    update({ regionLevel: defaultLevel(raw) });
    const values = await be.projectValues();
    // The time window (T111, D49): for files with early data the user is asked; until a step is
    // confirmed nothing is hidden
    const from = values.fromYear ?? null;
    const windowAsk = !values.windowAsked && offer(raw);
    setWindow(from, false);
    const d = fromCore(raw, get().regionLevel);
    setData(d);
    const groups = (await be.groups()).filter((g) => g.sel && typeof g.sel === "object").map((g) => ({ id: g.id, name: g.name, sel: readSel(g.sel as Sel) }));
    // The person looked at last is open again, so the work goes on where it stopped
    const last = values.lastPerson && d.PI[values.lastPerson] ? values.lastPerson : null;
    const placeRule = parsePlaceRule(values.placeRule);
    return { people: true, groups, placeRule, aiRelease: parseRelease(values.aiRelease), reports: parseReports(values.reports), windowAsk, ...(windowAsk && !fresh ? { dialog: "window" as const } : {}), ...(last ? { inspect: { type: "person" as const, id: last }, inspOpen: true } : {}), start: values.start ?? null, overviewLayout: values.overviewLayout === "profile" ? "profile" : "compact" };
  } catch (e) {
    setData(null);
    toast(tError(String(e)));
    return {};
  }
}

/** The user's word on a place text (`usr_place.same_as`); the curated places are computed again and
 *  the views read them anew. `sameAs` is another place, the text's own place to keep it apart, or
 *  `null` to let FamilyDeck decide again. */
export async function decidePlace(text: string, sameAs: string | null, merge = false) {
  try {
    await (merge && sameAs ? be.mergePlaces(text, sameAs) : be.setPlaceSameAs(text, sameAs));
    const raw = await be.dataset();
    if (raw) setData(fromCore(raw, get().regionLevel, get().placeMode));
    update((s) => ({ rev: s.rev + 1 }));
    toast(t("Place assignment saved"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** A directory of places came or went (the Mini-GOV): the open project's places are computed anew. */
export async function placesChanged() {
  if (!get().project || get().demo) return;
  try {
    const raw = await be.dataset();
    if (raw) setData(fromCore(raw, get().regionLevel));
    update({});
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** The rooms computed anew (docs/raeume.md): on the user's word only, since they hardly change. */
export async function recomputeRooms() {
  try {
    await be.computeRooms();
    const raw = await be.dataset();
    if (raw) setRooms(raw);
    update({});
    toast(t("Areas computed anew"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Where a place lies, as the user chose it in "Prüfen" (docs/orte.md section 10, stage 3). */
export async function locatePlace(place: string, at: [number, number] | null) {
  try {
    await be.setPlaceLocation(place, at);
    const raw = await be.dataset();
    if (raw) setData(fromCore(raw, get().regionLevel, get().placeMode));
    update((s) => ({ rev: s.rev + 1 }));
    toast(at ? t("Location saved") : t("Location cleared"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Reloads the dataset from core (or bumps `rev` in demo mode) after a fix or review decision. */
async function refreshFixes(switchToCorrected = false) {
  if (switchToCorrected && get().placeMode === "curated" && !get().demo) {
    update({ placeMode: "corrected" });
    setPlaceMode("corrected");
  }
  if (!get().demo) {
    const raw = await be.dataset();
    if (raw) setData(fromCore(raw, get().regionLevel, get().placeMode));
  }
  update((s) => ({ rev: s.rev + 1 }));
}

/** Saves a single-case user correction (`usr_fix`, T114) and offers one-click Undo in the toast. */
export async function saveUserFix(input: be.FixInput): Promise<be.Fix | null> {
  try {
    const saved = await be.saveFix(input);
    await refreshFixes(true);
    toast(t("Correction saved"), () => void revertUserFix(saved.id));
    return saved;
  } catch (e) {
    toast(tError(String(e)));
    return null;
  }
}

/** Reverts a single user correction (`usr_fix`, T114). */
export async function revertUserFix(id: string) {
  try {
    await be.revertFix(id);
    await refreshFixes(false);
    toast(t("Decision taken back"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Reverts every correction belonging to `batchId` in one step (T72, D56). */
export async function revertUserBatch(batchId: string) {
  try {
    const n = await be.revertFixBatch(batchId);
    await refreshFixes(false);
    toast(t("{n} decisions taken back", { n }));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Applies a confirmed batch of proven corrections under one `batchId` with one-click Undo (T104, D56). */
export async function applyUserBatch(items: be.FixInput[]): Promise<be.BatchResult | null> {
  try {
    const res = await be.applyFixBatch(items);
    await refreshFixes(true);
    toast(
      res.skipped > 0
        ? t("{n} applied, {s} skipped", { n: res.applied.length, s: res.skipped })
        : t("{n} corrections applied", { n: res.applied.length }),
      res.applied.length > 0 ? () => void revertUserBatch(res.batchId) : undefined,
    );
    return res;
  } catch (e) {
    toast(tError(String(e)));
    return null;
  }
}

/** Creates a reusable project rule (`usr_rule`, T104). */
export async function addProjectRule(input: be.ProjectRuleInput): Promise<be.ProjectRule | null> {
  try {
    const created = await be.saveRule(input);
    update((s) => ({ rev: s.rev + 1 }));
    toast(t("Rule saved"));
    return created;
  } catch (e) {
    toast(tError(String(e)));
    return null;
  }
}

export async function setProjectRuleActive(id: string, active: boolean) {
  try {
    await be.toggleRule(id, active);
    update((s) => ({ rev: s.rev + 1 }));
  } catch (e) {
    toast(tError(String(e)));
  }
}

export async function removeProjectRule(id: string) {
  try {
    await be.deleteRule(id);
    update((s) => ({ rev: s.rev + 1 }));
    toast(t("Rule deleted"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Marks a review finding as cleared or deferred (`usr_review_state`, T114) without altering data. */
export async function markFinding(item: ReviewItem, state: "cleared" | "deferred", note = "") {
  try {
    await be.setReviewState({
      findingKey: item.findingKey,
      ruleId: item.ruleId,
      ruleVersion: REVIEW_RULE_VERSION,
      inputFingerprint: fingerprintOf(item),
      state,
      note,
    });
    await refreshFixes(false);
    toast(state === "cleared" ? t("Marked as cleared (no data changed)") : t("Deferred for later"), () => void reopenFinding(item.findingKey));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Gives, changes or takes back what may go to an AI (T133, D59). Taking it back holds at once, even
 *  if the project cannot be written; giving it holds only once it is kept. */
export async function setAiRelease(release: Release | null) {
  if (!release) update({ aiRelease: null });
  try {
    if (!get().demo) await be.setProjectValue("aiRelease", release);
    if (release) update({ aiRelease: release });
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Keeps the reports of the project; those of the demo last as long as it is open. */
export async function setReports(reports: Report[], more: Partial<AppState> = {}) {
  update({ reports, ...more });
  try {
    if (!get().demo) await be.setProjectValue("reports", reports.length ? reports : null);
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** The user knows that somebody has died, though the file does not say so (T121): they count as
 *  certainly dead wherever data leave the project, until the file says something new about them. */
export async function confirmDeceased(p: Person) {
  try {
    await be.setReviewState({ findingKey: deceasedKey(p.id), ruleId: DECEASED_RULE, ruleVersion: DECEASED_VERSION, inputFingerprint: deceasedFingerprint(p), state: "cleared", note: nm(p) });
    await refreshFixes(false);
    toast(t("Noted as deceased (no data changed)"), () => void reopenFinding(deceasedKey(p.id)));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** Saves the project's place rule (`usr_setting` via `set_project_value`, T73, D31). */
export async function savePlaceRule(rule: PlaceRule) {
  update({ placeRule: rule });
  if (!get().demo) {
    try {
      await be.setProjectValue("placeRule", rule);
    } catch (e) {
      toast(tError(String(e)));
    }
  }
  toast(t("Place rule saved"));
}

/** Reopens a previously cleared or deferred finding (`usr_review_state`, T114). */
export async function reopenFinding(findingKey: string) {
  try {
    await be.clearReviewState(findingKey);
    await refreshFixes(false);
    toast(t("Finding reopened"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

/** The steps of loading, by the English key the core (progress::step in crates/familydeck-core) or
 *  this file names: the plain words, and a few in the manner of the subject (an old chest, parish
 *  registers, clerks with a spelling of their own), of which one is drawn per step. Both are shown:
 *  the plain line says what really happens, should a step hang. Each written out, so that its
 *  translation is found. */
const STEPS: Record<string, [() => string, () => string[]]> = {
  "Opening the project …": [() => t("Opening the project …"), () => [t("Fetching the chest from the attic …"), t("Blowing the dust off the family album …"), t("Dusting the gallery of ancestors …")]],
  "Reading the GEDCOM file …": [() => t("Reading the GEDCOM file …"), () => [t("Opening dusty parish registers …"), t("Leafing through the church books …"), t("Turning yellowed pages …")]],
  "Understanding the records …": [() => t("Understanding the records …"), () => [t("Deciphering old handwriting …"), t("Learning to read Sütterlin …"), t("Asking the parson what he meant …")]],
  "Writing the project database …": [() => t("Writing the project database …"), () => [t("Writing the family chronicle out fair …"), t("Filing every soul in its drawer …"), t("Inking the pedigree chart …")]],
  "Merging the spellings of places …": [() => t("Merging the spellings of places …"), () => [t("Forgiving the parish clerks their spelling …"), t("Reconciling Müller, Möller and Mueller …"), t("Talking the sexton out of his abbreviations …")]],
  "Loading the place directories …": [() => t("Loading the place directories …"), () => [t("Taking the atlas down from the shelf …"), t("Unfolding the old maps …"), t("Asking the postman the way …")]],
  "Locating places": [() => t("Locating places"), () => [t("Putting places in their place"), t("Asking the way from village to village"), t("Looking for hamlets behind the hills")]],
  "Finding lost letters in place names …": [() => t("Finding lost letters in place names …"), () => [t("Filling in the faded letters …"), t("Guessing the smudged umlauts …"), t("Holding the page against the light …")]],
  "Writing the places …": [() => t("Writing the places …"), () => [t("Pushing pins into the map …"), t("Marking every village on the map …"), t("Drawing the parish boundaries …")]],
  "Grouping places into areas …": [() => t("Grouping places into areas …"), () => [t("Seating neighbouring villages at one table …"), t("Walking to the next church tower …"), t("Gathering the hamlets round their village …")]],
  "Reading people and places …": [() => t("Reading people and places …"), () => [t("Rounding up the relatives …"), t("Calling the family to the table …"), t("Counting the aunts and uncles …")]],
};
let drawn: { key: string; fun: string } | null = null;
/** The plain step and its line in the manner of the subject; the line stays while the step does. */
function wordsOf(key: string): { step: string; fun?: string } {
  const s = STEPS[key];
  if (!s) return { step: t(key) };
  if (drawn?.key !== key) {
    const all = s[1]();
    drawn = { key, fun: all[Math.floor(Math.random() * all.length)] };
  }
  return { step: s[0](), fun: drawn.fun };
}

/** The step shown while a project loads, by its key; the name is the folder's, the first thing known of it. */
function loading(dir: string, key: string) {
  update({ busy: true, error: null, ask: null, loading: { name: dir.replace(/[/\\]+$/, "").replace(/^.*[/\\]/, ""), ...wordsOf(key) } });
}

// The core tells its steps while it works (reading the file, places …): they replace the step shown,
// as long as something is loading
// The tally of a step joins what earlier steps told (letters lost in the file stay in view while
// the places are located)
void be.onProgress((step, n, of, tally) => {
  const l = get().loading;
  if (!l) return;
  const joined = new Map(l.tally ?? []);
  for (const [k, v] of tally) joined.set(k, v);
  update({ loading: { name: l.name, ...wordsOf(step), n: n ?? undefined, of: of ?? undefined, tally: [...joined] } });
});

async function loaded(info: be.ProjectInfo) {
  if (info.import) loading(info.dir, "Reading people and places …");
  // A file imported just now: the summary of what was read and how good it is (quality.ts)
  const fresh = !!info.import?.fresh && !!info.import.counts.people;
  const people = info.import ? await loadPeople(fresh) : (setWindow(null, false), setData(null), {});
  const askStart = fresh && !people.start;
  update({ ...FRESH, windowAsk: false, ...people, askStart, project: info, busy: false, loading: null, error: null, view: "dash", ask: null, ...(fresh ? { dialog: "quality" as const } : {}) });
  await loadMedia();
  if (info.changed) toast(t("The GEDCOM file has changed since the last import."));
}

export async function loadMedia() {
  try {
    update({ media: await be.mediaList() });
  } catch (e) {
    failed(e);
  }
}

export async function openRecent(dir: string) {
  be.setDemo(false);
  loading(dir, "Opening the project …");
  try {
    await loaded(await be.openProject(dir));
  } catch (e) {
    failed(e);
  }
}

/** Way 1: a folder with a GEDCOM file (and its media) becomes the project itself. */
export async function openFolder(path?: string) {
  const dir = path ?? (await be.pickFolder(t("Folder with a GEDCOM file"), true));
  if (!dir) return;
  const what = await be.inspectPath(dir);
  if (what.type === "project") return openRecent(what.dir);
  if (what.type !== "folder") {
    failed(t("This folder holds no GEDCOM file."));
    return;
  }
  const use = (g: string) => async () => {
    be.setDemo(false);
    loading(what.dir, "Reading the GEDCOM file …");
    try {
      await loaded(await be.openProject(what.dir, g));
    } catch (e) {
      failed(e);
    }
  };
  update({
    ask: {
      title: t("Use this folder as a project?"),
      text: t("FamilyDeck adds only a folder .familydeck with its own files. The GEDCOM file and the media stay as they are."),
      options: what.gedcoms.map((g, i) => ({ label: what.gedcoms.length > 1 ? g : t("Use folder"), hint: what.gedcoms.length > 1 ? undefined : g, primary: i === 0, run: use(g) })),
    },
  });
}

/** Way 2: a single GEDCOM file. If its media lie beside it, using its folder is the better choice. */
export async function importFile(path?: string) {
  const file = path ?? (await be.pickGedcom(t("GEDCOM file")));
  if (!file) return;
  const what = await be.inspectPath(file);
  if (what.type !== "file") {
    failed(t("Not a GEDCOM file"));
    return;
  }
  if (what.folderIsProject) return openRecent(what.dir);
  // The user decides where the project lies and what it is called; FamilyDeck only proposes (T21, D9)
  const proposed = await be.suggestProjectDir(file);
  const name = proposed.replace(/^.*[/\\]/, "");
  const create = async (target: string) => {
    const dir = target.trim();
    if (!dir) return;
    be.setDemo(false);
    loading(dir, "Reading the GEDCOM file …");
    try {
      const there = await be.inspectPath(dir);
      if (there.type === "project") {
        // Never written over: the folder is offered as what it is
        update({
          busy: false,
          loading: null,
          ask: {
            title: t("This folder is a project already"),
            text: t("FamilyDeck does not write into an existing project. Open it, or choose another folder."),
            options: [
              { label: t("Other folder"), run: () => askFolder(dir) },
              { label: t("Open project"), hint: there.dir, primary: true, run: () => void openRecent(there.dir) },
            ],
          },
        });
        return;
      }
      await loaded(await be.createProject(file, dir));
    } catch (e) {
      // Back to the question with what was typed; the dialog shows why it did not work
      failed(e);
      askFolder(dir);
    }
  };
  const askFolder = (value: string) =>
    update({
      ask: {
        title: t("Create a project folder?"),
        text: t("FamilyDeck copies the GEDCOM file into a new project folder for its own working data. Your original file stays untouched in its place; media outside can be taken in afterwards."),
        input: {
          label: t("Project folder"),
          value,
          browseLabel: t("Choose where …"),
          // The picker chooses where the folder goes; its name stays as typed
          browse: async (current) => {
            const parent = await be.pickFolder(t("Folder in which the project folder is created"));
            const last = current.trim().replace(/[/\\]+$/, "").replace(/^.*[/\\]/, "") || name;
            return parent ? `${parent.replace(/[/\\]+$/, "")}/${last}` : null;
          },
        },
        options: [{ label: t("Create"), primary: true, run: (dir) => void create(dir) }],
      },
    });
  if (what.media > 0 && what.mediaBeside * 2 >= what.media) {
    update({
      ask: {
        title: t("The media lie beside the file"),
        text: t("{n} of {m} media are in the folder of the GEDCOM file. Use that folder as the project, so they stay together?", { n: what.mediaBeside, m: what.media }),
        options: [
          { label: t("Use its folder"), hint: what.dir, primary: true, run: () => void openFolder(what.dir) },
          { label: t("New project folder …"), run: () => askFolder(proposed) },
        ],
      },
    });
    return;
  }
  askFolder(proposed);
}

export async function closeProject() {
  await be.closeProject();
  be.setDemo(false);
  setData(null);
  update({ ...FRESH, project: null, view: "dash" });
}

/** The demo project: an invented family in which every view, the selection, groups and annotations
 *  work (T6, T7). Nothing of it is saved, and nothing of it mixes with a real project. */
export async function openDemo() {
  if (get().project && !get().demo) await be.closeProject();
  be.setDemo(true);
  setData(null);
  const { P, F, PI, FI } = data();
  const info = (await be.projectInfo())!;
  // Annotations to start with, so the view and the export show what they are for
  const child = P.filter((p) => p.famc && p.regions.has("Ostpreußen") && (p.by ?? 9999) < 1850)[3] ?? P[40];
  const emigrant = P.find((p) => p.tags.includes("Auswanderer")) ?? P[60];
  const father = PI[FI[child.famc!].h!];
  const name = (p: { given: string; sur: string }) => `${p.given} ${p.sur}`;
  update({
    ...FRESH,
    demo: true,
    people: true,
    project: { ...info, name: "Familie Schulte", gedcom: "Familie_Schulte_2026-12-01.ged", people: P.length, families: F.length, header: { ...info.header, source: "Ancestry.com Family Trees", sourceName: "Ancestry", sourceVersion: null }, dialect: "ancestry" },
    busy: false,
    error: null,
    ask: null,
    view: "dash",
    groups: [
      { name: "Auswanderer nach Amerika", sel: { tag: "Auswanderer" } },
      { name: "Ostpreußische Linie", sel: { region: ["region", "Ostpreußen"] } },
      { name: "Ruhrgebiet 1870–1930", sel: { region: ["region", "Rheinland"], range: [1870, 1930] } },
    ],
    notes: [
      { id: 1, kind: "Figure", label: "Kindersterblichkeit (unter 5 J.)", value: "31 %", ctx: "Region Ostpreußen · lebte 1800–1849", text: "Auffällig hoch gegenüber Westfalen (19 %). Cholera 1831? Kirchenbücher Insterburg prüfen.", date: "2026-12-02" },
      { id: 2, kind: "Relation", label: `${name(father)} → ${name(child)} (Vater)`, ref: child.id, ctx: "", text: "Vaterschaft unsicher: Taufpate trägt denselben Namen. Der Hinweis stützt sich nur auf einen fremden Stammbaum.", date: "2026-12-05" },
      { id: 3, kind: "Person", label: name(emigrant), ref: emigrant.id, ctx: "", text: "Passagierliste Bremen → New York suchen (in den Hamburger Passagierlisten nicht gefunden).", date: "2026-12-08" },
    ],
  });
  await loadMedia();
}

/** Moves or copies media from outside into the project's media/ folder, after the user confirmed. */
/** After a media folder or replacement changed: the new counts, the media anew, and what it brought. */
export async function rootsChanged(change: Promise<be.ProjectInfo>) {
  const before = get().project?.media;
  try {
    const info = await change;
    update({ project: info });
    await loadMedia();
    const open = (m?: be.MediaSummary) => (m ? m.missing + m.ambiguous : 0);
    const gained = open(before) - open(info.media);
    toast(gained > 0 ? t("{n} more media found", { n: gained }) : gained < 0 ? t("{n} media are no longer found", { n: -gained }) : t("No further media found with it"));
  } catch (e) {
    toast(tError(String(e)));
  }
}

export async function takeIn(ids: number[], mode: "move" | "copy") {
  try {
    const out = await be.takeInMedia(ids, mode);
    const bad = out.filter((o) => o.error);
    // The core has read the project anew; its counts changed
    update({ dialog: null, project: (await be.projectInfo()) ?? get().project });
    await loadMedia();
    const kept = out.filter((o) => o.originalKept).length;
    toast(
      bad.length
        ? t("{n} could not be moved: {e}", { n: bad.length, e: tError(bad[0].error ?? "") })
        : plural(out.length, "medium", "media") + " · " + t("now in the project") + (kept ? " · " + t("{n} originals could not be removed", { n: kept }) : ""),
    );
  } catch (e) {
    // The dialog must not stay behind, waiting for an answer that will not come
    update({ dialog: null });
    failed(e);
  }
}

export function go(view: View) {
  update({ view, viewer: null });
}

/** At start: a path from the command line opens like a picked folder or file. */
export async function openLaunchPath() {
  const path = await be.launchPath();
  if (!path) return;
  if (path.toLowerCase().endsWith(".ged")) await importFile(path);
  else await openFolder(path);
}
