// The overview of a project: what the file is, how much is in it, how its media stand. Numbers that
// need the full import (dates, places) are shown as planned cards, not left out (AGENTS.md).

import type { ReactNode } from "react";
import { ChartColumn, FileText, Images, Info, Map, Plus, X } from "lucide-react";
import { T, t } from "../i18n";
import { update, useApp, type MediaFilter } from "../store";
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

const ENCODING: Record<string, string> = { utf8: "read as UTF-8", "utf8-bom": "read as UTF-8 with BOM", utf16: "read as UTF-16", windows1252: "read as Windows-1252" };
const ENDS: Record<string, string> = { crlf: "Windows line ends", lf: "Unix line ends", mixed: "mixed line ends", none: "one line" };

const DIALECT: Record<string, string> = { ancestry: "Ancestry", "roots-magic": "RootsMagic", standard: "Standard" };

export function Overview() {
  const s = useApp();
  const p = s.project!;
  const m = p.media;
  const media = (f: MediaFilter) => () => {
    update({ mediaFilter: f });
    go("media");
  };
  return (
    <>
      {s.showHints && (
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
        <Kpi label={t("People")} value={fmt(p.people)} sub={t("in the file")} onClick={() => go("people")} />
        <Kpi label={t("Families")} value={fmt(p.families)} sub={t("in the file")} />
        <Kpi label={t("Sources")} value={fmt(p.sources)} sub={`${fmt(p.repositories)} ${t("archives")}`} />
        <Kpi label={t("Media")} value={fmt(m.files)} sub={`${fmt(m.refs)} ${t("references")}`} onClick={media("all")} />
        <Kpi label={t("Time span")} value="–" sub={t("from the dates (E2)")} plan={t("Time span from the dates of birth and death (E2)")} />
        <Kpi label={t("Places")} value="–" sub={t("from the places (E2)")} plan={t("Places and regions from the place names (E2)")} />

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
            {p.importDir && p.importDir !== p.dir && (
              <>
                <span>{t("Came from")}</span>
                <span className="mono">{p.importDir}</span>
              </>
            )}
          </div>
        </Card>

        <Card title={t("Media")} icon={<Images size={16} />} span="s4" foot={m.outside ? t("Media outside the project folder can be taken in.") : t("Click: show these media")}>
          <Bars
            items={[
              { label: t("in the project"), n: m.inside, color: "var(--sx-ok)", onClick: media("all") },
              { label: t("outside the folder"), n: m.outside, color: "var(--sx-info)", onClick: media("problem") },
              { label: t("not found"), n: m.missing + m.ambiguous, color: "var(--sx-warn)", onClick: media("problem") },
              { label: t("no file named"), n: m.noFile, color: "var(--sx-ink-3)", onClick: media("problem"), title: t("Ancestry describes media without a file.") },
              { label: t("web links"), n: m.online, color: "var(--sx-ink-3)", onClick: media("problem") },
            ].filter((i) => i.n > 0 || i.label === t("in the project"))}
          />
        </Card>

        <Card title={t("Reading")} span="s3" foot={p.problemCount ? t("Nothing was dropped; the import report (E2) lists every line.") : t("Read without problems.")}>
          <div className="kv" style={{ gridTemplateColumns: "1fr auto" }}>
            <span>{t("Problems")}</span>
            <span className={p.problemCount ? "warn" : "ok"}>{fmt(p.problemCount)}</span>
            <span>{t("Notes")}</span>
            <span>{fmt(p.notes)}</span>
            <span>{t("Program tags")}</span>
            <span>{fmt(p.customTags.length)}</span>
          </div>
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
