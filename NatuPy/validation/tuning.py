"""How much stronger does the sway get with softness and damping? Writes tuning.csv (takes about 2 minutes).

The motion is run_unseen.csv for all 36 cases. After four laps the thorax stops, and the tip rings down.
These numbers describe the model itself. They were not compared with finite element analysis.
"""
import csv
import statistics
from multiprocessing import Pool

from validate import AT_REST, CONDITIONS, HERE, PERIOD, SwayModel, table
from natupy import VOLUMES_ML

SETTINGS = [(1, 1), (1.25, 1), (1.5, 1), (2, 1), (1, 0.75), (1, 0.5), (1, 0.25), (1.5, 0.5)]
LAP = [row[1:] for row in table(HERE / "run_unseen.csv")]


def one(case):
    volume, condition, softness, damping = case
    model = SwayModel(volume, condition, adult=True, softness=softness, damping=damping)
    n, rest, y = len(LAP), list(AT_REST) + [0.0], []
    h = PERIOD["run_unseen"] / n
    for i in range(4 * n):
        u = min(1.0, 2 * i / n)
        u = u * u * (3 - 2 * u)
        *drive, p = [a + (b - a) * u for a, b in zip(rest, LAP[i % n])]
        y.append(1000 * model.step(h, drive, p)["N3"][1])
    lap = y[-n:]
    ring = [1000 * model.step(h, AT_REST)["N3"][1] for _ in range(int(4 / h))]
    settled = max((i for i, x in enumerate(ring) if abs(x) > 1.0), default=-1) + 1
    return max(lap) - min(lap), settled * h


if __name__ == "__main__":
    cases = [(v, c, *s) for v in VOLUMES_ML for c in CONDITIONS for s in SETTINGS]
    with Pool() as pool:
        result = dict(zip(cases, pool.map(one, cases, 4)))
    with open(HERE / "tuning.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["volume_ml", "condition", "softness", "damping", "tip_range_mm", "ratio", "seconds_until_below_1mm"])
        for case in cases:
            width, seconds = result[case]
            w.writerow([f"{case[0]:g}", *case[1:], f"{width:.2f}", f"{width / result[(*case[:2], 1, 1)][0]:.3f}", f"{seconds:.2f}"])
    for s in SETTINGS:
        for group in [CONDITIONS, *[(c,) for c in CONDITIONS]]:
            ratio = [result[(v, c, *s)][0] / result[(v, c, 1, 1)][0] for v in VOLUMES_ML for c in group]
            ring = [result[(v, c, *s)][1] for v in VOLUMES_ML for c in group]
            print(s, "all" if len(group) > 1 else group[0], f"range x{statistics.median(ratio):.2f} ({min(ratio):.2f} to {max(ratio):.2f})",
                  f"stops after {statistics.median(ring):.2f} s ({min(ring):.2f} to {max(ring):.2f})")
