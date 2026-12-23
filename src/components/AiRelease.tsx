// What of the open project may go to the AI (T133, D59, docs/ki.md section 5): the two releases with
// everything one should know before giving them, what was sent, and the word before each request that
// names somebody who may be alive.

import { useEffect, useMemo, useState } from "react";
import { Cloud, Monitor, ShieldAlert, ShieldCheck, ShieldOff } from "lucide-react";
import { confirmDeceased, setAiRelease } from "../actions";
import type { Verdict } from "../ai/release";
import { aiSent, type AiInfo, type AiProvider, type AiSent } from "../backend";
import { fullData, type Data } from "../data";
import { fmt, LOCALE, plural, t, T } from "../i18n";
import { evName, nm } from "../select";
import { factsOf } from "../share/facts";
import { livesOf, type Life } from "../share/living";
import { useApp } from "../store";

/** What stays behind at a program beyond the answer: part of what one agrees to. */
export function Remains({ provider }: { provider: AiProvider }) {
  return provider.kind === "agy" ? <b>{t("Antigravity keeps a transcript of every request on this computer (~/.gemini/antigravity-cli), even though FamilyDeck clears the conversation there.")}</b> : null;
}

/** Somebody certainly dead with something to tell, as they would go out. */
function exampleOf(d: Data, life: Map<string, Life>): string | null {
  const p = d.P.find((x) => life.get(x.id)?.state === "dead" && x.given && x.sur && x.by != null && x.dy != null && x.ev.filter((e) => e.pl).length > 1) ?? d.P.find((x) => life.get(x.id)?.state === "dead" && x.given && x.sur && x.by != null);
  if (!p) return null;
  const list = factsOf(d, life, [p.id]);
  // Only the facts of the file: what is worked out from them is of no other kind
  const facts = list.facts.filter((f) => !f.from && f.kind !== "children").map((f) => [evName({ t: f.kind }), f.value, f.year, f.place].filter((x) => x != null).join(" "));
  return [nm(p), ...facts.slice(0, 5)].join(" · ");
}

const UNSURE: Partial<Record<Life["reason"], string>> = { undated: "no death on record", conflict: "the dates contradict each other" };

