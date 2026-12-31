import json
import math
import runpy
from pathlib import Path

import pytest

from motion import DT, STEPS, synthetic
from natupy import AT_REST, CONDITIONS, MAX_VOLUME_ML, POINTS, VOLUMES_ML, NotAdultError, SwayModel, arm_swing, drive_from_poses
from natupy.__main__ import COLUMNS, main

CASES = [(v, c) for v in VOLUMES_ML for c in CONDITIONS]
GOLDEN = json.loads(Path(__file__).with_name("golden.json").read_text())


@pytest.mark.parametrize("volume,condition", CASES)
def test_matches_the_original_implementation(volume, condition):
    model, rows = SwayModel(volume, condition, adult=True), []
    for i in range(STEPS):
        moved = model.step(DT, *synthetic(i * DT))
        if i % 20 == 19:
            rows.append([1000 * x for k in POINTS for x in moved[k]])
    expected = GOLDEN[f"{volume:g}_{condition}"]
    assert len(rows) == len(expected) == 8
    assert max(abs(a - b) for r, s in zip(rows, expected) for a, b in zip(r, s)) < 1e-6


@pytest.mark.parametrize("volume,condition", CASES)
def test_standing_still_does_not_move(volume, condition):
    model = SwayModel(volume, condition, adult=True)
    for _ in range(30):
        moved = model.step(1 / 60, AT_REST)
    assert max(abs(x) for v in moved.values() for x in v) < 1e-9


def test_right_is_the_mirror_image():
    left, right = SwayModel(400, "none", adult=True), SwayModel(400, "none", adult=True, side="R")
    for i in range(60):
        d, p = synthetic(i * DT)
        a = left.step(DT, d, p)
        b = right.step(DT, [-d[0], d[1], d[2], d[3], -d[4], -d[5], d[6], -d[7], -d[8]], -p)
    for k in POINTS:
        assert b[k] == pytest.approx((-a[k][0], a[k][1], a[k][2]), abs=1e-15)
        assert right.rest[k] == (-left.rest[k][0], left.rest[k][1], left.rest[k][2])


def test_reset_repeats_the_same_motion():
    model = SwayModel(200, "bra", adult=True)
    run = lambda: [model.step(DT, *synthetic(i * DT)) for i in range(40)]
    first = run()
    model.reset()
    assert run() == first


def test_violent_input_stays_bounded():
    for volume, condition in CASES:
        model = SwayModel(volume, condition, adult=True, softness=2, damping=0.25)
        for i in range(120):
            s = 1 if i // 6 % 2 else -1
            moved = model.step(1 / 60, [60 * s, -9.8 + 80 * s, 60 * s, 12 * s, 12, -12 * s, 300 * s, 300, 300 * s], s)
            assert all(math.isfinite(x) and abs(x) < 0.3 for v in moved.values() for x in v)


def test_only_adults():
    with pytest.raises(NotAdultError):
        SwayModel(400, "none")
    with pytest.raises(NotAdultError):
        SwayModel(400, "none", adult=1)


def test_rejects_bad_input():
    for args in [(500, "none"), (400, "corset")]:
        with pytest.raises(ValueError):
            SwayModel(*args, adult=True)
    with pytest.raises(ValueError):
        SwayModel(400, "none", adult=True, side="left")
    model = SwayModel(400, "none", adult=True)
    for args in [(0, AT_REST), (0.01, AT_REST[:8]), (0.01, [math.nan] + [0] * 8), (0.01, AT_REST, 1.5)]:
        with pytest.raises(ValueError):
            model.step(*args)


def test_largest_volume():
    assert MAX_VOLUME_ML == max(VOLUMES_ML) == 984.55
    with pytest.raises(ValueError, match="largest 984.55"):
        SwayModel(1000, "none", adult=True)


def tip_range(**knobs):
    model, y = SwayModel(400, "bra", adult=True, **knobs), []
    for i in range(480):
        d, p = synthetic(i * DT)
        y.append(model.step(DT, d, p)["N3"][1])
    return max(y[240:]) - min(y[240:])


def test_softness_and_damping_strengthen_the_sway():
    standard = tip_range()
    assert tip_range(softness=1.0, damping=1.0) == standard
    assert standard < tip_range(softness=1.3) < tip_range(softness=2)
    assert standard < tip_range(damping=0.5) < tip_range(damping=0.25)


