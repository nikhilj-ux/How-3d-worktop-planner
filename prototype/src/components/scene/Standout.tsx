"use client";
// What makes a worktop stand out from the room, whatever its colour: a thin line round it, and in the plan a soft
// shadow. Neither touches the worktop's own colour, so it still matches the shop's photos.
import { Line } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { stuffOf, type Design, type TopId } from "@/lib/design";
import type { Layout } from "@/lib/layout";
import { outline, type Loop, type Piece } from "@/lib/outline";
import type { View } from "@/store";
import { M, topMatrix, UNIT_TOP } from "./geometry";

const DARK = "#1b2925";
const LIGHT = "#eef2f0";
/** The plan's shadow, in millimetres: how far it spreads, how far it falls to the front right, and one dot of its picture. */
const BLUR = 150;
const FALL = 25;
const PIXEL = 8;

/** Drawn a hair towards the camera, so the line stays whole where a worktop touches a wall. */
const LINE = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -250 };

const loop = (l: Loop, z: number) => [...l.pts, l.pts[0]].map(([x, y]) => [x * M, y * M, z] as [number, number, number]);

export function Outlines({ design, layout, isDark, view }: { design: Design; layout: Layout; /** Whether a worktop is a dark one. */ isDark: (id: TopId) => boolean; view: View }) {
  return layout.tops.map((t) => {
    const f = design.features[t.id];
    // The line follows the full size, so close up it would float off an edge that has been cut back.
    if (view === "close" && (f.edge?.profile || f.bevel)) return null;
    const dark = isDark(t.id);
    // Close up, the edge itself is what people are looking at, so the line steps back.
    const opacity = view === "close" ? 0.3 : dark ? 0.75 : 0.65;
    return (
    <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t)}>
      {outline(design, t).map((p, i) => (
        <group key={i}>
          <Line points={loop(p.outer, stuffOf(design, t.id).thickness * M + 0.0015)} color={dark ? LIGHT : DARK} lineWidth={1.5} opacity={opacity} {...LINE} />
          {view === "3d" && <Line points={loop(p.outer, 0)} color={DARK} lineWidth={1} opacity={0.45} transparent depthWrite={false} />}
        </group>
      ))}
    </group>
    );
  });
}

/** A soft shadow the shape of the worktop, corners and all, with sink and hob cut-outs left clear. */
function shadowPicture(pieces: Piece[], [x0, y0, x1, y1]: number[], [fx, fy]: [number, number]) {
  const c = document.createElement("canvas");
  c.width = Math.ceil((x1 - x0) / PIXEL);
  c.height = Math.ceil((y1 - y0) / PIXEL);
  const g = c.getContext("2d");
  if (g) {
    const trace = (l: Loop, dx: number) => {
      g.beginPath();
      for (const [x, y] of l.pts) g.lineTo((x - x0) / PIXEL + dx, (y1 - y) / PIXEL);
      g.closePath();
      g.fill();
    };
    // The shape itself is drawn off the side, so only its shadow lands on the picture.
    const away = c.width * 2;
    g.shadowColor = "rgb(8 13 11 / 0.55)";
    g.shadowBlur = BLUR / PIXEL;
    g.shadowOffsetX = away + fx / PIXEL;
    g.shadowOffsetY = -fy / PIXEL;
    for (const p of pieces) trace(p.outer, -away);
    g.shadowColor = "transparent";
    g.globalCompositeOperation = "destination-out";
    for (const p of pieces) for (const h of p.holes) trace(h, 0);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function Shadow({ pieces, fall }: { pieces: Piece[]; fall: [number, number] }) {
  const key = JSON.stringify([pieces, fall]);
  const { map, box } = useMemo(() => {
    const [ps, f] = JSON.parse(key) as [Piece[], [number, number]];
    const pts = ps.flatMap((p) => p.outer.pts);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const more = BLUR + FALL;
    const b = [Math.min(...xs) - more, Math.min(...ys) - more, Math.max(...xs) + more, Math.max(...ys) + more];
    return { map: shadowPicture(ps, b, f), box: b };
  }, [key]);
  useEffect(() => () => map.dispose(), [map]);
  const [x0, y0, x1, y1] = box;
  return (
    <mesh position={[((x0 + x1) / 2) * M, ((y0 + y1) / 2) * M, -0.004]}>
      <planeGeometry args={[(x1 - x0) * M, (y1 - y0) * M]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** The plan looks straight down, where the sun's own shadows would fall a long way off, so each worktop gets a soft one. */
export function PlanShadows({ design, layout }: { design: Design; layout: Layout }) {
  return layout.tops.map((t) => {
    const pieces = outline(design, t);
    if (!pieces.length) return null;
    // The same way on screen for every worktop, whichever way it runs.
    const fall: [number, number] = [FALL * (t.u.x + t.u.z), FALL * (t.v.x + t.v.z)];
    return (
      <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t, UNIT_TOP)}>
        <Shadow pieces={pieces} fall={fall} />
      </group>
    );
  });
}
