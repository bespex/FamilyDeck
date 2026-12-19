// A module's sentences in the language of the interface, and what a click on one of their values or
// on an element of a picture does (docs/uebersicht.md, sections 4 and 5).

import { createElement, Fragment, type MouseEvent, type ReactNode } from "react";
import { go } from "../actions";
import { data } from "../data";
import { REVIEW_HELP } from "../review";
import { jump, nm, tip, tipWith, one, openPlace, person, selText, setSel, showAncestors, VIEW_NAME } from "../select";
import { fmt, plural, t, T } from "../i18n";
import { update, type MediaTab } from "../store";
import type { Part, Sentence, Target } from "./model";

export interface Gestures {
  title?: string;
  onClick?: (e: MouseEvent) => void;
  onContextMenu?: (e: MouseEvent) => void;
}

const TAB: Record<MediaTab, string> = { all: "All", people: "People", events: "Events", sources: "Sources", nofile: "Without file" };

/** A click in the overview is a jump: it narrows and opens the view the element belongs to. */
export function leap(to: Target): Gestures {
  const opens = (view: keyof typeof VIEW_NAME, what?: string) => tip(what ?? "", t("Click for more details in {view}", { view: t(VIEW_NAME[view]) }));
  if ("view" in to) {
    if (to.sel && Object.keys(to.sel).length) return jump(to.view, to.sel);
    return { title: opens(to.view), onClick: () => go(to.view) };
  }
  if ("place" in to) return { title: t("Details of {name}", { name: data().PLACES[to.place]?.name ?? "?" }), onClick: () => openPlace(to.place) };
  if ("person" in to) return { title: t("Details of {name}", { name: nm(data().PI[to.person]) }), ...person(to.person) };
  if ("graph" in to) return { title: opens("graph", nm(data().PI[to.graph])), onClick: () => showAncestors(to.graph) };
  if ("media" in to)
    return {
      title: opens("media", t(TAB[to.media])),
      onClick: () => {
        update({ mediaTab: to.media, mediaKind: "all", mediaYears: null });
        go("media");
      },
    };
  if ("viewer" in to) return { title: t("Show large"), onClick: () => update({ viewer: to.viewer }) };
  if ("review" in to)
    return {
      title: opens("review", `${t(to.review)}: ${t(REVIEW_HELP[to.review] ?? "")}`),
      onClick: () => {
        update({ reviewKind: to.review });
        go("review");
        // The findings are not the first card of the view: bring them into sight once drawn
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const el = document.getElementById("review-found");
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
          el?.classList.add("flash");
          setTimeout(() => el?.classList.remove("flash"), 1200);
        }));
      },
    };
  if ("compare" in to)
    return {
      title: opens("compare"),
      onClick: () => {
        update({ cmpB: to.compare[1] });
        setSel(to.compare[0], "compare");
      },
    };
  if ("window" in to) return { title: t("Click: change the time window"), onClick: () => update({ dialog: "window" }) };
  return { title: t("Shows the import report"), onClick: () => update({ view: "dash", overviewLayout: "profile", overviewAnchor: "file" }) };
}

const part = (p: Part | string | number): Part => (typeof p === "object" ? p : { v: p });

/** A value as the language writes it: a count with its noun, an average with its decimals. */
export function partText(p: Part | string | number): string {
  const { v, noun, digits, sel, person: who } = part(p);
  if (sel) return selText(sel);
  if (who) return nm(data().PI[who]);
  if (typeof v === "string") return v;
  if (noun) return plural(v, noun[0], noun[1]);
  return digits != null ? one(v) : fmt(v);
}

export function sayText(s: Sentence): string {
  return t(s.key, Object.fromEntries(Object.entries(s.values ?? {}).map(([k, v]) => [k, partText(v)])));
}

/** A sentence with its values set off; a value with a target is an entry like a figure of the picture. */
export function Say({ s }: { s: Sentence }): ReactNode {
  const parts: Record<string, ReactNode> = {};
  Object.entries(s.values ?? {}).forEach(([k, v]) => {
    const { to, tip } = part(v);
    const g = to ? leap(to) : null;
    parts[k] = g ? (
      <b className="go" {...g} title={tip ? tipWith(tip, g.title) : g.title}>
        {partText(v)}
      </b>
    ) : (
      <b title={tip}>{partText(v)}</b>
    );
  });
  return <T text={s.key} {...parts} />;
}

/** Several sentences, one after the other. */
export function Says({ list }: { list: Sentence[] }): ReactNode {
  return createElement(Fragment, null, ...list.flatMap((s, i) => [i ? " " : null, <Say key={i} s={s} />]));
}