def test_tuning_during_motion_does_not_jump():
    a, b = SwayModel(400, "none", adult=True), SwayModel(400, "none", adult=True)
    for i in range(60):
        a.step(DT, *synthetic(i * DT)), b.step(DT, *synthetic(i * DT))
    b.tune(softness=2)
    b.tune(damping=0.25)
    assert (b.softness, b.damping) == (2, 0.25)
    x, y = a.step(1e-4, *synthetic(60 * DT)), b.step(1e-4, *synthetic(60 * DT))
    assert max(abs(u - v) for k in POINTS for u, v in zip(x[k], y[k])) < 1e-4
    b.reset()
    c = SwayModel(400, "none", adult=True, softness=2, damping=0.25)
    for i in range(20):
        assert b.step(DT, *synthetic(i * DT)) == c.step(DT, *synthetic(i * DT))


@pytest.mark.parametrize("knobs", [{"softness": 0.9}, {"softness": 2.1}, {"damping": 0.2}, {"damping": 1.1}, {"softness": math.nan}])
def test_tuning_limits(knobs):
    with pytest.raises(ValueError):
        SwayModel(400, "none", adult=True, **knobs)
    with pytest.raises(ValueError):
        SwayModel(400, "none", adult=True).tune(**knobs)


def test_arm_swing():
    assert arm_swing(31, -31) == 1 and arm_swing(-31, 31) == -1 and arm_swing(90, -90) == 1 and arm_swing(5, 5) == 0


def yaw(a):
    return [[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]


def test_poses_at_rest():
    for d in drive_from_poses([(0, 1.2, 0)] * 5, [yaw(0)] * 5, 60):
        assert d == pytest.approx(list(AT_REST))


def test_poses_in_a_loop_match_the_exact_derivatives():
    n, w = 60, 2 * math.pi
    d = drive_from_poses([(0, 0.05 * math.cos(w * i / n), 0) for i in range(n)],
                         [yaw(0.3 * math.sin(w * i / n)) for i in range(n)], n, loop=True)
    for i, row in enumerate(d):
        t = w * i / n
        exact = [0, 0.05 * w * w * math.cos(t) - 9.80665, 0, 0, 0.3 * w * math.cos(t), 0, 0, -0.3 * w * w * math.sin(t), 0]
        assert row == pytest.approx(exact, abs=0.05)


def test_command_line(tmp_path, capsys):
    source, out = tmp_path / "in.csv", tmp_path / "out.csv"
    rows = []
    for i in range(10):
        d, p = synthetic(i * DT)
        rows.append(",".join(map(repr, [i * DT, *d, p])))
    source.write_text(",".join(COLUMNS) + "\n" + "\n".join(rows) + "\n")
    main([str(source), "--volume", "534.21", "--condition", "bikini", "--adult", "-o", str(out)])
    lines = out.read_text().splitlines()
    assert len(lines) == 11 and lines[0].startswith("t,T1_x_mm") and len(lines[5].split(",")) == 58
    with pytest.raises(SystemExit) as e:
        main([str(source), "--volume", "400"])
    assert e.value.code == 2 and "adult" in capsys.readouterr().err


EXAMPLES = Path(__file__).resolve().parents[1] / "examples"


@pytest.mark.parametrize("name", ["bounce.py", "character.py"])
def test_examples_run(name, capsys):
    runpy.run_path(str(EXAMPLES / name), run_name="__main__")
    assert "mm" in capsys.readouterr().out


def test_example_bone_with_other_axes_gives_the_body_axes():
    f = runpy.run_path(str(EXAMPLES / "character.py"))
    rest = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
    turned = [[sum(yaw(0.5)[i][k] * rest[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
    p, r = f["thorax_from_bone"]([(0, 1.1, 0)] * 2, [rest, turned], (0, 1.1, 0), rest, (0.1, 1.2, 0.12), (0.1, 0.014, 0.106))
    assert [x for row in r[0] for x in row] == pytest.approx([1, 0, 0, 0, 1, 0, 0, 0, 1])
    assert [x for row in r[1] for x in row] == pytest.approx([x for row in yaw(0.5) for x in row])
    assert p[0] == pytest.approx([0, 1.186, 0.014])
