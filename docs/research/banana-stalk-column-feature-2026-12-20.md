# バナナ縦列Feature接続監査（2026-12-20）

## 実装

- 既存の単一ブロックFeatureを、Bedrock 1.26.50以降の `minecraft:multipart_block_column_feature` に置換。
- 高さは6～9ブロック。
- `base_block` はbanana_stage 0、`middle_block` と `frustum_block` はstage 1、`tip_block` はstage 2。
- すべて同じ登録済みブロックIDを使用し、各BlockDescriptorのstatesで段階を指定。
- warm-fruit biome tag、配置頻度1/50、置換可能ブロックは維持。
- fruit lifecycleのtick/interactionはstage 2の最上部だけに限定。
- 気候評価の基準位置は株の根元まで下方向に走査し、根元直下の土壌を読む。9ブロック上限を超える/読み込み不能な株は判定を保留する。

## 仕様上の根拠

`minecraft:multipart_block_column_feature` はbase/middle/frustum/tipの最大4種類のブロックを使い、4ブロック以上ではmiddleを繰り返して任意の高さの列を作れる。これにより2～4パーツ制限の `minecraft:multi_block_feature` を使わず、6～9ブロックの株を構成できる。

## parity上の差・未完了

- Java TFCの各stage群はそれぞれ2～3ブロックだが、Bedrock column featureではbase 1、middle複数、frustum 1、tip 1の配置になる。総高さと3段階の見た目は近似するが、各stageのブロック数は完全一致しない。
- 現時点では収穫・枯死の全株伝播は未接続。上部stage 2のfruit lifecycleが先行する。
- Bedrock 26.60実機でのFeature配置、BlockDescriptorのstate適用、Script APIの走査は未検証。CIはJSON/静的テストであり、ゲーム内動作保証ではない。

## 参照

- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/features/minecraft_multipart_block_column_feature?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/documents/update1.26.50?view=minecraft-bedrock-stable