/** The releases of the open project. */
export function ReleaseCard({ ai }: { ai: AiInfo | null }) {
  const { aiRelease: release } = useApp();
  const [open, setOpen] = useState(false);
  const holds = !!ai && release?.destination === ai.destination;
  // Another destination is another question
  useEffect(() => setOpen(false), [ai?.destination]);
  if (!ai && !release) return null;
  return (
    <>
      <h4 className="cap">{t("Data of this project")}</h4>
      <section className="dcard airel">
        <div className="dch">
          {holds ? <ShieldCheck size={16} /> : <ShieldOff size={16} />}
          <b>{holds ? t("Released for {to}", { to: ai.to }) : t("Not released")}</b>
          {holds && <span className="unc">{new Date(release.at).toLocaleDateString(LOCALE, { dateStyle: "medium" })}</span>}
        </div>
        <p className="dwhat">
          {holds
            ? release.living
              ? t("Data of the dead and of people who may be alive. Whoever may be alive is named before every request.")
              : t("Only data of people who are certainly dead. A request with anybody else is held back.")
            : release
              ? t("There is a release for {to}. It does not hold for another server or model.", { to: release.to })
              : t("Nothing of this project goes to the AI until you release it here.")}
        </p>
        {open && ai ? (
          <ReleaseForm ai={ai} onClose={() => setOpen(false)} />
        ) : (
          <div className="line aiacts">
            {ai && (
              <button className="btn" onClick={() => setOpen(true)}>
                {holds ? t("Change …") : t("Release …")}
              </button>
            )}
            {release && (
              <button className="btn" onClick={() => void setAiRelease(null)}>
                {t("Take back")}
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}

/** The question itself. Nothing is ticked beforehand, except what already holds for this destination. */
export function ReleaseForm({ ai, onClose }: { ai: AiInfo; onClose: () => void }) {
  const { aiRelease: release, demo, rev } = useApp();
  const before = release?.destination === ai.destination ? release : null;
  const [data, setData] = useState(!!before);
  const [living, setLiving] = useState(!!before?.living);
  const d = fullData();
  // `rev`: somebody was noted as deceased
  const { life, example, unsure, dead } = useMemo(() => {
    const life = livesOf(d);
    const of = (s: Life["state"]) => d.P.filter((p) => life.get(p.id)?.state === s);
    return { life, example: exampleOf(d, life), unsure: of("unclear"), dead: of("dead").length };
  }, [d, rev]);
  const rest = d.P.length - dead;
  const give = async () => {
    await setAiRelease({ destination: ai.destination, to: ai.to, living, at: Date.now() });
    onClose();
  };
  return (
    <div className="airelform">
      <div className="aigoes">
        {ai.place === "device" ? <Monitor size={15} /> : <Cloud size={15} />}
        <span>
          <b>{ai.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: ai.to })}</b> <span className="unc mono">{ai.access.provider.model}</span> <Remains provider={ai.access.provider} />
        </span>
      </div>
      <p>{t("What a request may hold: names, sex, dates, places, occupations and family ties of the people it is about, and counted numbers. Never notes, sources, pictures or the file itself.")}</p>
      {example && (
        <p>
          <span className="unc">{t("For example:")}</span> {example}
        </p>
      )}
      <label className="chk">
        <input type="checkbox" checked={data} onChange={(e) => { setData(e.target.checked); if (!e.target.checked) setLiving(false); }} />
        <span>
          <b>{t("Release the data of the dead")}</b> <span className="unc">· {t("{n} are certainly dead", { n: plural(dead, "person", "people") })}</span>
        </span>
      </label>
      <label className="chk">
        <input type="checkbox" checked={living} disabled={!data || !rest} onChange={(e) => setLiving(e.target.checked)} />
        <span>
          <b>{t("Also of people who may be alive")}</b> <span className="unc">· {t("{n} are not certainly dead; they are named before every request", { n: plural(rest, "person", "people") })}</span>
        </span>
      </label>
      {!!unsure.length && (
        <details>
          <summary>{t("{n} where it is unclear", { n: plural(unsure.length, "person", "people") })}</summary>
          <p className="unc">{demo ? t("In your own project you can note here who has died.") : t("If you know that somebody has died, note it here: they then count as dead, and no data are changed.")}</p>
          <ul className="aiunsure">
            {unsure.map((p) => (
              <li key={p.id}>
                <span>
                  {nm(p)} {p.by != null && <span className="unc">*{p.by}</span>}
                </span>
                <span className="unc">{t(UNSURE[life.get(p.id)!.reason] ?? "no death on record")}</span>
                {!demo && (
                  <button className="btn" onClick={() => void confirmDeceased(p)}>
                    {t("Has died")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="unc">{ai.place === "device" ? t("You can take the release back at any time.") : t("You can take the release back at any time. What was sent by then cannot be called back.")}</p>
      <div className="line aiacts">
        <button className="btn pri" disabled={!data} onClick={() => void give()}>
          {t("Release")}
        </button>
        <button className="btn" onClick={onClose}>
          {t("Cancel")}
        </button>
      </div>
    </div>
  );
}

/** What stands before a request: why it is held back, or who in it may be alive. That word cannot be
 *  switched off (D59); `onSend` hands on exactly those it named. */
export function RequestNote({ verdict, ai, onSend }: { verdict: Verdict; ai: AiInfo | null; onSend: (seen: string[]) => void }) {
  const d = fullData();
  const names = verdict.living.map((id) => (d.PI[id] ? nm(d.PI[id]) : id)).join(", ");
  if (!verdict.ok)
    return (
      <div className="ainote" role="alert">
        <ShieldAlert size={16} />
        <span>
          {verdict.why === "access" && t("No AI is set up yet.")}
          {verdict.why === "release" && t("This needs data of the project, and they are not released yet.")}
          {verdict.why === "moved" && t("The release was given for another server or model.")}
          {verdict.why === "living" && <T text="Not sent: {names} may be alive, and there is no release for that." names={<b>{names}</b>} />}
        </span>
      </div>
    );
  if (!verdict.living.length) return null;
  return (
    <div className="ainote" role="alert">
      <ShieldAlert size={16} />
      <span>
        <T text={verdict.living.length === 1 ? "This request contains a person who may be alive: {names}." : "This request contains {n} people who may be alive: {names}."} n={fmt(verdict.living.length)} names={<b>{names}</b>} />{" "}
        {ai && (ai.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: ai.to }))}
      </span>
      <button className="btn" onClick={() => onSend(verdict.living)}>
        {t("Send it")}
      </button>
    </div>
  );
}

/** The last requests word for word. */
export function SentList() {
  const [all, setAll] = useState<AiSent[]>([]);
  useEffect(() => void aiSent().then(setAll, () => {}), []);
  return (
    <>
      <h4 className="cap">{t("Recently sent")}</h4>
      <p className="unc">{all.length ? t("The last 20 requests word for word. FamilyDeck forgets them when it closes.") : t("Nothing has been sent since FamilyDeck started.")}</p>
      {all.map((x, i) => (
        <details className="aisent" key={`${x.at}|${i}`}>
          <summary>
            {new Date(x.at * 1000).toLocaleTimeString(LOCALE, { timeStyle: "short" })} · {t(x.purpose)} <span className="unc">{x.to}</span>
          </summary>
          <pre>{x.text}</pre>
        </details>
      ))}
    </>
  );
}
