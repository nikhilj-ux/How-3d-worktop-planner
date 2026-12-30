"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Mesh } from "three";
import type { Design } from "@/lib/design";
import type { Layout, Top } from "@/lib/layout";
import { trimFor } from "@/lib/outline";
import { M, topMatrix, UNIT_TOP } from "./geometry";

const WALL_H = 1.5;
/** From above, tall walls lean over the worktops, so the plan uses low ones. */
const PLAN_H = 0.03;
const T = 0.1;
/** One worktop on its own floats this far above the floor, so it has a shadow. */
const DROP = 0.34;
// The range runs from white to near black, so the room is a plain grey-green in between, never the colour of a worktop.
const FLOOR = "#8c9691";
const WALL = "#ced3d0";
const PLINTH = 0.12;

/** A plain wall that hides itself when you look at it from behind. */
function Wall({ at, size, facing, high }: { at: [number, number]; size: [number, number]; facing: [number, number]; high: number }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    if (!ref.current) return;
    const front = (camera.position.x - at[0]) * facing[0] + (camera.position.z - at[1]) * facing[1];
    ref.current.visible = front > T;
  });
  return (
    <mesh ref={ref} position={[at[0], high / 2, at[1]]} receiveShadow>
      <boxGeometry args={[size[0], high, size[1]]} />
      <meshStandardMaterial color={WALL} roughness={0.95} />
    </mesh>
  );
}

export function Room({ layout, plan, tall = 0 }: { layout: Layout; plan: boolean; /** The tallest splashback, in millimetres. */ tall?: number }) {
  // Always a little wall to see above a splashback.
  const high = plan ? PLAN_H : Math.max(WALL_H, UNIT_TOP + tall * M + 0.2);
  const { x0, x1, z1, left, right, front, back } = layout.room;
  const a = x0 * M;
  const b = x1 * M;
  const z = z1 * M;
  const w = b - a;
  if (!back)
    return (
      <mesh position={[(a + b) / 2, UNIT_TOP - DROP - 0.03, z / 2]} receiveShadow>
        <boxGeometry args={[w, 0.06, z + 0.9]} />
        <meshStandardMaterial color={FLOOR} roughness={0.9} />
      </mesh>
    );
  return (
    <group>
      <mesh position={[(a + b) / 2, -0.03, z / 2 - T / 2]} receiveShadow>
        <boxGeometry args={[w + (left ? T : 0) + (right ? T : 0), 0.06, z + T]} />
        <meshStandardMaterial color={FLOOR} roughness={0.9} />
      </mesh>
      <Wall high={high} at={[(a + b) / 2, -T / 2]} size={[w + (left ? T * 2 : 0) + (right ? T * 2 : 0), T]} facing={[0, 1]} />
      {left && <Wall high={high} at={[a - T / 2, z / 2]} size={[T, z]} facing={[1, 0]} />}
      {right && <Wall high={high} at={[b + T / 2, z / 2]} size={[T, z]} facing={[-1, 0]} />}
      {front && <Wall high={high} at={[(a + b) / 2, z + T / 2]} size={[w + T * 2, T]} facing={[0, -1]} />}
    </group>
  );
}

function Box({ from, to, color }: { from: [number, number, number]; to: [number, number, number]; color: string }) {
  const s = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
  if (s.some((v) => v <= 0)) return null;
  return (
    <mesh position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]} castShadow receiveShadow>
      <boxGeometry args={[...s]} />
      <meshStandardMaterial color={color} roughness={0.65} />
    </mesh>
  );
}

const DOOR = "#bac0bc";
const GAP = "#6b7470";
const PLINTH_C = "#8a938f";

/** Plain units under one worktop. No lids, so a sink bowl shows through the cut-out. */
function Units({ top, hideCorner, trim }: { top: Top; hideCorner: { left: number; right: number }; trim: { left: number; right: number } }) {
  const matrix = useMemo(() => topMatrix(top, 0), [top]);
  const isle = top.free;
  const over = 0.02;
  // Doors start where the other run's units stop.
  const l = hideCorner.left ? hideCorner.left * M - over : isle || top.leftEnd === "open" ? over + trim.left * M : top.leftEnd === "stops" ? -over : 0;
  const r = top.length * M - (hideCorner.right ? hideCorner.right * M - over : isle || top.rightEnd === "open" ? over + trim.right * M : top.rightEnd === "stops" ? -over : 0);
  const back = top.depth * M - (isle ? over : 0);
  const wide = r - l;
  if (wide < 0.1) return null;
  const n = Math.max(1, Math.round(wide / 0.6));
  const each = wide / n;
  const z = UNIT_TOP - 0.001;
  const bodyL = hideCorner.left ? 0 : l;
  const bodyR = hideCorner.right ? top.length * M : r;
  return (
    <group matrixAutoUpdate={false} matrix={matrix}>
      <Box from={[l + 0.018, over + 0.05, 0]} to={[r - 0.018, over + 0.07, PLINTH]} color={PLINTH_C} />
      <Box from={[l + 0.018, over + 0.0195, PLINTH]} to={[r - 0.018, over + 0.03, z - 0.004]} color={GAP} />
      {Array.from({ length: n }, (_, i) => (
        <Box
          key={i}
          from={[l + i * each + 0.0015, over, PLINTH + 0.002]}
          to={[l + (i + 1) * each - 0.0015, over + 0.019, z - 0.012]}
          color={DOOR}
        />
      ))}
      <Box from={[bodyL, over + 0.0195, 0]} to={[bodyL + 0.018, back, z]} color={DOOR} />
      <Box from={[bodyR - 0.018, over + 0.0195, 0]} to={[bodyR, back, z]} color={DOOR} />
      <Box from={[bodyL, back - 0.012, 0]} to={[bodyR, back, z]} color={DOOR} />
    </group>
  );
}

export function AllUnits({ layout, design }: { layout: Layout; design: Design }) {
  return (
    <group>
      {layout.tops.map((t) => {
        const f = design.features[t.id];
        return <Units key={t.id} top={t} hideCorner={{ left: t.metLeft, right: t.metRight }} trim={{ left: trimFor(f, "left"), right: trimFor(f, "right") }} />;
      })}
    </group>
  );
}
