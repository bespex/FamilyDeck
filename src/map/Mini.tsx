// The map of the overview: the same drawing as the view "Map & time" (own outlines, nothing leaves the
// computer), but still: fitted to where the filtered people lived, no panning, a click opens the map.
import { useEffect, useRef } from "react";
import { mix, useRoles } from "../canvas/color";
import type { MapData } from "./model";
import { frame } from "./model";
import { MapRenderer } from "./render";
import { loadWorld } from "./world";

/** `mark`: one way to draw out, e.g. the migration a sentence names, from region to region. The
 *  bows of all moves stay away here: in a small map they cover everything and say nothing. */
/** `frameOf`: the places the frame is fitted to, when it must stay while `md` changes (a map played
 *  through the decades); by default those of `md`. */
/** `maxN`: the events a circle of full size stands for, so that circles compare across the decades. */
export function MiniMap({ md, mark, frameOf, maxN, onOpen, title }: { md: MapData; mark?: { x: number; y: number; label: string }[] | null; frameOf?: MapData; maxN?: number; onOpen: () => void; title: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const R = useRef<MapRenderer | null>(null);
  const roles = useRoles();
  // Fitted again whenever the size or the places change: the tile has no camera of its own. The
  // current data through a ref, as the observer of the size keeps the function of the first drawing
  const now = useRef({ md: frameOf ?? md, mark });
  now.current = { md: frameOf ?? md, mark };
  const fit = () => {
    const r = R.current, { md, mark } = now.current;
    // A small map shows the core: many small places far off together must not widen it, so a tenth
    // of the events at each side stays outside; the way it marks always lies within
    const box = frame(md.spots, 0.1);
    if (!r || !box || r.view.w < 10) return;
    const xs = [box[0], box[2], ...(mark ?? []).map((p) => p.x)], ys = [box[1], box[3], ...(mark ?? []).map((p) => p.y)];
    r.jump(r.view.fit(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 0, 28));
  };
  useEffect(() => {
    const r = new MapRenderer(cv.current!);
    R.current = r;
    // A small map names only the place under the pointer, of which there is none here
    r.names = false;
    r.showArcs = false;
    void loadWorld().then((w) => R.current === r && r.setWorld(w));
    const ro = new ResizeObserver(() => (r.resize(), fit()));
    ro.observe(cv.current!);
    return () => {
      ro.disconnect();
      r.destroy();
      R.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const r = R.current!;
    r.colors = { bg: roles.bg, sea: mix(roles.bg, roles.info, 0.1), land: mix(roles.bg, roles.ink3, 0.09), shore: mix(roles.bg, roles.ink3, 0.38), water: mix(roles.bg, roles.info, 0.55), ink: roles.ink, ink2: roles.ink2, accent: roles.accent, move: roles.series[1] };
    r.requestRender();
  }, [roles]);
  useEffect(() => {
    const r = R.current!;
    r.setData(md.spots, md.arcs);
    if (maxN) r.max = maxN;
    r.path = mark ?? null;
    r.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [md, mark, maxN]);
  // The frame follows the places it is fitted to, not each change of the data drawn
  useEffect(fit, [frameOf ?? md, mark]);
  return <canvas ref={cv} className="minimap go" onClick={onOpen} title={title} />;
}
