"use client";
// Measuring drawings for the guides. Labels use the same words as the boxes the customer fills in.
import { useId, type ReactNode } from "react";

const INK = "#212529";
const GREEN = "#1f8964";
const RED = "#c23737";
const WOOD = "#fbf5ee";
const GRAIN = "#e3b98d";

function Frame({ label, h = 200, children }: { label: string; h?: number; children: (arrow: string) => ReactNode }) {
  const id = useId();
  return (
    <svg viewBox={`0 0 330 ${h}`} role="img" aria-label={label} className="w-full shrink-0 rounded-lg border border-line bg-white">
      <defs>
        <marker id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1l6 3-6 3" fill="none" stroke={INK} strokeWidth="1.3" />
        </marker>
      </defs>
      {children(`url(#${id})`)}
    </svg>
  );
}

const Arrow = ({ at, ends }: { at: [number, number, number, number]; ends: string }) => (
  <line x1={at[0]} y1={at[1]} x2={at[2]} y2={at[3]} stroke={INK} strokeWidth="1.4" markerStart={ends} markerEnd={ends} />
);

/** Text with a white edge, so it reads on top of the wood. */
function T({ x, y, children, anchor = "middle", turn, size = 12, color = INK, bold }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; turn?: number; size?: number; color?: string; bold?: boolean }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={bold ? 600 : 400} fill={color} stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" transform={turn ? `rotate(${turn} ${x} ${y})` : undefined}>
      {children}
    </text>
  );
}

/** Wood with a few board joints. */
function Planks({ x, y, w, h, rows = 6 }: { x: number; y: number; w: number; h: number; rows?: number }) {
  const step = h / rows;
  const cuts = [0.22, 0.55, 0.38, 0.74, 0.3, 0.62, 0.45];
  return (
    <g stroke={GRAIN} strokeWidth="1">
      <rect x={x} y={y} width={w} height={h} fill={WOOD} />
      {Array.from({ length: rows }, (_, i) => (
        <g key={i}>
          {i > 0 && <line x1={x} x2={x + w} y1={y + i * step} y2={y + i * step} />}
          <line x1={x + w * cuts[i % 7]} x2={x + w * cuts[i % 7]} y1={y + i * step} y2={y + (i + 1) * step} />
        </g>
      ))}
    </g>
  );
}

