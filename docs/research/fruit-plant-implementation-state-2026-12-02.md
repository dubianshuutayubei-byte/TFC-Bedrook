# 果樹・ベリー実装状況（2026-12-02）

## 今回の実装

- TFC 1.21.x の食品データ20種類を参照し、Bedrock食品アイテムのID・満腹度・飽和度・果物栄養・水分・腐敗係数を整合。
- 植物プロフィール20種類の産物IDを `tfc:food/<id>` に統一。
- 収穫後のライフサイクルを健康状態へ戻し、開花を経て再結実する純粋サービスを追加。
- 果樹苗木用の成長日数・休眠期停止・成長完了時の気候判定サービスを追加。
- 10種類のベリー低木（ブラックベリー、ラズベリー、ブルーベリー、エルダーベリー、スノーベリー、バンチベリー、グーズベリー、クラウドベリー、イチゴ、ウィンターグリーンベリー）のBedrockブロック・設置アイテムを追加。
- ベリー低木の季節状態更新、収穫、破壊時の設置アイテム返却をランタイムへ接続。
- 対応するテスト定義を追加。

## 現在の制限

- ベリー低木は季節ライフサイクルと収穫に接続済みだが、TFC公式の気候範囲（温度・地下水・森林条件）はまだランタイムへ完全反映していない。
- spreading bush の横方向・上方向への繁殖と cane ブロックは未実装。
- cranberry の水没状態、banana sapling / banana plant、8種類の果樹の sapling・branch・leaves 構造は未実装。
- 低木テクスチャは現状、既存の作物テクスチャを仮使用している。
- 野生低木のワールド生成・バイオーム分布は未接続。
- 果樹苗木成長サービスは作成済みだが、ゲーム内ブロックにはまだ接続していない。

## 公式参照元

- `TerraFirmaCraft/TerraFirmaCraft` branch `1.21.x`
- `src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitBlocks.java`
- `src/main/java/net/dries007/tfc/common/blocks/plant/fruit/SeasonalPlantBlock.java`
- `src/main/java/net/dries007/tfc/common/blocks/plant/fruit/SpreadingBushBlock.java`
- `src/main/java/net/dries007/tfc/common/blocks/plant/fruit/StationaryBerryBushBlock.java`
- `src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeSaplingBlock.java`
- `src/generated/resources/data/tfc/tfc/food/*.json`
- `src/main/resources/data/tfc/worldgen/placed_feature/plant/*_bush.json`

## 検証状況

テストファイルは追加・更新済み。GitHub上でのファイル反映と主要文字列の静的確認まで。Nodeテスト実行およびMinecraft Bedrock実機テストは未実施。
