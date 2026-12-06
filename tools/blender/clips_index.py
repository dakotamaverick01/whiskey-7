"""Rebuild assets/men/anims/clips.json from every <pack>.clips.json (no Blender needed).

Each clip pack writes only its own list, so packs built in parallel never overwrite each other.
After merging pack branches (or if clips.json shows a merge conflict), run:
  python3 tools/blender/clips_index.py
"""
import glob
import json
import os
import sys


def rebuild(anims_dir):
    entries, seen = [], {}
    for side in sorted(glob.glob(os.path.join(anims_dir, "*.clips.json"))):
        with open(side, encoding="utf-8") as f:
            for e in json.load(f):
                if e["name"] in seen:
                    sys.exit(f"clips_index: clip '{e['name']}' is in both {seen[e['name']]} and {os.path.basename(side)}")
                seen[e["name"]] = os.path.basename(side)
                entries.append(e)
    with open(os.path.join(anims_dir, "clips.json"), "w", encoding="utf-8") as f:
        json.dump(entries, f, indent=2)
        f.write("\n")
    return entries


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    out = rebuild(os.path.join(here, "..", "..", "assets", "men", "anims"))
    print(f"clips.json: {len(out)} clips")
