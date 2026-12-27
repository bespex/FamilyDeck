// The only place that talks to the Rust core (src-tauri/src/lib.rs). Every function has a mock, so the
// interface runs in the browser preview without Tauri (`npx vite`): an invented project with invented
// media, nothing from real files.

import type { Appearance } from "@bespex/themes";

export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** The demo project is open: everything about the project comes from the invented one below, also
 *  inside the app. Settings stay real. */
let demoMode = false;
export function setDemo(on: boolean) {
  demoMode = on;
}
/** Ask the core? Not in the browser preview and not for the demo project. */
const core = () => inTauri && !demoMode;

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

// ---- Types, as the core sends them ----

export type Dialect = "ancestry" | "roots-magic" | "standard";
export type MediaStatus = "inside" | "outside" | "ambiguous" | "missing" | "online" | "no-file";
export type FileKind = "image" | "pdf" | "html" | "text" | "audio" | "video" | "other";
export type RefKind = "relative" | "name-only" | "absolute-unix" | "absolute-windows" | "file-uri" | "url" | "empty";
export type Found = "as-written" | "ignoring-case" | "wine-path" | "replaced" | "by-partial-path" | "by-name" | "redirected";
/** A media folder of the project, or a replacement: paths written with `from` at their start lie in `to`. */
export interface MediaRoot {
  id: number;
  kind: "folder" | "replace";
  from: string | null;
  to: string;
}

export interface Header {
  source: string | null;
  sourceName: string | null;
  sourceVersion: string | null;
  gedcomVersion: string | null;
  charset: string | null;
  encoding: string;
  lineEndings: string;
}

export interface MediaSummary {
  refs: number;
  files: number;
  inside: number;
  outside: number;
  ambiguous: number;
  missing: number;
  online: number;
  noFile: number;
  /** How many files were found on which way. */
  found: Partial<Record<Found, number>>;
}

/** A project's people as the core reads them from its database (`query::Dataset`). */
export interface DatasetEvent {
  kind: string;
  label: string | null;
  year: number | null;
  quality: "exact" | "abt" | "bef" | "aft" | "none";
  day: [number, number] | null;
  text: string | null;
  /** A word in place of the date that says something (docs/ungewoehnliche-daten.md). */
  says?: "dead" | "young" | "unknown" | "status";
  place: string | null;
  /** The place text as the file writes it (its identity). */
  placeText?: string | null;
  value: string | null;
  citations: number;
}
export interface Dataset {
  people: { id: string; xref: string; sex: "M" | "F" | "U"; given: string; surname: string; childOf: string[]; partnerIn: string[]; tags: string[]; events: DatasetEvent[]; media: number; citations: number }[];
  families: { id: string; xref: string; partners: [string, string][]; children: string[]; events: DatasetEvent[] }[];
  /** Curated places (docs/orte.md section 4): one for all spellings of it. */
  places: { id: string; name: string; parts: string[]; kind?: "place" | "region"; levels?: Partial<Record<"region" | "land" | "state" | "country" | "province", string>>; texts?: string[]; approx?: boolean;
    /** Where it lies (stage 3): from the gazetteer or the user. */
    lat?: number | null; lon?: number | null;
    /** One place of the gazetteer fits, or the user chose. */
    sure?: boolean;
    /** The places it may be, when not sure. */
    options?: PlaceOption[] | null;
    /** Missing in the gazetteer: lies at this place its text names next. */
    near?: string | null;
    why?: string | null;
    /** The room it lies in, by size: the id of the room's main place. */
    rooms?: Partial<Record<RoomFine, string>>;
    /** Existence years `[from, to]` of written levels from `place-levels.tsv` (T73). */
    levelYears?: Partial<Record<"region" | "land" | "state", [number | null, number | null]>>;
  }[];
  /** Place texts that fit several places: they wait for the user in "Prüfen". */
  placeDoubts?: { place: string; candidates: string[] }[];
  /** The place texts as written, each its own place, with the curated place each belongs to. */
  placeTexts?: { id: string; text: string; parts: string[]; place: string }[];
  /** 1: merged by text only, 2: with the shipped directory (docs/orte.md section 10). */
  placeStage?: number;
  /** Place texts whose lost letters were found again in the place directories. */
  placeMended?: number;
  /** The middle of provinces and countries, by "province:X" and "country:X" (latitude, longitude). */
  centres?: Record<string, [number, number]>;
  rooms?: RoomState;
  /** Active user corrections applied in the "Berichtigt" reading (T71, D56). */
  fixes?: Fix[];
  /** Non-destructive review decisions (T71, D56). */
  reviewStates?: ReviewState[];
}

export interface Evidence {
  id: string;
  kind: string;
  refId: string | null;
  label: string;
}

export interface EvidenceInput {
  kind: string;
  refId?: string | null;
  label?: string;
}

export interface Fix {
  id: string;
  entity: string;
  targetKind: string;
  targetKey: string;
  field: string;
  originalValue: string;
  newValue: string;
  certainty: string;
  reasonKind: string;
  reasonText: string;
  status: string;
  ruleId: string | null;
  batchId: string | null;
  created: number;
  changed: number;
  evidence: Evidence[];
}

export interface FixInput {
  entity: string;
  targetKind: string;
  targetKey?: string;
  field: string;
  originalValue: string;
  newValue: string;
  certainty: string;
  reasonKind: string;
  reasonText?: string;
  status?: string;
  ruleId?: string | null;
  batchId?: string | null;
  evidence?: EvidenceInput[];
}

export interface ReviewState {
  findingKey: string;
  ruleId: string;
  ruleVersion: number;
  inputFingerprint: string;
  state: string;
  note: string;
  changed: number;
}

export interface ReviewStateInput {
  findingKey: string;
  ruleId: string;
  ruleVersion: number;
  inputFingerprint: string;
  state: string;
  note?: string;
}

export interface BatchResult {
  batchId: string;
  applied: Fix[];
  skipped: number;
}

export interface ProjectRule {
  id: string;
  area: string;
  kind: string;
  pattern: string;
  replacement: string;
  active: boolean;
  created: number;
  changed: number;
}

export interface ProjectRuleInput {
  area: string;
  kind: string;
  pattern: string;
  replacement: string;
  active?: boolean;
}
/** How large a room may grow (docs/raeume.md section 3). */
export type RoomFine = "tight" | "mid" | "wide";
/** A saved selection of a real project. */
export interface StoredGroup {
  id: string;
  name: string;
  sel: unknown;
}

