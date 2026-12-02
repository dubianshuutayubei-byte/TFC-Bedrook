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

## 2026-12-02 追記：公式気候範囲の接続

- TFC 1.21.x の `tfc:climate_range/plant/*.json` から20植物すべての最低・最高気温と最低・最高水分を転記。
- `fruit-plant-climate-profiles.mjs` を追加し、範囲外の気候では結実・成長を止める判定を実装。
- ランタイムの気温は季節変動を含む瞬間温度ではなく、TFCの植物判定に合わせて年平均気温を標高補正して使用。
- TFCの雨由来水分スケール（平均降雨0..600mmを0..60）に合わせた。Bedrock側のバイオーム別降雨値は現在既存の簡易推定値を利用するため、ここはまだ近似。保存済みの土壌水分がある場合はそちらを優先。
- テスト定義 `tests/fruit-plant-climate.test.mjs` とランタイム接続テストを追加。
- 参照：`src/generated/resources/data/tfc/tfc/climate_range/plant/*.json`、`FarmlandBlock.java`、`ClimateModel.java`、`SeasonalPlantBlock.java`。

## 2026-12-02 追記：保存状態の整合性検証

- 果樹・ベリー状態の検証で、結実期には果実数が1以上、休眠・健康・開花状態では果実数が0であることを要求。
- 0個の果実を持つ結実状態、結実していないのに果実数を持つ状態、上限64個を超える状態を拒否する。
- 果樹苗木は成長中の累積成長日数が必要日数未満、成熟・枯死状態では必要日数と一致することを要求。
- 対応する回帰テストを追加。GitHub ActionsおよびBedrock実機の実行結果は未確認。

## 2026-12-02 追記：農業データ検証と実装状態の訂正

- `crop-profiles.mjs` に `validateCropProfiles` を追加。全29作物について温度範囲、水分0..100、NPK需要・効果、種・収穫アイテムID、特殊栽培フラグ、蔓性作物の果実ブロック参照を検証する。
- `tests/crop-runtime-connection.test.mjs` に全29作物の正常データ検証と、不正な温度・水分・NPK・アイテムID・果実ブロックを拒否するテストを追加。
- 既存の果樹苗木サービスはBedrockランタイムへ接続済み。苗木ブロック、成長状態保存、季節休眠、成熟・枯死判定、破壊時の保存データ削除と苗木ドロップまで実装済み。ただし成熟時に幹・枝・葉へ置換する樹木化処理は未実装。
- 果樹・ベリー20種の気候範囲判定はランタイム接続済み。野生生成、berry spreading、cranberry水没栽培、banana plantの専用栽培は引き続き未実装。
- 検証定義の追加まで。Nodeテスト・Bedrock実機テスト・GitHub Actions成功は未確認。

## 2026-12-02 追記：spreading berry bush の自然繁殖

- TFC 1.21.x の `spreading_berry_bush` に分類されるブラックベリー、ラズベリー、ブルーベリー、エルダーベリーを対象に、ランタイムの定期tickから自然繁殖処理を追加。
- 成長可能な状態（healthy / fruiting）のときだけ繁殖抽選を行う。繁殖先は隣接する空気ブロックと適切な土壌の組み合わせに限定。
- 種ごとの `maxHeight` を参照し、上下両方向の同種ブロックを数えて縦方向の上限を守る。
- 1回のtickでの繁殖確率は4%。繁殖対象外の stationary / banana / cranberry / fruit tree には適用しない。
- 静的統合テストを追加。実ゲームでの繁殖速度・見た目・Bedrock API挙動は未確認。

## 2026-12-02 追記：クランベリー・バナナの植栽と生育条件

- `tfc:plant/cranberry_bush` と `tfc:plant/banana_plant` のブロック定義・植栽アイテムを追加し、既存の季節ライフサイクル・気候判定・収穫処理へ接続。
- クランベリーは水没環境を必要とする種として扱う。ランタイムでは `Block.isWaterlogged` が true、または東西南北の隣接ブロックが水源・流水のときに生育可能とする。これはBedrock上の水没状態API差異に対する暫定的な隣接水判定であり、TFCの完全な水没ブロック再現ではない。
- バナナは専用の植栽ブロックとアイテムを追加し、既存のバナナ季節・気候プロファイルを使う。専用の株分け・複数段成長・果房モデルは未実装。
- 気候または生育場所が不適切な場合、同じゲーム日内でも果実状態を即時休眠・0個に戻すよう果実植物サービスを修正。
- ブロック・アイテムJSONは取得後にJSON.parseで構文確認済み。NodeテストとBedrock実機確認は未実行。

## 2026-12-02 追記：果樹苗木の成熟後の樹木化

- 8種の果樹苗木が成熟した際、苗木ブロックを幹・樹冠に置換する処理 `growFruitTreeStructure` を追加。
- 樹種ごとにBedrock標準の木材・葉を割り当てた。サクランボ=Cherry、青リンゴ/赤リンゴ=Oak、レモン/オレンジ=Jungle、オリーブ=Acacia、モモ=Birch、スモモ=Dark Oak。これは現状の樹形実装用の仮マッピングで、TFC固有樹種の材質・樹形を完全再現したものではない。
- 幹4ブロックと小型の葉冠を生成。配置予定位置に空間がなければ苗木を維持し、次のtickまたは操作時に再試行する。
- 樹木化成功後は苗木の成長データを消去する。樹木化後の季節別結実・葉への果実表示・果実再収穫は未実装。
- 統合テストに8種の木材マッピングと成熟時の構造生成呼び出しを追加。NodeテストおよびBedrock実機でのブロック配置検証は未実行。

## 2026-12-02 追記：収穫後の再結実制御

- 収穫直後に同じ結実期のまま果実数が即時1へ戻り、連続収穫できる問題を修正。
- `lastHarvestDay` を参照し、収穫から8日未満の間は結実状態への進行を抑制する。季節が終わった後は通常の月別ライフサイクルに従い、次の結実期に再び収穫可能になる。
- 同日連続収穫の拒否、および次の年の同じ季節に再結実することを確認するテストを追加。
- 実際のTFCの各植物ごとの再結実速度との完全一致は未確認。Nodeテスト・実機テストも未実行。
