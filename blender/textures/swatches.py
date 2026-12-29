"""Small pictures for the list of worktops, from the shop's own first photo of each. Usage: swatches.py"""
import json
import os

from PIL import Image

from common import HERE, PHOTOS

ROOT = os.path.join(HERE, "..", "..", "prototype")
# Where the first photo has things in the way, or shows another board.
BETTER = {"full-stave-deluxe-oak-worktop": 1, "full-stave-deluxe-rustic-oak-worktop": 1}
if __name__ == "__main__":
    out = os.path.join(ROOT, "public", "swatches")
    for p in json.load(open(os.path.join(ROOT, "src", "lib", "products.json")))["products"]:
        im = Image.open(os.path.join(PHOTOS, "shop", f"{p['id']}__{BETTER.get(p['id'], 0)}.webp")).convert("RGB")
        w, h = im.size
        top = int(h * 0.125)
        im.crop((0, top, w, top + int(w * 0.75))).resize((320, 240), Image.LANCZOS).save(os.path.join(out, p["id"] + ".webp"), quality=80)