export interface ImportInfo {
  run: number;
  /** Seconds since 1970. */
  at: number;
  millis: number;
  /** Imported just now, when the project was opened. */
  fresh: boolean;
  counts: { people: number; names: number; families: number; events: number; places: number; sources: number; citations: number; media: number; notes: number; links: number; tags: number; records: number; dangling: number };
}

export interface ProjectInfo {
  dir: string;
  name: string;
  id: string;
  gedcom: string;
  /** Only if the GEDCOM file was copied in from another folder. */
  importDir: string | null;
  changed: boolean;
  header: Header;
  dialect: Dialect;
  lines: number;
  people: number;
  families: number;
  sources: number;
  notes: number;
  repositories: number;
  mediaRecords: number;
  media: MediaSummary;
  customTags: [string, number][];
  /** How the dates were read: in standard form, in another form, or kept as text. */
  dates: { total: number; standard: number; tolerant: number; textWithYear: number; text: number; textLines: number[]; years: [number, number] | null };
  /** What was understood: events, evidence, and the tags that were only kept or are unknown. */
  meaning: { events: number; moves: number; citations: number; tags: number; kept: number; unknown: number; unknownTags: [string, number][]; unknownLines: number[] };
  /** The import into the project's database; null with `importError` if it could not be written. */
  import: ImportInfo | null;
  importError: string | null;
  problems: { line: number; message: string }[];
  problemCount: number;
  /** Each kind of deviation and how often, most frequent first. */
  problemKinds: [string, number][];
  /** Lines over 255 characters: read, but worth knowing. */
  longLines: number;
  /** Bytes without a meaning in the file's character set. */
  undecodable: number;
  /** Characters lost before the file came here: "�" written in the file itself. */
  lost: number;
}

export interface MediaItem {
  id: number;
  originals: string[];
  status: MediaStatus;
  found: Found | null;
  refKind: RefKind;
  path: string | null;
  rel: string | null;
  name: string;
  kind: FileKind;
  size: number | null;
  title: string | null;
  owners: string[];
  primary: boolean;
  refs: number;
  candidates: string[];
  /** Where it hangs in the file (`scan::Anchor`). */
  anchors: Anchor[];
  /** Its own date's year, else the earliest year of an event it hangs at; never estimated. */
  year: number | null;
  ownYear: boolean;
}

export interface Anchor {
  /** Person or family (GEDCOM number). */
  record: string | null;
  /** The person, or the partners of the family. */
  people: string[];
  /** Kind of event (`birth`, `occupation` …). */
  event: string | null;
  source: string | null;
  citation: boolean;
  year: number | null;
}

export interface MediaList {
  items: MediaItem[];
  names: Record<string, string>;
}

export type Inspection =
  | { type: "project"; dir: string; name: string }
  | { type: "folder"; dir: string; gedcoms: string[] }
  | { type: "file"; file: string; dir: string; media: number; mediaBeside: number; folderIsProject: boolean }
  | { type: "nothing"; path: string };

export interface Recent {
  dir: string;
  name: string;
  exists: boolean;
}

export interface Outcome {
  from: string;
  to: string;
  error: string | null;
  /** Moved into the project, but the original could not be removed. */
  originalKept: boolean;
}

export interface Settings {
  appearance?: Appearance;
  language?: "en" | "de" | null;
  projectsRoot?: string;
  showPlanned?: boolean;
  showHints?: boolean;
  /** The hint at the first filter was read (docs/filter-rueckmeldung.md, B6). */
  seenFilter?: boolean;
  /** Views whose first-visit intro card was already dismissed (map, tree, review). */
  seenViews?: string[];
  /** The Mini-GOV was offered at the first start. */
  govAsked?: boolean;
}

// ---- Settings ----

const mockSettings: Record<string, unknown> = {};

export function settings(): Promise<Settings> {
  if (inTauri) return invoke<Settings>("settings");
  try {
    Object.assign(mockSettings, JSON.parse(localStorage.getItem("familydeck.mock.settings") ?? "{}"));
  } catch {
    // A broken mock store only resets the preview
  }
  return Promise.resolve(mockSettings as Settings);
}

export function setSetting(key: string, value: unknown): Promise<void> {
  if (inTauri) return invoke("set_setting", { key, value });
  if (value === null) delete mockSettings[key];
  else mockSettings[key] = value;
  try {
    localStorage.setItem("familydeck.mock.settings", JSON.stringify(mockSettings));
  } catch {
    // Only the preview forgets it
  }
  return Promise.resolve();
}

// ---- Projects ----

export function recentProjects(): Promise<Recent[]> {
  if (inTauri) return invoke("recent_projects");
  return Promise.resolve([{ dir: "/home/beispiel/FamilyDeck/Familie Beispiel", name: "Familie Beispiel", exists: true }]);
}

export function defaultProjectsRoot(): Promise<string> {
  if (inTauri) return invoke("default_projects_root");
  return Promise.resolve("/home/beispiel/FamilyDeck");
}

export function inspectPath(path: string): Promise<Inspection> {
  if (inTauri) return invoke("inspect_path", { path });
  if (path.endsWith(".ged")) return Promise.resolve({ type: "file", file: path, dir: path.replace(/\/[^/]*$/, ""), media: 12, mediaBeside: 11, folderIsProject: false });
  return Promise.resolve({ type: "folder", dir: path, gedcoms: ["Familie Beispiel.ged"] });
}

export function openProject(dir: string, gedcom?: string): Promise<ProjectInfo> {
  if (core()) return invoke("open_project", { dir, gedcom: gedcom ?? null });
  return Promise.resolve(mock.info);
}

/** The folder FamilyDeck proposes for a file that is brought in: projects root + file name. */
export function suggestProjectDir(file: string): Promise<string> {
  if (inTauri) return invoke("suggest_project_dir", { file });
  return Promise.resolve(`/home/beispiel/FamilyDeck/${file.replace(/^.*\//, "").replace(/\.ged$/i, "")}`);
}

export function createProject(file: string, dir: string): Promise<ProjectInfo> {
  if (core()) return invoke("create_project", { file, dir });
  return Promise.resolve({ ...mock.info, dir });
}

export function projectInfo(): Promise<ProjectInfo | null> {
  if (core()) return invoke("project_info");
  return Promise.resolve({ ...mock.info, media: { ...mock.info.media } });
}

