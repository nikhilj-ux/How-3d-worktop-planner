"""Gets the photos the worktop pictures are made from, listed in blender/photos/sources.json.

The Drive photos come from the "10. Marc Photoshoot" and "2. Wooden" folders, which open by link. About 130 MB.
"""
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

from common import PHOTOS


def get(job):
    path, url = job
    path = os.path.join(PHOTOS, path)
    if os.path.exists(path):
        return True
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return subprocess.run(["curl", "-sfL", "-m", "60", "-o", path, url]).returncode == 0


if __name__ == "__main__":
    s = json.load(open(os.path.join(PHOTOS, "sources.json")))
    jobs = [(x["file"], f"https://drive.google.com/thumbnail?id={x['drive']}&sz=w3000") for p in s["drive"].values() for x in p.values()]
    jobs += list(s["shop"].items())
    with ThreadPoolExecutor(8) as pool:
        ok = list(pool.map(get, jobs))
    print(sum(ok), "of", len(jobs), "photos are here.", "Missing: " + ", ".join(j[0] for j, k in zip(jobs, ok) if not k) if not all(ok) else "")
