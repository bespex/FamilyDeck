// Pictures and documents shown large over the Deck (D10): pictures, PDF (pdf.js, as WebKitGTK has no
// PDF viewer of its own), HTML in a sandbox without scripts, text, sound and video. Anything else
// opens in the program the system has for it.

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FolderOpen, X } from "lucide-react";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { fileUrl, openExternal, reveal, type MediaItem } from "../backend";
import { t } from "../i18n";
import { update, useApp } from "../store";
import { owners, viewable } from "../views/Media";
import { fmt } from "./Frame";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

export function size(n: number | null): string {
  if (n == null) return "–";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${fmt(Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function Pdf({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    const el = box.current!;
    el.replaceChildren();
    const task = pdfjs.getDocument({ url });
    task.promise
      .then(async (doc) => {
        setPages(doc.numPages);
        const width = Math.min(el.clientWidth - 36, 1100);
        // Page by page, so the first one shows at once; large books stop at 200 pages for now
        for (let n = 1; n <= Math.min(doc.numPages, 200) && !stop; n++) {
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const scale = (width / base.width) * (window.devicePixelRatio || 1);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = vp.width;
          canvas.height = vp.height;
          canvas.style.width = `${vp.width / (window.devicePixelRatio || 1)}px`;
          el.appendChild(canvas);
          await page.render({ canvas, viewport: vp }).promise;
        }
      })
      .catch((e) => !stop && setError(String(e)));
    return () => {
      stop = true;
      void task.destroy();
    };
  }, [url]);
  return (
    <>
      {error && <p className="err">{error}</p>}
      <div className="pdf" ref={box} data-pages={pages ?? undefined} />
    </>
  );
}

function Text({ url }: { url: string }) {
  const [text, setText] = useState<string>("…");
  useEffect(() => {
    fetch(url)
      .then((r) => r.text())
      .then(setText)
      .catch((e) => setText(String(e)));
  }, [url]);
  return <pre>{text}</pre>;
}

/** What a saved page may load: pictures and styles beside it, nothing from the net (docs/gedcom.md
 *  section 6). Files the asset protocol serves carry no policy of their own, so the page gets one. */
const HTML_POLICY = "default-src 'none'; img-src asset: http://asset.localhost data:; style-src 'unsafe-inline' asset: http://asset.localhost; font-src data:";

/** The folder of a file URL, so relative pictures of a page mean the files beside it. Tauri packs the
 *  whole path into one encoded segment ("asset://localhost/%2Fhome%2F…"), which has no folder a
 *  relative address could start from; so the folder is written out with real slashes. The asset
 *  protocol decodes both forms to the same path. */
function folderUrl(url: string): string {
  const cut = url.lastIndexOf("/") + 1;
  try {
    const folder = decodeURIComponent(url.slice(cut)).replace(/\\/g, "/").replace(/[^/]*$/, "");
    return url.slice(0, cut) + folder.split("/").map(encodeURIComponent).join("/");
  } catch {
    return url.slice(0, cut);
  }
}

/** A saved HTML page, read as text and shown from `srcdoc`: so it gets the policy above, and with the
 *  empty sandbox neither scripts nor forms nor links that leave the page. */
function Html({ url, title }: { url: string; title: string }) {
  const [doc, setDoc] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        let text: string;
        try {
          text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
        } catch {
          // Old pages from Windows programs
          text = new TextDecoder("windows-1252").decode(buf);
        }
        const base = /^data:/.test(url) ? "" : `<base href="${folderUrl(url)}">`;
        const head = `<meta http-equiv="Content-Security-Policy" content="${HTML_POLICY}">${base}`;
        // After the doctype, or the page would be laid out in quirks mode
        const doctype = /^\s*<!doctype[^>]*>/i.exec(text)?.[0] ?? "";
        if (!stop) setDoc(doctype + head + text.slice(doctype.length));
      })
      .catch((e) => !stop && setDoc(`<pre>${String(e).replace(/[<&]/g, "")}</pre>`));
    return () => {
      stop = true;
    };
  }, [url]);
  return doc == null ? null : <iframe sandbox="" srcDoc={doc} title={title} />;
}

function Body({ item }: { item: MediaItem }) {
  const [full, setFull] = useState(false);
  const url = fileUrl(item);
  useEffect(() => setFull(false), [item.id]);
  if (!url) return <div className="empty">{t("No file to show.")}</div>;
  switch (item.kind) {
    case "image":
      return (
        <div className={`vbody ${full ? "full" : "fit"}`} onClick={() => setFull(!full)}>
          <img src={url} alt={item.title ?? item.name} />
        </div>
      );
    case "pdf":
      return (
        <div className="vbody">
          <Pdf url={url} />
        </div>
      );
    case "html":
      // No scripts, no forms, no navigation, no net: genealogy HTML pages are read, not run
      return (
        <div className="vbody">
          <Html url={url} title={item.name} />
        </div>
      );
    case "text":
      return (
        <div className="vbody">
          <Text url={url} />
        </div>
      );
    case "audio":
      return (
        <div className="vbody">
          <audio controls src={url} />
        </div>
      );
    case "video":
      return (
        <div className="vbody">
          <video controls src={url} style={{ maxWidth: "100%", maxHeight: "100%" }} />
        </div>
      );
    default:
      return (
        <div className="vbody">
          <div className="empty">
            <p>{t("KinDeck cannot show this kind of file itself.")}</p>
            <button className="btn pri" onClick={() => item.path && void openExternal(item.path)}>
              <ExternalLink size={14} />
              {t("Open with the system")}
            </button>
          </div>
        </div>
      );
  }
}

/** Steps through the media of the view; ← and → as keys (main.tsx). */
export function step(dir: 1 | -1) {
  update((s) => {
    if (s.viewer == null || !s.media) return {};
    const list = viewable(s.media.items, s.mediaFilter);
    const i = list.findIndex((m) => m.id === s.viewer);
    const next = list[(i + dir + list.length) % list.length];
    return next ? { viewer: next.id, inspect: { type: "media", id: next.id } } : {};
  });
}

export function Viewer() {
  const s = useApp();
  if (s.viewer == null || !s.media) return null;
  const item = s.media.items.find((i) => i.id === s.viewer);
  if (!item) return null;
  const list = viewable(s.media.items, s.mediaFilter);
  const pos = list.findIndex((m) => m.id === item.id);
  return (
    <div className="viewer" role="dialog" aria-label={item.title ?? item.name}>
      <div className="vhead">
        <h1>{item.title || item.name}</h1>
        <span className="mute" style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
          {pos + 1} / {list.length}
        </span>
        <span className="sp" />
        <button className="ib" onClick={() => step(-1)} title={`${t("Previous")} (←)`}>
          <ChevronLeft size={16} />
        </button>
        <button className="ib" onClick={() => step(1)} title={`${t("Next")} (→)`}>
          <ChevronRight size={16} />
        </button>
        <button className="ib" onClick={() => item.path && void openExternal(item.path)} title={t("Open with the system")}>
          <ExternalLink size={16} />
        </button>
        <button className="ib" onClick={() => item.path && void reveal(item.path)} title={t("Show in folder")}>
          <FolderOpen size={16} />
        </button>
        <button className="ib" onClick={() => update({ viewer: null })} title={`${t("Close")} (Esc)`}>
          <X size={16} />
        </button>
      </div>
      <Body key={item.id} item={item} />
      <div className="vfoot">
        <span>{owners(item, s.media.names)}</span>
        <span className="sp" />
        <span className="mono">{item.rel ?? item.path}</span>
        <span>{size(item.size)}</span>
      </div>
    </div>
  );
}