export function closeProject(): Promise<void> {
  if (core()) return invoke("close_project");
  return Promise.resolve();
}

/** The people of the open project; `null` where there is no database (the preview in a browser). */
export function dataset(): Promise<Dataset | null> {
  if (core()) return invoke("dataset");
  return Promise.resolve(null);
}

export function groups(): Promise<StoredGroup[]> {
  if (core()) return invoke("groups");
  return Promise.resolve([]);
}

export function saveGroup(name: string, sel: unknown): Promise<StoredGroup> {
  return invoke("save_group", { name, sel });
}

export function deleteGroup(id: string): Promise<void> {
  return invoke("delete_group", { id });
}

/** What the user set for the project as a whole and the project keeps (`usr_view`, kind `project`). */
export interface ProjectValues {
  /** The person the project starts from: ancestor fan of the overview, default of the graph. */
  start?: string;
  overviewLayout?: "compact" | "profile";
  /** The person whose details were open last. */
  lastPerson?: string;
  /** The time window (T111): who was born before this year stays out of the views. */
  fromYear?: number;
  /** The window was offered once; it is not set again by itself. */
  windowAsked?: boolean;
  /** Project place rule for standard form & historical belonging (T73, D31). */
  placeRule?: unknown;
  /** IDs of active `usr_fix` records manually checked off as adopted in the target program (T105, D56). */
  adoptedFixes?: string[];
  /** Surname phonetic key -> chosen lead form (`docs/konsolidierung.md` §4.4). */
  surnameLeads?: Record<string, string>;
  /** What may go to an AI, and to which (T133, D59): read with `parseRelease`. */
  aiRelease?: unknown;
  /** Reports written with an AI (T138): read with `parseReports`. */
  reports?: unknown;
  /** Saved duplicate-person decisions (`docs/konsolidierung.md` §4.5, D31). */
  duplicateDecisions?: Record<string, { decision: "same" | "different"; mode?: "note" | "worklist" | "merge" }>;
}

export function projectValues(): Promise<ProjectValues> {
  if (core()) return invoke("project_values");
  return Promise.resolve({});
}

/** Keeps one value; `null` takes it out. The demo project and the preview keep nothing. */
export function setProjectValue<K extends keyof ProjectValues>(key: K, value: ProjectValues[K] | null): Promise<void> {
  if (core()) return invoke("set_project_value", { key, value });
  return Promise.resolve();
}

/** The user's word on a place text: another spelling of `sameAs`, kept apart (its own id), or `null`
 *  to let FamilyDeck decide again. */
export function setPlaceSameAs(text: string, sameAs: string | null): Promise<void> {
  if (core()) return invoke("set_place_same_as", { text, sameAs });
  return Promise.resolve();
}

/** Two places made one: every spelling of `place` becomes one of `into`. */
/** A place of the gazetteer an unsure place may be: GeoNames id, coordinates, what it lies in. */
export interface PlaceOption { gn: number; lat: number; lon: number; within: string[] }

export function setPlaceLocation(place: string, at: [number, number] | null): Promise<void> {
  if (core()) return invoke("set_place_location", { place, at });
  return Promise.resolve();
}

/** The Mini-GOV on this computer (docs/orte.md section 9): chosen once, kept unchanged. */
export interface GovInfo { file: string; entries: number; places: number }

export function govInfo(): Promise<GovInfo | null> {
  // Not of a project: also while the demo runs
  if (inTauri) return invoke<GovInfo | null>("gov_info");
  return Promise.resolve(null);
}

export function govInstall(path: string): Promise<GovInfo> {
  if (inTauri) return invoke<GovInfo>("gov_install", { path });
  return Promise.reject(new Error("Only in the app"));
}

export function govRemove(): Promise<void> {
  if (inTauri) return invoke("gov_remove");
  return Promise.resolve();
}

// ---- The access to an AI (T132, D59; src-tauri/src/ai.rs) ----

export type AiProvider =
  | { kind: "openai"; url: string; model: string; insecure?: boolean }
  | { kind: "agy"; model: string }
  | { kind: "claude"; model: string; folder?: string };
export interface AiAccess {
  name: string;
  provider: AiProvider;
  /** The user said that the model runs on this computer. */
  runsHere: boolean;
  /** Another model for reports; left out: the core chooses. */
  strong?: string;
}
/** The access in use: where a text goes, whether it stays here, and what a release is given for. */
export interface AiInfo { access: AiAccess; to: string; place: "device" | "cloud"; destination: string; /** The model that writes reports. */ strong: string; /** Transcripts of Antigravity that could not be deleted yet. */ left: number }
export interface AiFound { name: string; detail: string; provider: AiProvider }
/** What the core throws at these commands, instead of a sentence. */
export interface AiError { code: string; message: string }

// The preview in the browser has an invented server, so the settings can be looked at
let mockAi: AiInfo | null = null;
const mockLater = <T,>(v: T, ms = 400) => new Promise<T>((ok) => setTimeout(() => ok(v), ms));

export function aiInfo(): Promise<AiInfo | null> {
  return inTauri ? invoke("ai_info") : Promise.resolve(mockAi);
}
export function aiFind(): Promise<AiFound[]> {
  return inTauri ? invoke("ai_find") : mockLater([{ name: "Claude", detail: "name@example.org · pro", provider: { kind: "claude", model: "haiku" } }, { name: "Antigravity", detail: "Google", provider: { kind: "agy", model: "" } }, { name: "Ollama", detail: "localhost:11434", provider: { kind: "openai", url: "http://localhost:11434/v1", model: "example-small" } }]);
}
export function aiModels(provider: AiProvider, key: string): Promise<{ url: string | null; models: string[] }> {
  return inTauri ? invoke("ai_models", { provider, key: key || null }) : mockLater({ url: null, models: ["example-large", "example-small", "example:120b-cloud"] });
}
/** Tests the access with one small question that holds nothing of the user; kept only if it answers. */
export async function aiConnect(access: AiAccess, key: string): Promise<AiInfo> {
  if (inTauri) return invoke("ai_connect", { access, key: key || null });
  const url = access.provider.kind === "openai" ? new URL(access.provider.url) : null;
  const place = access.runsHere && url?.hostname === "localhost" && !access.provider.model.endsWith("cloud") ? "device" : "cloud";
  const strong = access.strong ?? access.provider.model;
  mockAi = { left: 0, strong, access, to: url?.hostname ?? access.name, place, destination: `${place}|${url?.href}|${access.provider.model}` };
  return mockLater(mockAi, 1200);
}
export function aiCancel(): Promise<void> {
  return inTauri ? invoke("ai_cancel") : Promise.resolve();
}
export function aiRemove(): Promise<void> {
  if (inTauri) return invoke("ai_remove");
  mockAi = null;
  return Promise.resolve();
}
export interface AiAsk { instruction: string; input: { name: string; text: string; foreign?: boolean }[]; schema: object }
/** A request word for word as it went out; `at` in seconds since 1970. */
export interface AiSent { at: number; purpose: string; to: string; text: string }
const mockSent: AiSent[] = [];

