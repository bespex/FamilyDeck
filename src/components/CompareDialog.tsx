// Reusable side-by-side comparison popup (two full detail columns using PersonDetails / PlaceDetails).
// Used in Consolidate › Duplicates and available anywhere two people or places need direct comparison.

import type { ReactNode } from "react";
import { t } from "../i18n";
import { PersonDetails, PlaceDetails } from "./DemoInspector";
import { Dlg } from "./Overlays";
import { PlaceModeSwitch } from "./Selection";

export function CompareDialog({
  kind,
  leftId,
  rightId,
  title,
  note,
  foot,
  onClose,
}: {
  kind: "person" | "place";
  leftId: string;
  rightId: string;
  title?: string;
  note?: ReactNode;
  foot?: ReactNode;
  onClose: () => void;
}) {
  return (
    <Dlg
      title={title ?? t(kind === "person" ? "Compare people" : "Compare places")}
      className="split cmp-dlg"
      head={<PlaceModeSwitch />}
      onClose={onClose}
      foot={
        <>
          {foot && <span className="cmp-foot-acts">{foot}</span>}
          {note && <span className="info cmp-foot-note">{note}</span>}
          <span className="sp" />
          <button className="btn" onClick={onClose}>
            {t("Close")}
          </button>
        </>
      }
    >
      <div className="cmp-col">
        {kind === "person" ? <PersonDetails id={leftId} /> : <PlaceDetails id={leftId} />}
      </div>
      <div className="cmp-col">
        {kind === "person" ? <PersonDetails id={rightId} /> : <PlaceDetails id={rightId} />}
      </div>
    </Dlg>
  );
}
