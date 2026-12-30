"use client";
// Which board a worktop is cut from, and how the main cut and the kept offcuts come out of it.
import { useId } from "react";
import { mm, pounds, sizeName, type Board } from "@/lib/catalogue";
import { isHeld, offcutsOf, pickedBoard, stuffOf, topName, withBoard, type Design } from "@/lib/design";
import type { Top } from "@/lib/layout";
import { fit } from "@/lib/offcuts";
import { cutsOf, keepsOffcut, ownerOf, planOf, sharedWith, stock } from "@/lib/pricing";
import { useStore } from "@/store";

const nameOf = (b: Board) => `${sizeName(b.length, b.width, b.thickness)}, ${pounds(b.price)}`;

/** Shows the board we chose, or the one they picked, and lets them change it. */
export function CutFrom({ d, t }: { d: Design; t: Top }) {
  const set = useStore((s) => s.set);
  const id = useId();
  const picked = pickedBoard(d, t.id);
  // Held on a shared board by the offcuts kept from it. We chose that board, so it still reads as our choice.
  const now = planOf(d, t);
  const held = isHeld(d, t.id) && now.ok && !!now.share;
  const ours = held ? now : planOf(withBoard(d, t.id, null), t);
  if (!ours.ok) return null;
  const all = stock(stuffOf(d, t.id))
    .filter((b) => b.length >= t.length && b.width >= t.depth)
    .sort((a, b) => a.price - b.price);
  const key = (b: { length: number; width: number }) => `${b.length}x${b.width}`;
  const fits = !held && picked && all.some((b) => key(b) === key(picked));
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm">
        Cut from
      </label>
      <select
        id={id}
        value={fits ? key(picked) : ""}
        onChange={(e) => {
          const b = all.find((x) => key(x) === e.target.value) ?? null;
          set((x) => withBoard(x, t.id, b));
        }}
        className="h-12 w-full rounded-lg border border-line-2 bg-white px-3 text-base outline-leaf"
      >
        <option value="">Our choice: {ours.pieces.map((p) => nameOf(p.board)).join(" + ")}</option>
        {all.map((b) => (
          <option key={key(b)} value={key(b)}>
            {nameOf(b)}
          </option>
        ))}
      </select>
      {!fits && ours.share && <p className="mt-1 text-[13px] text-ink-2">Shared with {sharedWith(d, ours, t.id)}, so you pay for one board.</p>}
    </div>
  );
}

