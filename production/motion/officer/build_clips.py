"""Write src/animation/officer-clips.js from CMU motion capture (see CREDITS.txt)."""
import json, sys
import os
BVH = os.environ.get("BVH_DIR", ".")  # folder holding the CMU .bvh files
import numpy as np
from retarget import retarget, CONTROLS
rest = json.load(open('officer_rest.json')); our = {k: np.array(v) for k, v in rest['joints'].items()}
out = {"controls": [c[0] for c in CONTROLS], "clips": {}}
def pack(clip, loop=True):
    rows = []
    for s in clip["samples"]:
        rows.append([round(x, 4) for c in out["controls"] for x in s[c]] + [round(x, 4) for x in s["bodyOffset"]])
    return {"stride": round(clip["stride"], 4), "seconds": round(clip["seconds"], 4), "loop": loop, "source": clip["source"], "frames": rows}
for name, path in [("walk", "16_21.bvh"), ("jog", "16_35.bvh"), ("run", "09_01.bvh")]:
    c = retarget(os.path.join(BVH, path), our, rest["leg"])
    print(name, "cycle", c["cycle"], "seam", round(c["seam"], 3))
    out["clips"][name] = pack(c)
idle = retarget(os.path.join(BVH, "69_01.bvh"), our, rest["leg"], samples=1, search=(20, 21), loop=False)
idle["samples"][0]["bodyOffset"] = [0.0, 0.0, 0.0]
out["clips"]["stand"] = pack(idle, loop=False)
js = "// Retargeted from CMU motion capture (mocap.cs.cmu.edu) by mocap/build_clips.py; see CREDITS.txt.\nconst officerClips=" + json.dumps(out, separators=(",", ":")) + ";\n"
open(sys.argv[1], "w").write(js)
print({k: (v["stride"], v["seconds"], len(v["frames"])) for k, v in out["clips"].items()}, len(js))
