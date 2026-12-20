# 野生果実・ベリー自然生成監査（2026-12-20）

## 結論
野生植物の自然生成は、カスタム地形生成を実装せず独立して追加できる。Behavior Packには既に `features/` と `feature_rules/` があり、鉱脈Feature RuleはBiome Tagで配置対象を絞っている。一方、確認した既存Feature Ruleは鉱脈用で、果実・ベリー植物用の自然生成ルールはまだない。

## リポジトリ監査結果
- BP manifest: min_engine_version 1.26.60、@minecraft/server 2.11.0、@minecraft/server-ui 2.3.0。
- 既存Biome定義: 8種。Biome Tagは現状、鉱脈タグが中心。
- 植物データ: data/fruit-plants.jsonに20種。
- 植物ブロック: cranberry、banana、4種の拡大型ベリー、6種の固定型ベリー、8種の果樹苗木・葉ブロックが登録済み。
- Feature/Feature Ruleのディレクトリは存在するが、植物用の配置ルールは未実装。
- 既存植物ブロックはtfc:fruit_plantとtickを使う。Feature配置がこのカスタムコンポーネントを配置条件に利用できるとは仮定しない。

## Java TFC 1.21.xの配置条件から確認できた例
| 植物 | 公式配置条件の要点 |
|---|---|
| blackberry | spreading bush、気温 -5.2～19.4°C、地下水位200～500、森林度0～2 |
| blueberry | spreading bush、気温 -8.8～8.6°C、地下水位150～400、森林度0～2 |
| cranberry | 海底高さ基準、水ブロック条件、流体状態を保持する配置 |
| cherry | 果樹、気温 -5.2～14.0°C、地下水位100～350、森林度上限3 |
| banana | 気温11～40°C、地下水位280～500、森林度上限3 |
| strawberry | 表面高さ、置換可能性、生存条件を確認 |

これらはJava TFC側の値・条件であり、Bedrock JSONにそのまま移植できるとは限らない。残りの植物も公式placed_feature/configured_featureを個別確認してから条件を確定する。

## 実装方針
1. 既存のTFC風Biomeに、温帯ベリー・寒冷ベリー・温暖果樹・水辺植物などの配置用Biome Tagを追加する。所属先は公式配置条件と既存Biome Replacementを照合して決定する。
2. 植物ごとのFeatureとFeature Ruleを作り、has_biome_tagで配置Biomeを制限する。
3. 表面植物に地下鉱脈用underground_passを流用しない。
4. 低密度から始め、実機確認前に密度をTFC準拠と断定しない。
5. Cranberryは水接触と水没状態保持を分けて検証する。
6. Bananaは単一ブロック配置だけで完成扱いにせず、複数段構造・房表示を別課題にする。
7. 果樹は既存成長処理との二重生成を避けるため、初回は苗木配置を候補とする。自然生成時に成熟木を要求するかは未確定。
8. Custom terrain generationには触れず、既存Biome Replacement内で自然植生を追加する。

## 実装前後の監査
- Feature identifierとRuleの参照解決
- 配置先ブロックIDの存在・置換可能性・生存条件
- 正しいBiome Tagとplacement pass
- 作物・果樹成長tickとの二重処理防止
- チャンク境界、水辺、雪面、葉上での配置失敗耐性
- JSON/参照監査とBedrock 26.60実機の新規チャンク確認を別々に管理

## 未完了
- [ ] 20植物すべての公式配置JSONを調査
- [ ] 8つのTFC風Biomeへの植物タグ割り当てを根拠付きで確定
- [ ] 参照監査テストを先に追加し、植物Featureを段階実装
- [ ] Cranberryの水接触・水没挙動を26.60で検証
- [ ] Bananaの複数段構造と房表示
- [ ] 新規ワールドで自然生成密度・チャンク境界を実機検証

## 参照
- TerraFirmaCraft 1.21.x source: src/main/resources/data/tfc/worldgen/placed_feature/plant/ and configured_feature/
- Microsoft Learn: Bedrock World Generation Overview
- Microsoft Learn: minecraft:feature_rules
- Microsoft Learn: minecraft:scatter_feature
