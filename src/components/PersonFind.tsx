// The person search of the canvases (tree, map): type a name, choose from the list. It chooses a
// person and lets the view drive there; it narrows nothing.
import { Search } from "lucide-react";
import { useMemo, useState, type RefObject } from "react";
import { data, dataRev } from "../data";
import { life, nm } from "../demo/select";
import { t } from "../i18n";

/** `onPick`: the index of the person in the project's list. `box`: the field, for a key to focus it. */
export function PersonFind({ onPick, box }: { onPick: (p: number) => void; box: RefObject<HTMLInputElement | null> }) {
  const d = data(), rev = dataRev();
  const [find, setFind] = useState("");
  const [at0, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const found = useMemo(() => {
    // Every word must be found in the name or the years: "anna 1871" finds the right Anna
    const words = find.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const out: number[] = [];
    for (let p = 0; p < d.P.length && out.length < 12; p++) {
      const q = d.P[p], hay = `${nm(q)} ${q.by ?? ""} ${q.dy ?? ""}`.toLowerCase();
      if (words.every((w) => hay.includes(w))) out.push(p);
    }
    return out;
  }, [find, rev]);
  const at = Math.min(at0, Math.max(0, found.length - 1));
  const pick = (p: number) => (onPick(p), setOpen(false), box.current?.blur());
  return (
    <span className="tfind">
      <Search size={14} />
      <input
        ref={box}
        className="field"
        value={find}
        placeholder={t("Find a person")}
        title={`${t("Find a person: chooses it and drives there; narrows nothing")} (F)`}
        onChange={(e) => (setFind(e.target.value), setAt(0), setOpen(true))}
        onFocus={(e) => (setOpen(true), e.currentTarget.select())}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setAt(Math.min(at + 1, found.length - 1));
          else if (e.key === "ArrowUp") setAt(Math.max(at - 1, 0));
          else if (e.key === "Enter" && found[at] != null) pick(found[at]);
          else if (e.key === "Escape") e.currentTarget.blur();
          else return;
          e.preventDefault();
        }}
      />
      {open && find.trim() && (
        <div className="tfloat tfound">
          {found.map((p, i) => (
            // Before the field loses the focus, or the list is gone before the click arrives
            <div key={p} className={`it ${i === at ? "on" : ""}`} onMouseEnter={() => setAt(i)} onPointerDown={(e) => (e.preventDefault(), pick(p))}>
              <span>{nm(d.P[p])}</span>
              <b>{life(d.P[p])}</b>
            </div>
          ))}
          {!found.length && <div className="none">{t("Nobody found")}</div>}
        </div>
      )}
    </span>
  );
}
