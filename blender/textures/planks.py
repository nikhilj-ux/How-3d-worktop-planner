"""Full stave oak. Each plank runs the whole length of the worktop, with no joints along it.

Planks are cut out of real photos and carried on lengthways. Where two pieces of the same plank meet, the join
follows the path where they already look alike, so the grain flows through. Usage: planks.py [product ...]
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

from common import PX, crop, finish, flatten, load, recolour, save, stats, to8

W, H = 8192, 2621
R, S = "full-stave-deluxe-rustic-oak-worktop", "full-stave-deluxe-oak-worktop"
B = "shoot/{}__board{}.jpg"
T0, T1 = "shoot/{}__raw0.jpg", "shoot/{}__raw1.jpg"
full = lambda *ys: [(0.004, y0, 0.996, y1) for y0, y1 in ys]
# Photo, pixels to the millimetre, then each plank: left, top, right, bottom as fractions.
# On the shop, the first photo of each of these two shows the other one's board. The colour is taken from the photo
# that shows the right board, and the planks from photos filed under the right name.
PLANKS = {
    R: dict(shop=(f"shop/{S}__0.webp", (0, 0.45, 1, 1)), knots=0.45, src=[
        (T0.format(R), 2.8, full((0.077, 0.187), (0.194, 0.311), (0.32, 0.441), (0.45, 0.585), (0.593, 0.737), (0.746, 0.9))),
        (T1.format(R), 2.8, full((0.0, 0.109), (0.117, 0.226), (0.236, 0.354), (0.362, 0.488), (0.496, 0.63), (0.64, 0.779), (0.79, 0.935))),
    ]),
    S: dict(shop=(f"shop/{R}__0.webp", (0, 0, 1, 0.55)), knots=0.3, src=[
        (T0.format(S), 3.75, full((0.02, 0.112), (0.12, 0.3), (0.306, 0.49), (0.5, 0.692), (0.7, 0.915))),
        (T1.format(S), 2.8, full((0.0, 0.075), (0.083, 0.19), (0.2, 0.34), (0.348, 0.484), (0.49, 0.635), (0.642, 0.795), (0.803, 0.965))),
    ]),
}


def clean_parts(p):
    """The stretches of a plank with no big knots, long enough to carry it on without the knots repeating."""
    g = cv2.cvtColor(p, cv2.COLOR_BGR2GRAY)
    dark = cv2.morphologyEx((g < cv2.blur(g, (401, 81)) * 0.72).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    bad = cv2.dilate((dark.sum(0) > 7).astype(np.uint8)[None], np.ones((1, 121), np.uint8))[0]
    edges = np.flatnonzero(np.diff(np.concatenate([[1], bad, [1]]).astype(int)))
    parts = [p[:, a:b] for a, b in zip(edges[::2], edges[1::2]) if b - a > 640]
    return parts or [p]


def seam(a, b):
    """Blend two overlapping pieces along the path where they differ least, top to bottom."""
    e = cv2.GaussianBlur(((a - b) ** 2).sum(2), (0, 0), 1.5)
    h, w = e.shape
    c = e.copy()
    for y in range(1, h):
        p = np.pad(c[y - 1], 1, constant_values=1e9)
        c[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    x = int(c[-1].argmin())
    m = np.zeros((h, w), np.float32)
    for y in range(h - 1, -1, -1):
        m[y, x:] = 1
        if y:
            lo = max(0, x - 1)
            x = lo + int(c[y - 1][lo : x + 2].argmin())
    m = cv2.GaussianBlur(m, (0, 0), 5)[..., None]
    return a * (1 - m) + b * m


def carry_on(p, length, rng, knots):
    """Make a plank longer with pieces of itself."""
    over = 260
    clean = clean_parts(p)
    out = p.copy()
    while out.shape[1] < length:
        tail = cv2.blur(out[:, -over:], (41, 5))
        best = None
        for _ in range(10):
            q = p if rng.random() < knots else clean[int(rng.integers(len(clean)))]
            if rng.random() < 0.5:
                q = q[:, ::-1]
            s = int(rng.integers(0, max(1, q.shape[1] - over - 300)))
            d = float(((tail - cv2.blur(q[:, s : s + over], (41, 5))) ** 2).mean())
            if best is None or d < best[0]:
                best = (d, q, s)
        _, q, s = best
        out = np.concatenate([out[:, :-over], seam(out[:, -over:], q[:, s : s + over]), q[:, s + over :]], 1)
    return out[:, :length]


def make(wood):
    rng = np.random.default_rng(5)
    w = PLANKS[wood]
    target = stats(crop(load(w["shop"][0]), w["shop"][1]))
    pool = []
    for name, ppm, rects in w["src"]:
        im = load(name)
        for r in rects:
            p = recolour(flatten(crop(im, r), order=2), target, hi=1.0)
            pool.append(cv2.resize(p, None, fx=PX / ppm, fy=PX / ppm, interpolation=cv2.INTER_AREA))
        del im
    out = np.zeros((H, W, 3), np.uint8)
    y, last, count, lines = 0, -1, [0] * len(pool), []
    while y < H:
        order = [i for i in rng.permutation(len(pool)) if i != last]
        i = min(order, key=lambda j: count[j])
        last = i
        count[i] += 1
        p = pool[i]
        # Planks are 60 to 150mm wide.
        wide = int(min(p.shape[0], rng.integers(int(75 * PX), int(145 * PX))))
        if H - y - wide < 62 * PX:
            wide = min(H - y, p.shape[0]) if H - y <= 150 * PX else int((H - y) / 2)
        wide = min(wide, p.shape[0], H - y)
        top = int(rng.integers(0, p.shape[0] - wide + 1))
        p = p[top : top + wide]
        if rng.random() < 0.5:
            p = p[::-1]
        over = 500
        if 0 < H - y - wide < 50 * PX:  # the last plank takes up what is left, so no sliver shows
            p = cv2.resize(p, (p.shape[1], H - y), interpolation=cv2.INTER_CUBIC)
            wide = H - y
        long = carry_on(p, W + over, rng, w["knots"])
        # Join the far end to the start, so the picture repeats without a line.
        long = np.concatenate([seam(long[:, W:], long[:, :over]), long[:, over:W]], 1)
        long = np.roll(long, int(rng.integers(0, W)), 1) * float(1 + rng.normal(0, 0.03))
        long[:1] *= 0.86
        out[y : y + wide] = to8(long)
        lines.append(y)
        y += wide
    return wood, save(finish(out, target), wood), [round(1280 * y / H, 1) for y in lines]


if __name__ == "__main__":
    todo = sys.argv[1:] or list(PLANKS)
    with ProcessPoolExecutor(min(2, len(todo))) as p:
        for r in p.map(make, todo):
            print(r)
