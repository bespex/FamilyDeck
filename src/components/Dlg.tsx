// The frame of every dialog: title, close button, Escape, a click beside it (unless it `stays`).

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { t } from "../i18n";
import { update } from "../store";

/** Those open now, the one in front last: Escape closes only that one. */
const open: object[] = [];

export function Dlg({ title, tabs, wide, className, head, children, foot, onClose, over, stays }: { title: string; /** Stand in the place of the title, which is then only read out. */ tabs?: ReactNode; wide?: boolean; className?: string; head?: ReactNode; children: ReactNode; foot?: ReactNode; onClose?: () => void; /** Opened from another dialog, which stays behind it. */ over?: boolean; /** Comes by itself: a stray click beside it must not take it away. */ stays?: boolean }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const close = onClose ?? (() => update({ dialog: null, ask: null }));
  const me = useRef({});
  useEffect(() => {
    const own = me.current;
    open.push(own);
    return () => void open.splice(open.indexOf(own), 1);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || open.at(-1) !== me.current) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);
  const box = (
    <div className="veil" onClick={stays ? undefined : close}>
      <section className={`dlg ${wide ? "wide" : ""} ${className ?? ""}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="dh">
          {tabs ?? <h2>{title}</h2>}
          <span className="sp" />
          {head}
          <button className="ib" onClick={close} title={`${t("Close")} (Esc)`}>
            <X size={16} />
          </button>
        </div>
        <div className="db">{children}</div>
        {foot && <div className="df">{foot}</div>}
      </section>
    </div>
  );
  return over ? createPortal(box, document.body) : box;
}
