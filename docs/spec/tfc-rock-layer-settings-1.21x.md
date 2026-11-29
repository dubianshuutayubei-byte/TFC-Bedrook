# TFC 1.21.x 岩石層グラフ移植仕様

更新日: 2026-11-29

## 一次資料

- Official source: `src/generated/resources/data/tfc/worldgen/world_preset/overworld.json`
- `src/main/java/net/dries007/tfc/world/settings/RockLayerSettings.java`
- `src/main/java/net/dries007/tfc/world/region/ChooseRocks.java`
- `src/main/java/net/dries007/tfc/common/blocks/rock/Rock.java`
- Field Guide: `the_world/geology.json`

## 移植済みのモデル

- TFCの岩石21種と4分類を登録。
- `land`, `ocean_floor`, `volcanic`, `uplift` の地域別ルート選択を保持。
- ルート選択の重みは配列内の重複で表現（陸地は堆積岩グループ3枠、火成岩外成岩1枠）。
- 各グループ内の岩石選択と、次の深度層グループへの遷移を有向グラフで保持。
- `bottom` の基底岩プールも公式プリセットと一致させる。
- Java側は `pointRock` の上位ビットをシードとしてXoroshiroを使う。Bedrock実装の乱数系列は別物のため、現段階では同一ワールド・同一乱数列の完全一致を主張しない。

## Bedrock側の差分

- `chooseTfcRockRegionType` はTFCのChooseRocks.findClosestTypeに合わせて、陸/海を基準に火山・ホットスポット・島・山岳近接から地域タイプを選ぶ。
- `sampleTfcRockStrata` は地域タイプと乱数関数を受け取り、公式グラフに沿って深度ごとの岩石系列を返す。
- `createTfcRockColumnProfile` は岩石系列をBedrock側の層厚パラメータで深度帯へ変換する。
- `getTfcRockBlockId` は `tfc:rock/raw/<rock>` などのTFC標準ブロックIDを生成する。
- 21岩種すべてのraw rockブロック定義とterrain texture atlas entryを追加。現在は仮テクスチャ（pottery共通）で、岩種別の専用テクスチャは最終調整工程に残す。
- hardened / gravel / cobble variantsと、岩石を地形生成へ配置する接続は未完了。
- `createRockStrataProfile` は任意の表層岩からのローカル試験用ヘルパー。実際の地域生成では公式グラフサンプラーを優先する。
- 層厚・大陸スケールの地域境界・地形ノイズへの接続は別工程。現状は地質グラフのデータモデルと単体テストまでで、ゲーム内地形生成への接続完了ではない。

## 注意

岩石名・分類・グラフ・地域ルートは公式1.21.xプリセットに基づく。Bedrock側の地形生成スケール、乱数、層の空間的な厚さは未調整の移植部分であり、TFC Javaと完全一致するという意味ではない。
