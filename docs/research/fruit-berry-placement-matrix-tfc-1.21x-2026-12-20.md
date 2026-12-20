# TFC 1.21.x 野生果実・ベリー配置条件 全20種（2026-12-20）

この資料は公式TerraFirmaCraft 1.21.xの `worldgen/placed_feature/plant/` と `worldgen/configured_feature/plant/` を照合した監査表。数値はJava TFCの気候システム上の値であり、Bedrockの気温・湿度やFeature JSONへそのまま移植可能という意味ではない。

## 配置条件・Feature種別

| 植物 | Java configured feature type | Java placed feature条件 |
|---|---|---|
| blackberry | `tfc:spreading_bush` | 温度 -5.2～19.4、地下水位200～500、森林度0～2、WORLD_SURFACE_WG、in_square、rarity 22 |
| blueberry | `tfc:spreading_bush` | 温度 -8.8～8.6、地下水位150～400、森林度0～2、WORLD_SURFACE_WG、in_square、rarity 22 |
| cranberry | `tfc:block_with_fluid` | OCEAN_FLOOR_WG、水ブロック判定、流体付き生存判定 |
| elderberry | `tfc:spreading_bush` | 温度 -5.2～15.8、地下水位120～380、森林度0～2、WORLD_SURFACE_WG、in_square、rarity 22 |
| raspberry | `tfc:spreading_bush` | 温度 -10.6～14.0、地下水位180～450、森林度0～2、WORLD_SURFACE_WG、in_square、rarity 22 |
| snowberry | `minecraft:simple_block` | WORLD_SURFACE_WG、置換可能判定、生存判定 |
| bunchberry | `minecraft:simple_block` | WORLD_SURFACE_WG、置換可能判定、生存判定 |
| gooseberry | `minecraft:simple_block` | WORLD_SURFACE_WG、置換可能判定、生存判定 |
| cloudberry | `minecraft:simple_block` | WORLD_SURFACE_WG、置換可能判定、生存判定 |
| strawberry | `minecraft:simple_block` | WORLD_SURFACE_WG、置換可能判定、生存判定 |
| wintergreen_berry | `minecraft:simple_block` | WORLD_SURFACE_WG、置換可能判定、生存判定 |
| banana | `tfc:bananas` | 温度11～40、地下水位280～500、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| cherry | `tfc:fruit_trees` | 温度 -5.2～14.0、地下水位100～350、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| green_apple | `tfc:fruit_trees` | 温度 -10.6～10.4、地下水位130～280、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| lemon | `tfc:fruit_trees` | 温度7.4～24.8、地下水位220～440、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| olive | `tfc:fruit_trees` | 温度2.0～23.0、地下水位250～450、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| orange | `tfc:fruit_trees` | 温度9.2～40.0、地下水位300～500、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| peach | `tfc:fruit_trees` | 温度 -3.4～15.8、地下水位180～470、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| plum | `tfc:fruit_trees` | 温度 -7.0～12.2、地下水位120～300、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |
| red_apple | `tfc:fruit_trees` | 温度 -10.6～10.4、地下水位190～310、森林度上限3、WORLD_SURFACE_WG、in_square、rarity 50 |

## 実装上の重要な差分

- 4種類の拡大型ベリーはJava独自の `tfc:spreading_bush`。
- 6種類の固定型ベリーはJavaの `minecraft:simple_block`。
- CranberryはJavaの流体対応Featureで、水面近くに置くだけの単純配置ではない。
- Bananaは専用 `tfc:bananas`、果樹8種は `tfc:fruit_trees`。果樹Featureは `*_growing_branch` 状態を指定している。
- Bedrock側にはこれらJava Feature typeが存在しない。単純に名前を置換したJSONを作らず、既存のBedrockブロック状態・成長サービス・構造配置の仕様に合わせて別実装する。
- 公式のrarity chance 22 / 50はJava配置パイプラインの値。Bedrock側のscatter iterationsやscatter_chanceに数値をそのままコピーしない。

## 次の実装段階

1. Bedrock側の既存ブロック定義で、自然生成初期状態として使えるstate値と配置先ブロック条件を確認する。
2. TFC風Biome 8種のReplacement先をもとに、各植物の暫定Biome Tag割り当てを根拠付きで作る。
3. まず固定型ベリーの1種をBedrock Featureで試作し、JSON参照監査・パックビルドを通す。
4. その後、拡大型ベリー、果樹、Banana、Cranberryの順に特殊性を考慮して拡張する。
5. 新規チャンクでの実機確認を完了条件に含める。静的監査・CI成功だけで自然生成成功とは判定しない。

## 公式ソース
TerraFirmaCraft repository, branch `1.21.x`:
- `src/main/resources/data/tfc/worldgen/placed_feature/plant/`
- `src/main/resources/data/tfc/worldgen/configured_feature/plant/`
