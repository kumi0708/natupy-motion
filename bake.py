"""Generate static motion clips with a local NatuPy checkout or installed package."""
import json
import math
import sys


from pathlib import Path


ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parents[1] / "src"))
from natupy import SwayModel, arm_swing, drive_from_poses, VOLUMES_ML, CONDITIONS



def jump_height(t, rise):
    """Seconds from the apex. Match height, velocity and acceleration at contact."""
    gravity = 9.80665
    flight = math.sqrt(2*rise/gravity)
    if t <= flight:
        return rise - .5*gravity*t*t
    duration = .15
    u = (t-flight)/duration
    depth = .137
    if u < 1:
        # Quintic Hermite interpolation into the lowest crouch.
        v = -gravity*flight*duration
        a = -gravity*duration**2
        return (v*u*(1-u)**3*(1+3*u) + .5*a*u*u*(1-u)**3
                - depth*u**3*(10-15*u+6*u*u)
                + .5*12*duration**2*u**3*(1-u)**2)
    r = min(1, (t-flight-duration)/.29)
    return (-depth*(1-r)**3*(1+3*r+6*r*r)
            + .5*12*.29**2*r*r*(1-r)**3)


def cycle(motion, volume, condition):
    if volume not in VOLUMES_ML or condition not in CONDITIONS:
        raise ValueError
    count, rise, turn = {"run": (40, .035, .12), "walk": (64, .017, .08),
                         "jump": (114, .19, 0)}[motion]
    positions, rotations, poses, arms = [], [], [], []
    for i in range(count):
        a = math.tau * i / count
        yaw = -turn * math.cos(a)
        y = -rise * math.cos(2*a - (1.45 if motion == "run" else .5))
        if motion == "jump":
            y = jump_height(abs(i-39)/60, rise)
        x = .19 * turn * math.sin(a)
        c, s = math.cos(yaw), math.sin(yaw)
        # Synthetic counter-swing and fore-aft acceleration during a stride.
        swing = {"walk": 17, "run": 31, "jump": 0}[motion] * math.cos(a-.14)
        arms.append(arm_swing(swing, -swing))
        z = {"walk": .004, "run": .007, "jump": 0}[motion] * math.sin(2*a-.4)
        positions.append([x, y, z])
        rotations.append([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        poses.append([x, y, yaw])
    drives = drive_from_poses(positions, rotations, 60, loop=True)
    models = [SwayModel(volume, condition, adult=True, side=k) for k in "LR"]
    points = [(m, k) for m in models for k in m.rest]
    frames = []
    for i in range(4 * count):
        moved = {m: m.step(1/60, drives[i % count], arm=arms[i % count]) for m in models}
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

