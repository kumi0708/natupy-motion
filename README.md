# NatuPy Motion Studio

[ブラウザで開く](https://kumi0708.github.io/natupy-motion/)

[NatuPy](https://github.com/mino-minomushi/NatuPy/tree/dfc65a6cee27d32ca167632c95808764f6039b1a) を使った非公式の Three.js デモ。成人用の実験モデルです。人体の実測値や衣類の性能を示すものではありません。

歩行・走行・跳躍は合成した胸郭の周期運動です。左右それぞれの SwayModel を 60 Hz で3周慣らし、4周目を保存しています。スポーツウェアを着た成人女性の全身メッシュを距離に応じた重みで変形し、計算点は近傍の表面頂点で表示します。グラフは左 N3 の胸郭座標での上下変位です。衣装は全条件共通です。

## ローカル実行

このディレクトリで python -m http.server 8000 --bind 127.0.0.1 を実行し http://127.0.0.1:8000/ を開きます。配信時に Python の計算は不要です。

再計算する場合は原版をクローンし、このディレクトリをその examples/viewer に置いて python bake.py を実行します。Python 3.9 以上で外部依存はありません。

NatuPy © 2026 るー (@ru__ru__ru__ru) は LICENSE-NatuPy、Three.js r180 は LICENSE-three を参照してください。lib は npm ci 後の node_modules/three/build から three.module.min.js と three.core.min.js をコピーしたものです。


## 全身アニメーション

足首の軌道から膝位置を求め、上体の回旋・腕振りと組み合わせています。カメラ追従を模した定位置再生です。NatuPy に渡す胸郭の移動・回旋は近似で、表示上の前傾や四肢の動きは含みません。

athlete.json は [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data) の base.obj、caucasian-female-young.target、default_weights.mhw から作成した加工済みメッシュと統合ウェイトです。[CC0](https://creativecommons.org/publicdomain/zero/1.0/) © 2020–2021 Data Collection AB, Joel Palmius, Jonas Hauquier. 髪、シューズ、ウェアの配色と動作は Three.js で生成しています。
