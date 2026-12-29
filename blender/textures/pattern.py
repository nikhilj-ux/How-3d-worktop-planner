"""Marble, stone, terrazzo and plain worktops.

Each picture starts from the largest real area we have. For most, that is the sink photo (about 1,250 x 850mm of a
real board) with the sharp straight-down photos laid over it exactly where they belong. It is then carried on in
large pieces, chosen so the veins meet, along paths where the two pieces already look alike. The result repeats
without a line. Usage: pattern.py [product ...]
"""
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

from common import PX, crop, finish, flatten, lab, load, logstats, recolour, save, stats, to8

BIG, MEDIUM, FINE = (8192, 2662), (4096, 2662), (2048, 2048)  # 4,000 x 1,300mm, 2,000 x 1,300mm, 1,000 x 1,000mm
OCT, JAN, APR, DEC, FRONT = 6.03, 8.35, 3.33, 6.87, 2.07  # pixels to the millimetre in each photo shoot
SPLASH = (0.02, 0.16, 0.66, 0.72)  # the clear part of the shop's front-on laminate photos
ANY = "any"  # may be turned and mirrored freely


def top(ppm, name="top0", turn=0, r=(0.01, 0.01, 0.99, 0.99)):
    return dict(name=name, ppm=ppm, turn=turn, r=r)


