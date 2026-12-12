// What the canvases (tree, map) share around the drawing: the buttons of the floating bar, putting
// the controls away, and which keys belong to the canvas at all.
import { Eye, EyeOff, Filter, PanelLeft } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../i18n";
import { get, update, useApp } from "../store";

/** A button of the floating bar; `k`: its key, named in the tooltip. */
export function Tool({ k, title, on, run, children }: { k?: string; title: string; on?: boolean; run: () => void; children: ReactNode }) {
  return (
    <button className={`ib ${on ? "on" : ""}`} onClick={run} title={k ? `${t(title)} (${k})` : t(title)}>
      {children}
    </button>
  );
}

/** The first button of the bar: the program bar, which a canvas hides to have the room. */
export function SideTool() {
  const s = useApp();
  return (
    <Tool title="Program bar" on={s.canvasSide} run={() => update({ canvasSide: !s.canvasSide })}>
      <PanelLeft size={16} />
    </Tool>
  );
}

/** The last buttons of the bar: the panel "colour and filter", and all controls away. */
export function PanelTools() {
  const s = useApp();
  return (
    <>
      <Tool k="K" title="Colour and filter" on={s.canvasPanel} run={() => update({ canvasPanel: !s.canvasPanel })}>
        <Filter size={16} />
      </Tool>
      <Tool k="B" title="Put all controls away" run={() => update({ canvasBare: true })}>
        <EyeOff size={16} />
      </Tool>
    </>
  );
}

/** What stays when all controls are put away: the way back. */
export function BareBack() {
  const s = useApp();
  if (!s.canvasBare) return null;
  return (
    <button className="tfloat tback ib" onClick={() => update({ canvasBare: false })} title={`${t("Show the controls again")} (B)`}>
      <Eye size={16} />
    </button>
  );
}

/** The keys every canvas knows. */
export const CANVAS_KEYS: Record<string, () => void> = {
  k: () => update((st) => ({ canvasPanel: !st.canvasPanel })),
  b: () => update((st) => ({ canvasBare: !st.canvasBare })),
};

/** Whether a key press is the canvas's: not while a dialog is open or a field has the focus. */
export function keyIsFree(): boolean {
  const app = get();
  if (app.dialog || app.ask || app.menu || app.viewer != null) return false;
  return !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement | null)?.tagName ?? "");
}

/** Escape takes back one thing at a time: the controls, the program bar, the details. */
export function escapeCanvas() {
  const app = get();
  if (app.canvasBare) update({ canvasBare: false });
  else if (app.canvasSide) update({ canvasSide: false });
  else if (app.inspect) update({ inspect: null });
}
