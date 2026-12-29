"use client";
import { useEffect, useMemo } from "react";
import { CatmullRomCurve3 } from "three";
import type { Box, Design, Features, Sink } from "@/lib/design";
import type { Layout, Top } from "@/lib/layout";
import { grooveColor } from "@/lib/looks";
import { trimFor } from "@/lib/outline";
import { boxOf, tapPoint } from "@/lib/rules";
import { useStore } from "@/store";
import { bowl, M, rim, tapCurvePoints, topMatrix, UNIT_TOP } from "./geometry";

const BLACK = "#1c1d1e";

function SinkModel({ sink, box, top, thickness }: { sink: Sink; box: Box; top: Top; thickness: number }) {
  const { fit } = sink;
  const { w, d } = box;
  const radius = fit === "over" ? 20 : sink.radius;
  const front = top.depth - box.back - d;
  const belfast = fit === "belfast";
  const over = fit === "over";
  const geo = useMemo(() => {
    const r = Math.max(1, Math.min(radius, w / 2 - 2, d / 2 - 2)) * M;
    // A Belfast sink is a thick bowl that carries on under the worktop. The others show a 2 mm lip.
    const wall = belfast ? 0.028 : 0.004;
    const lip = belfast ? 0 : over ? -0.004 : 0.004;
    return {
      parts: bowl(w * M + lip, d * M + lip, r, belfast ? 0.22 : over ? 0.19 + thickness * M : 0.2, wall),
      rim: over ? rim(w * M - 0.004, d * M - 0.004, r, 0.018, 0.0015) : null,
    };
  }, [w, d, radius, belfast, over, thickness]);
  useEffect(
    () => () => {
      geo.parts.forEach((g) => g.dispose());
      geo.rim?.dispose();
    },
    [geo],
  );
  const cx = (box.left + w / 2) * M;
  const cy = (front + d / 2) * M + (belfast ? 0.012 : 0);
  const mat = belfast ? (
    <meshStandardMaterial color="#f7f6f2" roughness={0.18} />
  ) : (
    <meshStandardMaterial color="#8d9194" roughness={0.36} metalness={0.85} />
  );
  const deep = belfast ? 0.22 : over ? 0.19 + thickness * M : 0.2;
  const z = over ? thickness * M : -0.001;
  const tap = sink.tap && tapPoint(box, sink.tap);
  return (
    <>
      <group position={[cx, cy, z]}>
        {geo.parts.map((g, i) => (
          <mesh key={i} geometry={g} castShadow receiveShadow>
            {mat}
          </mesh>
        ))}
        {geo.rim && (
          <mesh geometry={geo.rim} position={[0, 0, 0.001]} castShadow>
            {mat}
          </mesh>
        )}
        <mesh position={[0, 0, -deep + 0.003]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.006, 40]} />
          <meshStandardMaterial color={belfast ? "#b9bcbe" : BLACK} roughness={0.35} metalness={0.7} />
        </mesh>
      </group>
      {tap && <Tap at={[tap.left * M, (top.depth - tap.back) * M, thickness * M]} />}
      {sink.grooveLeft && <Grooves x={box.left - sink.grooveLeft / 2 - 15} y={front + d / 2} long={sink.grooveLeft - 30} wide={d} z={thickness} />}
      {sink.grooveRight && <Grooves x={box.left + w + sink.grooveRight / 2 + 15} y={front + d / 2} long={sink.grooveRight - 30} wide={d} z={thickness} />}
    </>
  );
}

function Tap({ at }: { at: [number, number, number] }) {
  const curve = useMemo(() => new CatmullRomCurve3(tapCurvePoints(), false, "catmullrom", 0.15), []);
  return (
    <group position={at}>
      <mesh castShadow>
        <tubeGeometry args={[curve, 90, 0.0115, 14, false]} />
        <meshStandardMaterial color={BLACK} roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.025]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, 0.05, 32]} />
        <meshStandardMaterial color={BLACK} roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh position={[0.045, 0, 0.045]} rotation={[0, 0, Math.PI / 2 - 0.2]} castShadow>
        <cylinderGeometry args={[0.006, 0.006, 0.075, 16]} />
        <meshStandardMaterial color={BLACK} roughness={0.35} metalness={0.6} />
      </mesh>
    </group>
  );
}

/** Drainage grooves, drawn as lines just above the worktop, in the colour of what is under its surface. */
function Grooves({ x, y, long, wide, z }: { x: number; y: number; long: number; wide: number; z: number }) {
  const color = useStore((s) => grooveColor(s.design.product));
  const n = 7;
  return Array.from({ length: n }, (_, i) => (
    <mesh key={i} position={[x * M, (y - wide / 2 + (wide * (i + 0.5)) / n) * M, z * M + 0.0004]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.04]}>
      <capsuleGeometry args={[0.0045, long * M, 4, 12]} />
      <meshStandardMaterial color={color} roughness={0.7} />
    </mesh>
  ));
}

/** Steel bars let into the underside, from front to back. */
export function barsAt(t: Top, f: Features) {
  const a = trimFor(f, "left") + 90;
  const b = t.length - trimFor(f, "right") - 90;
  const n = f.bar?.brackets ?? 0;
  return n === 1 ? [(a + b) / 2] : n === 2 ? [a, b] : n === 3 ? [a, (a + b) / 2, b] : [];
}
function Bars({ top, f }: { top: Top; f: Features }) {
  return barsAt(top, f).map((x) => (
    <mesh key={x} position={[x * M, (top.depth / 2) * M, 0.0028]}>
      <boxGeometry args={[0.05, (top.depth - 100) * M, 0.006]} />
      <meshStandardMaterial color="#8f9598" roughness={0.4} metalness={0.8} />
    </mesh>
  ));
}

/** The glass is a little bigger than the hole it covers. */
const LIP = 0.015;
function HobModel({ hob, front, thickness }: { hob: Box; front: number; thickness: number }) {
  const w = hob.w * M + LIP * 2;
  const d = hob.d * M + LIP * 2;
  const r = Math.min(w, d);
  const rings: [number, number, number][] = [
    [-w * 0.23, d * 0.24, r * 0.17],
    [-w * 0.23, -d * 0.22, r * 0.14],
    [w * 0.23, d * 0.24, r * 0.14],
    [w * 0.23, -d * 0.22, r * 0.17],
  ];
  return (
    <group position={[(hob.left + hob.w / 2) * M, (front + hob.d / 2) * M, thickness * M]}>
      <mesh position={[0, 0, 0.003]} castShadow>
        <boxGeometry args={[w, d, 0.006]} />
        <meshStandardMaterial color="#0e0f10" roughness={0.12} />
      </mesh>
      {rings.map(([x, y, q], i) => (
        <mesh key={i} position={[x, y, 0.0064]}>
          <ringGeometry args={[q - 0.0012, q, 64]} />
          <meshBasicMaterial color="#7a7e80" />
        </mesh>
      ))}
    </group>
  );
}

export function Fittings({ design, layout }: { design: Design; layout: Layout }) {
  return layout.tops.map((t) => {
    const f = design.features[t.id];
    const sink = boxOf(design, t, "sink");
    const hob = boxOf(design, t, "hob");
    return (
      <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t, UNIT_TOP)}>
        {f.sink && sink && sink.w > 20 && sink.d > 20 && <SinkModel sink={f.sink} box={sink} top={t} thickness={design.thickness} />}
        {hob && hob.w > 20 && hob.d > 20 && <HobModel hob={hob} front={t.depth - hob.back - hob.d} thickness={design.thickness} />}
        <Bars top={t} f={f} />
      </group>
    );
  });
}