# size: the finished picture. sink: the sink's place in the sink photo, on a 326-wide grid. patch: piece size in mm.
P = {
    # Its close-ups show the boldest veins, which a real kitchen has few of, so most of it comes from the sink photo.
    "gold-vein-compact": dict(size=BIG, neutral=0.75, ground=1, spare=0.45, tint=0.75, sink=(40, 99, 144, 204), tops=[top(JAN)], patch=760, spin=(-8, 8), mirror=1, vary=0.5, soften=0.62),
    "athena-marble-compact": dict(tint=0.75, size=BIG, ground=1, spare=0.3, sink=(45, 70, 158, 185), tops=[top(8.58, turn=90), top(FRONT, "front", r=(0.3, 0.3, 0.995, 0.53))], patch=600, spin=(-6, 6)),
    "beige-gold-compact": dict(tint=0.75, size=BIG, ground=1, spare=0.3, sink=(44, 82, 159, 198), tops=[top(APR, turn=90)], patch=600, spin=(-12, 12), mirror=1),
    "bella-bianche-compact": dict(tint=0.75, size=BIG, ground=1, spare=0.2, sink=(41, 88, 143, 191), tops=[top(OCT), top(OCT, "top1")], patch=520, spin=(-4, 4)),
    "calacatta-marble-compact": dict(size=BIG, grooves="skip", spare=0.3, sink=(39, 109, 137, 207), tops=[top(JAN)], patch=560, spin=(-6, 6)),
    "magma-rodolit-compact": dict(lift=1.2, strong=1.15, size=BIG, sink=(39, 78, 144, 183), dark=1, tops=[top(OCT)], patch=440),
    "black-gold-compact": dict(lift=1.15, size=BIG, sink=(40, 75, 144, 181), dark=1, tops=[top(OCT)], patch=440),
    "carrera-marble-compact-white-core": dict(tint=0.75, size=BIG, ground=1, spare=0.15, sink=(41, 84, 150, 194), tops=[top(OCT), top(OCT, "top1"), top(OCT, "top2")], patch=560, spin=(-6, 6)),
    # Only one close-up exists, about 360mm across, so this one repeats soonest.
    "creamy-carrara-compact": dict(size=BIG, tint=0.6, ground=1, tops=[top(8.4)], patch=330, spin=(-7, 7), vary=0.45),
    "volcanic-gold-compact": dict(shop=("shoot/volcanic-gold-compact__front.jpg", (0.05, 0.38, 0.7, 0.6)), size=BIG, ground=1, tops=[top(8.44, turn=90), top(6.38, "near", r=(0.02, 0.02, 0.98, 0.98)), top(FRONT, "front", r=(0.01, 0.34, 0.99, 0.62))], patch=490, mirror=1, spin=(-10, 10)),
    "copper-stone-compact": dict(shop=("shop/copper-stone-compact__1.webp", (0.02, 0.05, 0.45, 0.6)), size=BIG, tops=[top(3.0), top(3.0, "top1", r=(0.22, 0.02, 0.98, 0.98))], patch=420, mirror=1),
    "cloudy-cement-compact-laminate": dict(neutral=0.4, tint=0.4, size=BIG, sink=(42, 81, 153, 194), tops=[top(OCT)], patch=440, mirror=1),
    "terra-concrete-compact-laminate": dict(neutral=0.6, tint=0.4, size=BIG, sink=(40, 79, 146, 186), dark=1, tops=[top(OCT, turn=-90)], patch=440, mirror=1, vary=1.0),
    "grey-crystal-compact": dict(tint=0.4, size=MEDIUM, tops=[top(DEC)], patch=330, mirror=1),
    "distressed-oak-compact-laminate": dict(size=BIG, tops=[top(OCT)], patch=420, mirror=1),
    "terrazzo-worktop-compact-laminate": dict(size=MEDIUM, tops=[top(OCT)], patch=300, turns=ANY),
    "crystal-spark-compact": dict(tint=0.75, size=MEDIUM, tops=[top(OCT)], patch=300, turns=ANY),
    "lava-stone-compact": dict(soften=0.72, lift=1.35, size=MEDIUM, tops=[dict(name="shop/lava-stone-compact__1.webp", ppm=2.01, turn=0, r=(0.01, 0.01, 0.99, 0.99))], patch=300, turns=ANY),
    "white-quartz-compact": dict(tint=0.75, size=FINE, tops=[top(OCT)], patch=280, turns=ANY),
    "white-terrazzo-compact": dict(tint=0.75, size=FINE, tops=[top(OCT)], patch=280, turns=ANY),
    "lucida-white-compact": dict(tint=0.75, size=FINE, tops=[top(OCT)], patch=280, turns=ANY),
    "pure-black-compact": dict(lift=1.35, strong=2.4, size=FINE, tops=[top(APR)], patch=260),
    "calacatta-veined-solid-surface": dict(neutral=0.8, size=BIG, grooves="skip", ground=1, spare=0.3, sink=(39, 122, 142, 224), tops=[top(JAN, turn=90), top(JAN, "top1", turn=90)], patch=440, mirror=1, spin=(-14, -7, 7, 14)),
    "carrara-solid-surface": dict(neutral=0.6, shop=("shop/carrara-solid-surface__0.webp", (0.42, 0.08, 1, 1)), contrast=2.4, size=BIG, grooves="skip", ground=1, spare=0.2, sink=(39, 92, 138, 190), tops=[top(OCT)], patch=480),
    "white-sparkle": dict(neutral=0.6, size=FINE, tops=[dict(name="shop/white-sparkle__flat03.webp", ppm=2.6, turn=0, r=(0.01, 0.01, 0.99, 0.99))], patch=260, turns=ANY),
    "white-veilstone-laminate": dict(neutral=1.0, cast=(-0.05, -0.022, 0.0), shop=("shop/white-veilstone-laminate__flat01.webp", SPLASH), size=BIG, tops=[top(5.9), top(FRONT, "front", r=(0.01, 0.27, 0.99, 0.64))], patch=360, mirror=1),
    "bella-bianche-laminate": dict(shop=("shop/bella-bianche-laminate__flat01.webp", SPLASH), size=BIG, ground=1, tops=[top(5.2)], patch=400, spin=(-4, 4)),
    "full-stave-rustic-oak-laminate": dict(shop=("shop/full-stave-rustic-oak-laminate__flat01.webp", SPLASH), size=BIG, tops=[top(5.2)], patch=400, mirror=1),
    "greek-marble-laminate": dict(size=BIG, like="athena-marble-compact", shop=("shop/greek-marble-laminate__flat01.webp", SPLASH)),
    "italian-marble-laminate": dict(soften=0.62, contrast=2.2, shop=("shop/italian-marble-laminate__flat01.webp", SPLASH), size=BIG, tops=[top(FRONT, "front", r=(0.005, 0.245, 0.995, 0.645))], patch=500, spin=(-6, 6)),
    "distressed-oak": dict(shop=("shop/distressed-oak__flat01.webp", SPLASH), size=BIG, tops=[top(5.85)], patch=400, mirror=1),
    "black-granite-laminate": dict(strong=1.7, lift=1.15, size=FINE, squash=1.35, tops=[top(7.6, "corner", r=(0.22, 0.03, 0.97, 0.4))], patch=200, turns=ANY, shop=("shop/black-granite-laminate__0.webp", (0.1, 0.05, 0.9, 0.5))),
    "grey-slate-laminate-worktop": dict(shop=("shop/grey-slate-laminate-worktop__flat01.webp", SPLASH), size=MEDIUM, tops=[top(5.32)], patch=320, turns=ANY),
    "trebbia-stone-laminate-worktop": dict(contrast=2.2, shop=("shop/trebbia-stone-laminate-worktop__flat01.webp", SPLASH), size=MEDIUM, tops=[top(6.17)], patch=320, turns=ANY),
    "black-sparkle-laminate": dict(shop=("shop/black-sparkle-laminate__0.webp", (0.35, 0.1, 0.9, 0.5)), size=FINE, tops=[dict(name="shop/black-sparkle-laminate__flatk.webp", ppm=2.3, turn=0, r=(0.01, 0.01, 0.99, 0.99))], patch=260, turns=ANY),
}


