// "Filter in your own words" (T135): the answer as conditions to look at before they hold.

import { useMemo, useState } from "react";
import { data } from "../../data";
import { fmt, plural, t } from "../../i18n";
import { chips, count, narrows, sameSel, selected, setSel } from "../../select";
import { Looks } from "../../components/Looks";
import { looksFor } from "../../looks/model";
import type { Sel } from "../../store";
import { get, useApp } from "../../store";
import { build, draftOf, mask, maskOn, type Earlier, type FilterAnswer, type Masked } from "../filter";
import type { Task } from "./index";

/** The conditions of both; a kind both have holds as in the new one. */
export function joined(old: Sel, next: Sel): Sel {
  const out: Sel = { ...old, ...next }, not = [...(old.not ?? []).filter((k) => next[k] == null), ...(next.not ?? [])];
  delete out.not;
  delete out.crit;
  if (not.length) out.not = not;
  if (old.crit || next.crit) out.crit = { ...old.crit, ...next.crit };
  return out;
}

/** Earlier questions of a conversation that are told. */
const EARLIER = 4;
type Keep = Masked & { asked: string; earlier: Earlier[] };

function Answer({ answer, keep }: { answer: FilterAnswer; keep: Keep }) {
  const { sel: now, regionLevel } = useApp();
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [add, setAdd] = useState(false);
  const d = data();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const b = useMemo(() => build(answer, keep.names, picks, keep.asked, d), [answer, keep, picks, d, regionLevel]);
  const sel = add ? joined(now, b.sel) : b.sel;
  const list = chips(b.sel);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const looks = useMemo(() => (list.length ? looksFor({ asked: keep.asked, people: selected(b.sel).people.map((p) => p.id), took: b.took, sel: b.sel }, d, null, get().map) : []), [b, d]);
  return (
    <div className="aianswer">
      {list.length > 0 && (
        <>
          <h4 className="cap">{t("The filter")}</h4>
          <div className="aichips">
            {list.map((c) => (
              <span key={c.c ?? c.k} className="aichip">
                {c.not && <b>{t("not")} </b>}
                <span className="unc">{c.parts[1] ? c.parts[0] : ""}</span> {c.parts[1] || c.parts[0]}
              </span>
            ))}
          </div>
        </>
      )}
      {b.trail.length > 0 && (
        <ol className="aitrail">
          {b.trail.map(([text, n], i) => (
            <li key={i}>
              {text} <span className="unc">{fmt(n)}</span>
            </li>
          ))}
        </ol>
      )}
      {b.choices.map((c) => (
        <label key={c.key} className="line">
          <span>{t("“{name}” can be", { name: c.typed })}</span>
          <select className="field" value={c.picked} onChange={(e) => setPicks({ ...picks, [c.key]: e.target.value })}>
            {c.options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {b.misses.length > 0 && (
        <div className="aimiss">
          <b>{t("Not in the filter")}</b>
          <ul>
            {b.misses.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {b.notes.map((x) => (
        <p key={x} className="unc">
          {x}
        </p>
      ))}
      {list.length > 0 && (
        <>
          {narrows(now) && (
            <label className="chk">
              <input type="checkbox" checked={add} onChange={(e) => setAdd(e.target.checked)} /> {t("Together with the filter that holds now")}
            </label>
          )}
          <div className="line aiacts">
            <button
              className="btn pri"
              disabled={sameSel(now, sel)}
              onClick={() => setSel(sel)}
            >
              {t("Use as filter")}
            </button>
            <span className="unc">{t("{n} of {all}", { n: plural(count(sel), "person", "people"), all: fmt(d.P.length) })}</span>
          </div>
          <Looks looks={looks} />
        </>
      )}
    </div>
  );
}

export const filterTask: Task<Keep, FilterAnswer> = {
  id: "filter",
  title: "Filter in your own words",
  hint: "Whom are you looking for?",
  examples: ["Women born before 1800", "My ancestors who emigrated", "Who had more than five children?", "Sons of farmers"],
  prepare: (words) => {
    const keep = { ...mask(words.trim(), data()), asked: words.trim(), earlier: [] };
    return { draft: draftOf(keep), keep };
  },
  // Only the questions and the steps they became: still nothing out of the project
  follow: (words, _living, _picks, old) => {
    const asked = words.trim();
    const keep = { ...maskOn(old.keep, asked, data()), asked: `${old.keep.asked} · ${asked}`, earlier: [...old.keep.earlier, { text: old.keep.text, steps: old.answer.steps }].slice(-EARLIER) };
    return { draft: draftOf(keep, keep.earlier), keep };
  },
  Answer,
};
