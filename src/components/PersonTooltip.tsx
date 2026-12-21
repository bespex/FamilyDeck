// Unified themed hover card for people across Graph, Overview ancestor fan (Kin) and Tree.
// Uses the app's overlay roles (`--sx-overlay`, `--sx-accent-ink`, left gender/role stripe).

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { age } from "../age";
import { data, type Person } from "../data";
import { t } from "../i18n";
import { life, nm } from "../select";

export function sexStripe(sex: Person["sex"]): string {
  return sex === "M" ? "var(--sx-series-1)" : sex === "F" ? "var(--sx-series-2)" : "var(--sx-line-strong)";
}

export interface PersonTooltipProps {
  person: Person;
  /** Optional prefix before the name (e.g. Kekule number "4. "). */
  prefix?: string;
  /** Relationship label or subtitle shown in accent colour. */
  role?: string | null;
  /** Optional extra key-value rows (e.g. Parents or Family tree in the Tree canvas). */
  extra?: { k: string; v: string }[];
  /** Optional note line above the hint (e.g. life overlap or twin-place notice). */
  note?: ReactNode;
  /** Optional footer hint (e.g. "Click: details"). */
  hint?: string;
  /** Override left stripe colour (defaults to sex colour). */
  stripe?: string;
}

/** Inner card content — can sit inside an already-positioned container (Tree, Graph) or inside
 *  the fixed-position `PersonTooltip` wrapper (Overview fan). */
export function PersonTooltipCard({ person: q, prefix = "", role, extra, note, hint, stripe }: PersonTooltipProps) {
  const { PLACES } = data();
  const bp = q.bp && PLACES[q.bp] ? PLACES[q.bp].name : null;
  const deatEv = q.ev.find((e) => e.t === "DEAT" && e.pl);
  const dp = deatEv?.pl && PLACES[deatEv.pl] ? PLACES[deatEv.pl].name : null;
  const yrs = age(q);
  const span = life(q);
  const accent = stripe ?? sexStripe(q.sex);

  return (
    <div className="ptip-body" style={{ borderLeftColor: accent }}>
      <div className="gt-name">
        {prefix}
        {nm(q)}
      </div>
      {role && <div className="gt-role">{role}</div>}
      <dl className="gt-kv">
        {span && (
          <>
            <dt>{t("Life span")}</dt>
            <dd>
              {span}
              {yrs != null ? ` (${t("{n} years", { n: yrs })})` : ""}
            </dd>
          </>
        )}
        {bp && (
          <>
            <dt>{t("Place of birth")}</dt>
            <dd>{bp}</dd>
          </>
        )}
        {dp && (
          <>
            <dt>{t("Place of death")}</dt>
            <dd>{dp}</dd>
          </>
        )}
        {q.occ && (
          <>
            <dt>{t("Occupation")}</dt>
            <dd>{q.occ}</dd>
          </>
        )}
        {extra?.map((r) => (
          <FragmentRow key={r.k} k={r.k} v={r.v} />
        ))}
      </dl>
      {note && <div className="gt-ov">{note}</div>}
      {hint && <div className="gt-hint">{hint}</div>}
    </div>
  );
}

function FragmentRow({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}

/** Fixed-position viewport-safe floating tooltip (so it never clips inside overflow-hidden cards).
 *  When `belowRect` is given, places the card horizontally under the cursor right below that box
 *  (flipping above it only if the viewport has no room below) so the diagram itself stays uncovered. */
export function FloatingTip({ x, y, belowRect, children }: { x: number; y: number; belowRect?: DOMRect | null; children: ReactNode }) {
  const tipW = 280;
  const tipH = 185;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  let left: number;
  let top: number;
  if (belowRect) {
    left = Math.max(8, Math.min(vw - tipW - 8, x - tipW / 2));
    top = belowRect.bottom + 6 + tipH > vh - 8 ? Math.max(8, belowRect.top - tipH - 6) : belowRect.bottom + 6;
  } else {
    left = x + 16 + tipW > vw - 8 ? Math.max(8, x - tipW - 14) : x + 16;
    top = y + 16 + tipH > vh - 8 ? Math.max(8, y - tipH - 12) : y + 16;
  }
  const tip = (
    <div className="tfloat ptip-fixed" style={{ left, top }}>
      {children}
    </div>
  );
  return typeof document !== "undefined" ? createPortal(tip, document.body) : tip;
}
