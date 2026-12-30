"""Copies sizes, prices and stock from the shop's product pages into src/lib/products.json.

Run it from the prototype folder: python3 scripts/read_shop.py
It only reads public pages, and needs nothing but Python and curl. Products with nothing in stock are left out.
"""
import datetime
import json
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor

SHOP = "https://houseofworktops.co.uk/products/"
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "lib", "products.json")
# Our id, then the shop's page for its upstand. In the live builder's order.
WOOD = """prime-oak-worktop prime-oak-worktop-upstand
oak-worktop oak-upstand
full-stave-deluxe-rustic-oak-worktop full-stave-deluxe-rustic-oak-upstand
full-stave-deluxe-oak-worktop full-stave-deluxe-oak-upstand
prime-beech-worktop prime-beech-upstand
walnut-worktop walnut-worktop-upstand
black-oak-worktop -
ash-worktop ash-upstand
iroko-worktop iroko-upstand
beech-worktop beech-worktop-upstand
black-ash-worktop black-ash-upstand
deluxe-rustic-oak-worktop -
deluxe-oak-worktop -"""
COMPACT = """gold-vein-compact gold-vein-compact-upstand
athena-marble-compact athena-marble-compact-upstand
beige-gold-compact beige-gold-compact-upstand
bella-bianche-compact bella-bianche-compact-upstand
bella-bianche-compact-lightly-textured bella-bianche-compact-lightly-textured-upstand
calacatta-marble-compact calacatta-marble-compact-upstand
lucida-white-compact lucida-white-compact-upstand
magma-rodolit-compact magma-rodolit-compact-upstand
black-gold-compact black-gold-compact-upstand
carrera-marble-compact-white-core carrera-marble-compact-upstand
volcanic-gold-compact volcanic-gold-compact-upstand
copper-stone-compact copper-stone-compact-upstand
crystal-spark-compact crystal-spark-compact-upstand
lava-stone-compact lava-stone-compact-upstand
pure-black-compact pure-matt-black-compact-upstand
alpine-white-compact alpine-white-compact-upstand
cloudy-cement-compact-laminate cloudy-cement-compact-upstand
creamy-carrara-compact creamy-carrara-compact-upstand
white-quartz-compact white-quartz-compact-upstand
distressed-oak-compact-laminate distressed-oak-compact-upstand
terra-concrete-compact-laminate terra-concrete-compact-upstand
terrazzo-worktop-compact-laminate terrazzo-worktop-compact-laminate-upstand
grey-crystal-compact -
white-terrazzo-compact white-terrazzo-compact-upstand
carrera-marble-compact-dark-core carrera-marble-compact-dark-core-upstand
bella-bianche-dark-core bella-bianche-compact-dark-core-upstand"""
SURFACE = """calacatta-veined-solid-surface calacatta-veined-solid-surface-upstand
carrara-solid-surface carrara-solid-surface-upstand
pure-white-solid-surface pure-white-solid-surface-upstand
stardust-solid-surface stardust-solid-surface-upstand
grey-cloud-solid-surface grey-cloud-solid-surface-upstand"""
LAMINATE = """pure-white-laminate pure-white-laminate-upstand
white-sparkle white-sparkle-laminate-upstand
white-veilstone-laminate white-veilstone-laminate-upstand
bella-bianche-laminate bella-bianche-laminate-upstand
full-stave-rustic-oak-laminate full-stave-rustic-oak-laminate-upstand
greek-marble-laminate greek-marble-laminate-upstand
italian-marble-laminate italian-marble-laminate-upstand
black-walnut-laminate-worktop black-walnut-laminate-upstand
distressed-oak distressed-oak-laminate-upstand
black-granite-laminate black-granite-laminate-upstand
grey-slate-laminate-worktop grey-slate-laminate-upstand
trebbia-stone-laminate-worktop trebbia-stone-laminate-upstand
black-sparkle-laminate black-sparkle-laminate-upstand"""
KINDS = {"wood": WOOD, "compact": COMPACT, "surface": SURFACE, "laminate": LAMINATE}
# One board is called "4M x 720 x 40", with no mm at the end.
SIZE = re.compile(r"([\d.]+)M ?x ?(\d+)(?:mm)? ?x ?(\d+)(?:mm|\b)")


def page(slug):
    """The product data on a page, and any upstand size written in its text."""
    html = subprocess.run(["curl", "-sf", "-m", "60", SHOP + slug], capture_output=True, check=True).stdout.decode("utf8")
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        data = json.loads(block)
        if data.get("@type") in ("ProductGroup", "Product"):
            return data, SIZE.search(re.sub(r"(\d)mm ?x", r"\1 x", " ".join(re.findall(r"\d[\d.]*M ?x ?\d+(?:mm)? ?x ?\d+ ?mm", html))).replace(" mm", "mm"))
    raise SystemExit(f"{slug}: no product data on the page")


def variants(data):
    """name, price in pence, crossed-out price or None, in stock"""
    for v in data.get("hasVariant", [data]):
        o = v["offers"]
        o = o[0] if isinstance(o, list) else o
        was = (o.get("priceSpecification") or {}).get("price")
        price = o.get("price", o.get("lowPrice"))
        yield v["name"], round(price * 100), round(was * 100) if was and was > price else None, o.get("availability", "").endswith("InStock")


def read(job):
    kind, slug, extra = job
    data, _ = page(slug)
    boards, seen = [], {}
    for name, price, was, ok in variants(data):
        m = SIZE.search(name)
        if not m:
            continue
        size = (round(float(m[1]) * 1000), int(m[2]), int(m[3]))
        row = [*size, price, was, ok]
        # The shop lists a few sizes twice. Keep the one that can be bought.
        if size not in seen or (ok and not seen[size][5]):
            seen[size] = row
    boards = sorted(seen.values(), key=lambda b: (b[2], -b[0], -b[1]))
    if not any(b[5] for b in boards):
        return None
    upstands, splashbacks = [], []
    if extra != "-":
        data2, written = page(extra)
        for name, price, _, ok in variants(data2):
            # A few pages have one price with no size beside it. Then the size is in the text, or for solid wood it is
            # 3M x 80 x 20mm like the rest.
            m = SIZE.search(name) or (None if kind == "wood" else written)
            size = (round(float(m[1]) * 1000), int(m[2]), int(m[3])) if m else ((3000, 80, 20) if kind == "wood" else None)
            # Only what can be bought today. An upstand is a low strip, and anything taller is a splashback.
            if size and ok:
                (upstands if size[1] <= 150 else splashbacks).append([*size, price])
        upstands.sort()
        splashbacks.sort()
    return dict(id=slug, kind=kind, name=data["name"], boards=boards, upstands=upstands, splashbacks=splashbacks)


if __name__ == "__main__":
    jobs = [(k, *line.split()) for k, text in KINDS.items() for line in text.splitlines()]
    with ThreadPoolExecutor(4) as pool:
        all_ = [p for p in pool.map(read, jobs) if p]
    with open(OUT, "w") as f:
        f.write('{\n  "checked": "%s",\n  "products": [\n' % datetime.date.today().isoformat())
        f.write(",\n".join("    " + json.dumps(p, ensure_ascii=False) for p in all_))
        f.write("\n  ]\n}\n")
    print(len(all_), "products in stock;", len(jobs) - len(all_), "left out")
    print("no upstand:", ", ".join(p["id"] for p in all_ if not p["upstands"]))
    print("splashbacks:", sum(bool(p["splashbacks"]) for p in all_), "worktops")