/** Only for `src/ai/send.ts`, which checks the releases first. */
export function aiAsk(destination: string, purpose: string, request: AiAsk, strong = false): Promise<unknown> {
  if (inTauri) return invoke("ai_ask", { destination, purpose, request, strong });
  mockSent.unshift({ at: Math.floor(Date.now() / 1000), purpose, to: mockAi?.to ?? "", text: [request.instruction, ...request.input.map((p) => p.text)].join("\n\n") });
  // One answer for every question: enough to look at the window
  if (purpose === "Report: outline") return mockLater({ title: "Ein Leben zwischen zwei Städten", sections: [{ title: "Herkunft", about: "Geburt und Eltern" }, { title: "Beruf und Familie", about: "Arbeit, Heirat und Kinder" }] }, 1200);
  if (purpose.startsWith("Report")) {
    const one = [{ text: "[p1:Diese Person] steht am Anfang.", kind: "fact", facts: ["e1", "p1"] }, { text: "Damals fuhren noch keine Autos.", kind: "background", facts: [] }, { text: "Im Jahr 1111 begann alles.", kind: "fact", facts: ["e1"] }, { text: "Vermutlich blieb die Familie am Ort.", kind: "guess", facts: ["e1"] }];
    return mockLater(purpose === "Report: text" ? { sections: [{ sentences: one }, { sentences: one.slice(1) }] } : { title: "Beruf und Familie", sentences: one.slice(0, 2) }, 1200);
  }
  if (purpose === "Explain a finding") {
    const reading = /^v1 .*?: (.*?): /.exec(request.input[1].text)?.[1];
    return mockLater({ causes: [{ title: reading ? `Vermutlich wurde die Jahreszahl verschrieben, gemeint ist ${reading}.` : "Vermutlich gehört [p1:diese Person] zu anderen Eltern.", sort: reading ? "date" : "link", reading: reading ? "v1" : null, for: [{ text: "Die übrigen Angaben zu [p1:dieser Person] passen dazu.", facts: ["e1", "v1"] }], against: [{ text: "Einen zweiten Hinweis gibt es hier nicht.", facts: ["f1"] }] }, { title: "Zwei Personen gleichen Namens könnten vermischt sein.", sort: "person", reading: null, for: [{ text: "Das passt nicht zu einem einzigen Leben, etwa ab 1111.", facts: ["f1"] }], against: [] }], check: [{ text: "Im Taufbuch den Eintrag von [p1:dieser Person] suchen und das Jahr prüfen.", facts: ["e1"] }] }, 1200);
  }
  if (purpose === "Ask about the family tree") {
    const log = !request.input.some((p) => p.name === "round" && p.text.startsWith("Round 1 "));
    return mockLater(log ? { sentences: [{ text: "Am ältesten wurde [p1], nämlich 99 Jahre.", facts: ["e1", "e3"] }, { text: "[p2] starb 1812 in Breslau." }], people: ["p1"] } : { steps: /längste|longest/i.test(request.input[0].text) ? [{ op: "line" }] : /Geschwister|siblings/.test(request.input[0].text) ? [{ op: "relatives", person: "me", relation: "siblings" }] : [{ op: "filter", conditions: [{ field: "ancestors", person: "me" }] }, { op: "most", of: 1, by: "age", n: 3 }] }, 1200);
  }
  return mockLater({ steps: [{ op: "filter", conditions: [{ field: "occupation", text: "Lehrer" }] }, { op: "relatives", of: 1, relation: "children" }, { op: "filter", of: 2, conditions: [{ field: "sex", value: "M" }] }], unmet: [] }, 900);
}
export function aiStop(): Promise<void> {
  return inTauri ? invoke("ai_stop") : Promise.resolve();
}
/** The last 20 requests, newest first; kept in memory only. */
export function aiSent(): Promise<AiSent[]> {
  return inTauri ? invoke("ai_sent") : Promise.resolve([...mockSent]);
}

/** What the core knows about one place beyond the dataset (`places::info::PlaceInfo`). */
export interface PlaceUnit {
  item: string | null;
  name: string;
  from: number | null;
  to: number | null;
}
export interface PlaceSource {
  id: string;
  kind: string;
  names: string[];
  lat: number;
  lon: number;
  units: string[];
  zip: string | null;
  chosen: boolean;
}
export interface PlaceInfo {
  id: string;
  name: string;
  texts: [string, number][];
  levels: { level: string; written: string; unit: PlaceUnit | null; landscape: boolean; within: PlaceUnit[] }[];
  geonames: PlaceSource | null;
  gov: PlaceSource | null;
}
/** `null` in the browser preview and for the demo: there is no project database to ask. */
export function placeInfo(place: string): Promise<PlaceInfo | null> {
  return inTauri ? invoke("place_info", { place }) : Promise.resolve(null);
}

export type PlaceLink = "geonames" | "gov" | "wikidata" | "wikipedia" | "wikipedia-search" | "genwiki-search" | "meyers-search";
/** The page of a place at a service, or the service's search for its name. Only `key` goes out. */
export function openPlaceLink(service: PlaceLink, key: string, lang: string): Promise<void> {
  if (inTauri) return invoke("open_place_link", { service, key, lang });
  const l = lang === "de" ? "de" : "en", q = encodeURIComponent(key);
  const url: Record<PlaceLink, string> = {
    geonames: `https://www.geonames.org/${q}`,
    gov: `https://gov.genealogy.net/item/show/${q}`,
    wikidata: `https://www.wikidata.org/wiki/${q}`,
    wikipedia: `https://www.wikidata.org/wiki/Special:GoToLinkedPage/${l}wiki/${q}`,
    "wikipedia-search": `https://${l}.wikipedia.org/w/index.php?search=${q}`,
    "genwiki-search": `https://wiki.genealogy.net/index.php?search=${q}`,
    "meyers-search": `https://www.meyersgaz.org/search?search=${q}`,
  };
  window.open(url[service], "_blank", "noopener");
  return Promise.resolve();
}

