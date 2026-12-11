// The overview on one screen: every module with its heading and a small picture, in a fixed uneven
// layout (docs/uebersicht.md, section 3). Nothing to arrange: the design decides what matters.

import { BookOpenText } from "lucide-react";
import { go } from "../actions";
import { VIEW_NAME } from "../demo/select";
import { t } from "../i18n";
import { useApp } from "../store";
import { MODULES, type Content, type ModuleId } from "./model";
import { REGISTRY } from "./registry";
import { Say, sayText } from "./Say";

export function Compact({ contents, readOn }: { contents: Partial<Record<ModuleId, Content>>; readOn: (id: ModuleId) => void }) {
  const s = useApp();
  return (
    <div className="comp">
      {MODULES.map((m) => {
        const c = contents[m.id];
        if (!c) return null;
        const Figure = REGISTRY[m.id].Figure;
        // Map and annotations of a real project come later; the module says so instead of leading nowhere
        const later = !s.demo && m.view === "map" ? "E5" : undefined;
        return (
          <section key={m.id} className={`m m-${m.id}`} style={{ gridArea: m.id }}>
            <header>
              <span className="cap">{t(m.label)}</span>
              <span className="q">{t(m.question)}</span>
              <button className="ib" title={t("Read on in the profile")} onClick={() => readOn(m.id)}>
                <BookOpenText size={14} />
              </button>
              <span className="open" data-plan={later ? t("{view} follows ({stage})", { view: t(VIEW_NAME[m.view]), stage: later }) : undefined} onClick={later ? undefined : () => go(m.view)}>
                {t(VIEW_NAME[m.view])}
              </span>
            </header>
            <h3 title={c.basis.map(sayText).join(" ")}>
              <Say s={c.head} />
            </h3>
            <div className="pic">
              <Figure pic={c.pic} large={false} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