def path(s, name):
    return name if "/" in name else f"shoot/{s}__{name}.jpg"


def keypoints(im8):
    g = cv2.createCLAHE(4, (8, 8)).apply(cv2.cvtColor(im8, cv2.COLOR_BGR2GRAY))
    k, d = cv2.SIFT_create(6000, contrastThreshold=0.01).detectAndCompute(g, None)
    return np.float32([q.pt for q in k]), d


def register(top8, sink8):
    """Where a straight-down photo sits on the sink photo. Both are already at the same scale."""
    a, da = keypoints(top8)
    b, db = keypoints(sink8)
    m = [x for x, y in cv2.BFMatcher().knnMatch(da, db, k=2) if x.distance < 0.8 * y.distance]
    if len(m) < 12:
        return None, 0
    H, ok = cv2.estimateAffinePartial2D(a[[x.queryIdx for x in m]], b[[x.trainIdx for x in m]], ransacReprojThreshold=8, maxIters=20000, confidence=0.999)
    if H is None:
        return None, 0
    scale = float(np.hypot(H[0, 0], H[1, 0]))
    return (H, int(ok.sum())) if 0.9 < scale < 1.1 else (None, 0)


def fit_scale(im, ppm):
    k = PX / ppm
    return cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)


def grooves(im, x0, y0, x1, y1):
    """Find the six evenly spaced drainage grooves beside a sink, and say where each one is: top, bottom, left, right."""
    wide, high = x1 - x0, y1 - y0
    a, b = int(x1 + 0.1 * wide), int(x1 + 0.68 * wide)
    g = im[int(y0) : int(y1), a:b].min(2)
    row = np.median(g, 1)
    line = np.abs(row - cv2.medianBlur((row * 255).astype(np.uint8)[:, None], 2 * int(high * 0.03) + 1)[:, 0] / 255)
    line = cv2.GaussianBlur(line.astype(np.float32)[:, None], (0, 0), high * 0.006)[:, 0]
    best = (-1, 0, 0)
    for gap in np.arange(0.145, 0.185, 0.001) * high:
        for first in np.arange(0.03 * high, 0.16 * high, 1.0):
            at = (first + gap * np.arange(6)).astype(int)
            if at[-1] < len(line):
                v = float(np.minimum(line[at], np.median(line[at]) * 1.5).sum())
                if v > best[0]:
                    best = (v, first, gap)
    t = 0.036 * high
    return [(int(y - t), int(y + t), int(x1), int(x1 + 0.92 * wide)) for y in y0 + best[1] + best[2] * np.arange(6)]


def ground_of(im, ok=None):
    """The colour of the plain ground between the veins."""
    px = im[::4, ::4].reshape(-1, 3) if ok is None else im[ok > 0][::16]
    return np.median(px, 0)


