import proj4 from "proj4";
import { fetchTerrain } from "./terrain";
import type { AreaGeom, BuildingGeom, PointGeom, SceneGeometry, Vec2, WayGeom } from "../src/game/geometry-types";

export type { SceneGeometry };

const UTM31 = "+proj=utm +zone=31 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs";
const UA = { "User-Agent": "ciutat-compartida/1.0" };
const FLOOR_M = 3.1;
const BASE_M = 0.6;
const DEFAULT_FLOORS = 4; // used when Catastro has no floor count for a part

export const toUtm = (lat: number, lng: number): Vec2 => proj4("EPSG:4326", UTM31, [lng, lat]) as Vec2;

export function makeLocal(lat: number, lng: number) {
  const [e0, n0] = toUtm(lat, lng);
  return {
    fromUtm: (e: number, n: number): Vec2 => [e - e0, -(n - n0)],
    fromLatLng: (la: number, ln: number): Vec2 => {
      const [e, n] = toUtm(la, ln);
      return [e - e0, -(n - n0)];
    },
    bboxUtm: (r: number) => [e0 - r, n0 - r, e0 + r, n0 + r] as const,
  };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function signedArea(p: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function centroid(p: Vec2[]): Vec2 {
  return [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length];
}

export function simplify(pts: Vec2[], closed: boolean): Vec2[] {
  let out: Vec2[] = [];
  for (const p of pts) {
    const q: Vec2 = [r1(p[0]), r1(p[1])];
    const last = out[out.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= 0.4) out.push(q);
  }
  if (closed) {
    while (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.4) out.pop();
  }
  const keep = (a: Vec2, b: Vec2, c: Vec2) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 0.05;
  out = out.filter((p, i) => {
    if (!closed && (i === 0 || i === out.length - 1)) return true;
    return keep(out[(i - 1 + out.length) % out.length], p, out[(i + 1) % out.length]);
  });
  return out;
}

// Counter-clockwise means positive shoelace area on (x, z) as plotted with x right and z down the page, matching the flip from northing.
function orient(ring: Vec2[], ccw: boolean): Vec2[] {
  return (signedArea(ring) > 0) === ccw ? ring : [...ring].reverse();
}

function polygon(outer: Vec2[], holes: Vec2[][]) {
  const o = simplify(outer, true);
  if (o.length < 3 || Math.abs(signedArea(o)) < 1e-6) return null;
  return {
    outer: orient(o, true),
    holes: holes.map((h) => simplify(h, true)).filter((h) => h.length >= 3).map((h) => orient(h, false)),
  };
}

const num = (s: string) => s.trim().split(/\s+/).map(Number);
const toPairs = (n: number[], f: (e: number, nn: number) => Vec2) => {
  const out: Vec2[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push(f(n[i], n[i + 1]));
  return out;
};

export interface GmlPart { id: string; floors: number | null; outer: Vec2[]; holes: Vec2[][]; }

export function parseBuildingGml(gml: string, fromUtm: (e: number, n: number) => Vec2): GmlPart[] {
  const parts: GmlPart[] = [];
  const re = /<bu-ext2d:BuildingPart gml:id="([^"]+)">([\s\S]*?)<\/bu-ext2d:BuildingPart>/g;
  for (let m; (m = re.exec(gml)); ) {
    const body = m[2];
    const fl = /<bu-ext2d:numberOfFloorsAboveGround[^>]*>\s*(\d+)\s*</.exec(body);
    const ext = /<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]+)</.exec(body);
    if (!ext) continue;
    const holes = [...body.matchAll(/<gml:interior>[\s\S]*?<gml:posList[^>]*>([^<]+)</g)].map((h) => toPairs(num(h[1]), fromUtm));
    parts.push({ id: m[1].replace(/^ES\.SDGC\.BU\./, ""), floors: fl ? Number(fl[1]) : null, outer: toPairs(num(ext[1]), fromUtm), holes });
  }
  return parts;
}

