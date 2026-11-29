import * as THREE from "three";
import { FADE, makeSoftToon, patch, withWorld } from "./materials";
import { PALETTE } from "./palette";

const ACCENTS = ["#e94447", "#ffe245", "#3b5da8", "#03c8aa", "#ff7430"].map((c) => new THREE.Color(c));

/**
 * Buildings: window rows per floor with a shaded reveal, a shopfront band on the ground floor and
 * shutters by day, lit windows at night, clay tile courses on tiled roofs. Detail fades out where a
 * window or tile gets smaller than a few pixels.
 *
 * Takes no arguments; everything comes from the geometry, laid out as `buildBuildings` writes it:
 * vertex colours for the wall or roof colour, `uv` in metres along the façade and above the base,
 * `aFloor` (floor height, per-building seed, 1 wall / 0.5 tiled roof / 0 flat roof, floors below the
 * lowest ground) and `aCentroid` (x, z, height, base). A mesh with `aFloor.z` = 0 gets plain soft-toon
 * shading with no pattern. For a plain coloured surface use `softToon` from `materials.ts` instead.
 */
export function makeBuildingMaterial() {
  return patch(makeSoftToon("#ffffff", { vertexColors: true }), (shader) => {
    withWorld(shader);
    shader.uniforms.uAccents = { value: ACCENTS };
    shader.uniforms.uGlass = { value: new THREE.Color(PALETTE.glass) };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aFloor;\nattribute vec4 aCentroid;\nvarying vec4 vFloor;\nvarying vec2 vFacade;\nuniform vec3 uFocus;\nuniform float uFocusOn;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFloor = aFloor;
        vFacade = uv;
        {
          vec2 cam = cameraPosition.xz;
          vec2 dir = cam - uFocus.xz;
          float len = max(length(dir), 1.0);
          dir /= len;
          vec2 rel = aCentroid.xy - uFocus.xz;
          float s = dot(rel, dir);
          float side = abs(rel.x * dir.y - rel.y * dir.x);
          float cut = uFocusOn * smoothstep(aCentroid.z + 10.0, aCentroid.z + 2.0, s) * smoothstep(-8.0, -2.0, s) * smoothstep(16.0, 9.0, side);
          // clip rather than scale, so the floors that stay keep their real window spacing; one height per
          // building, because walls on a slope carry different street-floor shifts and would cut unevenly
          float top = mix(aCentroid.z, min(aCentroid.z, 4.2), cut);
          transformed.y = aCentroid.w + min(transformed.y - aCentroid.w, top);
          if (aFloor.z > 0.5) vFacade.y = min(vFacade.y, top) - aFloor.w;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vFloor;
        varying vec2 vFacade;
        uniform vec3 uAccents[5];
        uniform vec3 uGlass;
        float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 winGlow = vec3(0.0);
        if (vFloor.z > 0.5) {
          float fh = vFloor.x;
          vec2 cell = vec2(vFacade.x / 3.1, vFacade.y / fh);
          vec2 id = floor(cell);
          vec2 f = fract(cell);
          float detail = 1.0 - smoothstep(0.18, 0.45, max(fwidth(cell.x), fwidth(cell.y)));
          float r = h13(vec3(id, vFloor.y * 97.0));
          vec3 wall = diffuseColor.rgb;
          // each building gets one accent from the brand colours for its shutters, awnings and doors
          vec3 accent = uAccents[int(fract(vFloor.y * 7.31) * 5.0)];
          float plain = step(0.35, fract(vFloor.y * 3.7));
          if (id.y < 0.5) {
            float shop = step(0.08, f.x) * step(f.x, 0.92) * step(0.06, f.y) * step(f.y, 0.66) * detail;
            float awning = step(0.04, f.x) * step(f.x, 0.96) * step(0.68, f.y) * step(f.y, 0.8) * detail;
            float stripe = step(0.5, fract(f.x * 6.0));
            vec3 glass = mix(uGlass * 0.7, accent * 0.75, step(0.75, r) * (1.0 - plain));
            diffuseColor.rgb = mix(wall * 0.9, glass, shop);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(accent, vec3(0.99), stripe * 0.85), awning * step(0.45, r) * (1.0 - plain * 0.6));
            winGlow = shop * vec3(1.0, 0.65, 0.15) * step(0.35, r) * 1.6;
          } else {
            float win = step(0.3, f.x) * step(f.x, 0.7) * step(0.28, f.y) * step(f.y, 0.82) * detail;
            vec3 shutter = mix(accent, mix(wall, vec3(0.62, 0.55, 0.5), 0.35), plain);
            vec3 pane = mix(uGlass, shutter, step(r, 0.26) * (1.0 - uNight * 0.7));
            float sill = step(0.24, f.x) * step(f.x, 0.76) * step(0.22, f.y) * step(f.y, 0.28) * detail;
            float cornice = step(f.y, 0.035) * detail;
            diffuseColor.rgb = mix(wall, wall * 0.94, sill);
            diffuseColor.rgb = mix(diffuseColor.rgb, wall * 0.93, cornice);
            diffuseColor.rgb = mix(diffuseColor.rgb, pane, win);
            // shaded reveal along the top and left of each window, so it reads as set into the wall
            float reveal = max(smoothstep(0.7, 0.8, f.y), 1.0 - smoothstep(0.3, 0.345, f.x));
            diffuseColor.rgb *= 1.0 - win * reveal * 0.22;
            float lit = step(h13(vec3(id.yx, vFloor.y * 13.0)), 0.42);
            // warm yellow with little blue, so the glow stays yellow instead of clipping to white
            winGlow = win * lit * mix(vec3(1.0, 0.6, 0.12), vec3(1.0, 0.75, 0.3), r) * 1.9;
          }
          diffuseColor.rgb *= mix(0.86, 1.0, smoothstep(0.0, 1.2, vFacade.y));
        } else if (vFloor.z > 0.25) {
          // clay tile courses running down the slope, with a shade per tile
          float a = vFloor.y * 6.2831;
          vec2 d = vec2(cos(a), sin(a));
          vec2 q = vec2(dot(vFacade, vec2(-d.y, d.x)), dot(vFacade, d)) / vec2(0.32, 0.45);
          vec2 f = fract(q);
          float detail = 1.0 - smoothstep(0.25, 0.6, max(fwidth(q.x), fwidth(q.y)));
          float course = smoothstep(0.78, 1.0, f.y) * detail;
          float shade = (h13(vec3(floor(q), vFloor.y * 31.0)) - 0.5) * mix(0.5, 1.0, detail);
          float patchy = sin(vFacade.x * 0.31 + vFloor.y * 40.0) * sin(vFacade.y * 0.27) * 0.5;
          diffuseColor.rgb *= 1.0 + 0.18 * (shade * 0.6 + patchy * 0.5 - course * 0.9);
        }
        ${FADE}`,
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += winGlow * uNight;");
  });
}
