// Short guided introduction to FamilyDeck: vision, core controls, map, tree, review/consolidate and limits.

import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Compass, Filter, FlaskConical, GitFork, MapPin, ShieldCheck, UserCheck, Wrench, X } from "lucide-react";
import { go, openDemo } from "../../actions";
import { setSetting } from "../../backend";
import { data } from "../../data";
import { t } from "../../i18n";
import { update, useApp, type View } from "../../store";
import { treeTooLarge } from "../../tree/model";
import { Dlg } from "../Dlg";

interface Step {
  id: string;
  icon: typeof Compass;
  label: string;
  title: string;
  body: string[];
  tip?: string;
  view?: View;
}

const STEPS: Step[] = [
  {
    id: "vision",
    icon: Compass,
    label: "Idea",
    title: "An analytical viewer, not a tree editor",
    body: [
      "FamilyDeck reads your GEDCOM file and shows who lived when and where: overview, over time, statistics, map, tree and graph.",
      "Your original GEDCOM file is never changed. Everything stays locally on your computer, without an account or cloud.",
    ],
    tip: "Good to know: You can try everything first with the built-in demo family before opening your own file.",
    view: "dash",
  },
  {
    id: "filter",
    icon: Filter,
    label: "Filter",
    title: "Every number is a filter",
    body: [
      "Click a bar, a region, a place or a figure anywhere in FamilyDeck: it narrows the selection across all views at once.",
      "The bar at the top always shows what is filtered and how many people match. Press Ctrl+Z to take back the last step, or reset to see everyone again.",
    ],
    tip: "Shift+click narrows the selection and jumps straight to the list of matching people.",
  },
  {
    id: "focus",
    icon: UserCheck,
    label: "Focus & details",
    title: "Reference person and detail sidebar",
    body: [
      "In the top right sits the reference person (“Me”). Ancestors, descendants, relationship labels, the graph and the tree are read from this person — click to switch it any time.",
      "Clicking a person, a place or a medium opens the right sidebar with events, sources and direct jumps to other views.",
    ],
  },
  {
    id: "map",
    icon: MapPin,
    label: "Map & places",
    title: "Places are matched by their written names",
    body: [
      "FamilyDeck places events on the map by looking up the place names written in your file — using built-in gazetteers and optionally the Mini-GOV.",
      "How well this works depends strongly on the region and on how detailed the place names in your file are. Ambiguous or unknown places are marked instead of silently guessed.",
    ],
    tip: "Without the Mini-GOV, Central Europe is covered best; installing the Mini-GOV adds many more regions worldwide.",
    view: "map",
  },
  {
    id: "tree",
    icon: GitFork,
    label: "Tree",
    title: "Separate family trees, filtering and colouring",
    body: [
      "The tree canvas lays out your whole file as separate, self-contained family trees (shaded areas) that you can zoom smoothly from overview down to single names.",
      "In the top bar, “Filtering” (K) opens the filter panel on the left to narrow down by criteria, “Colouring” (E) opens the panel on the right to colour people by properties (such as age, origin or findings), and the search box jumps straight to a person.",
    ],
    view: "tree",
  },
  {
    id: "review",
    icon: Wrench,
    label: "Review & clean up",
    title: "Review and Consolidate — honest status",
    body: [
      "Review highlights possible errors and open places; Consolidate helps unify spellings and dates. Both areas are still under development and not finished yet.",
      "Important: FamilyDeck cannot edit data directly in other genealogy programs or online services (such as Ancestry or MyHeritage). Your original file stays untouched; corrections can only be exported as a new GEDCOM copy or as a work list to apply by hand.",
    ],
    view: "review",
  },
  {
    id: "limits",
    icon: ShieldCheck,
    label: "Limits",
    title: "What FamilyDeck deliberately does not do",
    body: [
      "FamilyDeck does not replace your main genealogy program for adding new people or editing family structures. Re-importing an updated version of the same GEDCOM file is still in progress.",
      "Privacy stays local: an AI assistant is completely optional and stays invisible unless you set it up and explicitly grant access per project.",
    ],
  },
];

