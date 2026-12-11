// What the user starts: opening a folder, bringing in a GEDCOM file, taking media into the project.
// The rules for project folders are in docs/architektur.md, section 2 (D9).

import * as be from "./backend";
import { t, plural } from "./i18n";
import { get, toast, update, type View } from "./store";

function failed(e: unknown) {
  update({ busy: false, error: String(e) });
}

async function loaded(info: be.ProjectInfo) {
  update({ project: info, busy: false, error: null, view: "dash", inspect: null, viewer: null, ask: null, media: null });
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
  update({ busy: true, error: null });
  try {
    await loaded(await be.openProject(dir));
  } catch (e) {
    failed(e);
  }
}

/** Way 1: a folder with a GEDCOM file (and its media) becomes the project itself. */
export async function openFolder(path?: string) {
  const dir = path ?? (await be.pickFolder(t("Folder with a GEDCOM file")));
  if (!dir) return;
  const what = await be.inspectPath(dir);
  if (what.type === "project") return openRecent(what.dir);
  if (what.type !== "folder") {
    update({ error: t("This folder holds no GEDCOM file.") });
    return;
  }
  const use = (g: string) => async () => {
    update({ busy: true, ask: null, error: null });
    try {
      await loaded(await be.openProject(what.dir, g));
    } catch (e) {
      failed(e);
    }
  };
  update({
    ask: {
      title: t("Use this folder as a project?"),
      text: t("KinDeck adds only a folder .kindeck with its own files. The GEDCOM file and the media stay as they are."),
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
    update({ error: t("Not a GEDCOM file") });
    return;
  }
  if (what.folderIsProject) return openRecent(what.dir);
  const root = await be.defaultProjectsRoot();
  const create = async () => {
    update({ busy: true, ask: null, error: null });
    try {
      await loaded(await be.createProject(file));
    } catch (e) {
      failed(e);
    }
  };
  if (what.media > 0 && what.mediaBeside * 2 >= what.media) {
    update({
      ask: {
        title: t("The media lie beside the file"),
        text: t("{n} of {m} media are in the folder of the GEDCOM file. Use that folder as the project, so they stay together?", { n: what.mediaBeside, m: what.media }),
        options: [
          { label: t("Use its folder"), hint: what.dir, primary: true, run: () => void openFolder(what.dir) },
          { label: t("New project folder"), hint: root, run: () => void create() },
        ],
      },
    });
    return;
  }
  update({
    ask: {
      title: t("Create a project folder?"),
      text: t("KinDeck copies the GEDCOM file into a new folder. Media outside it can be taken in afterwards."),
      options: [{ label: t("Create"), hint: root, primary: true, run: () => void create() }],
    },
  });
}

export async function closeProject() {
  await be.closeProject();
  update({ project: null, media: null, inspect: null, viewer: null, view: "dash" });
}

/** Moves or copies media from outside into the project's media/ folder, after the user confirmed. */
export async function takeIn(ids: number[], mode: "move" | "copy") {
  try {
    const out = await be.takeInMedia(ids, mode);
    const bad = out.filter((o) => o.error);
    // The core has read the project anew; its counts changed
    update({ dialog: null, project: (await be.projectInfo()) ?? get().project });
    await loadMedia();
    toast(bad.length ? t("{n} could not be moved: {e}", { n: bad.length, e: bad[0].error ?? "" }) : plural(out.length - bad.length, "medium", "media") + " · " + t("now in the project"));
  } catch (e) {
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