/** The board from above: the main cut, each kept offcut, and what is left over. */
export function BoardMap({ d, t, even, only, className = "" }: { d: Design; t: Top; /** One of its two boards, counted from 1. */ only?: number; /** Every worktop that shares the board looks the same, not just this one. */ even?: boolean; className?: string }) {
  const id = useId();
  const plan = planOf(d, t);
  // Worktops that share a board are drawn together, with the one it is counted with in the corner.
  const share = plan.ok ? plan.share : undefined;
  const first = share?.tops[0];
  const all = cutsOf(plan, t);
  const cuts = all.map((c, board) => ({ ...c, n: board })).filter((c) => !only || c.n === only - 1);
  if (!cuts.length || (plan.ok && plan.pieces.every((p) => !p.cuts))) return null;
  const owner = ownerOf(plan, t.id);
  const kept = offcutsOf(d, owner);
  const asIs = keepsOffcut(d, plan, t.id) && !kept.length;
  const mine = (i: number) => even || share?.tops[i].id === t.id;
  // Offcuts that do not fit yet are left out, but the other worktops still show.
  const spots = fit(all, kept).spots ?? fit(all, []).spots;
  const GAP = 160;
  const wide = Math.max(...cuts.map((c) => c.board.length));
  const tops = cuts.map((_, i) => cuts.slice(0, i).reduce((a, c) => a + c.board.width + GAP, 0));
  const high = tops[tops.length - 1] + cuts[cuts.length - 1].board.width;
  // Letters the same size on screen whatever the board.
  const u = Math.max(wide, high * 1.6) / 340;
  const main = topName(d, share ? first!.id : t.id);
  const label = `${cuts.map((c) => `${main} is ${mm(c.main.length)} × ${mm(c.main.width)}mm, cut from a ${mm(c.board.length)} × ${mm(c.board.width)}mm board`).join(". ")}.${share ? ` ${sharedWith(d, plan, first!.id)} ${share.tops.length > 2 ? "come" : "comes"} from the same board.${kept.length ? ` ${kept.length} ${kept.length === 1 ? "offcut is" : "offcuts are"} kept from what is left.` : ""}` : spots?.length ? ` ${spots.length} ${spots.length === 1 ? "offcut comes" : "offcuts come"} from what is left.` : ""}`;
  const text = (x: number, y: number, w: number, h: number, s: string, color: string, weight = 600) =>
    s.length * 6.4 * u < w && 13 * u < h ? (
      <text x={x + w / 2} y={y + h / 2} dy="0.36em" fontSize={11 * u} fontWeight={weight} textAnchor="middle" fill={color}>
        {s}
      </text>
    ) : null;
  const line = { stroke: "#212529", strokeWidth: 1.2 * u };
  return (
    <svg viewBox={`${-2 * u} ${-2 * u} ${wide + 4 * u} ${high + 4 * u}`} role="img" aria-label={label} className={`block max-h-56 w-full shrink-0 ${className}`}>
      <defs>
        <pattern id={id} width={8 * u} height={8 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2={8 * u} stroke="#ced4da" strokeWidth={u} />
        </pattern>
      </defs>
      {cuts.map((c, i) => (
        <g key={i} transform={`translate(0 ${tops[i]})`}>
          <rect width={c.board.length} height={c.board.width} fill={asIs ? "#f7ecdd" : `url(#${id})`} stroke="#6c757d" strokeWidth={u} strokeDasharray={`${4 * u} ${3 * u}`} />
          <rect width={c.main.length} height={c.main.width} fill={!share || mine(0) ? "#d9b98c" : "#e6f1ec"} {...line} />
          {text(0, 0, c.main.length, c.main.width, share ? main : `${mm(c.main.length)} × ${mm(c.main.width)}`, "#212529")}
          {asIs && !share && text(c.main.length, 0, c.board.length - c.main.length, c.board.width, "Offcut", "#495057", 500)}
          {asIs && !share && text(0, c.main.width, c.main.length, c.board.width - c.main.width, "Offcut", "#495057", 500)}
          {spots
            ?.filter((s) => s.board === c.n)
            .map((s) => {
              // Below zero is another worktop from the same board.
              const other = s.id < 0 ? -1 - s.id : 0;
              const at = kept.findIndex((x) => x.id === s.id);
              const o = other ? share!.tops[other] : kept[at];
              const long = other ? topName(d, share!.tops[other].id) : `Offcut ${at + 1}`;
              return (
                <g key={s.id}>
                  <rect x={s.x} y={s.y} width={o.length} height={o.width} fill={other ? (mine(other) ? "#d9b98c" : "#e6f1ec") : share ? "#f7ecdd" : "#e6f1ec"} {...line} />
                  {text(s.x, s.y, o.length, o.width, long, "#093b32") ?? text(s.x, s.y, o.length, o.width, other ? share!.tops[other].id : String(at + 1), "#093b32")}
                </g>
              );
            })}
        </g>
      ))}
    </svg>
  );
}

/** The two boards that make one worktop, numbered as they are in the 3D and on the drawings. */
export function PairList({ boards }: { boards: { board: Board; length: number }[] }) {
  return (
    <span className="block space-y-1.5">
      {boards.map(({ board, length }, i) => (
        <span key={i} className="flex items-center gap-2.5">
          <span className="shrink-0 rounded bg-fill px-1.5 text-xs font-semibold text-ink-2">Board {i + 1}</span>
          <span className="flex-1">
            {sizeName(board.length, board.width, board.thickness)}
            {board.length !== length && <span className="text-ink-2">, cut to {mm(length)}mm</span>}
          </span>
          <span>{pounds(board.price)}</span>
        </span>
      ))}
    </span>
  );
}
