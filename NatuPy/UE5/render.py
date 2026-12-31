"""Compute one UE preview and the two CLI-compatible exports."""
import argparse
import csv
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from natupy import SwayModel
from natupy.model import POINTS
from natupy.__main__ import COLUMNS


def render(source, folder, volume, condition, softness, damping, adult):
    models = [SwayModel(volume, condition, adult=adult, side=s,
                        softness=softness, damping=damping) for s in "LR"]
    with source.open(encoding="utf-8-sig", newline="") as f:
        rows = [[float(row[k]) for k in COLUMNS] for row in csv.DictReader(f)]
    if len(rows) < 2:
        raise ValueError("Expected two or more input frames")
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / "motion.bin").open("wb") as cache:
        for model in models:
            cache.write(struct.pack("<57d", *(x for k in POINTS for x in model.rest[k])))
        outputs = [[], []]
        for i, (t, *drive, arm) in enumerate(rows):
            dt = t - rows[i-1][0] if i else rows[1][0] - t
            cache.write(struct.pack("<d", t - rows[0][0]))
            for model, output in zip(models, outputs):
                moved = model.step(dt, drive, arm)
                values = [x for k in POINTS for x in moved[k]]
                cache.write(struct.pack("<57d", *values))
                output.append([f"{t:.9g}", *(f"{1000*x:.6f}" for x in values)])
            cache.write(struct.pack("<3d", 0, 0, 0))
    for side, output in zip("LR", outputs):
        with (folder / f"{side}.csv").open("w", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(["t", *(f"{k}_{x}_mm" for k in POINTS for x in "xyz")])
            writer.writerows(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("folder", type=Path)
    parser.add_argument("volume", type=float)
    parser.add_argument("condition")
    parser.add_argument("softness", type=float)
    parser.add_argument("damping", type=float)
    parser.add_argument("--adult", action="store_true")
    render(**vars(parser.parse_args()))
