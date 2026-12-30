"""Compares our prices, sizes and stock with the live builder's own, and prints what differs.

Run it from the prototype folder: python3 scripts/check_live.py
It reads one public page of the live builder, which carries its whole price list. It changes nothing.
"""
import json
import os
import re
import subprocess

PAGE = "https://builder.houseofworktops.co.uk/size?materialId=prime-oak-worktop"
LIB = os.path.join(os.path.dirname(__file__), "..", "src", "lib")
# Live's name for each charge, its discount, and our price for it in pence.
RATES = {
    "cutToSizeRate": "firstCut: 1795", "additionalCutRate": "nextCut: 1250", "edgeProfilePerMeter": "edgePerMetre: 950",
    "bevelEdgePerMeter": "bevelPerMetre: 1200", "oilingThreeCoatPerMeter": "oil: { 3: 2520", "oilingSmoothguardPerMeter": "5: 3600 }",
    "ellipseEndPerEnd": "ellipseEnd: 5950", "radiusCornerPerCorner": "radiusCorner: 2500", "hobCutout": "hobCutout: 6500",
    "sinkCutoutBase": "sinkCutout: 6500", "sinkTapHole": "sinkTap: 1350", "sinkGroove": "groove: 3150", "tapHoleEach": "hole: 1600",
    "buttJointStandard": "standard: 3700", "buttJointCookie": "cookie: 3000", "buttJointCombo": "combo: 5800",
    "irregularCutFlat": "irregular: 4800", "angledCutFlat": "angled: 4500",
}  # fmt: skip
DISCOUNT = {"oilingThreeCoatPerMeter": "oilingThreeCoat", "oilingSmoothguardPerMeter": "oilingSmoothguard", "sinkTapHole": "sinkTapHole", "sinkGroove": "sinkGroove"}


def page():
    html = subprocess.run(["curl", "-sf", "-m", "60", PAGE], capture_output=True, check=True).stdout.decode("utf8")
    return "".join(json.loads(c) for c in re.findall(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', html))


def main():
    text = page()
    decode = json.JSONDecoder().raw_decode
    live = {}
    for m in re.finditer(r'\{"id":"[a-z0-9-]+","name":"[^"]+","image"', text):
        o, _ = decode(text[m.start() :])
        if "variants" in o:
            live[o["id"]] = o
    with open(os.path.join(LIB, "products.json")) as f:
        ours = {p["id"]: p for p in json.load(f)["products"]}
    found, boards = [], 0
    for k, v in live.items():
        theirs = {}
        for x in v["variants"]:
            size = (x["lengthMm"], x["widthMm"], x["thicknessMm"])
            row = (round(x["priceGBP"] * 100), round(x["wasPriceGBP"] * 100) if x["wasPriceGBP"] else None, x["quantityAvailable"] > 0)
            if size not in theirs or row[2]:
                theirs[size] = row
        if k not in ours:
            if any(r[2] for r in theirs.values()):
                found.append(f"{k}: in stock on live, and we do not have it")
            continue
        mine = {tuple(b[:3]): tuple(b[3:]) for b in ours[k]["boards"]}
        boards += len(theirs)
        for size in sorted(set(mine) | set(theirs)):
            if mine.get(size) != theirs.get(size):
                found.append(f"{k} {size}: ours {mine.get(size)}, live {theirs.get(size)}  (price, was, in stock)")
    found += [f"{k}: ours, but not on the live builder" for k, p in ours.items() if k not in live and p["kind"] != "laminate"]

    rates, _ = decode(text[text.index('"rates":{') + 8 :])
    with open(os.path.join(LIB, "catalogue.ts")) as f:
        code = f.read()
    for name, want in RATES.items():
        price = round(rates[name] * 100 * (1 - rates.get(DISCOUNT.get(name, name) + "DiscountPercent", 0) / 100))
        if want not in code or not want.rstrip(" }").endswith(f" {price}"):
            found.append(f"{name}: live {price}p, ours should read {want}")
    for width in (0, 720, 930, 1240):
        row = ", ".join(f"{n}: {round(rates[f'steelReinforcement{width}mm{n}Channel'] * 100)}" for n in (1, 2, 3))
        if f"from: {width}, {row}" not in code:
            found.append(f"T-bar from {width}mm: live {row}")
    with open(os.path.join(LIB, "features.ts")) as f:
        sinks = f.read()
    for s in {s["id"]: s for m in re.finditer(r'\{"id":"[a-z0-9-]+","name":"[^"]+","image":"[^"]+","series"', text) for s in [decode(text[m.start() :])[0]]}.values():
        args = [s["lengthMm"], s["widthMm"], s["depthMm"], s["priceGBP"]] + ([s["radiusMm"]] if s["radiusMm"] else [])
        if f'm("{s["id"]}", "{s["name"]}", {", ".join(map(str, args))})' not in sinks:
            found.append(f"sink {s['id']}: live {args}")
    print("\n".join(found) or "Everything matches.")
    print(f"Checked {boards} boards, {len(RATES) + 4} charges and the sinks. Laminate is not on the live builder.")


if __name__ == "__main__":
    main()
