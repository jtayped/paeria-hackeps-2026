import type { Vec2 } from "@/game/geometry-types";
import type { LotShape } from "./boters-lot";
import type { WallStation, WallTop } from "./retaining-wall";
import type { BankLayout } from "./segre-bank";

interface Common {
  /** Shown when the landmark is picked in the dev view. */
  name: string;
  /** Local metres (x east, z south): the middle of the church's front, the centre of everything else. */
  at: Vec2;
  /** Building ids (Catastro parts or OSM ways) the landmark draws itself, so their generic extrusion is left out. */
  replaces?: string[];
}

export type LandmarkDef =
  /** `yaw` turns the church about y (three.js convention): the nave runs from the front towards (cos yaw, -sin yaw). */
  | (Common & { kind: "church"; yaw: number; length: number; width: number })
  | (Common & { kind: "lamp-tower" })
  /**
   * Round stepped mound ("el flan"): `steps` brick steps up to a platform, two handrails down the side facing world
   * yaw `stair`, and a deck with glass parapets running `deck` metres from the middle towards (cos yaw, -sin yaw).
   */
  | (Common & { kind: "flan"; yaw: number; radius: number; steps: number; stair: number; deck: number })
  /** Glass lift shaft up to a steel footbridge `upper` metres over its base, which runs `bridge` metres from the shaft's middle towards (cos yaw, -sin yaw). */
  | (Common & { kind: "lift"; yaw: number; upper: number; bridge: number })
  /** An open escalator from `at` up the slope to `to`; `rise` is filled in from the ground at both ends when the place is laid out. */
  | (Common & { kind: "escalator"; to: Vec2; rise?: number })
  /** A raised steel footbridge `height` metres over the lowest ground: stone stairs from `path[0]` up to `path[1]`, the deck to `path[2]`, stairs down to `path[3]`. */
  | (Common & { kind: "walkway"; path: [Vec2, Vec2, Vec2, Vec2]; height: number })
  /** A ring of `piers` square stone piers with a parapet round a sunken glazed core. */
  | (Common & { kind: "rotunda"; radius: number; piers: number })
  /** A row of `count` white pagoda tents over café tables, along (cos yaw, -sin yaw). */
  | (Common & { kind: "tents"; yaw: number; count: number })
  /**
   * Iron balconies, or a glazed front over shopfronts, on the wall of building `on` from `at` for `length` metres
   * towards (cos yaw, -sin yaw), facing (sin yaw, cos yaw). `storeys` is filled in from the building when the place is laid out.
   */
  | (Common & { kind: "dressing"; yaw: number; length: number; on: string; style: "balconies" | "glazed"; storeys?: { count: number; height: number } })
  /** An oval dome `length` long and twice `radius` wide, its long axis along (cos yaw, -sin yaw). It sits on the highest roof under its rim. */
  | (Common & { kind: "dome"; yaw: number; radius: number; length: number })
  /** The Escola Politècnica Superior. `at` is the west corner of its north-west front, which runs towards (cos yaw, -sin yaw). */
  | (Common & { kind: "eps"; yaw: number })
  /** A round building with a roof sloping up towards (cos yaw, -sin yaw). */
  | (Common & { kind: "drum"; yaw: number; radius: number })
  /** The Campus de Cappont library: its main block with the louvred atrium and the roof lights, and its wing along the street. `at` is the middle of the roof lights; the block runs along (cos yaw, -sin yaw). */
  | (Common & { kind: "library"; yaw: number })
  /** A flight of steps `width` wide down a bank, running `length` towards (cos yaw, -sin yaw) from the middle of its top edge at `at`. */
  | (Common & { kind: "steps"; yaw: number; width: number; length: number })
  /** The Pelton wheel sculpture by the EPS entrance, at the foot of its post; its axle runs along (cos yaw, -sin yaw). */
  | (Common & { kind: "pelton"; yaw: number })
  /** A row of `count` benches or bike stands along (cos yaw, -sin yaw). */
  | (Common & { kind: "bench" | "bike-rack"; yaw: number; count: number })
  /**
   * The Seu Vella on its walled esplanade, past the island's rim, where the island grows a hill to carry it.
   * `at` is the middle of the cloister garth and the church runs from it towards (cos yaw, -sin yaw).
   * `floor` is the esplanade's height and `outline` the line of its retaining walls. The hill also reaches round
   * `flank`, the outer bastioned wall below the esplanade on the city side, and carries `trees`.
   */
  | (Common & { kind: "seu-vella"; yaw: number; floor: number; outline: Vec2[]; flank: Vec2[]; trees: Vec2[] })
  /**
   * A sheer retaining wall along `line`, standing where the terrain model has the scarp it holds up, crowned by a
   * fortress parapet or a street's balustrade. `stations` is filled in from the ground when the place is laid out.
   */
  | (Common & { kind: "retaining-wall"; line: Vec2[]; top: WallTop; stations?: WallStation[] })
  /**
   * A riverbank past the island's rim: the island grows round the water's `edge` to take in a strip of the river,
   * with reeds along the edge, `trees` on the bank and a bridge deck from `bridge[0]`, level with the street there,
   * towards `bridge[1]`, stopping at the island's edge. `laid` is filled in from the ground when the place is laid out.
   */
  | (Common & { kind: "riverbank"; edge: Vec2[]; trees: Vec2[]; bridge: [Vec2, Vec2]; laid?: BankLayout })
  /**
   * Bar fronts on the ground floor of building `on`, along its wall from `at` for `length` metres towards
   * (cos yaw, -sin yaw), facing (sin yaw, cos yaw): one glazed front with a sign per entry of `units`, and
   * residents' balconies on the floors above. `storeys` is filled in from the building when the place is laid out.
   */
  | (Common & { kind: "frontage"; yaw: number; length: number; on: string; units: BarKind[]; storeys?: { count: number; height: number } })
  /** A bar terrace: `cols` by `rows` tables with parasols under a string of lights, the columns along (cos yaw, -sin yaw). */
  | (Common & { kind: "terrace"; yaw: number; cols: number; rows: number })
  /** A one-storey glass bar pavilion with a planted roof, on the `outline` (frame metres round `at`). */
  | (Common & { kind: "pavilion"; yaw: number; outline: Vec2[] })
  /** A grass ramp spiralling up inside a corten wall in an S, its long axis along (cos yaw, -sin yaw). */
  | (Common & { kind: "spiral-mound"; yaw: number })
  /** A tall stone stele of stacked, offset blocks. */
  | (Common & { kind: "stele"; yaw: number; height: number })
  /** A vacant lot behind its walls; see `LotShape`. `laid` is filled in from the ground when the place is laid out. */
  | (Common & LotShape & { kind: "lot" });

