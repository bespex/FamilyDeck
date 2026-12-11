// The overview of a project: what the file is, how much is in it, how its media stand. Numbers that
// need the full import (dates, places) are shown as planned cards, not left out (AGENTS.md).

import { Fragment, type ReactNode } from "react";
import { ChartColumn, FileText, Images, Info, Map, Plus, X, FolderSearch } from "lucide-react";
import { LOCALE, T, t, tError } from "../i18n";
import { update, useApp, type MediaTab } from "../store";
import { FOUND_LABEL } from "./Media";
import { go } from "../actions";
import { fmt } from "../components/Frame";
import { setSetting } from "../backend";

export function Card({ title, icon, span = "s4", children, foot, plan }: { title: string; icon?: ReactNode; span?: string; children: ReactNode; foot?: ReactNode; plan?: string }) {
  return (
    <section className={`card ${span}`}>
      <h3>
        {icon}
        {title}
        {plan && <span className="pb">{plan}</span>}
      </h3>
      {children}
      {foot && <div className="foot">{foot}</div>}
    </section>
  );
}

function Kpi({ label, value, sub, onClick, plan }: { label: string; value: string; sub: string; onClick?: () => void; plan?: string }) {
  return (
    <section className="card kpi s2" onClick={onClick} data-plan={plan} style={onClick || plan ? undefined : { cursor: "default" }}>
      <div className="lab">{label}</div>
      <div className="v">{value}</div>
      <div className="sub">{sub}</div>
    </section>
  );
}