function Ruler({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const tick = (i: number) => (i % 5 ? 4 : 8);
  return (
    <g stroke={INK} strokeWidth="1">
      {Array.from({ length: Math.floor(w / 10) + 1 }, (_, i) => (
        <line key={`t${i}`} x1={x + i * 10} x2={x + i * 10} y1={y - 2} y2={y - 2 - tick(i)} />
      ))}
      {Array.from({ length: Math.floor(h / 10) + 1 }, (_, i) => (
        <line key={`l${i}`} y1={y + i * 10} y2={y + i * 10} x1={x - 2} x2={x - 2 - tick(i)} />
      ))}
    </g>
  );
}

const B = { x: 20, y: 18, w: 300, h: 165 };
const Board = () => (
  <>
    <Planks {...B} />
    <Ruler {...B} />
  </>
);

export function CutoutDrawing({ what, kind }: { what: "hob" | "sink"; kind: "hob" | "under" | "over" | "belfast" }) {
  const belfast = kind === "belfast";
  const c = { x: 196, y: belfast ? 92 : 62, w: 92, h: belfast ? 91 : 78 };
  const r = belfast || kind === "under" ? 12 : 1;
  const name = what === "hob" ? "hob cut" : "Sink cut";
  const mid = c.y + c.h / 2;
  const right = c.x + c.w;
  return (
    <Frame label={`A worktop from above, showing where to measure the ${name}`} h={belfast ? 196 : 200}>
      {(ends) => (
        <>
          <Board />
          {belfast ? (
            <path d={`M${c.x} ${c.y + c.h + 1}V${c.y + r}a${r} ${r} 0 0 1 ${r} ${-r}H${right - r}a${r} ${r} 0 0 1 ${r} ${r}V${c.y + c.h + 1}Z`} fill="#fff" stroke={INK} strokeWidth="1.5" />
          ) : (
            <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={r} fill="#fff" stroke={INK} strokeWidth="1.5" />
          )}
          {kind === "hob" &&
            [[0.28, 0.3, 11], [0.72, 0.3, 14], [0.28, 0.72, 14], [0.72, 0.72, 11]].map(([u, v, q]) => <circle key={`${u}${v}`} cx={c.x + c.w * u} cy={c.y + c.h * v} r={q} fill="none" stroke="#adb5bd" />)}
          <Arrow at={[B.x, mid, c.x, mid]} ends={ends} />
          <T x={(B.x + c.x) / 2} y={mid - 7}>
            Position from the left
          </T>
          {!belfast && (
            <>
              <Arrow at={[c.x + 24, B.y, c.x + 24, c.y]} ends={ends} />
              <T x={c.x + 16} y={B.y + 27} anchor="end">
                Position from the back
              </T>
            </>
          )}
          <Arrow at={belfast ? [c.x, c.y - 10, right, c.y - 10] : [c.x, c.y + c.h + 10, right, c.y + c.h + 10]} ends={ends} />
          <T x={c.x + c.w / 2} y={belfast ? c.y - 18 : c.y + c.h + 26}>
            Length of the {name}
          </T>
          <Arrow at={[right + 9, c.y, right + 9, c.y + c.h]} ends={ends} />
          <T x={right + 23} y={mid} turn={90}>
            Width of the {name}
          </T>
          {(belfast || kind === "under") && (
            <>
              <path d={`M${right - r} ${c.y}a${r} ${r} 0 0 1 ${r} ${r}`} fill="none" stroke={RED} strokeWidth="3" />
              <T x={c.x + c.w / 2} y={c.y + 32} size={11} color={RED}>
                Radius of the
              </T>
              <T x={c.x + c.w / 2} y={c.y + 46} size={11} color={RED}>
                cut-out corner
              </T>
            </>
          )}
        </>
      )}
    </Frame>
  );
}

export function HoleDrawing() {
  return (
    <Frame label="A worktop from above. Both positions are measured to the centre of the hole.">
      {(ends) => (
        <>
          <Board />
          <circle cx={250} cy={92} r={24} fill="#fff" stroke={INK} strokeWidth="1.5" />
          <circle cx={250} cy={92} r={2.5} fill={RED} />
          <Arrow at={[B.x, 92, 246, 92]} ends={ends} />
          <T x={125} y={85}>
            Position of centre from left
          </T>
          <Arrow at={[250, B.y, 250, 88]} ends={ends} />
          <T x={242} y={44} anchor="end">
            Position of centre from back
          </T>
          <Arrow at={[226, 128, 274, 128]} ends={ends} />
          <T x={250} y={145}>
            Diameter
          </T>
        </>
      )}
    </Frame>
  );
}

export function IrregularDrawing({ shape }: { shape: "rectangle" | "circle" }) {
  const round = shape === "circle";
  return (
    <Frame label={round ? "A circular cut. Both positions are measured to its centre." : "A rectangular cut. Positions are measured to its nearest edges."}>
      {(ends) => (
        <>
          <Board />
          {round ? <circle cx={246} cy={100} r={34} fill="#fff" stroke={INK} strokeWidth="1.5" /> : <rect x={214} y={66} width={66} height={52} fill="#fff" stroke={INK} strokeWidth="1.5" />}
          {round && <circle cx={246} cy={100} r={2.5} fill={RED} />}
          <Arrow at={[B.x, round ? 100 : 92, round ? 242 : 214, round ? 100 : 92]} ends={ends} />
          <T x={round ? 112 : 117} y={round ? 93 : 85}>
            Position from the left
          </T>
          <Arrow at={[round ? 246 : 232, B.y, round ? 246 : 232, round ? 96 : 66]} ends={ends} />
          <T x={round ? 238 : 224} y={46} anchor="end">
            Position from the back
          </T>
          {round ? (
            <>
              <Arrow at={[249, 102, 270, 124]} ends={ends} />
              <T x={246} y={151}>
                Radius of the cut-out
              </T>
            </>
          ) : (
            <>
              <Arrow at={[214, 128, 280, 128]} ends={ends} />
              <T x={247} y={144}>
                Length of the cut
              </T>
              <Arrow at={[289, 66, 289, 118]} ends={ends} />
              <T x={303} y={92} turn={90}>
                Width of the cut
              </T>
            </>
          )}
        </>
      )}
    </Frame>
  );
}

export function AngleDrawing() {
  return (
    <Frame label="A cut from a fixed corner. The depth is how much comes off at the other end." h={176}>
      {(ends) => (
        <>
          <Planks x={24} y={40} w={226} h={112} rows={5} />
          <path d="M24 40H250V72Z" fill="#fff" />
          <path d="M24 40H250" stroke={INK} strokeDasharray="4 3" fill="none" />
          <path d="M24 40L250 72" stroke={GREEN} strokeWidth="2.5" fill="none" />
          <circle cx={24} cy={40} r={4} fill={RED} />
          <T x={18} y={27} anchor="start" color={RED}>
            Fixed corner
          </T>
          <Arrow at={[260, 40, 260, 72]} ends={ends} />
          <T x={270} y={53} anchor="start">
            Depth of
          </T>
          <T x={270} y={68} anchor="start">
            Angle cut
          </T>
          <T x={137} y={168}>
            Here the worktop edge is Back
          </T>
        </>
      )}
    </Frame>
  );
}

export function EllipseDrawing() {
  return (
    <Frame label="The depth runs from the tip of the curve to where the straight edge starts.">
      {(ends) => (
        <>
          <Planks x={40} y={18} w={270} h={164} />
          <path d="M39 17H110A70 83 0 0 0 110 183H39Z" fill="#fff" />
          <path d="M310 18H110A70 82 0 0 0 110 182H310" fill="none" stroke={INK} strokeWidth="1.8" />
          <path d="M110 18V182" stroke={INK} strokeDasharray="5 4" />
          <Arrow at={[40, 100, 110, 100]} ends={ends} />
          <T x={78} y={92} bold>
            Depth
          </T>
          <T x={215} y={104}>
            Straight edges
          </T>
        </>
      )}
    </Frame>
  );
}

export function RadiusDrawing() {
  return (
    <Frame label="The radius runs along the edge, from the corner to where the curve starts.">
      {(ends) => (
        <>
          <Planks x={70} y={16} w={230} h={140} rows={5} />
          <path d="M69 60V157H171A101 97 0 0 1 70 60Z" fill="#fff" />
          <path d="M70 16V60A98 96 0 0 0 168 156H300" fill="none" stroke={INK} strokeWidth="1.8" />
          <path d="M70 60V156H168" fill="none" stroke={INK} strokeDasharray="4 3" />
          <Arrow at={[70, 170, 168, 170]} ends={ends} />
          <T x={119} y={188} bold>
            Radius
          </T>
          <T x={64} y={150} anchor="end" size={11}>
            Corner
          </T>
        </>
      )}
    </Frame>
  );
}

export function CutDrawing() {
  return (
    <Frame label="A stock board with two cuts: one across its length and one along its width." h={190}>
      {() => (
        <>
          <Planks x={16} y={16} w={298} h={138} />
          <path d="M226 16H314V154H16V112H226Z" fill="#dee2e6" opacity="0.75" />
          <path d="M226 10V160" stroke={GREEN} strokeWidth="2.5" />
          <path d="M10 112H226" stroke={GREEN} strokeWidth="2.5" />
          <T x={121} y={68} bold>
            Your worktop
          </T>
          <T x={270} y={68}>
            Offcut
          </T>
          <T x={121} y={138}>
            Offcut
          </T>
          <T x={226} y={178} color={GREEN} bold>
            First cut
          </T>
          <T x={84} y={178} color={GREEN} bold>
            Additional cut
          </T>
          <path d="M84 166V118" stroke={GREEN} strokeDasharray="3 3" />
        </>
      )}
    </Frame>
  );
}

export function SidesDrawing() {
  return (
    <Frame label="A worktop from above. Back is against the wall, Face is the side you stand at." h={186}>
      {() => (
        <>
          <Planks x={58} y={36} w={214} h={100} rows={5} />
          <path d="M58 136H272" stroke={GREEN} strokeWidth="5" />
          <T x={165} y={26}>
            Back
          </T>
          <T x={165} y={157} color={GREEN} bold>
            Face
          </T>
          <T x={50} y={90} anchor="end">
            Left
          </T>
          <T x={280} y={90} anchor="start">
            Right
          </T>
          <T x={165} y={176} size={11}>
            You stand here
          </T>
        </>
      )}
    </Frame>
  );
}

export function BarDrawing() {
  return (
    <Frame label="The underside of a worktop with two steel bars running from front to back." h={140}>
      {() => (
        <>
          <Planks x={14} y={14} w={302} h={94} rows={5} />
          {[52, 254].map((x) => (
            <g key={x}>
              <rect x={x} y={22} width={18} height={78} fill="#8f979d" stroke="#495057" />
              {[34, 48, 61, 74, 88].map((y) => (
                <circle key={y} cx={x + 9} cy={y} r={2} fill="#fff" stroke="#495057" strokeWidth="0.8" />
              ))}
            </g>
          ))}
          <T x={165} y={66}>
            Underside of the worktop
          </T>
          <T x={165} y={130}>
            2 brackets
          </T>
        </>
      )}
    </Frame>
  );
}

export function JointDrawing() {
  return (
    <Frame label="An L-shaped kitchen. Worktop A and Worktop B both need the joint where they meet." h={212}>
      {() => (
        <>
          <Planks x={20} y={14} w={290} h={76} rows={4} />
          <Planks x={20} y={90} w={76} h={108} rows={5} />
          <path d="M20 90H96" stroke={GREEN} strokeWidth="6" />
          <T x={200} y={56} bold>
            Worktop A
          </T>
          <T x={58} y={160} bold>
            Worktop B
          </T>
          <T x={108} y={118} anchor="start">
            On A, choose Bottom Left
          </T>
          <T x={108} y={138} anchor="start">
            On B, choose Middle Right
          </T>
          <T x={108} y={162} anchor="start" size={11}>
            Stand facing each worktop
          </T>
          <T x={108} y={177} anchor="start" size={11}>
            to tell its left from its right.
          </T>
        </>
      )}
    </Frame>
  );
}