/** What fills a ground-floor unit on a frontage. */
export type BarKind = "pub" | "gin" | "restaurant" | "disco";

export type LandmarkKind = LandmarkDef["kind"];

/**
 * Hand-modelled landmarks per place. Positions are in the baked scene's local metres: with the
 * place centre at (E0, N0) in EPSG:25831, a point at (E, N) is at x = E - E0, z = N0 - N.
 * Plaça de Sant Joan's centre is E 302320.7, N 4609861.7; the positions below were read off the
 * ICGC orthophoto and checked against the Catastro and OSM footprints in the scene.
 */
export const LANDMARKS: Record<string, LandmarkDef[]> = {
  "sant-joan": [
    {
      kind: "church",
      name: "església de sant joan",
      // OSM way 288152049: the front's middle and the nave's direction and length
      at: [20.5, -49.0],
      yaw: 0.936,
      length: 46.5,
      width: 21,
      replaces: ["2502308CG0120D_part1", "2502308CG0120D_part2"],
    },
    // Catastro maps the tower's round base as a one-storey building
    { kind: "lamp-tower", name: "fanal monumental", at: [-0.5, 38.6], replaces: ["2400101CG0029G_part1"] },
    // the flan's base circle, its deck and the lift were read off the orthophoto; the lift is OSM way 705933508 and its
    // footbridge OSM 705933509, which leads onto the footway up the hill where the ground is about 7.8 m over the lift's base
    { kind: "flan", name: "el flan", at: [-10.5, 9], yaw: 2.687, radius: 7.2, steps: 10, stair: -1.75, deck: 12 },
    { kind: "lift", name: "ascensor de la plaça", at: [-23, 2.9], yaw: 2.644, upper: 7.8, bridge: 14.4 },
    // OSM way 288017788, Passatge de Manuel Sebastián, in the alley between the Banco Vitalicio and the Consell Comarcal
    { kind: "escalator", name: "escales mecàniques", at: [-8.7, -19.1], to: [-25.4, -39.6] },
    // OSM way 385085061 over the car park entrance; Catastro maps the two covered pieces under its deck as one-storey buildings
    { kind: "walkway", name: "passarel·la de l'aparcament", at: [21.5, 0.3], path: [[34.9, -24.3], [27.3, -10.4], [15.6, 10.9], [5.8, 28.9]], height: 4.2, replaces: ["2400101CG0029G_part3", "2400102CG0029G_part1"] },
    { kind: "rotunda", name: "rotonda de pilars", at: [24, -27.5], radius: 5.5, piers: 18 },
    { kind: "tents", name: "carpes de lo marraco", at: [9, -36], yaw: -0.635, count: 3 },
    // the walls facing the square, from the Catastro outlines
    { kind: "dressing", name: "balcons de la casa groga", on: "2502306CG0120D_part1", at: [-1.3, -31.5], yaw: 1.066, length: 14.3, style: "balconies" },
    { kind: "dressing", name: "balcons de la casa rosa", on: "2502305CG0120D_part3", at: [5.6, -44], yaw: 1.068, length: 6.8, style: "balconies" },
    { kind: "dressing", name: "botigues i vidre de la cantonada", on: "2300601CG0120A_part11", at: [-30.4, 18], yaw: 1.029, length: 16, style: "glazed" },
    // Catastro maps the dome itself as a narrow nine-storey block rising out of the eight-storey building
    { kind: "dome", name: "cúpula del banco vitalicio", at: [-22.6, -15.4], yaw: 1.6, radius: 4.5, length: 16, replaces: ["2400201CG0120A_part8"] },
    {
      kind: "seu-vella",
      name: "seu vella",
      // OSM relation 4008211: the cloister garth's middle, and the church's axis from the cloister to the apses
      at: [-57.3, -195.2],
      yaw: 0.803,
      // ICGC terrain under the cloister and the church, which lie outside the baked terrain grid
      floor: 68.5,
      // a few metres clear of the church, the cloister and the bell tower, which stands at the walls' corner toward the city
      outline: [[-119.7, -202.6], [-68.3, -255.8], [-50, -263.2], [-32, -281.9], [-4.4, -281.7], [18.7, -259.5], [19.8, -234.7], [6, -217.5], [-12, -193.2], [-43.9, -157.2], [-57.2, -147.8], [-65, -149.8]],
      // OSM way 48495187, the fortress's outer wall from the Canyeret round the east side to the north
      flank: [[-111, -51.9], [-93.7, -70.8], [-66.5, -92.1], [-36.1, -129.5], [-26.6, -152.5], [-11.4, -171.8], [-0.6, -180.8], [41.7, -190.7], [59.7, -217.4], [53.7, -261.8], [18.6, -294.1]],
      // the pines on the terraces between the outer wall and the esplanade on the east side (orthophoto)
      trees: [[30, -205], [38, -222], [41, -240], [36, -258], [24, -273], [-22, -168], [-30, -152]],
    },
    // the 15 m wall under the Ronda de la Seu Vella that the Canyeret backs onto, along the scarp in the ICGC 5 m model
    { kind: "retaining-wall", name: "mur de la ronda sobre el canyeret", at: [-15.6, -102], top: "parapet", line: [[-68.1, -30], [-60.5, -38], [-55.5, -46], [-55.9, -62], [-50.8, -70], [-43.2, -78], [-33.2, -86], [-25.6, -94], [-15.6, -102], [-8, -110], [-0.9, -126], [4.2, -134], [11.7, -142], [24.3, -150], [46.9, -158], [54.4, -166], [59.5, -174], [64.5, -182]] },
    // the outer wall's sheer face: the terrain model holds it as a scarp up to 14 m high
    { kind: "retaining-wall", name: "muralla exterior de la seu vella", at: [-0.6, -180.8], top: "parapet", line: [[-66.5, -92.1], [-36.1, -129.5], [-26.6, -152.5], [-11.4, -171.8], [-0.6, -180.8], [41.7, -190.7], [59.7, -217.4], [53.7, -261.8], [18.6, -294.1]] },
    // Avinguda del Segre and Avinguda de Blondel end at a 6–8 m stone wall over the Parc Fluvial: its line is the scarp in the
    // ICGC 5 m model, either side of the Pont Vell's abutment; the water's edge is where the model turns flat (152 m above sea level)
    { kind: "retaining-wall", name: "mur de l'avinguda del segre", at: [103.5, 50.4], top: "balustrade", line: [[159.3, 28.2], [145.1, 33.3], [131, 38.4], [116.7, 43], [103.5, 50.4], [86, 61.5], [72.2, 73.6], [61.1, 83.8], [50.8, 94.6], [41.9, 106.8]] },
    { kind: "retaining-wall", name: "mur de blondel", at: [7.2, 156.3], top: "balustrade", line: [[22.7, 129.9], [15.7, 143.7], [7.2, 156.3], [-3.9, 166.5], [-13.5, 178], [-23.8, 188.9], [-33.4, 200.4]] },
    {
      kind: "riverbank",
      name: "parc fluvial del segre",
      at: [50.7, 148.1],
      edge: [[162.3, 60.1], [148.4, 65.7], [134.6, 71.7], [121.1, 78.1], [108.5, 86.9], [89.5, 102.3], [78.7, 112.8], [69.1, 124.4], [60.3, 136.6], [50.7, 148.1], [39.2, 158], [30, 169.8], [20.4, 181.4], [9.6, 191.9], [-1.5, 202.1], [-11.1, 213.6], [-20.7, 225.2]],
      // a row of poplars along the path halfway between the wall and the water
      trees: [[156.5, 46.7], [142.4, 52.1], [128.9, 58.5], [115.1, 64.5], [102.3, 72.7], [78.2, 92.3], [67.1, 102.5], [58.5, 114.9], [30, 149.7], [21.4, 162.2], [11.3, 173.3], [0.7, 184], [-10.2, 194.3], [-19.1, 206.5], [-29.1, 217.7]],
      // the Pont Vell, OSM way 41108829, from the street over the wall
      bridge: [[26.5, 115.2], [100, 168.6]],
    },
  ],
  // Campus de Cappont, centred on the square at E 302005.9, N 4608967.0
  "eps-cappont": [
    // Catastro parts: the four-storey wing, the five-storey corner tower and the hall on the square side
    { kind: "eps", name: "escola politècnica superior", at: [-60.7, -24.6], yaw: 0.808, replaces: ["2091701CG0029A_part24", "2091701CG0029A_part26", "2091701CG0029A_part28"] },
    // Catastro maps the library's round reading room as one storey; it stands about three
    { kind: "drum", name: "sala rodona de la biblioteca", at: [46, -51.5], yaw: 0.785, radius: 10.3, replaces: ["2091701CG0029A_part45", "2091701CG0029A_part47"] },
    // Catastro parts: the main block, the strips it counts lower where the atrium rises full height, and the wing along Jaume II
    {
      kind: "library",
      name: "biblioteca del campus",
      at: [59.4, -78.8],
      yaw: -0.697,
      replaces: ["2091701CG0029A_part33", "2091701CG0029A_part35", "2091701CG0029A_part42", "2091701CG0029A_part44", "2091701CG0029A_part46", "2091701CG0029A_part48", "2091701CG0029A_part49", "2091701CG0029A_part52"],
    },
    // the passages from Jaume II down to the campus, where the street's embankment is open between the buildings
    { kind: "steps", name: "escales entre la biblioteca i l'eps", at: [-17.25, -65.8], yaw: -0.752, width: 16, length: 17 },
    { kind: "steps", name: "escales entre l'eps i la fdet", at: [-66.45, -13.2], yaw: -0.752, width: 13, length: 17 },
    { kind: "steps", name: "escales al sud de la fdet", at: [-111.75, 35.4], yaw: -0.752, width: 14, length: 17 },
    { kind: "pelton", name: "turbina pelton", at: [-49.4, -40.8], yaw: -0.763 },
    // OSM node 11119094884
    { kind: "bike-rack", name: "aparcament de bicis de la biblioteca", at: [0, -108], yaw: 0.808, count: 8 },
    { kind: "bench", name: "bancs de pedra (nord)", at: [14, -14], yaw: 0.808, count: 2 },
    { kind: "bench", name: "bancs de pedra (sud)", at: [-8, 16], yaw: 0.2, count: 2 },
    { kind: "bench", name: "bancs de pedra (est)", at: [30, 6], yaw: -0.6, count: 1 },
  ],
  // Plaça de Ricard Vinyes, centred on the square at E 301627.3, N 4610205.3. Fronts run along the Catastro walls that
  // face the square and Avinguda de Balmes; the pavilion, its terrace, the S mound and the stele were read off the orthophoto.
  "ricard-vinyes": [
    { kind: "frontage", name: "bars del costat nord", on: "1604503CG0110F_part5", at: [-44.2, -37.1], yaw: 0.331, length: 35.7, units: ["restaurant", "gin", "pub", "disco", "gin", "restaurant"] },
    { kind: "frontage", name: "bars del costat oest (cantonada)", on: "1603301CG0110D_part3", at: [-31.4, -0.4], yaw: 1.902, length: 13.2, units: ["gin", "pub"] },
    { kind: "frontage", name: "pub de la plaça", on: "1603302CG0110D_part1", at: [-28.1, 9.3], yaw: 1.899, length: 10.2, units: ["pub", "gin"] },
    { kind: "frontage", name: "restaurants del costat oest", on: "1603303CG0110D_part2", at: [-23.5, 22.6], yaw: 1.904, length: 14.1, units: ["restaurant", "gin"] },
    { kind: "frontage", name: "bars del costat oest (sud)", on: "1603304CG0110D_part1", at: [-20.2, 32.3], yaw: 1.899, length: 10.2, units: ["pub", "restaurant"] },
    { kind: "frontage", name: "gintoneria de la cantonada", on: "1603304CG0110D_part2", at: [-17.9, 39], yaw: 1.901, length: 7.1, units: ["gin"] },
    { kind: "frontage", name: "bars del costat sud", on: "1703829CG0110D_part4", at: [11.3, 49.8], yaw: -2.801, length: 12, units: ["restaurant", "pub"] },
    { kind: "frontage", name: "bars del costat sud (est)", on: "1703831CG0110D_part3", at: [32.1, 42.5], yaw: -2.81, length: 9.8, units: ["gin", "pub"] },
    { kind: "frontage", name: "bars del costat sud (oest)", on: "1703828CG0110D_part2", at: [2, 56.5], yaw: -2.527, length: 11.3, units: ["restaurant", "gin"] },
    { kind: "frontage", name: "discoteca de balmes", on: "1803317CG0110D_part6", at: [47.5, -1], yaw: -1.238, length: 8.9, units: ["disco"] },
    { kind: "frontage", name: "bars de balmes", on: "1803316CG0110D_part2", at: [50.4, 7.4], yaw: -1.235, length: 7, units: ["restaurant"] },
    { kind: "frontage", name: "pub de balmes", on: "1803315CG0110D_part2", at: [52.7, 14], yaw: -1.254, length: 7.1, units: ["pub"] },
    { kind: "frontage", name: "restaurant de balmes", on: "1803314CG0110D_part2", at: [54.9, 20.7], yaw: -1.249, length: 7, units: ["restaurant"] },
    { kind: "frontage", name: "cafeteria de balmes", on: "1803313CG0110D_part1", at: [57.1, 27.3], yaw: -1.249, length: 7, units: ["gin"] },
    { kind: "terrace", name: "terrassa del costat nord (oest)", at: [-34.1, -35.3], yaw: 0.331, cols: 4, rows: 2 },
    { kind: "terrace", name: "terrassa del costat nord (est)", at: [-14.2, -42.2], yaw: 0.331, cols: 4, rows: 2 },
    { kind: "terrace", name: "terrassa del pub", at: [-21.1, 14.4], yaw: 1.904, cols: 3, rows: 2 },
    { kind: "terrace", name: "terrassa del costat oest", at: [-17.1, 26], yaw: 1.899, cols: 3, rows: 2 },
    { kind: "terrace", name: "terrassa del costat sud", at: [4.1, 47.6], yaw: -2.801, cols: 4, rows: 1 },
    { kind: "terrace", name: "terrassa del pavelló", at: [25.5, 28.8], yaw: 0, cols: 5, rows: 3 },
    { kind: "pavilion", name: "pavelló del bar", at: [18, 22], yaw: 0, outline: [[-14, -7], [-8, -8.5], [2, -14], [11, -12.5], [14.5, 1.5], [1, 3], [-0.5, 13], [-13, 13.5]] },
    { kind: "spiral-mound", name: "rampa en essa", at: [-14, -18], yaw: -1.16 },
    { kind: "stele", name: "estela de la rotonda", at: [27, -17], yaw: 0.4, height: 11 },
  ],
  // the vacant lot on the north side of Carrer de Boters, centred on the lot: its outline is the Catastro parcels
  // 1900916 to 1900923 (Boters 10-24, unbuilt), from the street's east end round to the west, north and east sides
  boters: [
    {
      kind: "lot",
      name: "solar del carrer de boters",
      at: [0, 1.4],
      street: -0.35,
      front: 9,
      outline: [[15.8, 14.9], [11.5, 12.6], [6.8, 10.5], [2.5, 8.5], [-2.1, 7], [-6.7, 5.7], [-11.3, 4.3], [-15.6, 3.1], [-20.4, 1.7], [-18.8, -4], [-17.1, -10.6], [-16.5, -12.7], [-12, -11.4], [-12.5, -9.3], [-8, -8], [-3.5, -6.8], [1.2, -5.4], [5.7, -4.1], [10.1, -2.9], [9.7, -1.1], [14.4, 0.3], [19, 1.6], [18.5, 3.7]],
      walls: [
        // parcel 1900901, the fenced garden on the Jaume I corner
        { a: [-20.4, 1.7], b: [-18.8, -4], look: "garden" },
        { a: [-18.8, -4], b: [-17.1, -10.6], look: "garden" },
        { a: [-17.1, -10.6], b: [-16.5, -12.7], look: "garden" },
        // parcels 1900902 and 1900907 are unbuilt too
        { a: [-16.5, -12.7], b: [-12, -11.4], look: "block" },
        { a: [-12, -11.4], b: [-12.5, -9.3], look: "render", on: "1900903CG0110B_part1" },
        { a: [-12.5, -9.3], b: [-8, -8], look: "render", on: "1900903CG0110B_part1" },
        { a: [-8, -8], b: [1.2, -5.4], look: "render", on: "1900904CG0110B_part1" },
        { a: [1.2, -5.4], b: [10.1, -2.9], look: "render", on: "1900905CG0110B_part3" },
        { a: [10.1, -2.9], b: [9.7, -1.1], look: "render", on: "1900906CG0110B_part3" },
        { a: [9.7, -1.1], b: [14.4, 0.3], look: "render", on: "1900906CG0110B_part3" },
        { a: [14.4, 0.3], b: [19, 1.6], look: "block" },
        { a: [19, 1.6], b: [15.8, 14.9], look: "cladding", on: "1900915CG0110B_part1" },
      ],
    },
  ],
};
