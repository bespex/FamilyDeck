// The overview as a report to read: one chapter per module, with the heading, the explaining
// sentences, a large picture and what the statement rests on.

import { useEffect } from "react";
import { Info, X } from "lucide-react";
import { go } from "../actions";
import { setSetting } from "../backend";
import { selText, VIEW_NAME } from "../select";
import { fmt, LOCALE, plural, t, T } from "../i18n";
import { update, useApp } from "../store";
import { FileCards } from "../views/FileCards";
import { MODULES, type Content, type ModuleId } from "./model";
import type { Hero } from "./modules/hero";
import { REGISTRY } from "./registry";
import { leap, Say, Says } from "./Say";

const show = (id: string) => document.getElementById(`ch-${id}`)?.scrollIntoView({ block: "start" });

/** The head: what this is the profile of, one sentence about the whole, and the counts. */
function Head({ hero }: { hero: Hero }) {
  const s = useApp();
  const p = s.project!;
  const narrowed = Object.keys(s.sel).length > 0;
  const read = s.demo || !p.import ? null : new Date(p.import.at * 1000).toLocaleDateString(LOCALE, { dateStyle: "long" });
  return (
    <section className="hero">
      <div className="cap">
        {t("Profile")}
        {read && (
          <>
            {" · "}
            <span className="lnk" onClick={() => show("file")} title={t("Shows the import report")}>
              {t("read on {date} from {file}", { date: read, file: p.gedcom })}
            </span>
          </>
        )}
        {s.demo && ` · ${t("demo project, invented data")}`}
      </div>
      <h1>{p.name}</h1>
      {narrowed && (
        <div className="selnote">
          <T text="Only the filtered people: {what}" what={<b>{selText(s.sel)}</b>} />
        </div>
      )}
      <p className="lead">
        <Says list={hero.intro} />
      </p>
      <div className="figs">
        <div className="go" {...leap({ view: "people" })}>
          <span className="big">{fmt(hero.people)}</span>
          <span className="small">{t("people")}</span>
        </div>
        <div>
          <span className="big">{fmt(hero.families)}</span>
          <span className="small">{t("families")}</span>
        </div>
        <div>
          <span className="big">{fmt(hero.places)}</span>
          <span className="small">{t("places in {regions}", { regions: plural(hero.regions, "region") })}</span>
        </div>
        <div>
          <span className="big">{hero.years ? `${hero.years[0]}–${hero.years[1]}` : "–"}</span>
          <span className="small">{t("years of birth to the last year lived")}</span>
        </div>
      </div>
      {s.showHints && (
        <div className="hint">
          <Info size={16} />
          <span>
            <T text="{b} narrows and opens the view" b={<b>{t("Click")}</b>} />
          </span>
          <span>
            <T text="{b} shows the people" b={<b>{t("Shift+click")}</b>} />
          </span>
          <span>
            <T text="{b} for more" b={<b>{t("Right click")}</b>} />
          </span>
          <span>
            <T text="{b} takes it back" b={<b>{t("Back")}</b>} />
          </span>
          <button
            className="ib"
            title={t("Hide")}
            onClick={() => {
              update({ showHints: false });
              void setSetting("showHints", false);
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </section>
  );
}

export function Profile({ contents, hero }: { contents: Partial<Record<ModuleId, Content>>; hero: Hero }) {
  const s = useApp();
  const p = s.project!;
  // Coming from "read on" in the compact layout or from a link to the report: straight to the chapter
  useEffect(() => {
    if (!s.overviewAnchor) return;
    show(s.overviewAnchor);
    update({ overviewAnchor: null });
  }, [s.overviewAnchor]);
  return (
    <div className="rep">
      <Head hero={hero} />
      <nav className="toc">
        {MODULES.map((m) => (
          <a key={m.id} onClick={() => show(m.id)}>
            {t(m.label)}
          </a>
        ))}
        <a onClick={() => show("file")}>{t("The file")}</a>
        <a className="end" data-plan={t("Export the profile as a report, PDF or Markdown")}>
          {t("Export as a report")} <span className="pb">{t("planned")}</span>
        </a>
      </nav>
      {MODULES.map((m) => {
        const c = contents[m.id];
        if (!c) return null;
        const Figure = REGISTRY[m.id].Figure;
        return (
          <section key={m.id} className="chap" id={`ch-${m.id}`}>
            <div>
              <div className="cap">
                {t(m.label)} · {t(m.question)}
              </div>
              <h2>
                <Say s={c.head} />
              </h2>
              {c.say.length > 0 && (
                <p className="say">
                  <Says list={c.say} />
                </p>
              )}
              <span className="open" onClick={() => go(m.view)}>
                {t("To {view}", { view: t(VIEW_NAME[m.view]) })}
              </span>
            </div>
            <div>
              <Figure pic={c.pic} large />
              {c.basis.length > 0 && (
                <div className="basis">
                  {/* The first sentence says what was counted; how it was counted is there on
                      request, so long explanations do not bury the picture (finding 5) */}
                  <Say s={c.basis[0]} />
                  {c.basis.length > 1 && (
                    <details>
                      <summary>{t("How it is counted")}</summary>
                      <Says list={c.basis.slice(1)} />
                    </details>
                  )}
                </div>
              )}
            </div>
          </section>
        );
      })}
      <section className="chap file" id="ch-file">
        <div>
          <div className="cap">
            {t("The file")} · {t("What was read, and how?")}
          </div>
          <h2>{p.problemCount ? <T text="Read to the end, with {problems}" problems={<b>{plural(p.problemCount, "problem")}</b>} /> : t("Read without problems")}</h2>
          <p className="say">{t("The file is only read, never changed. What FamilyDeck did not understand is kept and named here.")}</p>
        </div>
        <FileCards below />
      </section>
    </div>
  );
}
