// Handed down: a row of previews; the profile adds how many media hang where.

import { fmt, t } from "../../i18n";
import { useApp, type MediaTab } from "../../store";
import { Thumb } from "../../views/Media";
import type { MediaPic } from "../modules/media";
import { leap } from "../Say";

export function MediaFigure({ pic, large }: { pic: MediaPic; large: boolean }) {
  const s = useApp();
  const items = pic.thumbs.map((id) => s.media?.items.find((i) => i.id === id)).filter((i) => i != null);
  const tabs: [MediaTab, string, number][] = [
    ["people", t("at people and families"), pic.people],
    ["events", t("at events"), pic.events],
    ["sources", t("at sources"), pic.sources],
    ["nofile", t("without a file"), pic.nofile],
  ];
  const thumbs = (
    <div className="thumbs">
      {items.map((i) => {
        const { title, ...on } = leap({ viewer: i.id });
        return (
          <button key={i.id} title={`${i.title ?? i.name} · ${title}`} {...on}>
            <Thumb item={i} />
          </button>
        );
      })}
      {!items.length && pic.files > 0 && <span className="unc">{t("No picture among them to show small.")}</span>}
    </div>
  );
  if (!large)
    return (
      <div className="fig media">
        {thumbs}
        {pic.nofile > 0 && (
          <span className="small go nofile" {...leap({ media: "nofile" })}>
            {t("{n} without a file", { n: fmt(pic.nofile) })}
          </span>
        )}
      </div>
    );
  return (
    <div className="fig media large">
      <div className="orows">
        {tabs.filter((x) => x[2] > 0).map(([tab, label, n]) => (
          <div key={tab} className="orow go" {...leap({ media: tab })}>
            <span>{label}</span>
            <span className={`num ${tab === "nofile" ? "warn" : ""}`}>{fmt(n)}</span>
          </div>
        ))}
      </div>
      {thumbs}
    </div>
  );
}
