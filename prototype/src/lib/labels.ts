// Keeps the labels over the 3D view from covering each other. Screen pixels, no 3D code in here.

export interface Tag {
  id: string;
  /** Centre of the label on screen, and its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  bad?: boolean;
  /** Labels of one group join up when they would overlap: "Hole" 1 and "Hole" 2 become "Holes 1 and 2". */
  group?: { key: string; name: string; n?: number };
  /** Which way it moves to get clear of another label. */
  move: "up" | "down";
}
export interface Joined {
  key: string;
  text: string;
  bad: boolean;
  ids: string[];
}
const GAP = 4;
export type Box = Pick<Tag, "x" | "y" | "w" | "h">;
const hit = (a: Box, b: Box) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + GAP && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + GAP;

function joinedText(name: string, n: number[]) {
  if (!n.length) return name;
  const s = [...n].sort((a, b) => a - b);
  return s.length === 1 ? `${name} ${s[0]}` : `${name}s ${s.slice(0, -1).join(", ")} and ${s[s.length - 1]}`;
}

/** Which labels to join. Goes by each label's own size, so nothing flickers once they have joined. */
export function join(tags: Tag[]): Joined[] {
  const out: Joined[] = [];
  const left = tags.filter((t) => t.group);
  while (left.length) {
    const set = [left.shift()!];
    for (let i = 0; i < set.length; i++)
      for (let k = left.length - 1; k >= 0; k--)
        if (left[k].group!.key === set[i].group!.key && hit(set[i], left[k])) set.push(...left.splice(k, 1));
    if (set.length < 2) continue;
    const ids = set.map((t) => t.id).sort();
    const { key, name } = set[0].group!;
    out.push({ key: `${key}:${ids.join()}`, ids, bad: set.some((t) => t.bad), text: joinedText(name, set.flatMap((t) => t.group!.n ?? [])) });
  }
  return out;
}

/**
 * Moves labels up or down until none overlap each other or a `fixed` one. Returns the new y of each. None is pushed
 * above `top`.
 */
export function spread(tags: Tag[], top = -Infinity, fixed: Box[] = []): Map<string, number> {
  const placed: Box[] = [...fixed];
  const out = new Map<string, number>();
  // Settle the label nearest the free side last, so the pile grows away from the worktop.
  const order = [...tags].sort((a, b) => (a.move === "up" ? b.y - a.y : a.y - b.y) || a.x - b.x);
  for (const t of order) {
    const at = { ...t };
    for (let tries = 0; tries < 20; tries++) {
      const block = placed.find((p) => hit(at, p));
      if (!block) break;
      const step = (block.h + at.h) / 2 + GAP;
      if (at.move === "up" && block.y - step - at.h / 2 < top) at.move = "down";
      at.y = block.y + (at.move === "up" ? -step : step);
    }
    placed.push(at);
    out.set(at.id, at.y);
  }
  return out;
}