export type MapService = "osm" | "google";
/** A spot at a map service, in the browser. Only the coordinates go out. */
export function openMap(service: MapService, lat: number, lon: number): Promise<void> {
  if (inTauri) return invoke("open_map", { service, lat, lon });
  const at = `${lat.toFixed(5)}`, on = `${lon.toFixed(5)}`;
  window.open(service === "osm" ? `https://www.openstreetmap.org/?mlat=${at}&mlon=${on}#map=13/${at}/${on}` : `https://www.google.com/maps/search/?api=1&query=${at}%2C${on}`, "_blank", "noopener");
  return Promise.resolve();
}

export function openGovPage(): Promise<void> {
  if (inTauri) return invoke("open_gov_page");
  window.open("http://www.genealogy.net/gov/minigov/", "_blank", "noopener");
  return Promise.resolve();
}

/** Has the browser download the newest whole Mini-GOV. `false`: its name could not be had, the page
 *  was opened instead. */
export async function downloadGov(): Promise<boolean> {
  if (inTauri) return invoke("download_gov");
  await openGovPage();
  return false;
}

export async function pickGov(title: string): Promise<string | null> {
  if (!inTauri) return null;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ title, filters: [{ name: "Mini-GOV", extensions: ["zip", "txt"] }] });
  return typeof r === "string" ? r : null;
}

/** Whether the rooms are computed, and whether the places changed since (docs/raeume.md). */
export interface RoomState {
  computed: boolean;
  stale: boolean;
  at?: number | null;
}
export function computeRooms(): Promise<RoomState | null> {
  if (core()) return invoke("compute_rooms");
  return Promise.resolve(null);
}

export function mergePlaces(place: string, into: string): Promise<void> {
  if (core()) return invoke("merge_places", { place, into });
  return Promise.resolve();
}

export async function mediaList(): Promise<MediaList> {
  if (core()) {
    const list = await invoke<MediaList & { generation: number }>("media_list");
    generation = list.generation;
    return list;
  }
  // The invented media hang at the first people of the demo family
  const { data } = await import("./data");
  const names: Record<string, string> = { ...mock.names };
  data().P.slice(0, 6).forEach((p) => (names[p.xref] = `${p.given} ${p.sur}`));
  // Enough invented media across the family that the contents bar of the media view has something to
  // list: pictures and scans at people, their events and a dozen sources, over three centuries
  const kin = data().P.filter((p) => p.xref && p.by != null).slice(0, 80);
  const sources = ["Kirchenbuch Beispielstadt", "Adressbuch 1900", "Standesamt Musterhausen", "Volkszählung 1900", "Passagierliste Bremen", "Familienbuch", "Grabsteine Friedhof Beispielstadt", "Militärstammrolle", "Zeitungsanzeigen", "Briefe der Familie", "Kirchenbuch Nachbarort", "Einwohnermeldekartei"];
  sources.forEach((title, i) => (names[`@S${10 + i}@`] = title));
  const kinds = ["birth", "baptism", "marriage", "residence", "death", "burial"] as const;
  const extra: MediaItem[] = [];
  kin.forEach((p, n) => {
    names[p.xref!] = `${p.given} ${p.sur}`;
    for (let k = 0; k < 1 + (n % 4); k++) {
      const id = 1000 + extra.length;
      const ev = kinds[(n + k) % kinds.length];
      const year = ev === "death" || ev === "burial" ? (p.dy ?? null) : ev === "marriage" || ev === "residence" ? p.by! + 25 : p.by!;
      const doc = (n + k) % 3 === 0;
      const name = `${doc ? "Scan" : "Foto"} ${p.given} ${p.sur} ${k + 1}.${doc ? "pdf" : "jpg"}`;
      const src = doc ? `@S${10 + ((n + k) % sources.length)}@` : null;
      extra.push({
        id, originals: [`Medien\\${name}`], status: "inside", found: "as-written", refKind: "relative", path: `/home/beispiel/Ahnen/Familie Beispiel/Medien/${name}`,
        rel: `Medien/${name}`, name, kind: doc ? "pdf" : "image", size: 200_000, title: name.replace(/\.[a-z]+$/, ""), owners: [p.xref!], primary: k === 0, refs: 1, candidates: [],
        anchors: [
          ...(k % 2 === 0 ? [{ record: p.xref!, people: [p.xref!], event: null, source: null, citation: false, year: null }] : []),
          { record: p.xref!, people: [p.xref!], event: ev, source: src, citation: !!src, year },
        ],
        year: (n + k) % 9 === 0 ? null : year, ownYear: false,
      });
    }
  });
  return { items: [...mock.items, ...extra], names };
}

export function mediaRoots(): Promise<MediaRoot[]> {
  if (core()) return invoke("media_roots");
  return Promise.resolve([]);
}

/** Adds a folder or a replacement; the core looks for the media again and answers with the new counts. */
export function addMediaRoot(kind: MediaRoot["kind"], from: string | null, to: string): Promise<ProjectInfo> {
  return invoke("add_media_root", { kind, from, to });
}

export function deleteMediaRoot(id: number): Promise<ProjectInfo> {
  return invoke("delete_media_root", { id });
}

export function takeInMedia(ids: number[], mode: "move" | "copy"): Promise<Outcome[]> {
  if (core()) return invoke("take_in_media", { ids, mode });
  const out = mock.items
    .filter((i) => ids.includes(i.id) && i.status === "outside")
    .map((i) => {
      i.status = "inside";
      i.found = "redirected";
      i.rel = `media/${i.name}`;
      return { from: i.path ?? "", to: i.rel, error: null, originalKept: false };
    });
  mock.info.media.outside -= out.length;
  mock.info.media.inside += out.length;
  return Promise.resolve(out);
}

/** A folder or file given on the command line. */
export function launchPath(): Promise<string | null> {
  if (inTauri) return invoke("launch_path");
  return Promise.resolve(null);
}

export function openExternal(path: string): Promise<void> {
  if (core()) return invoke("open_external", { path });
  return Promise.resolve();
}

