// The overview: FamilyDeck's table of contents with data. One module per view, fixed in design, in two
// layouts of the same content: compact (one screen) and profile (a report to read). Which one a
// project shows is kept with the project (D16, D17; docs/uebersicht.md).

import { useMemo } from "react";
import * as be from "../backend";
import { dataRev, data, THIS_YEAR } from "../data";
import { selected, startPerson } from "../select";
import { t, tError } from "../i18n";
import { Compact } from "../overview/Compact";
import type { Content, Context, ModuleId } from "../overview/model";
import { hero } from "../overview/modules/hero";
import { Profile } from "../overview/Profile";
import { REGISTRY } from "../overview/registry";
import { toast, update, useApp, type AppState } from "../store";

function setLayout(overviewLayout: AppState["overviewLayout"]) {
  update({ overviewLayout });
  be.setProjectValue("overviewLayout", overviewLayout).catch((e) => toast(tError(String(e))));
}

export function OverviewTools() {
  const s = useApp();
  if (!s.people) return null;
  return (
    <span className="seg" title={t("Two layouts of the same content, kept with the project")}>
      <button className={s.overviewLayout === "compact" ? "on" : ""} onClick={() => setLayout("compact")} title={t("One screen: every view with its strongest picture")}>
        {t("Compact")}
      </button>
      <button className={s.overviewLayout === "profile" ? "on" : ""} onClick={() => setLayout("profile")} title={t("A report to read: a chapter per view")}>
        {t("Profile")}
      </button>
    </span>
  );
}

export function Overview() {
  const s = useApp();
  const sel = selected();
  const start = startPerson();
  const rev = dataRev();
  const contents = useMemo(() => {
    // A real project has a map once its places carry coordinates (from the bundled gazetteer)
    const context: Context = { thisYear: THIS_YEAR, coords: s.demo || data().places.some((p) => p.lat != null), start, cmpB: Object.keys(s.cmpB).length ? s.cmpB : null, sel: s.sel, project: s.project, media: s.media, demo: s.demo };
    const out: Partial<Record<ModuleId, Content>> = {};
    (Object.keys(REGISTRY) as ModuleId[]).forEach((id) => (out[id] = REGISTRY[id].build(data(), sel, context)));
    return { modules: out, hero: hero(data(), sel, context) };
    // `sel` is a new object whenever the selection, the people or their own data changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, rev, start?.id, start?.chosen, s.cmpB, s.media, s.project, s.demo]);

  return (
    <>
      {s.overviewLayout === "profile" ? (
        <Profile contents={contents.modules} hero={contents.hero} />
      ) : (
        <Compact
          contents={contents.modules}
          readOn={(id) => {
            update({ overviewAnchor: id });
            setLayout("profile");
          }}
        />
      )}
    </>
  );
}
