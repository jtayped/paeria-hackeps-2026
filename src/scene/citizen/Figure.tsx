import type { ReactNode, Ref } from "react";
import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import { Accessories } from "./Accessories";
import { Arm } from "./Arm";
import { Bottom, Hips } from "./Bottom";
import type { FigureDims } from "./dims";
import { Face } from "./Face";
import { Hair } from "./Hair";
import { coversCrown, Headwear } from "./Headwear";
import { skinPaint } from "./paint";
import { Shoes } from "./Shoes";
import { Top } from "./Top";

const HEAD = new THREE.SphereGeometry(0.22, 20, 16);

export interface FigureProps {
  look: CitizenLook;
  d: FigureDims;
  /** Seated figures have no legs or shoes; the chair draws them. */
  seated?: boolean;
  head?: Ref<THREE.Group>;
  armL?: Ref<THREE.Group>;
  armR?: Ref<THREE.Group>;
  /** Held in the right hand. */
  hand?: ReactNode;
  /** Worn on the body over the clothes, like an apron or a badge. */
  children?: ReactNode;
}

/** A citizen's body built from the parts of their look, facing +z with the feet at y = 0. */
export function Figure({ look, d, seated, head, armL, armR, hand, children }: FigureProps) {
  const scarf = look.headwear.kind === "headscarf";
  return (
    <>
      {!seated && (
        <>
          <Bottom look={look} d={d} />
          <Shoes look={look} d={d} />
        </>
      )}
      <group position-y={d.hip} rotation-x={d.stoop}>
        <group position-y={-d.hip}>
          <Hips look={look} d={d} />
          <Top look={look} d={d} />
          <Accessories look={look} d={d} />
          <group ref={head} position-y={d.head} scale={d.headScale}>
            <mesh geometry={HEAD} material={skinPaint(look.skin)} castShadow />
            <Face look={look} />
            {!scarf && <Hair hair={look.hair} covered={coversCrown(look.headwear.kind)} />}
            <Headwear headwear={look.headwear} />
          </group>
          <Arm look={look} d={d} side={-1} ref={armL} />
          <Arm look={look} d={d} side={1} ref={armR}>
            {hand}
          </Arm>
          {children}
        </group>
      </group>
    </>
  );
}
