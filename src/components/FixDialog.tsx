// Shared single-case correction dialog (T114, D56, docs/pruefen-konsolidieren.md). Used directly
// from Review and later from Consolidate. For contradictions like "Death before birth" the user
// chooses which field to correct rather than FamilyDeck guessing a target value.

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { saveUserFix } from "../actions";
import type { Data } from "../data";
import { t } from "../i18n";
import { fixOptionsFor, type ReviewItem } from "../review";
import { nm } from "../select";
import { Dlg } from "./Dlg";

const REASONS: [string, string][] = [
  ["typo", "Typing error / swapped digits"],
  ["wrong_place", "Wrong place of the same name"],
  ["swapped_roles", "Swapped roles"],
  ["source_evidence", "Source proves another value"],
  ["manual", "Other reason"],
];

const CERTAINTIES: [string, string][] = [
  ["proven", "Proven (source or directory)"],
  ["likely", "Likely"],
  ["guess", "Guess"],
];

/** What stands in it already (from the explanation of a finding): a guess until the user says more. */
export interface FixPreset {
  option: string;
  value: string;
  note: string;
}

export function FixDialog({ item, d, onClose, preset, over }: { item: ReviewItem; d: Data; onClose: () => void; preset?: FixPreset; over?: boolean }) {
  const options = fixOptionsFor(item, d);
  const [optId, setOptId] = useState(preset?.option ?? options[0]?.id ?? "");
  const opt = options.find((o) => o.id === optId) ?? options[0];
  const [value, setValue] = useState(preset ? preset.value : opt?.inputKind === "sex" ? (opt.originalValue === "M" ? "F" : "M") : "");
  const [reasonKind, setReasonKind] = useState(opt?.defaultReason ?? "typo");
  const [certainty, setCertainty] = useState(preset ? "guess" : "proven");
  const [note, setNote] = useState(preset?.note ?? "");
  const [busy, setBusy] = useState(false);

  if (!opt) return null;

  const chooseOpt = (nextId: string) => {
    setOptId(nextId);
    const next = options.find((o) => o.id === nextId);
    if (next) {
      setReasonKind(next.defaultReason);
      setValue(next.inputKind === "sex" ? (next.originalValue === "M" ? "F" : "M") : "");
    }
  };

  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setBusy(true);
    const saved = await saveUserFix({
      entity: opt.entity,
      targetKind: opt.targetKind,
      targetKey: opt.targetKey,
      field: opt.field,
      originalValue: opt.originalValue,
      newValue: trimmed,
      certainty,
      reasonKind,
      reasonText: note.trim(),
      ruleId: item.ruleId,
      // The guess that came with it is a reason, but no evidence
      evidence: note.trim() && note.trim() !== preset?.note.trim() ? [{ kind: "note", label: note.trim() }] : [],
    });
    setBusy(false);
    if (saved) onClose();
  };

  const p = d.PI[item.p];
  return (
    <Dlg
      over={over}
      title={t("Correct single case · {name}", { name: p ? nm(p) : item.p })}
      onClose={onClose}
      foot={
        <>
          <span className="info">{t("Original data remain unchanged (D2)")}</span>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn pri" disabled={busy || !value.trim()} onClick={() => void submit()}>
            {busy && <LoaderCircle size={14} className="spin" />}
            {t("Save decision")}
          </button>
        </>
      }
    >
      <div className="fix-form">
        {options.length > 1 && (
          <div className="fix-group">
            <label>{t("Which field should be corrected? (FamilyDeck does not guess)")}</label>
            <select className="field" value={opt.id} onChange={(e) => chooseOpt(e.target.value)}>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({t("in the file: {v}", { v: o.originalValue })})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="fix-orig">
          <span className="unc">{t("Original in the file")}</span>
          <b>
            {opt.label}: {opt.originalValue}
          </b>
        </div>

        <div className="fix-group">
          <label>{t("Value in reading “Corrected”")}</label>
          {opt.inputKind === "sex" ? (
            <select className="field" value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="M">{t("male")} (M)</option>
              <option value="F">{t("female")} (F)</option>
              <option value="U">{t("unknown")} (U)</option>
            </select>
          ) : (
            <input className="field" autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("Enter corrected value …")} onKeyDown={(e) => e.key === "Enter" && void submit()} />
          )}
        </div>

        <div className="fix-row2">
          <div className="fix-group">
            <label>{t("Reason")}</label>
            <select className="field" value={reasonKind} onChange={(e) => setReasonKind(e.target.value)}>
              {REASONS.map(([k, l]) => (
                <option key={k} value={k}>
                  {t(l)}
                </option>
              ))}
            </select>
          </div>
          <div className="fix-group">
            <label>{t("Certainty")}</label>
            <select className="field" value={certainty} onChange={(e) => setCertainty(e.target.value)}>
              {CERTAINTIES.map(([k, l]) => (
                <option key={k} value={k}>
                  {t(l)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="fix-group">
          <label>{t("Explanation / evidence (optional)")}</label>
          <textarea className="field" style={{ minHeight: 68 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Source, register, page, or brief note …")} />
        </div>
      </div>
    </Dlg>
  );
}
