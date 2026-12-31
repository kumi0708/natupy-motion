# NatuLab（UE 5.9 / Windows）

NatuLab.uproject を開き、Entry マップで Play を押します。ゲーム画面をクリックし、成人対象であることを確認したら Enter を押してください。初回ビルドには Visual Studio の C++ ゲーム開発環境が必要です。

| 操作 | 機能 |
| --- | --- |
| M | 走行 → 歩行 → 跳躍 → run_unseen → dance → run_fitted → input |
| V / C | 片側体積9種 / サポート4条件を順送り |
| Space / T | 再生・停止 / 等速と0.25倍速の切り替え |
| G | 胸部の3D表示とグラフの切り替え |
| 左ドラッグ / ホイール | 胸部の回転 / 拡大縮小 |
| 左右キー / P | 左右共通の計測点を前後に切り替え / 次へ |
| Home / R | 先頭と N3 に戻す / 再読み込み |
| S / D | CSV モードで柔らかさ / 減衰を変更 |

標準3動作は examples/viewer/clips の60 Hzデータを convert.py で変換済みです。再生時に Python は不要です。グラフには選択した点の上下変位を左右別に mm で表示します。初期表示はスポーツウェアで覆った胸部のみです。38点の基準位置と変位を補間し、Chaos Cloth で表面を動かします。頭部、手足、全身モデルは生成しません。成人向けの実験モデルで、実測値や衣類の性能評価には使えません。

追加の CSV モードでは PATH 上の python.exe（3.9以上）と親ディレクトリの src/natupy を使用します。外部依存はありません。任意のデータは Saved/input.csv に t,fx,fy,fz,wx,wy,wz,ax,ay,az,p のヘッダーと時刻が増加する2行以上を保存し、M で input を選びます。計算ごとに Saved/NatuPy/L.csv と R.csv を上書きします。単位は mm です。

Blueprint では Get Player Controller → Get HUD → Cast To LabHUD → Displacements CM で現在フレームの変位を取得できます。順序は natupy.model.POINTS、座標は UE ローカルの前・右・上、単位は cm です。読み込み前は空配列です。
