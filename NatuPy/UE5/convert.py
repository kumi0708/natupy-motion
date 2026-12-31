"""Convert the original Motion Studio clips to native preview buffers."""
import json
import struct
from pathlib import Path

base = Path(__file__).resolve().parent
target = base / "Content" / "Motion"
target.mkdir(exist_ok=True)
for path in (base.parent / "examples/viewer/clips").glob("*.json"):
    clip = json.loads(path.read_text())
    assert clip["tip"] == 14
    with (target / (path.stem + ".bin")).open("wb") as out:
        for point in clip["rest"]:
            out.write(struct.pack("<3d", *point))
        for i, (frame, pose) in enumerate(zip(clip["frames"], clip["poses"])):
            out.write(struct.pack("<118d", i/60, *frame, *pose))
