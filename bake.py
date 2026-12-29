"""Generate static motion clips with a local NatuPy checkout or installed package."""
import json
import math
import sys


from pathlib import Path


ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parents[1] / "src"))
from natupy import SwayModel, drive_from_poses, VOLUMES_ML, CONDITIONS



def cycle(motion, volume, condition):
    if volume not in VOLUMES_ML or condition not in CONDITIONS:
        raise ValueError
    count, rise, turn = {"run": (40, .035, .12), "walk": (64, .017, .08),
                         "jump": (78, .19, 0)}[motion]
    positions, rotations, poses = [], [], []
    for i in range(count):
        a = math.tau * i / count
        yaw = -turn * math.cos(a)
        y = -rise * math.cos(2*a - (1.45 if motion == "run" else .5))
        if motion == "jump":
            t = abs(i / count - .5)
            y = rise*(1-(t/.153)**2) if t < .153 else -.137*math.sin(math.pi*min(1,(t-.153)/.295))**2
        x = .19 * turn * math.sin(a)
        c, s = math.cos(yaw), math.sin(yaw)
        positions.append([x, y, 0])
        rotations.append([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        poses.append([x, y, yaw])
    drives = drive_from_poses(positions, rotations, 60, loop=True)
    models = [SwayModel(volume, condition, adult=True, side=k) for k in "LR"]
    points = [(m, k) for m in models for k in m.rest]
    frames = []
    for i in range(4 * count):
        moved = {m: m.step(1/60, drives[i % count]) for m in models}
        if i >= 3 * count:
            frames.append([round(v, 7) for m, k in points for v in moved[m][k]])
    return json.dumps(dict(poses=poses, frames=frames, rest=[m.rest[k] for m,k in points],
                           tip=list(models[0].rest).index("N3"))).encode()


if __name__ == "__main__":
    target = ROOT / "clips"
    target.mkdir(exist_ok=True)
    for motion in ("run", "walk", "jump"):
        for volume in VOLUMES_ML:
            for condition in CONDITIONS:
                (target / f"{motion}-{volume:g}-{condition}.json").write_bytes(
                    cycle(motion, volume, condition))

