import { describe, expect, it } from "vitest";
import proj4 from "proj4";
import { convertOsm, makeLocal, parseBuildingGml, signedArea, simplify, toUtm } from "./geometry";

describe("coordinates", () => {
  const { fromLatLng, fromUtm } = makeLocal(41.61537, 0.62699);

  it("puts the centre at the origin", () => {
    const [x, z] = fromLatLng(41.61537, 0.62699);
    expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(Math.abs(z)).toBeLessThan(1e-6);
  });

  it("maps north to -z and east to +x, about 111 km per degree of latitude", () => {
    const [, zn] = fromLatLng(41.61537 + 0.001, 0.62699);
    expect(zn).toBeLessThan(-100);
    expect(zn).toBeGreaterThan(-120);
    const [xe] = fromLatLng(41.61537, 0.62699 + 0.001);
    expect(xe).toBeGreaterThan(70);
    expect(xe).toBeLessThan(90);
  });

  it("agrees between lat/lng and EPSG:25831 input", () => {
    const [e, n] = toUtm(41.6163, 0.6281);
    const [x, z] = fromUtm(e, n);
    const [x2, z2] = fromLatLng(41.6163, 0.6281);
    expect(x).toBeCloseTo(x2, 6);
    expect(z).toBeCloseTo(z2, 6);
    const [lng, lat] = proj4("+proj=utm +zone=31 +ellps=GRS80 +units=m +no_defs", "EPSG:4326", [e, n]);
    expect(lat).toBeCloseTo(41.6163, 6);
    expect(lng).toBeCloseTo(0.6281, 6);
  });
});

const gml = `<gml:featureMember>
<bu-ext2d:BuildingPart gml:id="ES.SDGC.BU.A1_part1">
<bu-ext2d:numberOfFloorsAboveGround>3</bu-ext2d:numberOfFloorsAboveGround>
<gml:exterior><gml:LinearRing><gml:posList srsDimension="2" count="5"> 100 200 110 200 110 210 100 210 100 200</gml:posList></gml:LinearRing></gml:exterior>
<gml:interior><gml:LinearRing><gml:posList srsDimension="2" count="5"> 103 203 107 203 107 207 103 207 103 203</gml:posList></gml:LinearRing></gml:interior>
</bu-ext2d:BuildingPart>
</gml:featureMember>
<gml:featureMember>
<bu-ext2d:BuildingPart gml:id="ES.SDGC.BU.A2_part1">
<bu-ext2d:numberOfFloorsAboveGround></bu-ext2d:numberOfFloorsAboveGround>
<gml:exterior><gml:LinearRing><gml:posList srsDimension="2" count="4"> 0 0 5 0 5 5 0 0</gml:posList></gml:LinearRing></gml:exterior>
</bu-ext2d:BuildingPart>
</gml:featureMember>`;

describe("GML parsing", () => {
  const parts = parseBuildingGml(gml, (e, n) => [e - 100, 200 - n]);

  it("reads ids, floors, outer ring and holes with easting first", () => {
    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatchObject({ id: "A1_part1", floors: 3 });
    expect(parts[0].outer[1]).toEqual([10, 0]);
    expect(parts[0].outer[2]).toEqual([10, -10]);
    expect(parts[0].holes).toHaveLength(1);
  });

  it("treats an empty floor count as unknown", () => {
    expect(parts[1].floors).toBeNull();
    expect(parts[1].holes).toEqual([]);
  });
});

describe("simplify", () => {
  it("drops close and collinear vertices", () => {
    const out = simplify([[0, 0], [0.1, 0], [5, 0], [10, 0], [10, 10], [0, 10]], true);
    expect(out).toEqual([[0, 0], [10, 0], [10, 10], [0, 10]]);
  });
});

describe("osm conversion", () => {
  const f = (la: number, ln: number): [number, number] => [ln, la];
  it("builds ways, oriented areas and points", () => {
    const sq = [{ lat: 0, lon: 0 }, { lat: 0, lon: 10 }, { lat: 10, lon: 10 }, { lat: 10, lon: 0 }, { lat: 0, lon: 0 }];
    const r = convertOsm(
      [
        { type: "way", id: 1, tags: { highway: "residential", name: "c" }, geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 20 }] },
        { type: "way", id: 2, tags: { leisure: "park" }, geometry: sq },
        { type: "node", id: 3, tags: { natural: "tree" }, lat: 1, lon: 1 },
      ],
      f,
      100,
    );
    expect(r.ways[0]).toMatchObject({ kind: "residential", widthM: 8, name: "c" });
    expect(r.areas[0].kind).toBe("park");
    expect(signedArea(r.areas[0].outer)).toBeGreaterThan(0);
    expect(r.points).toEqual([{ id: "n3", kind: "tree", p: [1, 1] }]);
  });
});
