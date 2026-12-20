# 果樹の枝成長・接ぎ木仕様監査（2026-12-20）

## 参照元

TerraFirmaCraft 1.21.x の公式ソースを確認した。

- `FruitTreeSaplingBlock.java`
- `FruitTreeBranchBlock.java`
- `FruitTreeLeavesBlock.java`

取得元：
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeSaplingBlock.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeBranchBlock.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeLeavesBlock.java

## 公式仕様として確認できたこと

1. 苗木は成長期間中、季節ステージが有効な時期に成長tickを進める。
2. 成長期間経過後、幹の根元位置を基準に気温と水分を判定する。不適合なら枯死植物へ置換する。
3. 成熟時に苗木は果樹枝ブロックへ置換される。枝には接続方向（上下左右）、段階、苗木数などの状態がある。
4. 枝は上下左右の枝・苗木・植栽可能ブロックとの接続を評価し、横方向へ長く伸びられる。
5. 枝の下にある枝へ苗木を接ぎ木できる。公式実装ではナイフをオフハンドに持ち、対応する苗木を使用する。接ぎ木数には上限があり、枝上では通常の地面より上限が小さい。
6. 枝の葉は、枝との隣接関係を検査して自然状態を維持する。プレイヤー設置など persistent な葉は自然成長・消失判定から除外される。
7. 葉は季節ライフサイクルを持ち、開花状態の視覚表現や果実収穫の処理を持つ。

## 現在のBedrock実装との差

| 項目 | 現在のBedrock版 | TFC 1.21.x |
|---|---|---|
| 苗木成熟 | 固定樹形を一括配置 | 枝ブロックへ変換 |
| 枝 | 丸太ブロックを仮配置 | 専用枝ブロック |
| 枝接続 | なし | 上下左右の接続状態 |
| 枝の伸長 | 成熟時に固定配置 | 枝の成長・接続更新 |
| 接ぎ木 | 未実装 | 苗木数プロパティとナイフ操作 |
| 葉の維持 | 固定配置・破壊時の状態掃除 | 枝との隣接で自然葉を維持 |
| 葉の持続性 | 専用状態なし | persistent 状態あり |
| 季節結実 | 葉ブロックに既存果実サイクルを接続 | 葉の季節ライフサイクル |

## 実装順序案

1. 専用の果樹枝ブロックと接続状態を定義する。
2. 枝の接続判定・更新を純粋サービスとして分離し、方向ごとの回帰テストを追加する。
3. 苗木成熟処理を「固定樹形一括配置」から「枝ブロック生成」へ段階的に置き換える。
4. 枝の成長・横方向伸長・接ぎ木数を実装する。
5. 枝との接続に基づく葉の維持・消失を実装する。
6. 8樹種の枝・葉・果実表示と気候・季節処理を結び直す。

## 注意点

- 公式Java実装のランダムtick、BlockEntity、ブロック状態はBedrock Script APIへそのまま移植できない。Bedrock側では状態保存、イベント頻度、チャンク境界、ブロック更新順序を独立して設計する必要がある。
- 現行の固定樹形は暫定実装として残っている。専用枝ブロックへ移行するまでは、TFCの枝成長再現完了とは扱わない。
- GitHub CIは静的テストとパッケージビルドを確認するもので、Bedrock 26.60の実機挙動を証明しない。