export function reveal(path: string): Promise<void> {
  if (core()) return invoke("reveal", { path });
  return Promise.resolve();
}

/** Counts the readings of the project in the core; part of every file address, so one made for an
 *  earlier project (or before media were taken in) is refused instead of showing another file. */
let generation = 0;
/** Where the core serves files: a scheme of its own, which Windows writes as a host. */
const FILES = /Windows/.test(navigator.userAgent) ? "http://familydeck-file.localhost" : "familydeck-file://localhost";
export const FILES_SOURCE = "familydeck-file: http://familydeck-file.localhost";

/** A medium of the open project as an address the page may load. The page names the medium by its
 *  number, never by a path; the name at the end only lets relative addresses of a saved HTML page
 *  mean the files beside it. */
export function fileUrl(item: MediaItem): string | null {
  if (!item.path) return null;
  if (core()) return `${FILES}/m/${generation}/${item.id}/${encodeURIComponent(item.name)}`;
  return mockUrl(item);
}

/** The small preview of a picture or PDF (`thumbs.rs`); a PDF has one only once the window drew it. */
export function previewUrl(item: MediaItem): string | null {
  if (!item.path) return null;
  if (core()) return `${FILES}/t/${generation}/${item.id}`;
  return mockUrl(item);
}

/** Hands the core the first page of a PDF the window drew, as PNG, to keep for the next time. */
export async function storePreview(id: number, png: Uint8Array): Promise<void> {
  if (!core()) return;
  // Raw bytes, not JSON: a page of a PDF as a list of numbers would be ten times as large
  const { invoke: raw } = await import("@tauri-apps/api/core");
  await raw("store_preview", png, { headers: { "familydeck-id": String(id), "familydeck-generation": String(generation) } });
}

/** A count of how well a step goes, by an English key: "sure", "open", "none" places, "lost" letters. */
export type Tally = [string, number][];

/** The steps of long work in the core (crates/familydeck-core/src/progress.rs): an English key for
 *  `t()`, where countable how far, and how well it goes. Returns the way to stop listening. */
export async function onProgress(hear: (step: string, n: number | null, of: number | null, tally: Tally) => void): Promise<() => void> {
  if (!inTauri) return () => undefined;
  const { listen } = await import("@tauri-apps/api/event");
  return listen<{ step: string; n: number | null; of: number | null; tally?: Tally }>("progress", (e) =>
    hear(e.payload.step, e.payload.n, e.payload.of, e.payload.tally ?? []),
  );
}

/** The folder a GEDCOM file or folder was last chosen in: the pickers open there next time. Kept in
 *  the state of the program on this computer, not in the settings: it is where one was, not a choice. */
async function lastGedcomDir(): Promise<string | undefined> {
  try {
    const st = await invoke<Record<string, unknown>>("ui_state");
    return typeof st.lastGedcomDir === "string" ? st.lastGedcomDir : undefined;
  } catch {
    return undefined;
  }
}
function rememberGedcomDir(dir: string) {
  // Losing it only means the picker opens at home once more
  void invoke("set_ui_state", { key: "lastGedcomDir", value: dir }).catch(() => undefined);
}
const parentOf = (path: string) => path.replace(/[\\/][^\\/]*[\\/]?$/, "") || path;

/** File pickers of the system; in the preview a fixed invented path. `gedcom`: a folder with a
 *  GEDCOM file, opened where the last one was chosen. */
export async function pickFolder(title: string, gedcom = false): Promise<string | null> {
  if (!inTauri) return "/home/beispiel/Ahnen/Familie Beispiel";
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ directory: true, title, defaultPath: gedcom ? await lastGedcomDir() : undefined });
  if (typeof r !== "string") return null;
  if (gedcom) rememberGedcomDir(parentOf(r));
  return r;
}

/** What a corrected copy of the GEDCOM file changes (crates/familydeck-core/src/export.rs). */
export interface ExportOptions {
  legacyForm: "note" | "none";
  includeFixes: boolean;
  /** Language of the notes the copy adds; they end up in the user's own program (D4). */
  lang?: "en" | "de";
}

export interface ExportOmitted {
  id: string;
  entity: string;
  field: string;
  value: string;
  reason: string;
}

export interface ExportPlan {
  /** Place texts with lost letters found again (D41), most lines first. */
  changes: { from: string; to: string; lines: number }[];
  /** Active `usr_fix` replacements written into the copy (T105). */
  fixChanges: { from: string; to: string; lines: number }[];
  /** Decisions omitted from the GEDCOM copy, with explicit reason (T105, D56). */
  omitted: ExportOmitted[];
  /** Lines changed for D41 mended place names. */
  lines: number;
  /** Lines changed for active `usr_fix` corrections. */
  fixLines: number;
  /** `NOTE` lines appended to preserve handed-down original values. */
  notesAdded: number;
  /** `CHAR` in the header as the file has it, where the copy writes UTF-8. */
  charsetFrom: string | null;
  /** How the file was read; the copy is UTF-8. */
  encoding: string;
  placesLeft: number;
  otherLeft: number;
  totalLines: number;
}

export async function exportPlan(options?: ExportOptions): Promise<ExportPlan | null> {
  if (!core()) return null;
  return invoke<ExportPlan>("export_plan", { options: options ?? null });
}

export async function exportWrite(dest: string, options?: ExportOptions): Promise<ExportPlan> {
  return invoke<ExportPlan>("export_write", { dest, options: options ?? null });
}

/** Where to save a new GEDCOM file; starts beside the project's own. */
export async function pickSaveGedcom(title: string, defaultPath: string): Promise<string | null> {
  if (!inTauri) return null;
  const { save } = await import("@tauri-apps/plugin-dialog");
  const r = await save({ title, defaultPath, filters: [{ name: "GEDCOM", extensions: ["ged"] }] });
  return typeof r === "string" ? r : null;
}

export async function pickGedcom(title: string): Promise<string | null> {
  if (!inTauri) return "/home/beispiel/Downloads/Familie Beispiel.ged";
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ title, filters: [{ name: "GEDCOM", extensions: ["ged", "GED"] }], defaultPath: await lastGedcomDir() });
  if (typeof r !== "string") return null;
  rememberGedcomDir(parentOf(r));
  return r;
}

// ---- Mock: an invented project ----

