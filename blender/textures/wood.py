"""Solid wood boards, laid out from real rows of staves cut out of real photos.

Each row keeps its own staves and joints as they were photographed. Usage: wood.py [product ...]
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

from common import PX, crop, finish, flatten, load, recolour, save, stats, to8

W, ROWS, STAVE = 8192, 32, 40  # 4,000 x 1,280mm
DEBUG = os.environ.get("ROWS_DEBUG")
B = "shoot/{}__board{}.jpg"
FULL = (0, 0, 1, 1)
# photo, clean area, about how many staves down that area
WOODS = {
    "beech-worktop": dict(shop=(0, 0.36, 1, 1), src=[(B.format("beech-worktop", 0), (0.33, 0, 1, 1)), (B.format("beech-worktop", 1), (0.34, 0, 1, 1)), (B.format("beech-worktop", 2), (0, 0.4, 1, 1)), (B.format("beech-worktop", 4), (0, 0.38, 1, 1))]),
    "prime-beech-worktop": dict(shop=(0, 0.42, 1, 1), src=[(B.format("prime-beech-worktop", 0), (0, 0.42, 1, 1)), (B.format("prime-beech-worktop", 1), (0.4, 0, 1, 1)), (B.format("prime-beech-worktop", 2), (0, 0.42, 1, 1)), (B.format("prime-beech-worktop", 3), (0.34, 0, 1, 1))]),
    "oak-worktop": dict(shop=(0, 0.12, 0.58, 1), src=[("shop/oak-worktop__0.webp", (0, 0, 0.58, 1)), (B.format("oak-worktop", 0), (0.31, 0, 1, 1)), (B.format("oak-worktop", 1), (0, 0.56, 1, 1)), (B.format("oak-worktop", 2), (0.33, 0, 1, 1)), (B.format("oak-worktop", 3), (0, 0, 1, 0.42)), (B.format("oak-worktop", 5), (0.33, 0, 1, 1))]),
    "walnut-worktop": dict(shop=(0, 0.55, 1, 1), calm=0.8, src=[("shop/walnut-worktop__0.webp", (0, 0.55, 1, 1)), ("shop/walnut-worktop__0.webp", (0, 0, 0.4, 0.56)), ("shoot/walnut-worktop__sink.jpg", (0.02, 0.03, 0.42, 0.24)), ("shoot/walnut-worktop__sink.jpg", (0.7, 0.4, 0.99, 0.98)), ("shoot/walnut-worktop__sink.jpg", (0.46, 0.87, 0.99, 0.99))]),
    "iroko-worktop": dict(shop=(0, 0.36, 0.86, 1), src=[("shop/iroko-worktop__0.webp", (0, 0.33, 1, 1)), ("shoot/iroko-worktop__sink.jpg", (0.02, 0.03, 0.45, 0.25)), ("shoot/iroko-worktop__sink.jpg", (0.7, 0.4, 0.99, 0.97)), ("shoot/iroko-worktop__sink.jpg", (0.46, 0.3, 0.99, 0.47)), ("shoot/iroko-worktop__sink.jpg", (0.46, 0.9, 0.99, 0.99))]),
    "ash-worktop": dict(shop=(0, 0.35, 0.5, 1), calm=0.85, src=[("shop/ash-worktop__0.webp", (0, 0.33, 0.66, 1)), ("shoot/ash-worktop__sink.jpg", (0.72, 0.55, 0.99, 0.98)), ("shoot/ash-worktop__sink.jpg", (0.01, 0.2, 0.2, 0.41))]),
    "black-oak-worktop": dict(shop=FULL, src=[("shoot/black-oak-worktop__top0.jpg", FULL)]),
    "black-ash-worktop": dict(shop=(0, 0.6, 1, 1), src=[(B.format("black-ash-worktop", 2), FULL), (B.format("black-ash-worktop", 0), (0.34, 0, 1, 1)), (B.format("black-ash-worktop", 1), (0, 0.55, 1, 1))]),
    # A laminate with a printed stave pattern. The same method keeps its rows whole.
    "black-walnut-laminate-worktop": dict(shop=(0.02, 0.16, 0.66, 0.72), photo="flat01", src=[("shoot/black-walnut-laminate-worktop__top0.jpg", FULL)]),
}


def shop_colour(wood):
    w = WOODS[wood]
    return stats(crop(load(f"shop/{wood}__{w.get('photo', 0)}.webp"), w["shop"]))


def rows_of(im, hint=None):
    """Find the lines between rows of staves. Returns the straightened photo and the lines."""
    g0 = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    k = 900 / im.shape[1]
    small = cv2.resize(g0, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    h, w = small.shape

    def profile(g):
        d = 3
        blocks = np.stack([b.mean(1) for b in np.array_split(g, 30, axis=1)], 1)
        c = np.cumsum(np.vstack([np.zeros((1, blocks.shape[1])), blocks]), 0)
        p = np.zeros(g.shape[0])
        for y in range(d + 1, g.shape[0] - d - 1):
            up = (c[y] - c[y - d]) / d
            dn = (c[y + d] - c[y]) / d
            p[y] = np.abs(dn - up).mean()
        return p / (p.mean() + 1e-6)

    def best(p, pitch):
        """Lines about one pitch apart that sit on the strongest edges."""
        lo, hi = int(pitch * 0.94), int(np.ceil(pitch * 1.06))
        s = np.full(len(p), -1e9)
        back = np.full(len(p), -1)
        for y in range(len(p)):
            if y <= hi:
                s[y] = p[y]
            for q in range(max(0, y - hi), max(0, y - lo + 1)):
                if s[q] + p[y] > s[y]:
                    s[y], back[y] = s[q] + p[y], q
        end = max(range(max(0, len(p) - hi), len(p)), key=lambda y: s[y])
        out = [end]
        while back[out[-1]] >= 0:
            out.append(back[out[-1]])
        out = out[::-1]
        return sum(p[y] for y in out) / len(out), out

    found = None
    for a in np.arange(-1.6, 1.61, 0.2):
        M = cv2.getRotationMatrix2D((w / 2, h / 2), a, 1)
        p = profile(cv2.warpAffine(small, M, (w, h), borderMode=cv2.BORDER_REPLICATE))
        for pitch in hint or range(26, 110, 2):
            if h / pitch < 1.8:
                continue
            sc, ln = best(p, pitch)
            if found is None or sc > found[0]:
                found = (sc, a, pitch, ln)
    sc, a, pitch, ln = found
    M = cv2.getRotationMatrix2D((im.shape[1] / 2, im.shape[0] / 2), a, 1)
    return cv2.warpAffine(im, M, (im.shape[1], im.shape[0]), borderMode=cv2.BORDER_REPLICATE), [y / k for y in ln], pitch / k, a, sc


# Stave size in each photo, in pixels, read off the photo.
PITCH = {
    "beech-worktop__board0": 157, "beech-worktop__board1": 157, "beech-worktop__board2": 150, "beech-worktop__board4": 150,
    "prime-beech-worktop__board0": 212, "prime-beech-worktop__board1": 212, "prime-beech-worktop__board2": 337, "prime-beech-worktop__board3": 189,
    "oak-worktop__board0": 202, "oak-worktop__board1": 206, "oak-worktop__board2": 201, "oak-worktop__board3": 200, "oak-worktop__board5": 230,
    "walnut-worktop__board0": 230, "walnut-worktop__board1": 215, "black-oak-worktop__top0": 238, "black-walnut-laminate-worktop__top0": 229,
    "black-ash-worktop__board0": 200, "black-ash-worktop__board1": 200, "black-ash-worktop__board2": 200, "iroko-worktop__0": 98, "ash-worktop__0": 83, "walnut-worktop__0": 87, "oak-worktop__0": 93,
}


def pitch_hint(name, rect, im):
    k = 900 / im.shape[1]
    guess = PITCH.get(name.split("/")[1].rsplit(".", 1)[0], 95.5)  # sink photos: 2.39 pixels to the millimetre
    return [guess * f * k for f in np.arange(0.93, 1.08, 0.01)]


def strips(wood):
    w = WOODS[wood]
    target = shop_colour(wood)
    out, notes = [], []
    for name, rect in w["src"]:
        im = flatten(crop(load(name), rect), order=2, tint="sink" in name)
        im = recolour(im, target, lo=0.6, hi=w.get("calm", 1.15))
        im, lines, pitch, a, sc = rows_of(im, pitch_hint(name, rect, im))
        notes.append((name.split("__")[1], len(lines) - 1, round(pitch), round(a, 1), round(sc, 2)))
        if DEBUG:
            v = (np.clip(im, 0, 1) * 255).astype(np.uint8).copy()
            for y in lines:
                cv2.line(v, (0, int(y)), (v.shape[1], int(y)), (0, 0, 255), 4)
            cv2.imwrite(f"{DEBUG}/{name.split('/')[1][:-4]}_{len(notes)}.jpg", cv2.resize(v, (700, int(700 * v.shape[0] / v.shape[1]))))
        scale = STAVE * PX / pitch
        for y0, y1 in zip(lines, lines[1:]):
            m = max(1, 0.015 * pitch)
            s = im[int(round(y0 + m)) : int(round(y1 - m))]
            m2 = int(0.03 * pitch) + int(abs(np.tan(np.radians(a))) * im.shape[0]) + 1
            s = s[:, m2 : im.shape[1] - m2]
            out.append(to8(cv2.resize(s, (int(s.shape[1] * scale), 82), interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)))
    return out, notes


def lay(wood, rng):
    pool, notes = strips(wood)
    edges = np.round(np.arange(ROWS + 1) * STAVE * PX).astype(int)
    H = edges[-1]
    out = np.zeros((H, W, 3), np.uint8)
    used = [[] for _ in pool]
    for r in range(ROWS):
        x = -int(rng.integers(0, 700))
        first = True
        while x < W:
            far = [min([min(abs(x - ux), W - abs(x - ux)) / 900 + min(abs(r - ur), ROWS - abs(r - ur)) / 2.5 for ux, ur in u] or [99]) + rng.random() * 0.8 for u in used]
            i = int(np.argmax(far))
            s = pool[i]
            if rng.random() < 0.5:
                s = s[:, ::-1]
            if rng.random() < 0.5:
                s = s[::-1]
            used[i].append((x, r))
            n = s.shape[1]
            h = edges[r + 1] - edges[r]
            t = cv2.resize(s, (n, h), interpolation=cv2.INTER_LINEAR) if h != s.shape[0] else s.copy()
            t[:1] = (t[:1] * 0.9).astype(np.uint8)
            t[:, :1] = (t[:, :1] * 0.86).astype(np.uint8)
            c0, c1 = max(x, 0), min(x + n, W)
            if c1 > c0:
                out[edges[r] : edges[r + 1], c0:c1] = t[:, c0 - x : c1 - x]
            x += n
            first = False
    return out, notes


def make(wood):
    im, notes = lay(wood, np.random.default_rng(7))
    # Finish on the shop photo's colour exactly.
    target = shop_colour(wood)
    im = finish(im, target)
    return wood, save(im, wood), notes


if __name__ == "__main__":
    todo = sys.argv[1:] or list(WOODS)
    with ProcessPoolExecutor(min(2, len(todo))) as p:
        for r in p.map(make, todo):
            print(r)