async function fetchRetry(fn: () => Promise<Response>, tries: number): Promise<Response> {
  let err: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fn();
      if (r.ok) return r;
      err = new Error(`HTTP ${r.status}`);
    } catch (e) {
      err = e;
    }
  }
  throw err;
}

async function fetchBuildings(bbox: readonly number[], fromUtm: (e: number, n: number) => Vec2, radiusM: number): Promise<BuildingGeom[]> {
  const url = `https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2.0.0&request=GetFeature&typeNames=BU.BUILDINGPART&srsName=EPSG::25831&bbox=${bbox.join(",")}`;
  const res = await fetchRetry(() => fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) }), 2);
  const gml = new TextDecoder("iso-8859-1").decode(await res.arrayBuffer());
  const out: BuildingGeom[] = [];
  for (const p of parseBuildingGml(gml, fromUtm)) {
    if (p.floors === 0 || Math.abs(signedArea(p.outer)) < 4) continue;
    const c = centroid(p.outer);
    if (Math.hypot(c[0], c[1]) > radiusM) continue;
    const poly = polygon(p.outer, p.holes);
    if (!poly) continue;
    out.push({ id: p.id, ...poly, floors: p.floors, heightM: r1((p.floors ?? DEFAULT_FLOORS) * FLOOR_M + BASE_M) });
  }
  return out;
}

interface OsmEl { type: string; id: number; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[]; lat?: number; lon?: number; members?: { role: string; geometry?: { lat: number; lon: number }[] }[]; }

const WIDTH: Record<string, number> = {
  pedestrian: 5, footway: 3, path: 2.5, cycleway: 3, steps: 2.5, living_street: 6, service: 5, residential: 8, unclassified: 8,
  tertiary: 10, secondary: 13, primary: 16, trunk: 16, motorway: 16,
};

const AREA_KIND = (t: Record<string, string>): AreaGeom["kind"] | null => {
  if (t.natural === "water" || t.waterway === "riverbank" || t.waterway === "river") return "water";
  if (t.leisure === "playground") return "playground";
  if (t.leisure === "park" || t.leisure === "garden") return "park";
  if (t.landuse === "grass") return "grass";
  if (t.place === "square") return "square";
  if (t.highway === "pedestrian" || t["area:highway"] === "pedestrian") return "pedestrian";
  if (t["area:highway"] || t.highway) return "pedestrian";
  return null;
};

const POINT_KIND = (t: Record<string, string>): PointGeom["kind"] | null =>
  t.natural === "tree" ? "tree" : t.amenity === "bench" ? "bench" : t.amenity === "fountain" ? "fountain" : t.amenity === "waste_basket" ? "bin" : null;

export function osmQuery(lat: number, lng: number, r: number): string {
  const a = `(around:${r + 20},${lat},${lng})`;
  return `[out:json][timeout:50];(way["highway"]${a};way["area:highway"]${a};way["place"="square"]${a};way["leisure"~"^(park|garden|playground)$"]${a};way["landuse"="grass"]${a};way["natural"~"^(water|tree_row)$"]${a};way["waterway"~"^(river|riverbank)$"]${a};relation["leisure"~"^(park|garden|playground)$"]${a};relation["natural"="water"]${a};relation["place"="square"]${a};node["natural"="tree"]${a};node["amenity"~"^(bench|fountain|waste_basket)$"]${a};);out geom;`;
}

