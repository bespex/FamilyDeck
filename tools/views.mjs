// Walks through every view of the demo in a real browser and fails where something is wrong that no
// unit test sees: an error in the console, a text without German translation, a word on a button that
// is cut off without a tooltip, a control without a name. `npm run views`; pictures with
// `npm run views -- <folder>`. Needs Chromium or Chrome (CHROME=<path> for another place).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const OUT = process.argv[2] ? path.resolve(process.argv[2]) : null, PORT = 5197;
const VIEWS = ["Übersicht", "Verlauf", "Personen", "Medien", "Statistik", "Graph", "Karte & Zeit", "Baum", "Prüfen", "Konsolidieren", "Anmerkungen"];
const WIDTHS = [1440, 1180];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bin = [process.env.CHROME, "chromium", "google-chrome", "chromium-browser"].find((b) => b && spawnSync(b, ["--version"], { stdio: "ignore" }).status === 0);
if (!bin) throw new Error("No Chromium or Chrome found; set CHROME");
if (OUT) fs.mkdirSync(OUT, { recursive: true });

/** In the page: what is wrong with the view that is open. */
const look = () => {
  const out = [], seen = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  const name = (e) => (e.getAttribute("aria-label") || e.title || e.textContent || e.placeholder || "").trim() || [...(e.labels ?? [])].map((l) => l.textContent.trim()).join("");
  for (const e of document.querySelectorAll("button, input, select, textarea")) if (seen(e) && !name(e)) out.push(`no name: ${e.outerHTML.slice(0, 120)}`);
  for (const e of document.querySelectorAll("button, th, h1, h2, .rev-name")) {
    if (!seen(e) || !e.textContent.trim() || e.closest("[title]")) continue;
    const box = e.getBoundingClientRect(), css = getComputedStyle(e), group = e.closest(".seg")?.getBoundingClientRect();
    if ((css.overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) || (group && box.right > group.right + 1)) out.push(`cut off: “${e.textContent.trim().slice(0, 60)}”`);
  }
  return out;
};

// Vite runs once per project: with the app open in development (port 1460), its server is used and left alone
const running = await fetch("http://localhost:1460/").then(async (r) => (await r.text()).includes("<title>FamilyDeck"), () => false);
const URL_ = `http://localhost:${running ? 1460 : PORT}/`;
const vite = running ? null : spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const wrong = new Set();
/** One tab of the browser: `cmd` speaks its protocol, `js` runs in the page. */
async function connect(url, at) {
  const ws = new WebSocket(url), open = new Map();
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.method === "Runtime.exceptionThrown") wrong.add(`${at.name}: ${d.params.exceptionDetails.exception?.description?.slice(0, 300)}`);
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") wrong.add(`${at.name}: ${JSON.stringify(d.params.args[0]).slice(0, 300)}`);
    if (d.id) open.get(d.id)?.(d.result);
  };
  const cmd = (method, params = {}) => new Promise((r) => (open.set(++n, r), ws.send(JSON.stringify({ id: n, method, params }))));
  const js = async (expression) => (await cmd("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
  const until = async (expression) => {
    for (let i = 0; i < 160; i++) {
      if (await js(expression)) return;
      await wait(125);
    }
    throw new Error(`${at.name}: never came: ${expression}`);
  };
  return { cmd, js, until };
}

/** Starts something that takes a moment and asks until it answers. */
async function started(ask, what) {
  for (let i = 0; i < 120; i++) {
    const got = await Promise.resolve().then(ask).catch(() => null);
    if (got) return got;
    await wait(125);
  }
  throw new Error(`${what} did not start`);
}

/** A browser of its own for each width: a tab in the background would not be drawn. */
async function walk(width) {
  const at = { name: `start (${width} px)` }, profile = fs.mkdtempSync(path.join(os.tmpdir(), "familydeck-views-"));
  const chrome = spawn(bin, ["--headless=new", "--no-sandbox", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  const gone = new Promise((r) => chrome.once("exit", r));
  try {
    const tab = await started(async () => {
      const port = fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      return (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    }, "The browser");
    const page = await connect(tab.webSocketDebuggerUrl, at);
    await through(page, width, at);
    void page.cmd("Browser.close");
    await Promise.race([gone, wait(5000)]);
  } finally {
    chrome.kill();
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      // The system clears its folder for temporary files
    }
  }
}

async function through({ cmd, js, until }, width, at) {
  await cmd("Page.enable");
  await cmd("Runtime.enable");
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("familydeck.mock.settings", JSON.stringify({ language: "de", seenFilter: true }))` });
  await cmd("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await cmd("Page.navigate", { url: `${URL_}?demo` });
  await until(`!!document.querySelector("#side button")`);
  for (const view of VIEWS) {
    at.name = `${view} (${width} px)`;
    const pick = `[...document.querySelectorAll("#side button")].find((e) => e.textContent.trim().startsWith(${JSON.stringify(view)}) || e.title.startsWith(${JSON.stringify(view)}))`;
    if (!(await js(`(() => { const b = ${pick}; b?.click(); return !!b; })()`))) {
      wrong.add(`${at.name}: not in the navigation`);
      continue;
    }
    await wait(900);
    for (const x of await js(`(${look})()`)) wrong.add(`${at.name}: ${x}`);
    if (OUT) fs.writeFileSync(path.join(OUT, `${width}-${view.replace(/[^\p{L}]+/gu, "")}.png`), Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).data, "base64"));
  }
  for (const x of await js("window.missingTranslations()")) wrong.add(`no translation: ${x}`);
}

// Nothing here may wait for ever
setTimeout(() => {
  console.error("Gave up after a minute");
  vite?.kill();
  process.exit(1);
}, 60000).unref();
try {
  await started(() => fetch(URL_), "The preview");
  await Promise.all(WIDTHS.map(walk));
} finally {
  vite?.kill();
}
console.log(wrong.size ? [...wrong].join("\n") : `${VIEWS.length} views at ${WIDTHS.join(" and ")} px: nothing wrong`);
process.exitCode = wrong.size ? 1 : 0;
process.exit();
