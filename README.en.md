# NatuPy Motion Studio

[日本語](README.md) · **English**　|　[Open the web demo](https://kumi0708.github.io/natupy-motion/) · [UE5 project](NatuPy/UE5/) · [Python API](NatuPy/docs/USAGE.md)

Watch how the breast surface moves relative to the thorax during a walk, run or jump. This experimental viewer pairs a 3D surface with a displacement trace. The [upstream NatuPy](https://github.com/mino-minomushi/NatuPy) Python model predicts the motion of 19 points per side. Three.js and Unreal Engine provide two ways to view the result.

[![Jump at frame 32. The web viewer reports +15.2 mm of vertical displacement at left N3.](media/studio.jpg)](https://kumi0708.github.io/natupy-motion/)

> This unofficial demo is for adult avatars. The motion inputs are synthetic. The reference for the model is finite element analysis (FEA). These results cannot establish measurements on people, guide medical decisions or evaluate a commercial garment.

[Compare conditions](#compare) · [Read the trace](#trace) · [How it works](#engine) · [Run locally](#run) · [UE5 integration](#ue5) · [Tests](#tests)

## Watch the UE5 demos

Select a cover to play a silent 15-second MP4. These recordings show two stages of the UE5 viewer.

| Motion and left/right N3 traces | Textile details and motion |
|:---:|:---:|
| <a href="https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-UE5-15s.mp4"><img src="NatuPy/UE5/NatuPy-UE5-cover.jpg" alt="Motion and left/right N3 traces" width="215"></a> | <a href="https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-Textiles-15s.mp4"><img src="NatuPy/UE5/NatuPy-Textiles-cover.jpg" alt="Textile details and motion" width="215"></a> |
| [▶ MP4 · 15 s](https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-UE5-15s.mp4) | [▶ MP4 · 15 s](https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-Textiles-15s.mp4) |

<a id="compare"></a>
## Compare four conditions at the same instant

1. In the [demo](https://kumi0708.github.io/natupy-motion/), select **跳躍** (jump) and set **片側の体積** (volume per side) to **400 mL**.
2. Click the graph to pause. With the graph focused, press the left or right arrow key to reach **32 / 114**. Select **正面** (front view).
3. Switch **サポート条件** (support condition). The frame stays fixed. Select **0.25×** and **再生** (play) to watch the fabric settle after landing.

| Regular bra · `bra` | Sports bra · `sports` |
|:---:|:---:|
| ![Regular bra with lace trim and a ribbon](media/bra.jpg) | ![Sports bra with a wide lower band](media/sports.jpg) |
| **Bikini · `bikini`** | **No support · `none`** |
| ![Printed bikini with contrast binding](media/bikini.jpg) | ![Thin visual cover over the no-support simulation](media/none.jpg) |

Each condition selects a clip computed with its own Python coefficients and a matching garment design. The thin cover in `none` is for display only. Drag to orbit the camera and use the wheel to zoom.

<a id="trace"></a>
## Read the displacement trace

**Left N3** is a reference point on the left side. The graph shows how far it moves vertically from its standing position in thorax coordinates. Positive values indicate upward motion. Translating the whole thorax through space does not add to this reading. The viewer scales the vertical axis for each clip, so use this chart to compare amplitudes on a common scale.

![Left N3 vertical displacement in millimetres for four jump clips at 400 mL per side, with frames 32 and 57 marked](media/jump.svg)

| UI frame | Time | Regular bra | Sports bra | Bikini | No support |
|---|---:|---:|---:|---:|---:|
| 32 / 114 | 0.517 s | +15.2 mm | +6.5 mm | +25.6 mm | +34.7 mm |
| 57 / 114 | 0.933 s | −15.7 mm | −12.4 mm | −19.7 mm | −25.2 mm |

These are synchronized samples. Each curve reaches its own extrema at other times. The [plot script](tools/plot_jump.py) reproduces the figure and both rows from the [published clips](clips/).

<a id="engine"></a>
## From thorax motion to pixels

```mermaid
flowchart TD
    A["Synthetic positions, rotations and arm swing"] --> B["Python · drive_from_poses"]
    B --> C["Left and right SwayModel · 19 points each"]
    C --> D["60 Hz JSON clips"]
    D --> E["Left N3 trace"]
    D --> F["Three.js · surface interpolation"]
    F --> G["Fabric lag, folds and shading"]
    D --> H["convert.py · binary export"]
    H --> I["UE5 · procedural mesh and Chaos Cloth"]
```

### 1. Generate 108 clips in Python

The [clip generator](NatuPy/examples/viewer/bake.py) converts positions and rotations into nine inputs in the thorax frame. These are the three components each of gravity minus acceleration, angular velocity and angular acceleration. Arm swing enters separately. **+X points to the avatar’s left, +Y up and +Z forward.** Units are metres, seconds and radians.

| Motion | Frames at 60 Hz | Cycle | Input highlights |
|---|---:|---:|---|
| Walk | 64 | 1.067 s | 17 mm vertical amplitude and opposing arm swings |
| Run | 40 | 0.667 s | 35 mm vertical amplitude, fore–aft motion and yaw |
| Jump | 114 | 1.900 s | 190 mm ballistic rise, landing and recovery |

The nine volumes per side are 100, 200, 300, 400, 534.21, 635.07, 743.54, 859.93 and 984.55 mL. Three motions × nine volumes × four conditions yield 108 clips.

The [Python model](NatuPy/src/natupy/model.py) uses five degrees of freedom and twelve constraints that engage under tension. It integrates the equations semi-implicitly in steps of at most 2 ms and predicts displacement from standing. The generator runs separate models for each side, warms them up for three cycles and saves the fourth. [Equations and coefficients](NatuPy/docs/MODEL.md) · [English paper](NatuPy/paper/NatuPy_paper_en.pdf)

### 2. Map 38 points onto the surface

| FEA displacement field and 19 points on one side | Corresponding positions in the web viewer |
|:---:|:---:|
| ![Upstream running example with white reference points](NatuPy/docs/banner.png) | ![Viewer with the point overlay enabled](media/anchors.jpg) |

The left image shows an upstream running example. The right image shows a jump in this viewer. They illustrate landmark placement at different times and under different motions.

[view.js](view.js) uses shape-preserving cubic interpolation between samples, including across the loop boundary. [chest.js](chest.js) maps the displacements onto a surface with 224 × 88 subdivisions. For a vertex at rest distance `d` metres from an anchor, the base weight is `exp(−d² / 0.00155)`. The viewer reduces contributions from the opposite side, normalizes the weights and fades the motion near the sides and hem. **計算点を表示** (show points) marks nearby display vertices. Read the JSON for precise coordinates.

### 3. Render fabric stretch and folds

| Additional effects off | Additional effects on |
|:---:|:---:|
| ![Basic surface deformation](media/knit-off.jpg) | ![Fabric lag and compression folds](media/knit-on.jpg) |

Both images show the regular bra at frame 32. Toggling **生地の張りとシワ** (fabric tension and folds) leaves the left N3 trace unchanged.

- **Lag.** [knit.js](knit.js) follows each anchor with a damped spring, taking six substeps per sample. It retains the fifth cycle so a seek reproduces the same shape as continuous playback. Slip is limited to 12 mm per axis before local weights are applied.
- **Compression.** The viewer compares distances along rows, columns and diagonals with their rest lengths. Compression and shear drive folds along the surface normal. The seams and lower band limit this movement.
- **Shading.** The shader adjusts normals and roughness to show fine yarn and embroidery. These visual settings are illustrative. They do not feed back into the Python solver or represent measured fabric properties.

| Visual parameter | Regular bra | Sports bra | Bikini | Thin cover |
|---|---:|---:|---:|---:|
| Base spring frequency (Hz) | 6.8 | 9.7 | 5.9 | 4.8 |
| Damping ratio | 0.63 | 0.82 | 0.59 | 0.55 |
| Base fold wavelength (mm) | 22 | 28 | 20 | 26 |

<a id="run"></a>
## Run locally

Use Python 3.9 or later and open [localhost:8000](http://127.0.0.1:8000/) in a browser with WebGL 2. The repository includes Three.js r180 and all playback data. You can run the viewer without installing npm packages.

```sh
git clone https://github.com/kumi0708/natupy-motion.git
cd natupy-motion
python -m http.server 8000 --bind 127.0.0.1
```

### Read one frame

Run this Python snippet from the repository root. In the [sample JSON](clips/jump-400-bra.json), `rest` contains 38 standing positions and `poses` contains `[x, y, yaw]` per frame. Each row of `frames` stores 114 displacement components in XYZ order for 19 left points followed by 19 right points.

```python
import json
from pathlib import Path

clip = json.loads(Path("clips/jump-400-bra.json").read_text())
frame = clip["frames"][31]  # UI 32 / 114
left_y = 3 * clip["tip"] + 1
right_y = left_y + 19 * 3
print(f"{frame[left_y] * 1000:+.1f} mm")  # +15.2 mm
```

### Regenerate the clips

The repository root serves GitHub Pages. [NatuPy/](NatuPy/) contains the Python library, development viewer and UE5 project. Run the commands below from the repository root. Generation and copying both overwrite matching JSON files, so save any local edits first.

```sh
python NatuPy/examples/viewer/bake.py
python -m http.server 8001 --bind 127.0.0.1 --directory NatuPy/examples/viewer
```

Review the [development viewer](http://127.0.0.1:8001/). To update the published copy as well, run the following command. Use the development generator above because the root `bake.py` does not locate the bundled Python package automatically.

```sh
python -c "import shutil; shutil.copytree('NatuPy/examples/viewer/clips', 'clips', dirs_exist_ok=True)"
```

<a id="ue5"></a>
## Use Unreal Engine 5.9

| NatuLab 3D view | Left and right traces |
|:---:|:---:|
| ![Unreal Engine surface view](NatuPy/UE5/Studio.png) | ![Unreal Engine displacement graph](NatuPy/UE5/Graph.png) |

On Windows, open [NatuLab.uproject](NatuPy/UE5/NatuLab.uproject), press Play on the Entry map and confirm the adult-only prompt with Enter. The first build needs Visual Studio with C++ game development tools. Press `M` for motion, `V` for volume, `C` for condition and `G` for the graph. [Controls and CSV input in Japanese](NatuPy/UE5/README.md)

**The bundled UE5 data is an earlier snapshot.** The 400 mL regular-bra jump has 78 frames in UE5 and 114 in the current web viewer. Run `python NatuPy/UE5/convert.py` from the root to rebuild the binaries from the development JSON. This overwrites `Content/Motion/*.bin`.

- [convert.py](NatuPy/UE5/convert.py) writes 114 standing coordinates, then one timestamp, 114 displacement components and three pose values per frame. All are little-endian 64-bit floats.
- In [Lab.cpp](NatuPy/UE5/Source/NatuLab/Lab.cpp), `DisplacementsCM` maps `(x, y, z)` metres to `(z, −x, y) × 100` centimetres. UE5 runs [Chaos Cloth](NatuPy/UE5/Source/NatuLab/Jersey.h), so folds can differ from the web version even with identical inputs.
- The MetaHuman groom is omitted. If needed, install MetaHuman Creator Core Data and run [Groom.py](NatuPy/UE5/Groom.py) in Unreal Python.

<details>
<summary>UE5 textile gallery</summary>

![UE5 textile gallery](NatuPy/UE5/Textiles.jpg)

Open individual captures　[Sports knit](NatuPy/UE5/Sport.png) · [Swimwear](NatuPy/UE5/Swim.png) · [Rib knit](NatuPy/UE5/Rib.png) · [Jump](NatuPy/UE5/Jump.png)

</details>

<a id="tests"></a>
## Tests and credits

| Run from the root | What it checks or produces |
|---|---|
| `npm test` | Node.js checks the lengths, loop boundaries and interpolation midpoints of 108 clips. It also compares vertex positions after a seek for all four jump conditions at the largest volume. |
| `python tools/plot_jump.py` | Prints the four pairs of values and regenerates the comparison chart. |
| `python NatuPy/validation/validate.py --check` | Compares the Python model’s FEA validation results with the saved [results.csv](NatuPy/validation/results.csv). |

[Upstream usage guide](NatuPy/docs/USAGE.md) · [NatuPy MIT license](LICENSE-NatuPy) · [Three.js MIT license](LICENSE-three) · [Third-party notices](NatuPy/THIRD_PARTY_NOTICES.md)

[Held-out run comparison · 400 mL](NatuPy/docs/run-comparison.svg)
