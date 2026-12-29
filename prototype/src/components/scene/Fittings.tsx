"use client";
import { useEffect, useMemo } from "react";
import { CatmullRomCurve3 } from "three";
import type { Cutout, Design, Sink } from "@/lib/design";
import type { Layout, Top } from "@/lib/layout";
import { tapPoint } from "@/lib/rules";
import { bowl, M, rim, tapCurvePoints, topMatrix, UNIT_TOP } from "./geometry";

const BLACK = "#1c1d1e";

function SinkModel({ sink, top, thickness }: { sink: Sink; top: Top; thickness: number }) {
  const { w, d, radius, fit } = sink;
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
  const cx = (sink.left + w / 2) * M;
  const cy = (sink.front + d / 2) * M + (belfast ? 0.012 : 0);
  const mat = belfast ? (
    <meshStandardMaterial color="#f7f6f2" roughness={0.18} />
  ) : (
    <meshStandardMaterial color="#8d9194" roughness={0.36} metalness={0.85} />
  );
  const deep = belfast ? 0.22 : over ? 0.19 + thickness * M : 0.2;
  const z = over ? thickness * M : -0.001;
  const tap = tapPoint(top, sink);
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
      {sink.tap && <Tap at={[tap.u * M, tap.v * M, thickness * M]} />}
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

/** The glass is a little bigger than the hole it covers. */
const LIP = 0.015;
function HobModel({ hob, thickness }: { hob: Cutout; thickness: number }) {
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
    <group position={[(hob.left + hob.w / 2) * M, (hob.front + hob.d / 2) * M, thickness * M]}>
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
  const on = (id?: string) => layout.tops.find((t) => t.id === id);
  const s = on(design.sink?.top);
  const h = on(design.hob?.top);
  return (
    <>
      {s && design.sink && (
        <group matrixAutoUpdate={false} matrix={topMatrix(s, UNIT_TOP)}>
          <SinkModel sink={design.sink} top={s} thickness={design.thickness} />
        </group>
      )}
      {h && design.hob && (
        <group matrixAutoUpdate={false} matrix={topMatrix(h, UNIT_TOP)}>
          <HobModel hob={design.hob} thickness={design.thickness} />
        </group>
      )}
    </>
  );
}
