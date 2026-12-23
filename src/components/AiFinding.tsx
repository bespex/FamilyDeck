// "What may be behind it?" for one finding of the review (T145, docs/ki-ansichten.md section 5), in the
// AI's column: causes with what speaks for and against, what to look up, and the way to the usual
// correction with a value FamilyDeck worked out. The AI changes nothing.

import { Fragment, useMemo, useState } from "react";
import { Glasses, Minus, Plus } from "lucide-react";
import { caseOf, explained, findingDraft, plain, type Case, type Cause, type Explained, type Line, type Weighed } from "../ai/finding";
import { factText } from "../ai/tasks/ask";
import { Goes, useAsk } from "../ai/useAsk";
import { data, dataRev, fullData } from "../data";
import { LOCALE, t } from "../i18n";
import { fingerprintOf, reviewItems, type ReviewItem } from "../review";
import type { Reading } from "../readings";
import { life, nm, openPerson } from "../select";
import type { Fact } from "../share/facts";
import { livesOf } from "../share/living";
import { get, update, useApp } from "../store";
import { FixDialog } from "./FixDialog";

/** Answers of this session: a second look at a finding costs no second request. */
const kept = new Map<string, { c: Case; told: Explained }>();
const keyOf = (item: ReviewItem) => [get().project?.dir ?? "", dataRev(), get().aiRelease?.living ? "all" : "dead", item.findingKey, fingerprintOf(item)].join("|");

const SLIP: Record<Reading["slip"], string> = { swapped: "two digits swapped", digit: "one digit misread", century: "wrong century", sex: "entered wrongly" };

