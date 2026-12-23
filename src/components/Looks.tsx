// The looks below an answer (T143, docs/ki-ansichten.md section 4): each opens a view set up for it.

import { ArrowRight, Check } from "lucide-react";
import { t } from "../i18n";
import { isOpen, openLook } from "../looks/open";
import type { Look } from "../looks/model";
import { VIEW_NAME } from "../select";
import { useApp } from "../store";
import { VIEW_ICON } from "./Frame";

export function Looks({ looks }: { looks: Look[] }) {
  const s = useApp();
  if (!looks.length) return null;
  return (
    <div className="looks">
      <h4 className="cap">{t("Best seen in")}</h4>
      {looks.map((x) => {
        const Icon = VIEW_ICON[x.view], open = isOpen(x, s);
        return (
          <button key={x.view} className={`look ${open ? "on" : ""}`} aria-pressed={open} disabled={open} onClick={() => openLook(x)}>
            <Icon size={17} />
            <span>
              <b>{t(VIEW_NAME[x.view])}</b>
              <small>{x.says}</small>
            </span>
            {open ? <Check size={15} /> : <ArrowRight size={15} />}
          </button>
        );
      })}
    </div>
  );
}