def sources(s, c):
    """Real areas of the board as (8-bit picture, usable mask), at the finished scale and the right way round."""
    veined = c.get("ground")
    tops = []
    for t in c["tops"]:
        im = crop(load(path(s, t["name"])), t["r"])
        if "squash" in c:  # taken at a slant: stretch it back
            im = cv2.resize(im, None, fx=1, fy=c["squash"], interpolation=cv2.INTER_CUBIC)
        im = fit_scale(im, t["ppm"])
        im = flatten(im, order=3 if veined else 2, tint=bool(veined))
        if tops:
            im = np.clip(im * (ground_of(tops[0][0]) / ground_of(im)), 0, 1).astype(np.float32) if veined else recolour(im, tops[0][2], lo=0.9, hi=1.1)
        tops.append((im, t["turn"], stats(im)))
    ref = tops[0][2]
    notes, out, placed = [0] * len(tops), [], set()
    if "sink" in c:
        x0, y0, x1, y1 = c["sink"]
        sink = load(path(s, "sink"))
        u = sink.shape[1] / 326
        sink = fit_scale(sink, (x1 - x0) * u / 404)  # the opening is 404mm
        u = sink.shape[1] / 326
        ok = np.ones(sink.shape[:2], np.uint8)
        box = lambda a, b, p, q: ok.__setitem__((slice(max(0, int(b * u)), int(q * u)), slice(max(0, int(a * u)), int(p * u))), 0)
        box(x0 - 14, y0 - 6, x1 + 6, y1 + 14)  # sink and its shadow
        box(x0 + 6, y0 - 62, x0 + 84, y0)  # tap
        # The pattern carries on between the drainage grooves, so only the six thin lines are filled in.
        lines = grooves(sink, x0 * u, y0 * u, x1 * u, y1 * u)
        if c.get("grooves") == "skip":
            box(x1, y0, x1 + 97, y1)
            lines = []
        for ya, yb, xa, xb in lines:
            # Mirror the board from just above and just below each groove, and fade between the two.
            n = yb - ya
            w = np.linspace(0, 1, n)[:, None, None]
            w = np.clip((w - 0.3) / 0.4, 0, 1)
            sink[ya:yb, xa:xb] = sink[ya - n : ya, xa:xb][::-1] * (1 - w) + sink[yb : yb + n, xa:xb][::-1] * w
        g = cv2.GaussianBlur(sink.max(2), (0, 0), 30)
        ok[g > (1.35 * np.median(g[ok > 0]) if c.get("dark") else 0.985)] = 0  # the lamp's reflection
        ok[:6], ok[-6:], ok[:, :6], ok[:, -6:] = 0, 0, 0, 0
        sink = flatten(sink, ok > 0, order=2 if c.get("dark") else 4 if veined else 3, tint=True)
        if veined:
            sink = np.clip(sink * (ground_of(tops[0][0]) / ground_of(sink, ok)), 0, 1).astype(np.float32)
        else:
            m, sd = logstats(sink[ok > 0][:, None])
            k = float(np.clip(ref[1] / max(sd, 1e-4), 0.85, 1.25))
            sink = np.clip(np.exp((np.log(np.maximum(sink, 0.004)) - m) * k + ref[0]), 0, 1)
        sink[ok == 0] = ground_of(sink, ok)
        pad = int(420 * PX)
        base = cv2.copyMakeBorder(sink, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=[float(x) for x in ground_of(sink, ok)])
        good = cv2.copyMakeBorder(ok, pad, pad, pad, pad, cv2.BORDER_CONSTANT)
        for _ in range(2):  # a photo that does not meet the sink photo may meet one placed since
            for i, (im, _, _) in enumerate(tops):
                if i in placed:
                    continue
                H, n = register(to8(im), to8(base))
                notes[i] = max(notes[i], n)
                if n < 18:
                    continue
                placed.add(i)
                sz = (base.shape[1], base.shape[0])
                w = cv2.warpAffine(im, H, sz, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                mk = cv2.warpAffine(np.ones(im.shape[:2], np.uint8), H, sz, flags=cv2.INTER_NEAREST)
                mk = cv2.erode(mk, np.ones((7, 7), np.uint8))
                # Soften the change where the sharp photo ends on top of the wider one.
                f = np.clip(cv2.distanceTransform(mk, cv2.DIST_L2, 5) / 50, 0, 1)
                f[(mk > 0) & (good == 0)] = 1
                f = cv2.GaussianBlur(f.astype(np.float32), (0, 0), 6) * (mk > 0)
                f[(mk > 0) & (good == 0)] = 1
                base = (base * (1 - f[..., None]) + w * f[..., None]).astype(np.float32)
                good |= mk
        ys, xs = np.where(good > 0)
        out.append((to8(base[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]), good[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]))
    for i, (im, turn, _) in enumerate(tops):
        if i in placed:
            continue
        a = to8(im)
        if turn:
            a = cv2.rotate(a, cv2.ROTATE_90_CLOCKWISE if turn == 90 else cv2.ROTATE_90_COUNTERCLOCKWISE if turn == -90 else cv2.ROTATE_180)
        out.append((a, np.ones(a.shape[:2], np.uint8)))
    return out, ref, notes


def variants(srcs, c):
    """Each photo turned and mirrored in every way this pattern allows: (photo, matrix from copy to photo, size)."""
    out = []
    for i, (a, m) in enumerate(srcs):
        h, w = a.shape[:2]
        turns = [0, 180] + ([90, 270] if c.get("turns") == ANY else [])
        turns += [t + d for t in turns[:2] for d in c.get("spin", ())]
        for flip in (0, 1) if c.get("mirror") or c.get("turns") == ANY else (0,):
            for t in turns:
                r = np.radians(t)
                R = np.array([[np.cos(r), -np.sin(r)], [np.sin(r), np.cos(r)]])
                if flip:
                    R = R @ np.diag([-1.0, 1.0])
                box = np.abs(R) @ [w, h]
                cw, ch = int(round(box[0])), int(round(box[1]))
                A = np.zeros((2, 3))  # copy to photo
                A[:, :2] = R.T
                A[:, 2] = np.array([w / 2, h / 2]) - R.T @ [cw / 2, ch / 2]
                out.append((i, A, (cw, ch)))
    return out


def take(srcs, v, x0, y0, w, h):
    """A piece of one of those copies, at full size."""
    i, A, _ = v
    B = A.copy()
    B[:, 2] += A[:, :2] @ [x0, y0]
    return cv2.warpAffine(srcs[i][0], B, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)


def features(sm, ok=None):
    """What matters when matching: the veins, sharp and soft, and only a little of the plain ground."""
    l = lab(sm.astype(np.float32) / 255)
    if ok is not None and not ok.all():  # do not let missing areas look like veins
        w = ok.astype(np.float32)
        l = l * w[..., None]
        ground = cv2.GaussianBlur(l, (0, 0), 14) / (cv2.GaussianBlur(w, (0, 0), 14) + 1e-3)[..., None]
        l = np.where(w[..., None] > 0, l, ground)
    else:
        ground = cv2.GaussianBlur(l, (0, 0), 14)
    d = l - ground
    sharp = cv2.GaussianBlur(d[..., 0], (0, 0), 0.8)
    soft = cv2.GaussianBlur(np.abs(d[..., 0]) + np.abs(d[..., 1]) + np.abs(d[..., 2]), (0, 0), 3.0)
    tint = cv2.GaussianBlur(d[..., 2] + d[..., 1], (0, 0), 1.5)
    return np.stack([sharp, soft * 1.5, tint, ground[..., 0] * 0.25], 2).astype(np.float32)


def quilt(srcs, size, c, rng):
    W, H = size
    Q = 8  # look for matches at an eighth of the size
    vs = variants(srcs, c)
    small = []
    for i, A, (cw, ch) in vs:
        S = A.copy()
        S[:, :2] *= Q  # one step in the small copy is Q in the photo
        lo = cv2.GaussianBlur(srcs[i][0], (0, 0), Q * 0.4)
        kw = dict(flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        sm = cv2.warpAffine(lo, S, (cw // Q, ch // Q), borderMode=cv2.BORDER_REPLICATE, **kw)
        ok = cv2.warpAffine(cv2.erode(srcs[i][1], np.ones((9, 9), np.uint8)) * 255, S, (cw // Q, ch // Q), borderMode=cv2.BORDER_CONSTANT, borderValue=0, **kw) > 250
        f = features(sm, ok)
        small.append((f, ok.astype(np.float32)))
    worn = [np.zeros(ok.shape, np.float32) for _, ok in small]
    canvas = np.zeros((H, W, 3), np.uint8)
    done = np.zeros((H, W), np.uint8)
    limit = min(max(min(a.shape[:2]) for a, _ in srcs) - 30, min(max(a.shape[1] for a, _ in srcs) - 30, H - 20))
    side = min(int(c["patch"] * PX), limit) // Q * Q
    over = int(min(170 * PX, side * 0.36))
    nx, ny = int(np.ceil(W / (side - over))), int(np.ceil(H / (side - over)))

    def lay(X, Y, side, spare):
        """Find and lay one piece. `spare` is how much of the empty area it may leave for later."""
        n = side // Q
        iy, ix = np.ix_(np.arange(Y, Y + side) % H, np.arange(X, X + side) % W)
        now, dm = canvas[iy, ix], done[iy, ix]
        tm = (cv2.resize(dm.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA) > 0.99).astype(np.float32)
        need = 1 - tm
        if need.sum() < 1:
            return True
        if tm.any():
            fill = now.astype(np.float32)
            fill[dm == 0] = np.median(now[dm > 0], 0)
            t = features(cv2.resize(fill, (n, n), interpolation=cv2.INTER_AREA), tm > 0)
        found = []
        for vi, (f, ok) in enumerate(small):
            if min(ok.shape) < n:
                continue
            missing = cv2.matchTemplate(1 - ok, need, cv2.TM_CCORR)
            fits = missing <= spare * need.sum() + 0.5
            if not fits.any():
                continue
            if tm.any():
                d = cv2.matchTemplate(f, t, cv2.TM_SQDIFF, mask=np.repeat(tm[..., None], 4, 2)) / tm.sum()
            else:
                d = rng.random(missing.shape).astype(np.float32)
            wear = cv2.blur(worn[vi], (n, n), borderType=cv2.BORDER_CONSTANT)[n // 2 : n // 2 + d.shape[0], n // 2 : n // 2 + d.shape[1]]
            found.append((d, fits, wear + 1.5 * missing / need.sum(), vi))
        if not found:
            return False
        typical = np.median(np.concatenate([d[ok][::5] for d, ok, _, _ in found])) + 1e-6
        pick = None
        for d, ok, wear, vi in found:
            q = np.where(ok, d / typical + wear * c.get("vary", 0.6), 1e9)
            at = np.unravel_index(int(q.argmin()), q.shape)
            if pick is None or q[at] < pick[0]:
                pick = (float(q[at]), vi, at)
        _, vi, (py, px) = pick
        v = vs[vi]
        worn[vi][py : py + n, px : px + n] += 1
        y0, x0 = py * Q, px * Q
        if tm.any():  # settle to the nearest pixel or two
            win = take(srcs, v, x0 - 12, y0 - 12, side + 24, side + 24)
            half = lambda z: cv2.resize(z, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
            mh = (half(dm.astype(np.float32)) > 0.99).astype(np.float32)
            g = cv2.matchTemplate(half(win).astype(np.float32), half(now).astype(np.float32), cv2.TM_SQDIFF, mask=np.repeat(mh[..., None], 3, 2))
            gy, gx = np.unravel_index(int(g.argmin()), g.shape)
            y0, x0 = y0 - 12 + 2 * int(gy), x0 - 12 + 2 * int(gx)
        new = take(srcs, v, x0, y0, side, side)
        B = v[1].copy()
        B[:, 2] += v[1][:, :2] @ [x0, y0]
        have = cv2.warpAffine(srcs[v[0]][1], B, (side, side), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        have = cv2.erode(have, np.ones((9, 9), np.uint8), borderValue=1)
        # The same spot in every other copy of this photo is now used too.
        mid = v[1][:, :2] @ [x0 + side / 2, y0 + side / 2] + v[1][:, 2]
        for vj, (i2, A2, _) in enumerate(vs):
            if i2 == v[0] and vj != vi:
                u = np.linalg.solve(A2[:, :2], mid - A2[:, 2]) / Q
                a0, b0 = int(max(0, u[1] - n / 2)), int(max(0, u[0] - n / 2))
                worn[vj][a0 : int(max(0, u[1] + n / 2)), b0 : int(max(0, u[0] + n / 2))] += 1
        if tm.any() and c.get("bend", 1):
            new, have = bend(new, now, dm & have, have)
        new = new.astype(np.float32)
        old = now.astype(np.float32)
        on = (dm > 0) & (have > 0)
        if on.sum() > 500:
            # Ease out small differences in light, which would show as squares on a plain board.
            gain = (np.median(old[on][::9], 0) + 1) / (np.median(new[on][::9], 0) + 1)
            new = np.clip(new * np.clip(gain, 0.95, 1.05), 0, 255)
        use = have.copy()
        if on.any():
            # Look a little past the piece on every side. Otherwise a straight cut along its edge looks free.
            rim = 48
            jy, jx = np.ix_(np.arange(Y - rim, Y + side + rim) % H, np.arange(X - rim, X + side + rim) % W)
            around, dm2 = canvas[jy, jx], done[jy, jx]
            new2 = around.copy()
            new2[rim:-rim, rim:-rim] = np.where(have[..., None] > 0, new, old).astype(np.uint8)
            have2 = np.zeros(dm2.shape, np.uint8)
            have2[rim:-rim, rim:-rim] = have
            full = side + 2 * rim
            small_ = full // 4
            little = lambda z: cv2.resize(z, (small_, small_), interpolation=cv2.INTER_AREA)
            strong = lambda z: cv2.GaussianBlur(little(z), (0, 0), 1.0).astype(np.float32)
            m1, m2 = (little(dm2.astype(np.float32)) > 0.5).astype(np.uint8) * 255, (little(have2.astype(np.float32)) > 0.5).astype(np.uint8) * 255
            # Keep hold of a thin line of the old board all round, and of the middle of the new piece.
            m2[:rim // 4 + 2] = m2[-(rim // 4) - 2 :] = 0
            m2[:, : rim // 4 + 2] = m2[:, -(rim // 4) - 2 :] = 0
            if (m2 > 0).any():
                seams = cv2.detail_GraphCutSeamFinder("COST_COLOR").find([strong(around), strong(new2)], [(0, 0), (0, 0)], [m1, m2])
                keep = seams[1].get() if hasattr(seams[1], "get") else seams[1]
                use = (cv2.resize(keep, (full, full), interpolation=cv2.INTER_LINEAR)[rim:-rim, rim:-rim] > 127).astype(np.uint8) & have
            use[(dm == 0) & (have > 0)] = 1
        f = cv2.GaussianBlur(use.astype(np.float32), (0, 0), c.get("soft", 5))
        f = np.where(have > 0, f, 0)
        f = np.where((dm == 0) & (have > 0), 1, f)[..., None]
        canvas[iy, ix] = np.clip(old * (1 - f) + new * f + 0.5, 0, 255).astype(np.uint8)
        done[iy, ix] = dm | have
        return True

    for r in range(ny):
        for k in range(nx):
            X, Y = int(round(k * W / nx)), int(round(r * H / ny))
            for spare in (c.get("spare", 0.0), 0.35, 0.6):
                if lay(X, Y, side, spare):
                    break
    # Then fill the gaps left by sinks and taps.
    for reach in (side, int(side * 0.8), int(side * 0.6), int(side * 0.45), int(side * 0.3)):
        reach = max(reach // Q * Q, 20 * Q)
        for _ in range(60):
            gaps = cv2.resize((done == 0).astype(np.uint8), (W // 16, H // 16), interpolation=cv2.INTER_AREA)
            cnt, lab_, st, mid = cv2.connectedComponentsWithStats((gaps > 0).astype(np.uint8))
            if cnt < 2:
                break
            tried = False
            for g in np.argsort(-st[1:, 4]) + 1:
                ys, xs = np.where(lab_ == g)
                e = int(np.argmin(xs + ys))  # start from a corner of the gap, so there is plenty to match
                at = (int(xs[e] * 16 - reach * 0.35), int(ys[e] * 16 - reach * 0.35)) if max(st[g, 2], st[g, 3]) * 16 > reach * 0.6 else (int(mid[g][0] * 16 - reach / 2), int(mid[g][1] * 16 - reach / 2))
                before = int(done.sum())
                if lay(at[0] % W, at[1] % H, reach, 0.0) and int(done.sum()) > before:
                    tried = True
                    break
            if not tried:
                break
    left = float((done == 0).mean())
    if left:
        canvas = cv2.inpaint(canvas, (done == 0).astype(np.uint8), 5, cv2.INPAINT_TELEA) if left < 0.002 else canvas
    return canvas, f"pieces {round(side / PX)}mm, gaps {left:.4%}"


def bend(new, now, dm, have):
    """Nudge the veins of a new piece, near the join only, to meet the veins already there."""
    k = 0.25
    a = cv2.resize(now, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    b = cv2.resize(new, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    on = (cv2.resize(dm.astype(np.float32), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA) > 0.99).astype(np.uint8)
    a[on == 0] = b[on == 0]
    g = lambda z: cv2.createCLAHE(3, (4, 4)).apply(cv2.cvtColor(z, cv2.COLOR_BGR2GRAY))
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g(a), g(b), None)
    m = np.hypot(flow[..., 0], flow[..., 1])
    flow *= np.minimum(1, 11 / np.maximum(m, 1e-3))[..., None]  # at most about 20mm
    w = cv2.erode(on, np.ones((3, 3), np.uint8), borderValue=1).astype(np.float32)
    # Smooth it, and let it fade away into the piece.
    top = cv2.GaussianBlur(flow * w[..., None], (0, 0), 9)
    flow = top / (cv2.GaussianBlur(w, (0, 0), 9) + 0.12)[..., None]
    flow = cv2.resize(flow, (new.shape[1], new.shape[0]), interpolation=cv2.INTER_CUBIC) / k
    yy, xx = np.mgrid[0 : new.shape[0], 0 : new.shape[1]].astype(np.float32)
    X, Y = xx + flow[..., 0], yy + flow[..., 1]
    moved = cv2.remap(cv2.erode(have, np.ones((5, 5), np.uint8), borderValue=1), X, Y, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT)
    return cv2.remap(new, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT), moved


def even_ground(im8, strength=0.8):
    """Take the last faint squares out of the plain ground of a marble. Veins are left out of the sums."""
    k = 1 / 16
    sm = cv2.resize(im8, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32)
    g = np.median(sm.reshape(-1, 3), 0)
    w = np.exp(-((np.abs(sm - g).max(2) / 9) ** 2)) + 1e-3
    wide = lambda z: cv2.GaussianBlur(cv2.copyMakeBorder(z, 40, 40, 40, 40, cv2.BORDER_WRAP), (0, 0), 7)[40:-40, 40:-40]
    low = wide(sm * w[..., None]) / wide(w)[..., None]
    gain = cv2.resize((g / low) ** strength, (im8.shape[1], im8.shape[0]), interpolation=cv2.INTER_CUBIC)
    out = np.empty_like(im8)
    for a in range(0, im8.shape[0], 256):  # in strips, to save memory
        out[a : a + 256] = np.clip(im8[a : a + 256] * gain[a : a + 256] + 0.5, 0, 255).astype(np.uint8)
    return out


def contrast(im8, ref, most):
    """Make the pattern as strong, or as soft, as it is in the shop's photo."""
    m, sd = logstats(cv2.resize(im8, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA).astype(np.float32) / 255)
    k = float(np.clip(ref[1] / max(sd, 1e-4), 1 / most, most))
    x = np.log(np.maximum(np.arange(256) / 255, 0.004))
    lut = np.stack([np.clip(np.exp((x - m[c]) * k + m[c]) * 255 + 0.5, 0, 255) for c in range(3)], 1).astype(np.uint8)[None]
    return cv2.LUT(im8, lut)


def make(s):
    cv2.setNumThreads(2)
    t = time.time()
    c = P[s]
    if "like" in c:
        im = cv2.imread(os.path.join(os.path.dirname(__file__), "..", "..", "prototype", "public", "textures", c["like"] + ".webp"))
        return s, save(finish(im, stats(crop(load(c["shop"][0]), c["shop"][1]))), s), "same pattern as " + c["like"]
    srcs, ref, notes = sources(s, c)
    im, piece = quilt(srcs, c["size"], c, np.random.default_rng(3))
    if c.get("ground"):
        im = even_ground(im)
    if "shop" in c:
        ref = stats(crop(load(c["shop"][0]), c["shop"][1]))
    if c.get("tint"):
        # Take the colour cast, not the brightness, from the shop's corner photo.
        seen = stats(crop(load(f"shop/{s}__0.webp"), (0.12, 0.38, 0.45, 0.58)))[0]
        cast = lambda m: m - m.mean()
        ref = (ref[0].mean() + cast(ref[0]) * (1 - c["tint"]) + cast(seen) * c["tint"], ref[1])
    if c.get("neutral"):
        ref = (ref[0].mean() + (ref[0] - ref[0].mean()) * (1 - c["neutral"]), ref[1])
    if c.get("cast"):  # blue, green, red
        ref = (ref[0] + np.array(c["cast"], np.float32), ref[1])
    if c.get("lift"):
        ref = (ref[0] + np.log(c["lift"]), ref[1])
    if c.get("strong"):
        g = np.median(im[::16, ::16].reshape(-1, 3), 0)
        x = np.arange(256, dtype=np.float32)
        im = cv2.LUT(im, np.stack([np.clip(g[k] + (x - g[k]) * c["strong"] + 0.5, 0, 255) for k in range(3)], 1).astype(np.uint8)[None])
    if c.get("soften"):
        x = np.arange(256, dtype=np.float32)
        g = np.median(im[::16, ::16].reshape(-1, 3), 0)
        im = cv2.LUT(im, np.stack([np.clip(g[k] + (x - g[k]) * c["soften"] + 0.5, 0, 255) for k in range(3)], 1).astype(np.uint8)[None])
    if c.get("contrast"):
        im = contrast(im, ref, c["contrast"])
    return s, save(finish(im, ref), s), notes, piece, round(time.time() - t)


if __name__ == "__main__":
    todo = sys.argv[1:] or list(P)
    with ProcessPoolExecutor(min(2, len(todo))) as p:
        for r in p.map(make, sorted(todo, key=lambda s: "like" in P[s])):
            print(r, flush=True)
