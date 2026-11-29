import * as THREE from "three";
import { add, merge, type Built, type Parts } from "./shapes";

/** Radius of the tower's shaft at the ground, outer radius of its balcony, and the height of the top of its crown. */
export const TOWER = { radius: 1.6, balcony: 3.6, top: 15.7 };

/**
 * A lamp tower, centred on the origin: fluted stone shaft (reaching `sink` metres into the ground),
 * round cabin with an iron balcony, hanging globe lamps and three figures, a green and white tiled
 * band, a white mast with a blue band and a crown of floodlights under a bronze cap.
 */
export function buildLampTower(sink: number): Built {
  const parts: Parts = {};
  const shaft = new THREE.CylinderGeometry(1.55, TOWER.radius, 6.2 + sink, 72, 1).translate(0, (6.2 - sink) / 2, 0);
  const p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    if (Math.hypot(x, z) < 0.1) continue;
    const k = 1 + 0.045 * Math.max(0, Math.cos(Math.atan2(z, x) * 24));
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  shaft.computeVertexNormals();
  add(parts, "shaft", shaft);
  add(parts, "concrete", new THREE.CylinderGeometry(1.25, 1.25, 1.2, 32).translate(0, 6.8, 0));
  add(parts, "concrete", new THREE.CylinderGeometry(1.9, 1.9, 3.2, 40).translate(0, 8.6, 0));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    add(parts, "iron", new THREE.BoxGeometry(0.9, 0.7, 0.2).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.86, 9.3, Math.sin(a) * 1.86));
  }
  // balcony floor, rails and posts
  add(parts, "iron", new THREE.CylinderGeometry(TOWER.balcony, 3.4, 0.25, 48).translate(0, 7.45, 0));
  for (const h of [0.45, 0.8, 1.15]) add(parts, "iron", new THREE.TorusGeometry(3.5, 0.035, 4, 64).rotateX(Math.PI / 2).translate(0, 7.55 + h, 0));
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    add(parts, "iron", new THREE.CylinderGeometry(0.03, 0.03, 1.2, 4).translate(Math.cos(a) * 3.5, 8.15, Math.sin(a) * 3.5));
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.2;
    add(parts, "globe", new THREE.SphereGeometry(0.34, 16, 12).translate(Math.cos(a) * 3.3, 7.0 - (k % 2) * 0.5, Math.sin(a) * 3.3));
  }
  // three figures in dark suits and hats standing on the balcony
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 1.2;
    const [x, z] = [Math.cos(a) * 2.7, Math.sin(a) * 2.7];
    add(parts, "iron", new THREE.CapsuleGeometry(0.2, 0.9, 4, 8).translate(x, 7.58 + 0.65, z));
    add(parts, "iron", new THREE.SphereGeometry(0.15, 10, 8).translate(x, 7.58 + 1.4, z));
    add(parts, "iron", new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10).translate(x, 7.58 + 1.55, z));
  }
  // tiled band, mast and floodlight crown
  add(parts, "green", new THREE.CylinderGeometry(2.0, 2.0, 0.55, 40).translate(0, 10.45, 0));
  add(parts, "white", new THREE.CylinderGeometry(2.0, 2.0, 0.35, 40).translate(0, 10.9, 0));
  add(parts, "white", new THREE.CylinderGeometry(1.4, 2.0, 0.4, 40).translate(0, 11.25, 0));
  add(parts, "white", new THREE.CylinderGeometry(0.55, 0.55, 2.4, 20).translate(0, 12.6, 0));
  add(parts, "blue", new THREE.CylinderGeometry(0.57, 0.57, 1.0, 20).translate(0, 14.1, 0));
  add(parts, "iron", new THREE.CylinderGeometry(1.1, 0.6, 0.35, 20).translate(0, 14.7, 0));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    add(parts, "iron", new THREE.CylinderGeometry(0.28, 0.2, 0.35, 10).rotateZ(Math.PI / 2).rotateY(-a).translate(Math.cos(a) * 1.05, 15.0 + (k % 2) * 0.3, Math.sin(a) * 1.05));
  }
  add(parts, "bronze", new THREE.SphereGeometry(0.95, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 15.1, 0));
  return merge(parts);
}
