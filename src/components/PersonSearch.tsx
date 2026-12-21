// Reusable live person search input with dropdown results (used by Graph and other views).

import { useMemo, useState } from "react";
import { data, type Person } from "../data";
import { life, nm } from "../select";

export function PersonSearch({
  placeholder,
  excludeId,
  onPick,
  limit = 12,
}: {
  placeholder: string;
  excludeId?: string | null;
  onPick: (p: Person) => void;
  limit?: number;
}) {
  const { P } = data();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return P.filter((p) => p.id !== excludeId && (`${p.given} ${p.sur}`.toLowerCase().includes(term) || String(p.by ?? "").includes(term))).slice(0, limit);
  }, [P, excludeId, q, limit]);

  return (
    <div className="graph-path-search">
      <input
        type="text"
        value={q}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
      />
      {open && matches.length > 0 && (
        <div className="graph-path-drop">
          {matches.map((p) => (
            <button
              key={p.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(p);
                setQ("");
                setOpen(false);
              }}
            >
              <span>{nm(p)}</span>
              <span className="unc">{life(p)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
