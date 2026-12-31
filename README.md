# NatuPy Motion Studio

**日本語** · [English](README.en.md)　｜　[Web デモを開く](https://kumi0708.github.io/natupy-motion/) · [UE5 版](NatuPy/UE5/) · [Python API](NatuPy/docs/USAGE.ja.md)

歩行・走行・跳躍で、胸郭に対して胸部の表面がどれだけ動くかを、3D 表示と波形で追える実験用ビューアです。[NatuPy 原版](https://github.com/mino-minomushi/NatuPy) の Python モデルで左右各19点の変位を計算し、Three.js と Unreal Engine で可視化します。

[![Web 版の操作画面。跳躍の32コマ目で左 N3 の上下変位はプラス15.2 mm](media/studio.jpg)](https://kumi0708.github.io/natupy-motion/)

> 成人アバター用の非公式デモです。動作は合成入力で、モデルの比較対象は有限要素解析（FEM）です。人体の実測値、医療判断、製品の性能評価には使えません。

[操作と比較](#compare) · [変位の読み方](#trace) · [計算と描画](#engine) · [ローカル実行](#run) · [UE5 連携](#ue5) · [テスト](#tests)

## UE5 のデモ動画を見る

カバー画像を押すと、各15秒の無音動画が開きます。UE5 版の異なる開発段階を収録しています。

| 動作と左右の N3 波形 | 生地の質感と動き |
|:---:|:---:|
| <a href="https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-UE5-15s.mp4"><img src="NatuPy/UE5/NatuPy-UE5-cover.jpg" alt="動作と左右の N3 波形" width="215"></a> | <a href="https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-Textiles-15s.mp4"><img src="NatuPy/UE5/NatuPy-Textiles-cover.jpg" alt="生地の質感と動き" width="215"></a> |
| [▶ MP4 · 15 s](https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-UE5-15s.mp4) | [▶ MP4 · 15 s](https://kumi0708.github.io/natupy-motion/NatuPy/UE5/NatuPy-Textiles-15s.mp4) |

<a id="compare"></a>
## 同じ瞬間で4条件を比べる

1. [デモ](https://kumi0708.github.io/natupy-motion/)で **跳躍** を選び、片側の体積を **400 mL** にします。
2. グラフをクリックすると一時停止します。グラフにフォーカスを置いて左右キーで **32 / 114** に合わせ、**正面** を押します。
3. **サポート条件** を切り替えます。コマ位置はそのままです。**0.25×** で再生すると、着地後に生地の張りが戻る様子を観察できます。

| 通常ブラ · `bra` | スポーツブラ · `sports` |
|:---:|:---:|
| ![レースとリボンの通常ブラ](media/bra.jpg) | ![幅広の裾を持つスポーツブラ](media/sports.jpg) |
| **ビキニ · `bikini`** | **サポートなし · `none`** |
| ![花柄のビキニ](media/bikini.jpg) | ![サポートなしの計算結果を薄い布で表示](media/none.jpg) |

条件を変えると、Python が使った係数セットと画面上の衣装が両方変わります。`none` の薄い布は表示用です。ドラッグで回転、ホイールで拡大縮小できます。

<a id="trace"></a>
## 波形から何が読めるか

**左 N3** は左側の代表点です。縦軸は立位を基準とする上下変位で、正が上、負が下です。胸郭が空間内を移動した距離は含みません。画面のグラフは条件ごとに縦軸が自動調整されるため、振幅の比較には下の共通目盛りを使ってください。

![片側400 mLで跳躍したときの左N3の上下変位。4条件を同じmm軸に重ね、32コマ目と57コマ目を表示](media/jump.svg)

| 表示コマ | 時刻 | 通常ブラ | スポーツブラ | ビキニ | サポートなし |
|---|---:|---:|---:|---:|---:|
| 32 / 114 | 0.517 秒 | +15.2 mm | +6.5 mm | +25.6 mm | +34.7 mm |
| 57 / 114 | 0.933 秒 | −15.7 mm | −12.4 mm | −19.7 mm | −25.2 mm |

表は同じ時刻のサンプルです。各条件の最大値とは異なります。図と数値は [公開クリップ](clips/) から [作図スクリプト](tools/plot_jump.py) で再現できます。

<a id="engine"></a>
## 胸郭の入力から画面まで

```mermaid
flowchart TD
    A["合成した位置・回転・腕振り"] --> B["Python · drive_from_poses"]
    B --> C["左右の SwayModel · 各19点"]
    C --> D["60 Hz の JSON クリップ"]
    D --> E["左 N3 の変位グラフ"]
    D --> F["Three.js · 表面への補間"]
    F --> G["生地の遅れ・シワ・陰影"]
    D --> H["convert.py · バイナリ変換"]
    H --> I["UE5 · 手続き型メッシュと Chaos Cloth"]
```

### 1. Python で108通りを事前計算

[生成処理](NatuPy/examples/viewer/bake.py) は位置と回転から、胸郭座標系での「重力 − 加速度」3成分、角速度3成分、角加速度3成分を求めます。腕振りは別入力です。軸は本人の **左が +X、上が +Y、前が +Z**。単位は m、s、rad です。

| 動作 | 60 Hz でのコマ数 | 1周期 | 主な入力 |
|---|---:|---:|---|
| 歩行 | 64 | 約1.067 秒 | 上下動の振幅17 mm、左右の腕振り |
| 走行 | 40 | 約0.667 秒 | 上下動の振幅35 mm、前後動と回旋 |
| 跳躍 | 114 | 1.900 秒 | 上昇量190 mmの放物運動、着地、静止 |

片側の体積は 100、200、300、400、534.21、635.07、743.54、859.93、984.55 mL の9種類。3動作 × 9体積 × 4条件で108本です。

[モデル](NatuPy/src/natupy/model.py) は5自由度の状態と、張った方向だけに働く12個の拘束を使います。最大2 msの刻みで半陰的に積分し、立位からの相対変位を出力します。左右のモデルを3周期動かしてから4周期目を保存します。[数式と係数の説明](NatuPy/docs/MODEL.md) · [日本語論文](NatuPy/paper/NatuPy_paper_ja.pdf)

### 2. 38点の出力をメッシュへ転写

| FEM の変位分布と片側19点 | Web 版での対応位置 |
|:---:|:---:|
| ![原版の走行時FEM変位分布と白い基準点](NatuPy/docs/banner.png) | ![計算点表示を有効にしたビューア](media/anchors.jpg) |

左は原版の走行例、右は本デモの跳躍例です。点の配置を示す図で、両者は同じ時刻の比較ではありません。

[view.js](view.js) はループ端をまたぐ3次補間でサンプル間をつなぎます。[chest.js](chest.js) は224 × 88分割の面に対し、静止時の距離 `d` を使って `exp(−d² / 0.00155)` を基本重みとします。反対側の寄与を抑え、重みを正規化し、脇や裾では変形を弱めます。緑の点は近傍の表示頂点を示すので、厳密な座標を取得するときは JSON を参照してください。

### 3. 生地の伸びとシワを描く

| 追加効果オフ | 追加効果オン |
|:---:|:---:|
| ![基本変形のみ](media/knit-off.jpg) | ![生地の遅れと圧縮によるシワを加えた状態](media/knit-on.jpg) |

同じ通常ブラ、同じ32コマ目です。**生地の張りとシワ** を切り替えても、左 N3 のグラフは変わりません。

- **追従** — [knit.js](knit.js) が各点を減衰ばねで追い、1コマを6分割して計算します。5周期目の応答を使い、コマ送りと連続再生で同じ形を再現します。ずれは各軸で最大12 mmに制限してから、部位別の重みを掛けます。
- **圧縮** — 縦・横・斜めの頂点間距離を静止時と比較し、縮みとせん断からシワの高さを求め、頂点を面の法線方向に動かします。縫い目や裾では変位を抑えます。
- **陰影** — 織り目と刺繍の細部はシェーダーで法線と粗さを変えて描きます。これらの表示用パラメーターは実物の布の測定値ではなく、Python の計算にも戻しません。

| 表示用の設定 | 通常ブラ | スポーツブラ | ビキニ | 薄手の布 |
|---|---:|---:|---:|---:|
| ばねの基準周波数（Hz） | 6.8 | 9.7 | 5.9 | 4.8 |
| 減衰比 | 0.63 | 0.82 | 0.59 | 0.55 |
| シワの基準波長（mm） | 22 | 28 | 20 | 26 |

<a id="run"></a>
## ローカルで動かす

Python 3.9 以上で次を実行し、[localhost:8000](http://127.0.0.1:8000/) を WebGL 2 対応ブラウザで開きます。Three.js r180 と計算結果を同梱しているため、閲覧に npm のインストールは不要です。

```sh
git clone https://github.com/kumi0708/natupy-motion.git
cd natupy-motion
python -m http.server 8000 --bind 127.0.0.1
```

### 1コマの値を取り出す

リポジトリのルートで以下を Python から実行します。[サンプル JSON](clips/jump-400-bra.json) の `rest` は38個の立位座標、`poses` は各コマの `[x, y, yaw]`、`frames` は左19点、右19点の順で各点の XYZ を並べた114個の変位成分です。

```python
import json
from pathlib import Path

clip = json.loads(Path("clips/jump-400-bra.json").read_text())
frame = clip["frames"][31]  # UI 32 / 114
left_y = 3 * clip["tip"] + 1
right_y = left_y + 19 * 3
print(f"{frame[left_y] * 1000:+.1f} mm")  # +15.2 mm
```

### クリップを再生成する

ルートは GitHub Pages の配信版です。[NatuPy/](NatuPy/) に Python 本体、開発用ビューア、UE5 版を収録しています。以下はルートから実行します。どちらも同名の JSON を上書きするので、変更中のデータは先に保存してください。

```sh
python NatuPy/examples/viewer/bake.py
python -m http.server 8001 --bind 127.0.0.1 --directory NatuPy/examples/viewer
```

[開発版](http://127.0.0.1:8001/) を確認してから、配信版にも反映する場合だけ次を実行します。ルートにある `bake.py` は同梱ライブラリの位置を自動検出しないため、開発版のスクリプトを使います。

```sh
python -c "import shutil; shutil.copytree('NatuPy/examples/viewer/clips', 'clips', dirs_exist_ok=True)"
```

<a id="ue5"></a>
## Unreal Engine 5.9 で見る

| NatuLab の3Dビュー | 左右の変位グラフ |
|:---:|:---:|
| ![Unreal Engineの3D表示](NatuPy/UE5/Studio.png) | ![Unreal Engineのグラフ表示](NatuPy/UE5/Graph.png) |

Windows で [NatuLab.uproject](NatuPy/UE5/NatuLab.uproject) を開き、Entry マップで Play を押します。成人対象であることを確認して Enter で開始します。初回ビルドには Visual Studio の C++ ゲーム開発環境が必要です。`M` で動作、`V` で体積、`C` で条件、`G` でグラフを切り替えます。[全操作と CSV 入力](NatuPy/UE5/README.md)

**同梱の UE5 版は別時点のデータです。** 例として400 mL・通常ブラの跳躍は UE5 版が78コマ、現在の Web 版が114コマです。開発版の JSON から更新するにはルートで `python NatuPy/UE5/convert.py` を実行します。`Content/Motion/*.bin` を上書きします。

- [変換処理](NatuPy/UE5/convert.py) は立位座標114個の後に、時刻1個、変位114個、姿勢3個を1コマずつ記録します。すべてリトルエンディアンの64ビット浮動小数点数です。
- [Lab.cpp](NatuPy/UE5/Source/NatuLab/Lab.cpp) の `DisplacementsCM` は `(x, y, z)` m を `(z, −x, y) × 100` cm に変換します。UE5 の布には [Chaos Cloth](NatuPy/UE5/Source/NatuLab/Jersey.h) を使うため、入力が同じでも Web 版とシワの形は異なります。
- MetaHuman の髪素材は同梱していません。必要な場合は MetaHuman Creator Core Data を導入し、Unreal Python で [Groom.py](NatuPy/UE5/Groom.py) を実行します。

<details>
<summary>UE5 版の衣装4種類</summary>

![UE5 版の衣装4種類](NatuPy/UE5/Textiles.jpg)

個別の画面を見る　[スポーツニット](NatuPy/UE5/Sport.png) · [水着](NatuPy/UE5/Swim.png) · [リブ地](NatuPy/UE5/Rib.png) · [跳躍](NatuPy/UE5/Jump.png)

</details>

<a id="tests"></a>
## 検証と出典

| ルートで実行 | 確認できること |
|---|---|
| `npm test` | Node.js で108本の長さ、ループ境界、補間の中点を検査。最大体積の跳躍4条件でコマ移動後の頂点座標を比較 |
| `python tools/plot_jump.py` | 4条件の表示値を出力し、比較図を再生成 |
| `python NatuPy/validation/validate.py --check` | Python モデルの FEM 比較結果を保存済みの [results.csv](NatuPy/validation/results.csv) と照合 |

原版の [利用方法](NatuPy/docs/USAGE.ja.md) · [NatuPy の MIT ライセンス](LICENSE-NatuPy) · [Three.js の MIT ライセンス](LICENSE-three) · [第三者の権利表記](NatuPy/THIRD_PARTY_NOTICES.md)

[未学習の走行入力による比較図 · 400 mL](NatuPy/docs/run-comparison.svg)
