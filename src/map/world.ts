// The outlines of the world (Natural Earth, bundled), fetched once and shared by every map.
import type { World } from "./render";

let world: Promise<World> | null = null;
export const loadWorld = () => (world ??= fetch(new URL("./world.json", import.meta.url)).then((r) => r.json() as Promise<World>));
