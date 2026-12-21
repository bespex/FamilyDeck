// Mandatory batch confirmation dialog for Consolidate (split out of Consolidate.tsx).

import { useState } from "react";
import { applyUserBatch } from "../../actions";
import type { FixInput } from "../../backend";
import { fmt } from "../../components/Frame";
import { Dlg } from "../../components/Overlays";
import { t } from "../../i18n";

export interface BatchCandidate {
  entity: string;
  originalValue: string;
  newValue: string;
  events: number;
  people: number;
  reasonKind: string;
  reasonText: string;
}

/** Mandatory confirmation preview before any batch change (T104, D56, docs/pruefen-konsolidieren.md §6). */
export function BatchPreviewDialog({
  title,
  candidates,
  excludedUncertain,
  onClose,
  onApplied,
}: {
  title: string;
  candidates: BatchCandidate[];
  excludedUncertain: number;
  onClose: () => void;
  onApplied: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const totalEvents = candidates.reduce((s, c) => s + c.events, 0);
  const totalPeople = candidates.reduce((s, c) => s + c.people, 0);

  const apply = async () => {
    setBusy(true);
    const items: FixInput[] = candidates.map((c) => ({
      entity: c.entity,
      targetKind: "place",
      targetKey: "",
      field: "corrected",
      originalValue: c.originalValue,
      newValue: c.newValue,
      certainty: "proven",
      reasonKind: c.reasonKind,
      reasonText: c.reasonText,
      ruleId: null,
    }));
    const res = await applyUserBatch(items);
    setBusy(false);
    if (res) onApplied();
  };

  return (
    <Dlg
      title={title}
      wide
      onClose={onClose}
      foot={
        <>
          <span className="info">{t("Can be taken back together in one step in the Log (D56).")}</span>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn pri" disabled={busy || candidates.length === 0} onClick={() => void apply()}>
            {t("Apply {n} corrections", { n: fmt(candidates.length) })}
          </button>
        </>
      }
    >
      <div className="fix-form">
        <div className="fix-orig">
          <b>
            {t("{n} places", { n: fmt(candidates.length) })} · {t("{n} events", { n: fmt(totalEvents) })} · {t("{n} people", { n: fmt(totalPeople) })}
          </b>
          <span className="unc">{t("Certainty: Proven · Reading “Corrected” only; the GEDCOM file stays unchanged.")}</span>
        </div>

        {excludedUncertain > 0 && (
          <p className="sec-note" style={{ margin: 0 }}>
            {t("{n} uncertain or open places in this view remain explicitly excluded from batch application.", { n: fmt(excludedUncertain) })}
          </p>
        )}

        <div className="cns-bprev">
          {candidates.slice(0, 120).map((c) => (
            <div key={c.entity} className="cns-bprev-row">
              <span>
                <span className="unc">{c.originalValue}</span> → <b>{c.newValue}</b>
              </span>
              <span className="unc">{t("{n} events", { n: fmt(c.events) })}</span>
            </div>
          ))}
          {candidates.length > 120 && <div className="unc">{t("and {n} more", { n: fmt(candidates.length - 120) })}</div>}
        </div>
      </div>
    </Dlg>
  );
}

/** Reusable project rules (`usr_rule`, T104): create, toggle on/off, preview hits and apply proven hits as a batch. */
