// Reusable live person search input with dropdown results (used by Graph and other views).

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { data, type Person } from "../data";
import { t } from "../i18n";
import { life, nm } from "../select";

export function PersonSearch({
  placeholder,
  excludeId,
  onPick,
  limit = 14,
}: {
  placeholder: string;
  excludeId?: string | null;
  onPick: (p: Person) => void;
  limit?: number;
}) {
  const { P } = data();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const pick = (p: Person) => {
    onPick(p);
    setQ("");
    setOpen(false);
  };

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    const parts = term.split(/\s+/).filter(Boolean);
    return P.filter((p) => {
      if (p.id === excludeId) return false;
      const hay = `${p.given} ${p.sur} ${p.by ?? ""} ${p.dy ?? ""}`.toLowerCase();
      return parts.every((w) => hay.includes(w));
    }).slice(0, limit);
  }, [P, excludeId, q, limit]);

  return (
    <div className="graph-path-search">
      <Search size={14} className="ico" />
      <input
        type="text"
        value={q}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => e.key === "Enter" && open && matches[0] && pick(matches[0])}
        aria-label={placeholder}
        placeholder={placeholder}
      />
      {open && q.trim().length > 0 && (
        <div className="graph-path-drop">
          {matches.length ? (
            matches.map((p) => (
              <button
                key={p.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
              >
                <span>{nm(p)}</span>
                <span className="unc">{life(p)}</span>
              </button>
            ))
          ) : (
            <div className="empty-drop">{t("No person matches")}</div>
          )}
        </div>
      )}
    </div>
  );
}
