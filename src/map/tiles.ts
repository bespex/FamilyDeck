// The layer of a tile service under the map's own canvas (docs/karte.md, docs/online-dienste.md):
// OpenFreeMap, drawn by MapLibre. Off until the user switches it on, because then the parts of the
// map looked at are asked from that service. MapLibre is large and loaded only then. It takes no
// input of its own: the canvas above stays the one map, this layer follows its camera.
import { latOf, lonOf, type Cam } from "./project";

export interface Tiles {
  /** Bring the layer to where the canvas looks. */
  sync(cam: Cam): void;
  /** Colour the layer anew: another theme, or the map stepping forward or back. */
  paint(colors: TileColors): void;
  remove(): void;
}
/** The colours the layer takes from the theme, as CSS colours. The styles of the service are
 *  made for a map alone and too faint under circles; with the theme's roles the ground reads like
 *  the rest of the window. */
export interface TileColors {
  land: string;
  water: string;
  river: string;
  green: string;
  built: string;
  road: string;
  roadMajor: string;
  casing: string;
  rail: string;
  border: string;
  name: string;
  nameStrong: string;
  nameFaint: string;
  nameWater: string;
  halo: string;
}
export const TILES_CREDIT =
  "OpenFreeMap · © OpenMapTiles · Data from OpenStreetMap";
const STYLE = "https://tiles.openfreemap.org/styles/";

/** Resolves once the first picture stands, so that the own outlines can stay until then. */
export async function openTiles(
  container: HTMLElement,
  dark: boolean,
  cam: Cam,
  C: TileColors,
): Promise<Tiles> {
  const [gl, worker] = await Promise.all([
    import("maplibre-gl"),
    import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"),
    import("maplibre-gl/dist/maplibre-gl.css"),
  ]);
  gl.setWorkerUrl(worker.default);
  // MapLibre's world is 512 pixels wide at zoom 0, the canvas's `s` pixels
  const at = (c: Cam) => ({
    center: [lonOf(c.cx), latOf(c.cy)] as [number, number],
    zoom: Math.log2(c.s / 512),
  });
  const map = new gl.Map({
    container,
    style: STYLE + (dark ? "dark" : "positron"),
    ...at(cam),
    minZoom: -2,
    interactive: false,
    attributionControl: false,
    fadeDuration: 0,
  });
  await new Promise<void>((done, fail) => {
    map.once("load", () => done());
    map.once("error", (e) => fail(e.error ?? new Error("map tiles")));
  });
  // Every layer by what it shows (its layer of the data and its name), not by a list of names:
  // the same rules hold for the dark and the light style
  const paint = (C: TileColors) => {
    for (const l of map.getStyle().layers) {
      const src = "source-layer" in l ? (l["source-layer"] ?? "") : "",
        id = l.id;
      const set = (k: string, v: unknown) => {
        try {
          map.setPaintProperty(
            id,
            k as Parameters<typeof map.setPaintProperty>[1],
            v as never,
          );
        } catch {
          // A layer that does not take the property keeps its own colour
        }
      };
      if (l.type === "background") set("background-color", C.land);
      else if (l.type === "fill") {
        if (src === "water") set("fill-color", C.water);
        else if (src === "landcover" || /park/.test(id))
          set("fill-color", /ice|glacier/.test(id) ? C.land : C.green);
        else if (src === "building")
          (set("fill-color", C.built), set("fill-outline-color", C.casing));
        else if (src === "landuse") set("fill-color", C.built);
        else set("fill-color", C.land);
      } else if (l.type === "line") {
        if (src === "waterway") set("line-color", C.river);
        else if (src === "boundary") set("line-color", C.border);
        else if (/rail/.test(id))
          set("line-color", /dash/.test(id) ? C.land : C.rail);
        else if (/casing/.test(id)) set("line-color", C.casing);
        else if (/motorway|major|trunk|primary/.test(id))
          set("line-color", C.roadMajor);
        else set("line-color", C.road);
      } else if (l.type === "symbol") {
        set(
          "text-color",
          src === "water_name"
            ? C.nameWater
            : src === "transportation_name"
              ? C.nameFaint
              : /city|country|state/.test(id)
                ? C.nameStrong
                : C.name,
        );
        set("text-halo-color", C.halo);
        set("text-halo-width", 1.4);
      }
    }
  };
  paint(C);
  // The canvas draws circles and arrows in the frame the camera moved; MapLibre would draw the tiles
  // in its own next frame, so they swam one frame behind. Drawn at once, both move together.
  const sync = (c: Cam) => {
    map.jumpTo(at(c));
    map.redraw();
  };
  return { sync, paint, remove: () => map.remove() };
}