export function AiFinding({ id }: { id: string }) {
  const { rev, aiRelease, ai } = useApp();
  const asker = useAsk();
  const [, again] = useState(0);
  const [mend, setMend] = useState<Cause | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const item = useMemo(() => reviewItems().find((x) => x.findingKey === id), [id, rev]);
  const d = data();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const c = useMemo(() => (item ? caseOf(item, d, livesOf(fullData()), aiRelease?.destination === ai?.destination && !!aiRelease?.living) : null), [item, d, aiRelease, ai]);
  if (!id) return <p className="unc">{t("The AI cannot explain this kind of finding yet.")}</p>;
  if (!item || !c) return <p className="unc">{t("This finding is gone: it was corrected, or the data changed.")}</p>;
  const p = d.PI[item.p], key = keyOf(item), done = kept.get(key);
  const make = () => findingDraft(caseOf(item, data(), livesOf(fullData()), !!get().aiRelease?.living), LOCALE.slice(0, 2));
  const ask = () => {
    let mine = c;
    asker.ask<Weighed>(
      "finding",
      t("Weighing the facts … this takes about half a minute"),
      () => {
        mine = caseOf(item, data(), livesOf(fullData()), !!get().aiRelease?.living);
        return findingDraft(mine, LOCALE.slice(0, 2));
      },
      (a) => {
        kept.set(keyOf(item), { c: mine, told: explained(mine, a) });
        again((n) => n + 1);
      },
    );
  };
  return (
    <div className="aifinding">
      <div className="aicase">
        <b>{t(item.kind)}</b>
        <span>
          <button className="lnk" onClick={() => openPerson(item.p)}>
            {nm(p)}
          </button>{" "}
          <span className="unc">({life(p)})</span>
        </span>
        <span className="unc">{t(item.key, item.values)}</span>
      </div>
      {!done && (
        <>
          <p className="unc">{t("The AI weighs the dates of this person and the closest relatives, and names what may be behind it. It changes nothing.")}</p>
          <Goes make={make} />
          {!asker.busy && (
            <button className="btn pri ai" onClick={ask}>
              <Glasses size={15} /> {t("Explain")}
            </button>
          )}
        </>
      )}
      {asker.state("finding")}
      {done && (
        <>
          <h4 className="cap">{t("Possible causes")}</h4>
          {!done.told.causes.length && <p>{t("The AI found no cause in these facts.")}</p>}
          <ol className="aicauses">
            {done.told.causes.map((x, i) => (
              <li key={i}>
                <Said line={x.title} c={done.c} strong />
                {x.pro.map((s, j) => (
                  <Said key={`p${j}`} line={s} c={done.c} sign="for" />
                ))}
                {x.con.map((s, j) => (
                  <Said key={`c${j}`} line={s} c={done.c} sign="against" />
                ))}
                {x.reading && (
                  <div className="line">
                    <button className="btn" onClick={() => setMend(x)}>
                      {t("Correct single case …")}
                    </button>
                    <span className="unc">
                      {x.reading.option.label}: {x.reading.slip === "sex" ? t(x.reading.value === "M" ? "male" : "female") : x.reading.value} · {t(SLIP[x.reading.slip])}
                    </span>
                  </div>
                )}
                {x.sort === "place" && item.place && (
                  <div className="line">
                    <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: item.place! })}>
                      {t("All about this place …")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {done.told.check.length > 0 && (
            <>
              <h4 className="cap">{t("What to look up")}</h4>
              <ul className="aicheck">
                {done.told.check.map((s, i) => (
                  <li key={i}>
                    <Said line={s} c={done.c} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="unc">{t("A guess of the AI, no evidence.")} {!done.c.living && done.c.list.withheld.length > 0 && t("People who may be alive were left out.")}</p>
        </>
      )}
      {mend?.reading && <FixDialog over item={item} d={d} preset={{ option: mend.reading.option.id, value: mend.reading.value, note: `${t("Guess with the AI")}: ${plain(mend.title)}` }} onClose={() => setMend(null)} />}
    </div>
  );
}

/** One sentence, with what it rests on a click away. */
function Said({ line, c, sign, strong }: { line: Line; c: Case; sign?: "for" | "against"; strong?: boolean }) {
  const [open, setOpen] = useState(false);
  const d = data(), Sign = sign === "for" ? Plus : Minus;
  return (
    <div className={`aisaid ${strong ? "strong" : ""} ${sign ?? ""}`}>
      {sign && <Sign size={14} aria-label={t(sign === "for" ? "Speaks for it" : "Speaks against it")} />}
      <div>
        {line.parts.map((x, i) =>
          typeof x === "string" ? (
            <Fragment key={i}>{x}</Fragment>
          ) : (
            <button key={i} className="lnk" title={d.PI[x.person] && `${nm(d.PI[x.person])} (${life(d.PI[x.person])})`} onClick={() => openPerson(x.person)}>
              {x.name}
            </button>
          ),
        )}
        {sign && line.facts.length > 0 && (
          <button className="aiwhy" aria-expanded={open} onClick={() => setOpen(!open)}>
            {t("Evidence")}
          </button>
        )}
        {line.doubt.length > 0 && <div className="aidoubt">{line.doubt.every((x) => !x) ? t("The AI names no evidence for this.") : t("Not found in the data looked at: {what}", { what: line.doubt.filter(Boolean).join(", ") })}</div>}
        {open && (
          <ul className="unc">
            {line.facts.map((f) => (
              <li key={f.id}>{evidence(f, c)}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function evidence(f: Fact, c: Case): string {
  const reading = /^v(\d+)$/.exec(f.id);
  if (reading) {
    const r = c.readings[+reading[1] - 1];
    return `${t("Another reading")}: ${r.option.label} ${r.value} · ${t(SLIP[r.slip])}`;
  }
  if (f.id === "f1") return `${t("Finding")}: ${t(c.item.key, c.item.values)}`;
  if (f.id === "g1") return t("Several places have this name");
  const child = f.kind === "ageAtBirth" ? data().PI[c.list.ref[f.who[1]]] : undefined;
  return child ? `${factText({ ...f, who: [f.who[0]] }, c.list)} (${nm(child)})` : factText(f, c.list);
}
