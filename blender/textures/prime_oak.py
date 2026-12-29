"""Prime Oak keeps the board we already had (oak() in blender/kitchen.py). This only makes it repeat without a line.

It was 1,000mm deep and mirrored where it ran out. Now it is 1,280mm deep like the other woods: each row of staves
starts at its own place, so the end of the picture falls on a joint, and seven rows are used twice, far apart.
"""
import cv2
import numpy as np

from common import HERE, PX, save

if __name__ == "__main__":
    im = cv2.imread(HERE + "/oak-8k.jpg")  # 25 rows of staves
    im = cv2.resize(im, (8192, 25 * 82), interpolation=cv2.INTER_CUBIC)
    rng = np.random.default_rng(4)
    at = np.round(np.arange(33) * 40 * PX).astype(int)
    out = np.zeros((at[-1], im.shape[1], 3), np.uint8)
    for r in range(32):
        k = r if r < 25 else (r - 25) * 3 + 2
        row = cv2.resize(im[k * 82 : (k + 1) * 82], (im.shape[1], int(at[r + 1] - at[r])))
        out[at[r] : at[r + 1]] = np.roll(row, int(rng.integers(0, im.shape[1])), 1)
    print(save(out, "prime-oak-worktop"))