/** The GEDCOM number of the n-th person of the demo family (`demo/data.ts`). */
const demoXref = (n: number) => `@I${28041700000 + n * 7919}@`;

function mockUrl(item: MediaItem): string | null {
  if (item.kind === "image") {
    const hue = (item.id * 47) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420"><rect width="600" height="420" fill="hsl(${hue} 25% 40%)"/><text x="300" y="215" font-family="sans-serif" font-size="26" fill="white" text-anchor="middle">${item.name}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  if (item.kind === "html") return `data:text/html;charset=utf-8,${encodeURIComponent(`<h1>${item.title ?? item.name}</h1><p>Erfundenes Dokument.</p>`)}`;
  if (item.kind === "text") return `data:text/plain;charset=utf-8,${encodeURIComponent("Erfundene Abschrift\n\nZeile 1\nZeile 2")}`;
  return null;
}

const mock = (() => {
  const people: [string, string][] = [
    ["@I1@", "Anna Beispiel"],
    ["@I2@", "Karl Beispiel"],
    ["@I3@", "Maria Muster"],
    ["@I4@", "Heinrich Muster"],
    ["@I5@", "Luise Exempel"],
  ];
  const files: [string, FileKind, MediaStatus, string | null][] = [
    ["Taufe 1871.jpg", "image", "inside", "Medien/Kirche/Taufe 1871.jpg"],
    ["Hochzeit 1895.jpg", "image", "inside", "Medien/Familie/Hochzeit 1895.jpg"],
    ["Hof um 1910.jpg", "image", "inside", "Medien/Orte/Hof um 1910.jpg"],
    ["Grabstein.png", "image", "inside", "Medien/Orte/Grabstein.png"],
    ["Auswanderung.jpg", "image", "inside", "Medien/Familie/Auswanderung.jpg"],
    ["Soldbuch.jpg", "image", "inside", "Medien/Dokumente/Soldbuch.jpg"],
    ["Kirchenbuch 1801-1840.pdf", "pdf", "inside", "Medien/Dokumente/Kirchenbuch 1801-1840.pdf"],
    ["Ortsfamilienbuch.html", "html", "inside", "Medien/Dokumente/Ortsfamilienbuch.html"],
    ["Brief 1923.jpg", "image", "outside", null],
    ["Passagierliste.pdf", "pdf", "outside", null],
    ["Familienfoto.jpg", "image", "missing", null],
    ["Urkunde.jpg", "image", "no-file", null],
  ];
  const items: MediaItem[] = files.map(([name, kind, status, rel], id) => ({
    id,
    originals: [status === "no-file" ? "" : status === "outside" ? `/home/beispiel/Archiv/${name}` : `Medien\\${rel ? rel.split("/").slice(1).join("\\") : name}`],
    status,
    found: status === "inside" ? "as-written" : status === "outside" ? "as-written" : null,
    refKind: status === "outside" ? "absolute-unix" : status === "no-file" ? "empty" : "relative",
    path: status === "inside" ? `/home/beispiel/Ahnen/Familie Beispiel/${rel}` : status === "outside" ? `/home/beispiel/Archiv/${name}` : null,
    rel,
    name,
    kind,
    size: status === "inside" || status === "outside" ? 120_000 + id * 37_000 : null,
    title: name.replace(/\.[a-z]+$/, ""),
    owners: [demoXref(id % 6), ...(id % 3 === 0 ? [demoXref((id + 1) % 6)] : [])],
    primary: id % 4 === 0,
    refs: 1 + (id % 3),
    candidates: [],
    // Invented anchors: the person, an event, a citation of one of two sources
    anchors: [
      { record: demoXref(id % 6), people: [demoXref(id % 6)], event: null, source: null, citation: false, year: null },
      ...(id % 2 === 0 ? [{ record: demoXref(id % 6), people: [demoXref(id % 6)], event: (["birth", "marriage", "death", "residence"] as const)[id % 4], source: null, citation: false, year: 1850 + id * 7 }] : []),
      ...(id % 3 === 1 ? [{ record: demoXref(id % 6), people: [demoXref(id % 6)], event: null, source: id % 2 ? "@S1@" : "@S2@", citation: true, year: null }] : []),
    ],
    year: id % 2 === 0 ? 1850 + id * 7 : null,
    ownYear: false,
  }));
  const count = (s: MediaStatus) => items.filter((i) => i.status === s).length;
  const info: ProjectInfo = {
    dir: "/home/beispiel/Ahnen/Familie Beispiel",
    name: "Familie Beispiel",
    id: "00000000-0000-4000-8000-000000000000",
    gedcom: "Familie Beispiel.ged",
    importDir: null,
    changed: false,
    header: { source: "RootsMagic", sourceName: "RootsMagic", sourceVersion: "10.0", gedcomVersion: "5.5.1", charset: "UTF-8", encoding: "utf8-bom", lineEndings: "crlf" },
    dialect: "roots-magic",
    lines: 18_204,
    people: 412,
    families: 139,
    sources: 37,
    notes: 12,
    repositories: 4,
    mediaRecords: 0,
    media: { refs: 31, files: items.length, inside: count("inside"), outside: count("outside"), ambiguous: 0, missing: count("missing"), online: 0, noFile: count("no-file"), found: { "as-written": count("inside") + count("outside") } },
    customTags: [["_UID", 412], ["_AMTID", 412], ["_PRIM", 31], ["_TMPLT", 88]],
    problems: [{ line: 9031, message: "Line without level or tag skipped" }],
    dates: { total: 4120, standard: 3367, tolerant: 673, textWithYear: 2, text: 78, textLines: [512, 4410], years: [1612, 2024] },
    meaning: { events: 3408, moves: 2, citations: 3029, tags: 0, kept: 1424, unknown: 212, unknownTags: [["_TMPLT", 120], ["_WEBTAG", 92]], unknownLines: [88, 131] },
    import: { run: 1, at: 1796983200, millis: 412, fresh: false, counts: { people: 1424, names: 1520, families: 486, events: 3408, places: 612, sources: 92, citations: 3029, media: 2076, notes: 411, links: 1811, tags: 0, records: 4170, dangling: 0 } },
    importError: null,
    problemCount: 1,
    problemKinds: [["Line without level or tag skipped", 1]],
    longLines: 61,
    undecodable: 0,
    lost: 0,
  };
  return { items, names: { ...Object.fromEntries(people), "@S1@": "Kirchenbuch Beispielstadt", "@S2@": "Adressbuch 1900" }, info };
})();

// ---- User corrections and review decisions (T71, D56) ----

const mockFixes: Fix[] = [];
const mockReviewStates = new Map<string, ReviewState>();
const mockRules: ProjectRule[] = [];

export function listFixes(activeOnly = false): Promise<Fix[]> {
  if (core()) return invoke("list_fixes", { activeOnly });
  return Promise.resolve(activeOnly ? mockFixes.filter((f) => f.status === "active") : [...mockFixes]);
}

export function saveFix(input: FixInput): Promise<Fix> {
  if (core()) return invoke("save_fix", { input });
  const now = Math.floor(Date.now() / 1000);
  for (const f of mockFixes) {
    if (f.entity === input.entity && f.targetKind === input.targetKind && f.targetKey === (input.targetKey ?? "") && f.field === input.field && (f.status === "active" || f.status === "tentative")) {
      f.status = "reverted";
      f.changed = now;
    }
  }
  const created: Fix = {
    id: `mock-${Date.now()}-${mockFixes.length}`,
    entity: input.entity,
    targetKind: input.targetKind,
    targetKey: input.targetKey ?? "",
    field: input.field,
    originalValue: input.originalValue,
    newValue: input.newValue,
    certainty: input.certainty,
    reasonKind: input.reasonKind,
    reasonText: input.reasonText ?? "",
    status: input.status ?? "active",
    ruleId: input.ruleId ?? null,
    batchId: input.batchId ?? null,
    created: now,
    changed: now,
    evidence: (input.evidence ?? []).map((e, i) => ({ id: `ev-${i}`, kind: e.kind, refId: e.refId ?? null, label: e.label ?? "" })),
  };
  mockFixes.unshift(created);
  return Promise.resolve(created);
}

export function revertFix(id: string): Promise<boolean> {
  if (core()) return invoke("revert_fix", { id });
  const f = mockFixes.find((x) => x.id === id && x.status !== "reverted");
  if (!f) return Promise.resolve(false);
  f.status = "reverted";
  f.changed = Math.floor(Date.now() / 1000);
  return Promise.resolve(true);
}

export function revertFixBatch(batchId: string): Promise<number> {
  if (core()) return invoke("revert_fix_batch", { batchId });
  let n = 0;
  const now = Math.floor(Date.now() / 1000);
  for (const f of mockFixes) {
    if (f.batchId === batchId && (f.status === "active" || f.status === "tentative")) {
      f.status = "reverted";
      f.changed = now;
      n++;
    }
  }
  return Promise.resolve(n);
}

export function listReviewStates(): Promise<ReviewState[]> {
  if (core()) return invoke("list_review_states");
  return Promise.resolve([...mockReviewStates.values()]);
}

export function setReviewState(input: ReviewStateInput): Promise<ReviewState> {
  if (core()) return invoke("set_review_state", { input });
  const st: ReviewState = {
    findingKey: input.findingKey,
    ruleId: input.ruleId,
    ruleVersion: input.ruleVersion,
    inputFingerprint: input.inputFingerprint,
    state: input.state,
    note: input.note ?? "",
    changed: Math.floor(Date.now() / 1000),
  };
  mockReviewStates.set(st.findingKey, st);
  return Promise.resolve(st);
}

export function clearReviewState(findingKey: string): Promise<boolean> {
  if (core()) return invoke("clear_review_state", { findingKey });
  return Promise.resolve(mockReviewStates.delete(findingKey));
}

export function applyFixBatch(items: FixInput[]): Promise<BatchResult> {
  if (core()) return invoke("apply_fix_batch", { items });
  const now = Math.floor(Date.now() / 1000);
  const batchId = `mock-batch-${Date.now()}`;
  const applied: Fix[] = [];
  let skipped = 0;
  for (const input of items) {
    if (input.certainty !== "proven" || !input.newValue.trim()) {
      skipped++;
      continue;
    }
    for (const f of mockFixes) {
      if (f.entity === input.entity && f.targetKind === input.targetKind && f.targetKey === (input.targetKey ?? "") && f.field === input.field && (f.status === "active" || f.status === "tentative")) {
        f.status = "reverted";
        f.changed = now;
      }
    }
    const created: Fix = {
      id: `mock-${Date.now()}-${mockFixes.length}`,
      entity: input.entity,
      targetKind: input.targetKind,
      targetKey: input.targetKey ?? "",
      field: input.field,
      originalValue: input.originalValue,
      newValue: input.newValue,
      certainty: input.certainty,
      reasonKind: input.reasonKind,
      reasonText: input.reasonText ?? "",
      status: input.status ?? "active",
      ruleId: input.ruleId ?? null,
      batchId,
      created: now,
      changed: now,
      evidence: (input.evidence ?? []).map((e, i) => ({ id: `ev-${i}`, kind: e.kind, refId: e.refId ?? null, label: e.label ?? "" })),
    };
    mockFixes.unshift(created);
    applied.push(created);
  }
  return Promise.resolve({ batchId, applied, skipped });
}

export function listRules(): Promise<ProjectRule[]> {
  if (core()) return invoke("list_rules");
  return Promise.resolve([...mockRules]);
}

export function saveRule(input: ProjectRuleInput): Promise<ProjectRule> {
  if (core()) return invoke("save_rule", { input });
  const now = Math.floor(Date.now() / 1000);
  const created: ProjectRule = {
    id: `mock-rule-${Date.now()}-${mockRules.length}`,
    area: input.area,
    kind: input.kind,
    pattern: input.pattern,
    replacement: input.replacement,
    active: input.active ?? true,
    created: now,
    changed: now,
  };
  mockRules.unshift(created);
  return Promise.resolve(created);
}

export function toggleRule(id: string, active: boolean): Promise<boolean> {
  if (core()) return invoke("toggle_rule", { id, active });
  const r = mockRules.find((x) => x.id === id);
  if (!r) return Promise.resolve(false);
  r.active = active;
  r.changed = Math.floor(Date.now() / 1000);
  return Promise.resolve(true);
}

export function deleteRule(id: string): Promise<boolean> {
  if (core()) return invoke("delete_rule", { id });
  const i = mockRules.findIndex((x) => x.id === id);
  if (i < 0) return Promise.resolve(false);
  mockRules.splice(i, 1);
  return Promise.resolve(true);
}
