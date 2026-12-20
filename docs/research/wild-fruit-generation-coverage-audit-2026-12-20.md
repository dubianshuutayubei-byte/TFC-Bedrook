# 野生果実の自然生成カバレッジ監査（2026-12-20）

## 対象と範囲

TFC 1.21.x の果実・ベリー20種を対象に、Bedrock 26.60向けの Feature / Scatter Feature / Feature Rule の登録状況を整理する。「追加済み」はJSONと参照関係をリポジトリに追加した意味であり、Bedrock実機で生成を確認した意味ではない。

## 生成ルールの実装状況

| 分類 | 種類 | 生成ルール |
|---|---:|---|
| 固定型ベリー | strawberry, snowberry, bunchberry, gooseberry, cloudberry, wintergreen_berry | 1/8（strawberry）、他5種は1/16 |
| 群生型ベリー | blackberry, raspberry, blueberry, elderberry | 1/22 |
| 果樹 | cherry, green_apple, lemon, olive, orange, peach, plum, red_apple | 1/50 |
| 熱帯植物 | banana | warm + overworld、1/50 |
| 水辺植物 | cranberry | river biome tag + 隣接する水ブロック条件、1/16 |

## 重要な互換性上の制約

- Java版TFCの配置Featureタイプ（spreading bush / fruit trees / bananas / block with fluid）はBedrockのFeatureタイプと同一ではない。Bedrockのsingle_block_featureとscatter_featureへ置き換えた。
- Java版の配置条件にある気温・地下水・森林度は、Bedrock Feature RuleのBiome Filterで同じ数値条件として直接再現できていない。
- 20種すべてに tfc_wild_fruit を付けた共通バイオームタグは、初期の生成可能範囲を確保する暫定策。個別植物の気候帯・湿度帯を正確に表すものではない。
- バナナの warm タグ、クランベリーの河川・海岸・沼地タグは、TFCの温度・水没配置条件そのものではなく、Bedrock側の粗い候補地フィルター。
- クランベリーは河川バイオームタグに加え、ブロックの placement_filter で6方向の隣接水を要求する。水没状態・水中共存は保証しない。
- 果樹のFeatureは苗木を配置する。TFCの成熟樹木の枝・葉の構造をワールド生成時に直接作る機能ではない。
- Banana Featureは単一ブロック配置であり、複数段の植物モデルや独立した果房モデルを生成しない。

## 既存の気候モデル

fruit-plant-climate-profiles.mjs には20種すべてのTFC 1.21.x温度・水分範囲が登録され、fruit-plant-climate.test.mjs が数値・境界値・異常値を検査する。これは植生の生育・維持判定向けであり、Feature Ruleによる初期ワールド配置に自動適用されるものではない。

## 次の優先作業

1. BedrockのBiome Filterで利用可能なタグを実機・公式スキーマで再確認する。
2. 8つのカスタムバイオームに植物別の候補タグを割り当て、共通タグへの依存を減らす。
3. 水辺植物は水ブロックの存在・配置面・水没状態を別々に検証する。
4. 果樹の苗木生成後に成熟樹形へ成長できることを確認する。
5. 新規ワールドで各気候帯を巡回し、自然生成頻度・誤配置・チャンク境界を実機確認する。

## 完了判定

現段階は「20種の生成ルール登録と静的参照テスト」。植物別の気候適合・実機生成・密度バランスが確認されるまでは、野生果実の自然生成を完成とは扱わない。


## 固定型ベリー6種の配置安全性監査（追記）

2026-12-20に、strawberry / snowberry / bunchberry / gooseberry / cloudberry / wintergreen_berry の6種を対象とする静的テストを追加した。

- 各種のブロックIDと single_block_feature の配置先IDが一致すること。
- scatter_feature が対応する single_block_feature を参照し、feature_rule が対応する scatter_feature を参照すること。
- 支持面を grass_block / dirt / podzol / coarse_dirt に限定すること。
- 置換対象を air / short_grass / tall_grass に限定すること。
- survivability / placement rule enforcement が有効であること。
- surface_pass、共通候補地タグ tfc_wild_fruit、種ごとの設定抽選率を検査すること。

このテストは設定・参照の整合性を確認するもので、FeatureのBedrock 26.60実機動作や、自然生成の分布・密度を証明するものではない。固定型ベリーを残りの種類へ展開する前に、新規チャンクでの配置を実機確認する必要がある。


## 固定型ベリーの森林候補地フィルター（追記）

公式TFC 1.21.x Field GuideはSmall Bushesを森林に生成する低木として説明し、各種について地域の年間平均気温・年間降雨量の範囲も別に記載している。植物の成長可能範囲と自然生成地域の範囲は同一ではない。

Bedrock側では `tfc_small_bush_forest_habitat` を追加し、森林系の置換先を含む4つの候補Biome（old_mountains / rolling_hills / highlands / glaciated_mountains）に限定した。固定型ベリー6種のFeature Ruleは、このタグを参照する。

地域気候の生成条件はまだ実装していない。現在のBiome別降雨量は互換用の推定値であり、TFCの年間降雨量や地域セル情報と同等ではないため、種別の降雨条件を推定値で固定することは避けた。詳細は `wild-small-bush-forest-habitat-audit-2026-12-20.md` を参照。


## クランベリー水辺条件の更新（2026-12-20）

`plant_cranberry_bush.json` に `minecraft:placement_filter` を追加し、上下・東西南北のいずれかに `minecraft:water` または `minecraft:flowing_water` がある場合のみ配置可能とした。対応する単一ブロックFeatureでは `enforce_placement_rules` と `enforce_survivability_rules` が有効である。

この変更は静的設定監査であり、Bedrock 26.60でFeature配置時にPlacement Filterが期待通り評価されるかは未検証。水没・水中共存、任意の流体、河川以外の水域への生成も未実装・未確認。