/** Horizontal bars; a click goes where the number comes from (P3). */
export function Bars({ items }: { items: { label: string; n: number; color?: string; onClick?: () => void; title?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <div className="hb">
      {items.map((i) => (
        <div key={i.label} className="hbr" onClick={i.onClick} title={i.title} style={i.onClick ? undefined : { cursor: "default" }}>
          <span className="hbl">{i.label}</span>
          <span className="hbt">
            <span style={{ width: `${(i.n / max) * 100}%`, background: i.color }} />
          </span>
          <span className="hbn">{fmt(i.n)}</span>
        </div>
      ))}
    </div>
  );
}

const ENCODING: Record<string, string> = { utf8: "read as UTF-8", "utf8-bom": "read as UTF-8 with BOM", utf16: "read as UTF-16", ansel: "read as ANSEL", windows1252: "read as Windows-1252" };
const ENDS: Record<string, string> = { crlf: "Windows line ends", lf: "Unix line ends", mixed: "mixed line ends", cr: "old Mac line ends", none: "one line" };

const DIALECT: Record<string, string> = { ancestry: "Ancestry", "roots-magic": "RootsMagic", standard: "Standard" };

/** `below`: under the dashboard of a project whose people are read; the figures above say the rest. */
export function Overview({ below = false }: { below?: boolean }) {
  const s = useApp();
  const p = s.project!;
  const m = p.media;
  const media = (tab: MediaTab) => () => {
    update({ mediaTab: tab, mediaKind: "all", mediaYears: null });
    go("media");
  };
  return (
    <>
      {s.showHints && !below && (
        <div className="hint">
          <Info size={16} />
          <span>
            <T text="{b} goes where a number comes from" b={<b>{t("Click")}</b>} />
          </span>
          <span>
            <T text="{b} searches" b={<b>{t("Ctrl+K")}</b>} />
          </span>
          <span>
            <T text="{b} switches views" b={<b>Alt+1 … 9</b>} />
          </span>
          <span>{t("Faded parts are planned and say when they come.")}</span>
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
      <div className="grid">
        {!below && (
          <>
        <Kpi label={t("People")} value={fmt(p.people)} sub={t("in the file")} onClick={() => go("people")} />
        <Kpi label={t("Families")} value={fmt(p.families)} sub={t("in the file")} />
        <Kpi label={t("Sources")} value={fmt(p.sources)} sub={`${fmt(p.repositories)} ${t("archives")}`} />
        <Kpi label={t("Media")} value={fmt(m.files)} sub={`${fmt(m.refs)} ${t("references")}`} onClick={media("all")} />
        {p.dates.years ? (
          <Kpi label={t("Time span")} value={`${p.dates.years[0]}–${p.dates.years[1]}`} sub={t("years the events name")} />
        ) : (
          <Kpi label={t("Time span")} value="–" sub={t("no dated event")} />
        )}
        {p.import ? (
          <Kpi label={t("Places")} value={fmt(p.import.counts.places)} sub={t("different place names")} />
        ) : (
          <Kpi label={t("Places")} value="–" sub={t("from the places (E2)")} plan={t("Places and regions from the place names (E2)")} />
        )}
          </>
        )}

        <Card title={t("The file")} icon={<FileText size={16} />} span="s5" foot={p.changed ? <span className="warn">{t("The file has changed since the last import. Re-import follows in E3.")}</span> : t("Only read, never changed.")}>
          <div className="kv">
            <span>{t("File")}</span>
            <span className="mono">{p.gedcom}</span>
            <span>{t("Program")}</span>
            <span>
              {p.header.sourceName ?? p.header.source ?? "–"} {p.header.sourceVersion ?? ""}
            </span>
            <span>{t("Dialect")}</span>
            <span>{DIALECT[p.dialect]}</span>
            <span>{t("Format")}</span>
            <span>
              GEDCOM {p.header.gedcomVersion ?? "?"} · {p.header.charset ?? "?"} · {t(ENCODING[p.header.encoding] ?? p.header.encoding)} · {t(ENDS[p.header.lineEndings] ?? p.header.lineEndings)}
            </span>
            <span>{t("Lines")}</span>
            <span>{fmt(p.lines)}</span>
            <span>{t("Project folder")}</span>
            <span className="mono">{p.dir}</span>
            {p.importDir && (
              <>
                <span>{t("Came from")}</span>
                <span className="mono">{p.importDir}</span>
              </>
            )}
          </div>
        </Card>

        <Card title={t("Media")} icon={<Images size={16} />} span="s4" foot={
            m.missing + m.ambiguous > 0 && p.import ? (
              <button className="act" onClick={() => update({ dialog: "mediaroots" })}>
                <FolderSearch size={16} />
                {t("Say where the media lie …")}
              </button>
            ) : m.outside ? (
              t("Media outside the project folder can be taken in.")
            ) : (
              t("Click: show these media")
            )
          }>
          <Bars
            items={[
              { label: t("in the project"), n: m.inside, color: "var(--sx-ok)", onClick: media("all") },
              { label: t("outside the folder"), n: m.outside, color: "var(--sx-info)", onClick: media("nofile") },
              { label: t("not found"), n: m.missing + m.ambiguous, color: "var(--sx-warn)", onClick: media("nofile") },
              { label: t("no file named"), n: m.noFile, color: "var(--sx-ink-3)", onClick: media("nofile"), title: t("Ancestry describes media without a file.") },
              { label: t("web links"), n: m.online, color: "var(--sx-ink-3)", onClick: media("nofile") },
            ].filter((i) => i.n > 0 || i.label === t("in the project"))}
          />
          {/* The ways that are worth a second look: everything but "as written" */}
          {Object.entries(m.found ?? {}).some(([k, n]) => k !== "as-written" && n) && (
            <div className="kv" style={{ gridTemplateColumns: "1fr auto", marginTop: 10 }}>
              {Object.entries(m.found).filter(([k, n]) => k !== "as-written" && n).map(([k, n]) => (
                <span key={k} style={{ display: "contents" }}>
                  <span>{t("found {how}", { how: t(FOUND_LABEL[k] ?? k) })}</span>
                  <span>{fmt(n ?? 0)}</span>
                </span>
              ))}
            </div>
          )}
        </Card>

        <Card title={t("Reading")} span="s3" foot={p.problemCount ? t("Read to the end all the same. The first lines: {lines}", { lines: p.problems.slice(0, 6).map((x) => x.line).join(", ") }) : t("Read without problems.")}>
          <div className="kv" style={{ gridTemplateColumns: "1fr auto" }}>
            <span>{t("Problems")}</span>
            <span className={p.problemCount ? "warn" : "ok"}>{fmt(p.problemCount)}</span>
            <span>{t("Notes")}</span>
            <span>{fmt(p.notes)}</span>
            <span>{t("Program tags")}</span>
            <span>{fmt(p.customTags.length)}</span>
            {p.longLines > 0 && (
              <>
                <span>{t("Lines over 255 characters")}</span>
                <span>{fmt(p.longLines)}</span>
              </>
            )}
            {p.undecodable > 0 && (
              <>
                <span>{t("Unreadable characters")}</span>
                <span className="warn">{fmt(p.undecodable)}</span>
              </>
            )}
          </div>
          {p.import && (
            <div className="kv" style={{ gridTemplateColumns: "1fr auto", marginTop: 10 }}>
              <span title={t("Everything the file says is in the project's database, each person with an identity of KinDeck's own.")}>{t("Imported")}</span>
              <span className="ok">{new Date(p.import.at * 1000).toLocaleString(LOCALE, { dateStyle: "medium", timeStyle: "short" })}</span>
              <span>{t("People, families, places")}</span>
              <span>
                {fmt(p.import.counts.people)} · {fmt(p.import.counts.families)} · {fmt(p.import.counts.places)}
              </span>
              <span>{t("Records kept as written")}</span>
              <span>{fmt(p.import.counts.records)}</span>
              {p.import.counts.dangling > 0 && (
                <>
                  <span title={t("The file points to records it does not contain. The pointers are kept.")}>{t("Pointers into nothing")}</span>
                  <span className="warn">{fmt(p.import.counts.dangling)}</span>
                </>
              )}
            </div>
          )}
          {p.importError && (
            <div className="foot warn" style={{ marginTop: 10 }}>
              {t("Not imported into the database: {reason}", { reason: tError(p.importError) })}
            </div>
          )}
          <div className="kv" style={{ gridTemplateColumns: "1fr auto", marginTop: 10 }}>
            <span>{t("Events and facts")}</span>
            <span>{fmt(p.meaning.events)}</span>
            <span>{t("Evidence")}</span>
            <span>{fmt(p.meaning.citations)}</span>
            <span title={t("Lines with tags KinDeck knows but does not show yet. They stay in the file.")}>{t("known, only kept")}</span>
            <span>{fmt(p.meaning.kept)}</span>
            <span title={p.meaning.unknownLines.length ? t("Lines: {lines}", { lines: p.meaning.unknownLines.slice(0, 12).join(", ") }) : undefined}>{t("unknown tags")}</span>
            <span className={p.meaning.unknown ? "warn" : "ok"}>{fmt(p.meaning.unknown)}</span>
            <span>{t("Dates")}</span>
            <span>{fmt(p.dates.total)}</span>
            <span>{t("written freely, understood")}</span>
            <span>{fmt(p.dates.tolerant)}</span>
            <span>{t("only text, with a year")}</span>
            <span className={p.dates.textWithYear ? "warn" : undefined}>{fmt(p.dates.textWithYear)}</span>
            <span title={p.dates.textLines.length ? t("Lines: {lines}", { lines: p.dates.textLines.slice(0, 12).join(", ") }) : undefined}>{t("only text, undated")}</span>
            <span className={p.dates.text ? "warn" : undefined}>{fmt(p.dates.text)}</span>
          </div>
          {p.meaning.unknownTags.length > 0 && (
            <div className="foot" style={{ marginTop: 10 }}>
              {t("Unknown")}:{" "}
              {p.meaning.unknownTags
                .slice(0, 10)
                .map(([tag, n]) => `${tag} ${fmt(n)}`)
                .join(" · ")}
            </div>
          )}
          {p.problemKinds.length > 0 && (
            <div className="kv" style={{ gridTemplateColumns: "1fr auto", marginTop: 10 }}>
              {p.problemKinds.map(([kind, n]) => (
                <Fragment key={kind}>
                  <span className="warn">{t(kind)}</span>
                  <span>{fmt(n)}</span>
                </Fragment>
              ))}
            </div>
          )}
          {p.customTags.length > 0 && (
            <div className="foot" style={{ marginTop: 10 }}>
              {p.customTags
                .slice(0, 8)
                .map(([tag, n]) => `${tag} ${fmt(n)}`)
                .join(" · ")}
            </div>
          )}
        </Card>

        <Card title={t("Events per decade")} icon={<ChartColumn size={16} />} span="s8" plan="E2">
          <div className="empty" data-plan={t("Births, marriages and deaths per decade, clickable (E2)")}>
            {t("Births, marriages and deaths per decade come with the full import.")}
          </div>
        </Card>
        <Card title={t("Where they lived")} icon={<Map size={16} />} span="s4" plan="E5">
          <div className="empty" data-plan={t("Places on the map (E5)")}>
            {t("The map needs the places of E2 and the place service of E5.")}
          </div>
        </Card>
        <section className="card add s4" data-plan={t("Add a card: name fashions, seasons, generation gap, own query (E4)")}>
          <span>
            <Plus size={14} /> {t("Add card")} <span className="pb">E4</span>
          </span>
        </section>
      </div>
    </>
  );
}
