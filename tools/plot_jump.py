"""Regenerate the README figure using the published 60 Hz clips."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
colors = dict(bra="#ff9bb5", sports="#64efd0", bikini="#ffc275", none="#a9baff")
svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 478" width="1080" height="478">',
       '<title>Jump, 400 mL per side. Vertical displacement of left N3 in mm.</title>',
       '<rect width="1080" height="478" rx="16" fill="#101b22"/>',
       '<g font-family="system-ui, sans-serif" font-size="17" fill="#b1c6cd">']


def label(x, y, text, style=""):
    svg.append(f'<text x="{x}" y="{y}" {style}>{text}</text>')


def x(i):
    return 82 + i * 8.45


def y(mm):
    return 251 - 3.8 * mm


label(36, 44, "JUMP   /   400 mL   /   L · N3", 'font-size="22" fill="#ebf7fa" font-weight="bold"')
for value in range(-40, 41, 20):
    level = y(value)
    label(62, level + 6, value, 'text-anchor="end"')
    stroke = "#75919b" if not value else "#30424c"
    svg.append(f'<path d="M82 {level}H1038" stroke="{stroke}"/>')
label(35, 80, "mm")
for i in range(0, 114, 15):
    label(x(i), 437, f"{i / 60:g}", 'text-anchor="middle"')
label(1037, 437, "s", 'text-anchor="end"')
for i, text in [(31, "32"), (56, "57")]:
    svg.append(f'<path d="M{x(i)} 91V403" stroke="#aac0c8" stroke-dasharray="4 5"/>')
    label(x(i), 82, f"#{text}", 'text-anchor="middle" fill="#f5ffff"')
for j, (name, color) in enumerate(colors.items()):
    clip = json.loads((root / "clips" / f"jump-400-{name}.json").read_text())
    values = [row[3 * clip["tip"] + 1] * 1000 for row in clip["frames"]]
    assert len(values) == 114
    points = " ".join(f"{x(i):.2f},{y(v):.2f}" for i, v in enumerate(values))
    svg.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="3" stroke-linejoin="round"/>')
    for i in (31, 56):
        svg.append(f'<circle cx="{x(i)}" cy="{y(values[i])}" r="4.5" fill="{color}" stroke="#101b22"/>')
    label(522 + 135 * j, 43, f"●  {name}", f'fill="{color}" font-weight="bold"')
    print(name, *(f"{values[i]:+.1f}" for i in (31, 56)))
svg.append("</g></svg>")
(root / "media" / "jump.svg").write_text("\n".join(svg) + "\n", encoding="utf-8")
