// The only place that talks to the Rust core (src-tauri/src/lib.rs). Every function has a mock, so the
// interface runs in the browser preview without Tauri (`npx vite`): an invented project with invented
// media, nothing from real files.

import type { Appearance } from "@bespex/themes";

export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

// ---- Types, as the core sends them ----

export type Dialect = "ancestry" | "roots-magic" | "standard";
export type MediaStatus = "inside" | "outside" | "ambiguous" | "missing" | "online" | "no-file";
export type FileKind = "image" | "pdf" | "html" | "text" | "audio" | "video" | "other";
export type RefKind = "relative" | "name-only" | "absolute-unix" | "absolute-windows" | "file-uri" | "url" | "empty";
export type Found = "as-written" | "ignoring-case" | "by-name" | "redirected";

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
}

export interface ProjectInfo {
  dir: string;
  name: string;
  id: string;
  gedcom: string;
  importDir: string;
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
  problems: { line: number; message: string }[];
  problemCount: number;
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
}

export interface Settings {
  appearance?: Appearance;
  language?: "en" | "de" | null;
  projectsRoot?: string;
  showPlanned?: boolean;
  showHints?: boolean;
}

// ---- Settings ----

const mockSettings: Record<string, unknown> = {};

export function settings(): Promise<Settings> {
  if (inTauri) return invoke<Settings>("settings");
  try {
    Object.assign(mockSettings, JSON.parse(localStorage.getItem("kindeck.mock.settings") ?? "{}"));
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
    localStorage.setItem("kindeck.mock.settings", JSON.stringify(mockSettings));
  } catch {
    // Only the preview forgets it
  }
  return Promise.resolve();
}

// ---- Projects ----

export function recentProjects(): Promise<Recent[]> {
  if (inTauri) return invoke("recent_projects");
  return Promise.resolve([{ dir: "/home/beispiel/KinDeck/Familie Beispiel", name: "Familie Beispiel", exists: true }]);
}

export function defaultProjectsRoot(): Promise<string> {
  if (inTauri) return invoke("default_projects_root");
  return Promise.resolve("/home/beispiel/KinDeck");
}

export function inspectPath(path: string): Promise<Inspection> {
  if (inTauri) return invoke("inspect_path", { path });
  if (path.endsWith(".ged")) return Promise.resolve({ type: "file", file: path, dir: path.replace(/\/[^/]*$/, ""), media: 12, mediaBeside: 11, folderIsProject: false });
  return Promise.resolve({ type: "folder", dir: path, gedcoms: ["Familie Beispiel.ged"] });
}

export function openProject(dir: string, gedcom?: string): Promise<ProjectInfo> {
  if (inTauri) return invoke("open_project", { dir, gedcom: gedcom ?? null });
  return Promise.resolve(mock.info);
}

export function createProject(file: string): Promise<ProjectInfo> {
  if (inTauri) return invoke("create_project", { file });
  return Promise.resolve(mock.info);
}

export function projectInfo(): Promise<ProjectInfo | null> {
  if (inTauri) return invoke("project_info");
  return Promise.resolve({ ...mock.info, media: { ...mock.info.media } });
}

export function closeProject(): Promise<void> {
  if (inTauri) return invoke("close_project");
  return Promise.resolve();
}

export function mediaList(): Promise<MediaList> {
  if (inTauri) return invoke("media_list");
  return Promise.resolve({ items: mock.items, names: mock.names });
}

export function takeInMedia(ids: number[], mode: "move" | "copy"): Promise<Outcome[]> {
  if (inTauri) return invoke("take_in_media", { ids, mode });
  const out = mock.items
    .filter((i) => ids.includes(i.id) && i.status === "outside")
    .map((i) => {
      i.status = "inside";
      i.found = "redirected";
      i.rel = `media/${i.name}`;
      return { from: i.path ?? "", to: i.rel, error: null };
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
  if (inTauri) return invoke("open_external", { path });
  return Promise.resolve();
}

export function reveal(path: string): Promise<void> {
  if (inTauri) return invoke("reveal", { path });
  return Promise.resolve();
}

/** A file from the project (or allowed outside media) as a URL the page may load. */
export function fileUrl(item: MediaItem): string | null {
  if (!item.path) return null;
  if (inTauri) {
    // convertFileSrc is synchronous and small; loaded once at start below
    return convert ? convert(item.path) : null;
  }
  return mockUrl(item);
}

let convert: ((path: string) => string) | null = null;
if (inTauri) void import("@tauri-apps/api/core").then((m) => (convert = m.convertFileSrc));

/** File pickers of the system; in the preview a fixed invented path. */
export async function pickFolder(title: string): Promise<string | null> {
  if (!inTauri) return "/home/beispiel/Ahnen/Familie Beispiel";
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ directory: true, title });
  return typeof r === "string" ? r : null;
}

export async function pickGedcom(title: string): Promise<string | null> {
  if (!inTauri) return "/home/beispiel/Downloads/Familie Beispiel.ged";
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ title, filters: [{ name: "GEDCOM", extensions: ["ged", "GED"] }] });
  return typeof r === "string" ? r : null;
}

// ---- Mock: an invented project ----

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
    owners: [people[id % people.length][0], ...(id % 3 === 0 ? [people[(id + 1) % people.length][0]] : [])],
    primary: id % 4 === 0,
    refs: 1 + (id % 3),
    candidates: [],
  }));
  const count = (s: MediaStatus) => items.filter((i) => i.status === s).length;
  const info: ProjectInfo = {
    dir: "/home/beispiel/Ahnen/Familie Beispiel",
    name: "Familie Beispiel",
    id: "00000000-0000-4000-8000-000000000000",
    gedcom: "Familie Beispiel.ged",
    importDir: "/home/beispiel/Ahnen/Familie Beispiel",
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
    media: { refs: 31, files: items.length, inside: count("inside"), outside: count("outside"), ambiguous: 0, missing: count("missing"), online: 0, noFile: count("no-file") },
    customTags: [["_UID", 412], ["_AMTID", 412], ["_PRIM", 31], ["_TMPLT", 88]],
    problems: [{ line: 9031, message: "Line without level or tag skipped" }],
    problemCount: 1,
  };
  return { items, names: Object.fromEntries(people), info };
})();