export function TourDlg() {
  const s = useApp();
  const [idx, setIdx] = useState(() => Math.max(0, Math.min(STEPS.length - 1, s.tourStep ?? 0)));
  const step = STEPS[idx];
  const Icon = step.icon;
  const first = idx === 0;
  const last = idx === STEPS.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && idx < STEPS.length - 1) setIdx((i) => i + 1);
      if (e.key === "ArrowLeft" && idx > 0) setIdx((i) => i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx]);

  const jumpView = (v: View) => {
    update({ dialog: null });
    go(v);
  };

  return (
    <Dlg
      title={t("Quick tour")}
      wide
      foot={
        <>
          <span className="unc" style={{ marginRight: "auto", fontSize: 12 }}>
            {t("Step {n} of {of}", { n: idx + 1, of: STEPS.length })}
          </span>
          {!s.project && !s.demo && (
            <button
              className="btn"
              onClick={() => {
                update({ dialog: null });
                void openDemo();
              }}
            >
              <FlaskConical size={14} />
              {t("Try demo project")}
            </button>
          )}
          {s.people && step.view && (
            <button className="btn" onClick={() => jumpView(step.view!)}>
              {t("Show this view")}
            </button>
          )}
          <button className="btn" disabled={first} onClick={() => setIdx((i) => i - 1)}>
            <ChevronLeft size={14} />
            {t("Back")}
          </button>
          {last ? (
            <button className="btn pri" autoFocus onClick={() => update({ dialog: null })}>
              {t("Done")}
            </button>
          ) : (
            <button className="btn pri" autoFocus onClick={() => setIdx((i) => i + 1)}>
              {t("Next")}
              <ChevronRight size={14} />
            </button>
          )}
        </>
      }
    >
      <div className="tour-nav" role="tablist" aria-label={t("Quick tour")}>
        {STEPS.map((st, i) => (
          <button
            key={st.id}
            role="tab"
            aria-selected={i === idx}
            className={i === idx ? "on" : ""}
            onClick={() => setIdx(i)}
          >
            <span className="n">{i + 1}</span>
            {t(st.label)}
          </button>
        ))}
      </div>

      <div className="tour-body">
        <div className="tour-head">
          <span className="tour-ico">
            <Icon size={20} />
          </span>
          <h3>{t(step.title)}</h3>
        </div>
        {step.body.map((p, i) => (
          <p key={i}>{t(p)}</p>
        ))}
        {step.tip && <p className="tour-tip">{t(step.tip)}</p>}
      </div>
    </Dlg>
  );
}

/** Small trigger icon reused in the app menu and on the start page. */
export const TourIcon = BookOpen;

type IntroView = "map" | "tree" | "review";

const VIEW_INTRO: Record<IntroView, { step: number; heading: string }> = {
  map: { step: 3, heading: "First time on the map" },
  tree: { step: 4, heading: "First time in the tree" },
  review: { step: 5, heading: "First time in Review" },
};

/** Small first-visit card shown once when opening Map, Tree or Review for the first time. */
export function ViewIntro() {
  const s = useApp();
  const v = s.view;
  const cfg = v === "map" || v === "tree" || v === "review" ? VIEW_INTRO[v] : null;
  const blocked = !s.project || !s.people || !s.showHints || !!s.dialog || !!s.ask || !!s.loading || (v === "tree" && treeTooLarge(data()));
  const show = !!cfg && !blocked && !s.seenViews.includes(v);

  const dismiss = () => {
    if (!cfg) return;
    const next = Array.from(new Set([...s.seenViews, v]));
    update({ seenViews: next });
    void setSetting("seenViews", next);
  };

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, v, s.seenViews]);

  if (!show || !cfg) return null;
  const step = STEPS[cfg.step];
  const Icon = step.icon;

  // In the middle of the window, so that it is seen; only its buttons and Escape take it away
  return (
    <div className="veil intro">
      <aside className="vintro" role="region" aria-label={t(cfg.heading)}>
        <div className="vintro-h">
          <span className="tour-ico">
            <Icon size={17} />
          </span>
          <b>{t(cfg.heading)}</b>
          <button className="ib" onClick={dismiss} title={t("Close")} aria-label={t("Close")}>
            <X size={15} />
          </button>
        </div>
        <div className="vintro-b">
          {step.body.map((p, i) => (
            <p key={i}>{t(p)}</p>
          ))}
          {step.tip && <p className="tour-tip">{t(step.tip)}</p>}
        </div>
        <div className="vintro-f">
          <button
            className="lnk"
            onClick={() => {
              dismiss();
              update({ tourStep: cfg.step, dialog: "tour" });
            }}
          >
            {t("Open full tour")}
          </button>
          <button className="btn pri" autoFocus onClick={dismiss}>
            {t("Got it")}
          </button>
        </div>
      </aside>
    </div>
  );
}
