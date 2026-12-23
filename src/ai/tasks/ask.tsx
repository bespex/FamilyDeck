// "Ask about the family tree" (T140): rounds of looking up, then an answer in sentences. Each
// sentence shows what it rests on; the people it names are links, and those the answer is about
// become a filter by a click.

import { Fragment, useMemo, useState } from "react";
import { data, fullData } from "../../data";
import { fmt, plural, t } from "../../i18n";
import { evName, life, nm, openPerson, sameSel, setSel, startPerson } from "../../select";
import { Looks } from "../../components/Looks";
import { looksFor } from "../../looks/model";
import { get, useApp } from "../../store";
import type { Fact, FactList } from "../../share/facts";
import { livesOf } from "../../share/living";
import { begin, draftFor, goOn, take, type Round, type Talk } from "../explore";
import type { Task } from "./index";

/** A fact in the user's words. */
const DERIVED: Record<string, string> = { ageAtDeath: "Age at death", ageAtMarriage: "Age at marriage", ageAtParentDeath: "Age when a parent died", ageAtBirth: "Age at the birth of a child", children: "Number of children" };
const ABOUT: Record<string, string> = { abt: "about {y}", bef: "before {y}", aft: "after {y}" };
export function factText(f: Fact, list: Pick<FactList, "ref">): string {
  const d = data(), who = d.PI[list.ref[f.who[0]]];
  const year = f.year == null ? "" : f.about ? t(ABOUT[f.about], { y: f.year }) : f.day ? `${f.day[0]}.${f.day[1]}.${f.year}` : String(f.year);
  const what = DERIVED[f.kind] ? t(DERIVED[f.kind]) : evName({ t: f.kind });
  return `${who ? nm(who) : ""}: ${[what, f.value, year, f.place, f.n == null ? "" : f.around ? `${f.n - 1}–${f.n}` : fmt(f.n)].filter(Boolean).join(" · ")}`;
}

function Way({ keep }: { keep: Talk }) {
  if (!keep.trail.length) return null;
  return (
    <ol className="aitrail">
      {keep.trail.map(([text, n], i) => (
        <li key={i}>
          {text} <span className="unc">{n == null ? "–" : fmt(n)}</span>
        </li>
      ))}
    </ol>
  );
}

function Answer({ keep: k, again }: { answer: Round; keep: Talk; again?: (picks: Record<string, string>) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const d = data(), r = k.reply!, now = useApp().sel, sel = { list: [k.label, r.people] as [string, string[]] };
  // The map as it is set now is part of its look; nothing else of the view changes the looks
  const looks = useMemo(() => looksFor({ asked: k.label, people: r.people, took: k.took }, d, startPerson()?.id ?? null, get().map), [k, r, d]);
  return (
    <div className="aianswer">
      {!r.sentences.length && <p>{t("The AI found no answer. Ask in other words, or ask for less at once.")}</p>}
      <div className="aitold">
        {r.sentences.map((s, i) => (
          <Fragment key={i}>
            <p>
              {s.parts.map((x, j) =>
                typeof x === "string" ? (
                  <Fragment key={j}>{x}</Fragment>
                ) : (
                  <button key={j} className="lnk" title={d.PI[x.person] && life(d.PI[x.person])} onClick={() => openPerson(x.person)}>
                    {d.PI[x.person] ? nm(d.PI[x.person]) : "?"}
                  </button>
                ),
              )}
              {s.facts.length > 0 && (
                <button className="aiwhy" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  {t("Evidence")}
                </button>
              )}
            </p>
            {s.doubt.length > 0 && <p className="aidoubt">{t("Not found in the data looked at: {what}", { what: s.doubt.map((x) => (x.startsWith("p") ? t("a person it named") : x)).join(", ") })}</p>}
            {open === i && (
              <ul className="unc">
                {s.facts.map((f) => (
                  <li key={f.id}>{factText(f, k.list)}</li>
                ))}
              </ul>
            )}
          </Fragment>
        ))}
      </div>
      <Looks looks={looks} />
      {again && k.choices.map((c) => (
        <label key={c.key} className="line">
          <span>{t("“{name}” can be", { name: c.typed })}</span>
          <select className="field" value={c.picked} onChange={(e) => again({ ...k.picks, [c.key]: e.target.value })}>
            {c.options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {!k.living && <p className="unc">{t("People who may be alive were left out.")}</p>}
      {k.trail.length > 0 && (
        <details>
          <summary>{t("How it was looked up")}</summary>
          <Way keep={k} />
          {[...k.misses, ...k.notes].map((x) => (
            <p key={x} className="unc">
              {x}
            </p>
          ))}
        </details>
      )}
      {r.people.length > 0 && (
        <div className="line aiacts">
          <button
            className="btn pri"
            disabled={sameSel(now, sel)}
            onClick={() => setSel(sel)}
          >
            {t("Use as filter")}
          </button>
          <span className="unc">{plural(r.people.length, "person", "people")}</span>
        </div>
      )}
    </div>
  );
}

const lifeNow = () => livesOf(fullData());

export const askTask: Task<Talk, Round> = {
  id: "ask",
  title: "Ask about the family tree",
  hint: "What do you want to know?",
  examples: ["Which of my ancestors grew oldest?", "Which occupations did my ancestors have?", "How old did the smiths become on average?", "Who emigrated first?"],
  beside: true,
  prepare: (words, living, picks, beside) => {
    const keep = begin(words, living, lifeNow(), picks, data(), beside);
    return { draft: draftFor(keep, lifeNow()), keep };
  },
  follow: (words, living, picks, old, beside) => {
    const keep = goOn(words, old.keep, living, lifeNow(), picks, data(), beside);
    return { draft: draftFor(keep, lifeNow()), keep };
  },
  next: (answer, old) => {
    const keep = take(answer, old, lifeNow());
    return { draft: keep.reply ? null : draftFor(keep, lifeNow()), keep };
  },
  Progress: Way,
  Answer,
};
