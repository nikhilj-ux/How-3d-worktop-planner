"""Shared helpers for making the worktop pictures. Needs numpy, opencv-python-headless and Pillow."""
import os
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PHOTOS = os.path.join(HERE, "..", "photos")
OUT = os.path.join(HERE, "..", "..", "prototype", "public", "textures")
PX = 2.048  # pixels to the millimetre in the finished pictures


def load(name):
    """A photo as float BGR, 0 to 1. `name` is relative to blender/photos."""
    im = cv2.imread(os.path.join(PHOTOS, name), cv2.IMREAD_COLOR)
    if im is None:
        raise FileNotFoundError(name)
    return im.astype(np.float32) / 255


def crop(im, r):
    """r is left, top, right, bottom as fractions."""
    h, w = im.shape[:2]
    return im[int(r[1] * h) : int(r[3] * h), int(r[0] * w) : int(r[2] * w)]


def lab(im):
    return cv2.cvtColor(np.clip(im, 0, 1).astype(np.float32), cv2.COLOR_BGR2LAB)


def bgr(l):
    return np.clip(cv2.cvtColor(l.astype(np.float32), cv2.COLOR_LAB2BGR), 0, 1)


def logstats(im):
    l = np.log(np.maximum(im.reshape(-1, 3), 0.004))
    return l.mean(0), l.mean(1).std()


def recolour(im, target, spread=True, lo=0.75, hi=1.15):
    """Match a photo to the shop photo's average colour, and roughly its contrast.

    It works like changing the light, so pale and dark staves keep their own colour.
    """
    m, s = logstats(im)
    tm, ts = target
    k = float(np.clip(ts / max(s, 1e-3), lo, hi)) if spread else 1.0
    l = np.log(np.maximum(im, 0.004))
    out = np.exp((l - m) * k + tm)
    # The average of the picture itself should land on the target, not only the average of its logs.
    return np.clip(out, 0, 1).astype(np.float32)


stats = logstats


def flatten(im, mask=None, order=2, tint=False):
    """Take out the uneven light of the photo: a smooth surface fitted to its brightness.

    With `tint`, each colour is evened out on its own, for photos where the light also changes colour.
    """
    if tint:
        return np.concatenate([flatten(im[..., c : c + 1], mask, order) for c in range(3)], 2)
    h, w = im.shape[:2]
    k = 96 / max(h, w)
    sm = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    g = np.log(np.maximum(sm.mean(2) if sm.ndim == 3 else sm, 0.01))
    ok = np.ones(g.shape, bool) if mask is None else cv2.resize(mask.astype(np.float32), (g.shape[1], g.shape[0]), interpolation=cv2.INTER_AREA) > 0.95
    yy, xx = np.mgrid[0 : g.shape[0], 0 : g.shape[1]].astype(np.float32)
    xx, yy = xx / g.shape[1] - 0.5, yy / g.shape[0] - 0.5
    terms = [xx**i * yy**j for i in range(order + 1) for j in range(order + 1 - i)]
    A = np.stack([t[ok] for t in terms], 1)
    b = g[ok]
    wgt = np.ones(len(b))
    for _ in range(6):  # ignore veins and knots
        c = np.linalg.lstsq(A * wgt[:, None], b * wgt, rcond=None)[0]
        r = np.abs(b - A @ c)
        wgt = 1 / (1 + (r / (np.median(r) * 2 + 1e-4)) ** 2)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    X, Y = X / w - 0.5, Y / h - 0.5
    fit = sum(ci * X**i * Y**j for ci, (i, j) in zip(c, [(i, j) for i in range(order + 1) for j in range(order + 1 - i)]))
    lvl = np.median(fit[mask]) if mask is not None else np.median(fit)
    return np.clip(im * np.exp(lvl - fit)[..., None], 0, 1).astype(np.float32)


def finish(im8, target):
    """Land a finished 8-bit picture on the shop photo's colour. Uses little memory."""
    small = cv2.resize(im8, None, fx=0.125, fy=0.125, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    m, _ = logstats(small)
    gain = np.exp(target[0] - m)
    x = np.arange(256, dtype=np.float32)
    lut = np.stack([np.clip(x * g + 0.5, 0, 255) for g in gain], 1).astype(np.uint8)[None]
    return cv2.LUT(im8, lut)


def to8(im):
    return (np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)


def save(im, name, quality=84, small=True):
    """Full size for computers, half size for phones and for showing first."""
    a = Image.fromarray(cv2.cvtColor(im if im.dtype == np.uint8 else to8(im), cv2.COLOR_BGR2RGB))
    os.makedirs(OUT, exist_ok=True)
    a.save(os.path.join(OUT, f"{name}.webp"), quality=quality, method=4)
    if small:
        a.resize((a.width // 2, a.height // 2), Image.LANCZOS).save(os.path.join(OUT, f"{name}-s.webp"), quality=quality, method=4)
    return a.size