export function convertOsm(
  elements: OsmEl[],
  fromLatLng: (la: number, ln: number) => Vec2,
  radiusM: number,
): { ways: WayGeom[]; areas: AreaGeom[]; points: PointGeom[] } {
  const ways: WayGeom[] = [], areas: AreaGeom[] = [], points: PointGeom[] = [];
  const near = (pts: Vec2[]) => pts.some((p) => Math.hypot(p[0], p[1]) <= radiusM + 20);
  const ll = (g: { lat: number; lon: number }[]) => g.map((p) => fromLatLng(p.lat, p.lon));
  for (const e of elements) {
    const t = e.tags ?? {};
    const id = `${e.type[0]}${e.id}`;
    if (e.type === "node" && e.lat != null && e.lon != null) {
      const kind = POINT_KIND(t);
      const p = fromLatLng(e.lat, e.lon);
      if (kind && Math.hypot(p[0], p[1]) <= radiusM) points.push({ id, kind, p: [r1(p[0]), r1(p[1])] });
      continue;
    }
    if (e.type === "relation") {
      const kind = AREA_KIND(t);
      const outers = (e.members ?? []).filter((m) => m.role === "outer" && m.geometry);
      const inners = (e.members ?? []).filter((m) => m.role === "inner" && m.geometry).map((m) => ll(m.geometry!));
      if (!kind) continue;
      outers.forEach((m, i) => {
        const o = ll(m.geometry!);
        const poly = near(o) && o.length >= 4 ? polygon(o, i === 0 ? inners : []) : null;
        if (poly) areas.push({ id: `${id}.${i}`, kind, ...(t.name && { name: t.name }), ...poly });
      });
      continue;
    }
    if (!e.geometry) continue;
    const pts = ll(e.geometry);
    if (!near(pts)) continue;
    if (t.natural === "tree_row") {
      pts.forEach((p, i) => points.push({ id: `${id}.${i}`, kind: "tree", p: [r1(p[0]), r1(p[1])] }));
      continue;
    }
    const closed = pts.length >= 4 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
    const kind = AREA_KIND(t);
    const isArea = closed && kind && (t.highway ? t.area === "yes" || t["area:highway"] || kind !== "pedestrian" : true);
    if (isArea && kind) {
      const poly = polygon(pts, []);
      if (poly) areas.push({ id, kind, ...(t.name && { name: t.name }), ...poly });
    } else if (t.highway && !t.area) {
      const line = simplify(pts, false);
      if (line.length < 2) continue;
      const width = t.width && Number.isFinite(parseFloat(t.width)) ? parseFloat(t.width) : WIDTH[t.highway] ?? 5;
      ways.push({ id, kind: t.highway, ...(t.name && { name: t.name }), widthM: width, points: line });
    }
  }
  return { ways, areas, points };
}

async function fetchOsm(lat: number, lng: number, r: number): Promise<OsmEl[] | null> {
  const body = new URLSearchParams({ data: osmQuery(lat, lng, r) });
  try {
    const res = await fetchRetry(
      () => fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: UA, body, signal: AbortSignal.timeout(60000) }),
      2,
    );
    return ((await res.json()) as { elements: OsmEl[] }).elements;
  } catch (e) {
    console.warn("overpass failed, continuing with buildings only:", (e as Error).message);
    return null;
  }
}

export async function buildArea(opts: { lat: number; lng: number; radiusM: number }): Promise<SceneGeometry> {
  const { lat, lng, radiusM } = opts;
  const loc = makeLocal(lat, lng);
  const [buildings, osm, terrain] = await Promise.all([
    fetchBuildings(loc.bboxUtm(radiusM + 20), loc.fromUtm, radiusM),
    fetchOsm(lat, lng, radiusM),
    fetchTerrain(loc.bboxUtm(radiusM + 10), loc.fromUtm, UA),
  ]);
  const { ways, areas, points } = osm ? convertOsm(osm, loc.fromLatLng, radiusM) : { ways: [], areas: [], points: [] };
  return {
    center: { lat, lng },
    radiusM,
    buildings,
    ways,
    areas,
    points,
    ...(terrain && { terrain }),
    attribution: ["Dirección General del Catastro", "© OpenStreetMap contributors (ODbL)", ...(terrain ? ["Institut Cartogràfic i Geològic de Catalunya (ICGC)"] : [])],
  };
}
