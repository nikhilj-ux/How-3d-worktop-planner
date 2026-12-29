"use client";
// Butt joints, drawn on top of the worktop so people can see what is cut into the underside: pockets with the bolts
// that pull two worktops together, and the dowels that keep them level. Each worktop draws its own half.
import { Line } from "@react-three/drei";
import { useMemo } from "react";
import { DoubleSide, Matrix4, Shape, Vector3 } from "three";
import type { Design, JointType } from "@/lib/design";
import { boardSeams, fixings, seamOf, type Seam } from "@/lib/joints";
import { at, type Layout, type Top } from "@/lib/layout";
import { planTop } from "@/lib/pricing";
import { jointAt } from "@/lib/rules";
import { useStore } from "@/store";
import { M, topMatrix, UNIT_TOP } from "./geometry";
import { Label } from "./Labels";

const LEAF = "#1f8964";
type P = [number, number];
/** Half a bolt's pocket: a channel from the seam, with room at the end for the plate and nut. A bolt is 150mm long. */
const POCKET: P[] = [[-8, 0], [-8, 56], [-21, 56], [-21, 92], [21, 92], [21, 56], [8, 56], [8, 0]];
const ROD: P[] = [[-4, 0], [-4, 84], [4, 84], [4, 0]];
const PLATE: P[] = [[-16, 60], [-16, 67], [16, 67], [16, 60]];
const NUT: P[] = [[-8, 67], [-8, 77], [8, 77], [8, 67]];
/** Half a dowel, across the seam. */
const DOWEL: P[] = Array.from({ length: 25 }, (_, i) => [-28 * Math.cos((Math.PI * i) / 24), 28 * Math.sin((Math.PI * i) / 24)]);

const shape = (pts: P[]) => {
  const s = new Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x * M, y * M) : s.moveTo(x * M, y * M)));
  return s;
};
const SHAPES = { pocket: shape(POCKET), rod: shape(ROD), plate: shape(PLATE), nut: shape(NUT), dowel: shape(DOWEL) };

function Flat({ of, color, opacity = 1, order }: { of: keyof typeof SHAPES; color: string; opacity?: number; order: number }) {
  return (
    <mesh renderOrder={order}>
      <shapeGeometry args={[SHAPES[of]]} />
      <meshBasicMaterial color={color} opacity={opacity} transparent depthTest={false} depthWrite={false} side={DoubleSide} toneMapped={false} />
    </mesh>
  );
}

function Edge({ pts }: { pts: P[] }) {
  const line = pts.map(([x, y]) => [x * M, y * M, 0] as [number, number, number]);
  return (
    <>
      <Line points={line} color="#ffffff" lineWidth={4} side={DoubleSide} depthTest={false} renderOrder={8} transparent />
      <Line points={line} color={LEAF} lineWidth={2} side={DoubleSide} depthTest={false} renderOrder={10} transparent />
    </>
  );
}

const Bolt = () => (
  <>
    <Flat of="pocket" color="#12352d" opacity={0.72} order={9} />
    <Edge pts={POCKET} />
    <Flat of="rod" color="#e3e8e6" order={11} />
    <Flat of="plate" color="#f4f6f5" order={12} />
    <Flat of="nut" color="#c3cbc8" order={12} />
  </>
);
const Dowel = () => (
  <>
    <Flat of="dowel" color="#e6c08a" order={9} />
    <Edge pts={DOWEL} />
  </>
);

/** One worktop's half of a joint. */
function Half({ seam, type }: { seam: Seam; type: JointType }) {
  const { a, b, into } = seam;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const along = new Vector3((b[0] - a[0]) / len, (b[1] - a[1]) / len, 0);
  const place = (k: number) =>
    new Matrix4()
      .makeBasis(along, new Vector3(into[0], into[1], 0), new Vector3(0, 0, 1))
      .setPosition((a[0] + (b[0] - a[0]) * k) * M, (a[1] + (b[1] - a[1]) * k) * M, 0);
  const { bolts, dowels } = fixings(type);
  return (
    <>
      {bolts.map((k) => (
        <group key={`b${k}`} matrixAutoUpdate={false} matrix={place(k)}>
          <Bolt />
        </group>
      ))}
      {dowels.map((k) => (
        <group key={`d${k}`} matrixAutoUpdate={false} matrix={place(k)}>
          <Dowel />
        </group>
      ))}
    </>
  );
}

/** The line where two worktops meet. */
function SeamLine({ seam }: { seam: Seam }) {
  const line = [seam.a, seam.b].map(([x, y]) => [x * M, y * M, 0] as [number, number, number]);
  return (
    <>
      <Line points={line} color="#ffffff" lineWidth={6} depthTest={false} renderOrder={7} transparent />
      <Line points={line} color={LEAF} lineWidth={3} depthTest={false} renderOrder={10} transparent />
    </>
  );
}

const point = (t: Top, [u, v]: P, y: number): [number, number, number] => {
  const p = at(t, u, v);
  return [p.x * M, y, p.z * M];
};

export function JointMarks({ design, layout }: { design: Design; layout: Layout }) {
  const active = useStore((s) => s.top);
  const far = useStore((s) => s.view !== "close");
  const y = UNIT_TOP + design.thickness * M + 0.003;
  const tops = useMemo(
    () =>
      layout.tops.map((t) => {
        const f = design.features[t.id].joints;
        const u = t.id === active ? jointAt(planTop(t.length, t.depth, design)) : null;
        return { t, type: f?.type ?? null, seams: f?.spots.map((s) => ({ spot: s, seam: seamOf(layout.tops, t, s) })) ?? [], boards: u === null ? [] : boardSeams(t, u) };
      }),
    [layout, design, active],
  );
  return tops.map(({ t, type, seams, boards }) => {
    const mine = t.id === active;
    /** Clear of the bolts, so the name never covers them. */
    const name = (s: Seam, n: number): P => [(s.a[0] + s.b[0]) / 2 + s.into[0] * n, (s.a[1] + s.b[1]) / 2 + s.into[1] * n];
    return (
      <group key={t.id}>
        <group matrixAutoUpdate={false} matrix={topMatrix(t, y)}>
          {seams.map(({ spot, seam }) => (
            <group key={spot}>
              {mine && <SeamLine seam={seam} />}
              {type && <Half seam={seam} type={type} />}
            </group>
          ))}
          {boards.map((s, i) => (
            <group key={i}>
              {!i && <SeamLine seam={s} />}
              <Half seam={s} type="standard" />
            </group>
          ))}
        </group>
        {mine && seams.map(({ spot, seam }) => <Label key={spot} kind="pin" at={point(t, name(seam, far ? 420 : 190), y)} text="Joint" />)}
        {boards[1] && <Label kind="pin" at={point(t, name(boards[1], far ? 850 : 260), y)} text="Joins two boards" />}
      </group>
    );
  });
}
