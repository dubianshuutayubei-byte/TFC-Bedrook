# バナナ株の段階別モデル監査（2026-12-20）

## 公式TFC 1.21.xで確認した仕様

参照:
- BananaFeature.java: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/world/feature/plant/BananaFeature.java
- BananaPlantBlock.java: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/BananaPlantBlock.java
- BananaSaplingBlock.java: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/BananaSaplingBlock.java
- banana_plant blockstates: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/resources/assets/tfc/blockstates/plant/banana_plant.json

確認事項:
- 自然生成は同じバナナ植物ブロックを縦に積み、stage 0、1、2を順に配置する。
- 各段はランダムに2～3ブロックの高さを持つ。最上段はstage 2。
- 苗木の成熟時はstage 1の植物ブロックへ置換される。
- 気候不適合または収穫時には株全体が枯死状態へ変化する。
- 結実・開花・休眠の見た目は最上段stage 2のモデルに反映される。

## Bedrock側の今回の変更

- ブロック状態 `tfc:banana_stage` を0～2で追加。
- モデルに3種類の茎セグメントを用意。
- stage 0は茎のみ、stage 1以降で葉を表示。
- 房・花・果実はstage 2かつライフサイクルに応じて表示。
- 既存のbanana bunch lifecycle状態と専用テクスチャは維持。

## 未完了・制約

- 現在のBedrock Featureは単一ブロック配置のまま。縦積み自然生成は未実装。
- 複数段の状態同期、株全体の枯死、収穫時の株単位処理は未実装。
- 3段モデルは各ブロックの見た目を分ける基盤であり、これだけで複数段の株は生成されない。
- 実機の描画・配置確認は未実施。

次の実装では、配置Featureを複数段配置へ変更し、失敗時に部分配置が残らないことと、上段・中段・根元の状態同期をテストする。
