# TFC-Bedrook バイオーム配置・鉱脈タグ接続計画

更新日: 2026-11-29

## 目的

鉱脈Feature Ruleが参照する5つのBiome Tagを、実際にワールド生成へ参加するTFCバイオームへ接続する。タグを定義しただけの未配置バイオームで監査警告を消すことはしない。

## 現在の実装状態

- `tools/generate-ore-vein-feature-rules.mjs` はTFC Java 1.21.x由来の配置グループをBedrockの `has_biome_tag` 条件へ変換する。
- 現在のFeature Ruleは `underground_pass` を使い、42ルールが生成済み。
- `tools/audit-worldgen.mjs` はBiome Tagの参照とカスタムBiome定義を照合し、未定義タグを警告する。
- `packs/behavior_pack/data/biome-placement-profiles.json` を追加し、Java TFCの配置タグ所属を反映した8種類のBiomeプロファイルを定義した。
- `tools/generate-biomes.mjs` がBedrock 1.26.60形式のBiome JSONを生成し、`npm run check:biomes` で生成物のドリフトを検出する。
- `packs/behavior_pack/biomes/` に collisional_mountains / old_mountains / rolling_hills / highlands / plateau / mountains / glaciated_mountains / river を追加した。各Biomeは `minecraft:replace_biomes` によりOverworldの既存Biomeの一部を置換し、必要な鉱脈タグを付与する。
- `tools/audit-worldgen.mjs` はBiome identifier、タグ形式、置換dimension/targets/amount/noise_frequency_scaleも検査する。
- これらはJava版TFCの80以上のBiome完全移植ではなく、鉱脈タグ接続を検証する最初の代表Biome群である。置換先の対応はBedrock既存Biomeを使った近似であり、地形高・山脈形成・河川の侵食を再現するものではない。

## 必須タグと意味

| 配置グループ | Biome Tag | 用途 |
|---|---|---|
| collisional_mountains | `tfc_collisional_mountains_veins` | 衝突山脈系の鉱脈 |
| montane | `tfc_montane_veins` | 山岳・高地系の鉱脈 |
| river | `tfc_river_veins` | 河川・水系周辺の鉱脈 |
| kaolin | `tfc_kaolin_veins` | カオリン系鉱床 |
| veins | `tfc_veins` | 一般鉱脈 |

## 配置設計の原則

1. Java TFC 1.21.xの配置タグ定義と各バイオーム分類を一次資料で照合する。
2. BedrockのカスタムBiomeは `minecraft:replace_biomes` を使って実際のOverworldへ参加させる。カスタムBiome定義を追加しただけでは生成されない。
3. 置換対象は元の気候・地形の性質を壊さない範囲に限定する。山岳タグを平原へ無差別に付けたり、河川タグを全Biomeへ付けたりしない。
4. `tfc_veins` は、TFC鉱脈を許可するBiomeに共通付与する。ほかの4タグは地形・地質条件を満たすBiomeに限定する。
5. Surface Builder / Subsurface Builderは表層・地層の責務に限定し、`overworld_height` のような旧式コンポーネントを地形高制御に使わない。
6. Feature Ruleの配置パスとBiome Replacementの相互作用は、26.60実機で確認するまで確定扱いにしない。

## 生成接続の段階

### Stage A: 定義と静的監査
- [x] 公式TFCのBiome定義を照合し、代表Biomeのタグ所属を抽出する。
- [x] Bedrock 1.26.60のBiome JSONを生成する仕組みを追加する。
- [x] identifier、タグ、Biome Replacementの必須値をCIで監査する。
- [ ] 追加Biomeを含めたTFC全Biomeのタグ対応表を完成させる。
- [ ] 対象バージョンの公式スキーマファイルを使った完全なJSON Schema検証を追加する。

### Stage B: 部分置換
- [x] 代表8Biomeに置換プロファイルを設定した。
- [x] 置換対象・amount・noise_frequency_scaleを独立設定にした。
- [ ] Bedrock 26.60の新規ワールドで、同じseedでの再現性・Biome境界・河川の連続性を実機確認する。
- [ ] 実機結果に基づいてamountとnoise_frequency_scaleを調整する。

### Stage C: 鉱脈接続
- 各Biomeに適切な配置タグを付与する。
- Feature Ruleの参照監査で未定義タグを0件にする。
- 42ルールの実際の配置とホスト岩石置換をゲーム内で確認する。
- Java TFCの鉱脈形状・希少度・Y座標とBedrock近似の差を記録する。

### Stage D: TFC地形への統合
- 大陸・山脈・谷・火山・河川の地形再構成とBiome置換を一体で評価する。
- Biome Replacementだけで独自大陸地形が生成できるとはみなさない。これは既存Biomeの部分置換であり、基礎地形ジェネレーターの完全置換ではない。
- 山を追加するFeature方式と、地表を削る処理は別々に検証する。

## 完了条件

- 5タグすべてが、実際に生成へ参加するBiome定義から参照される。
- 全Biome JSONが対象Bedrockの公式スキーマに適合する。
- Feature Rule / Feature / Biome Tagの参照監査がエラー・未定義タグとも0件。
- 新規チャンクでBiome分布と鉱脈配置を実機確認する。
- 既存チャンクへの遡及変更を前提にしない。Biome Replacementの変更は新規ワールドまたは未生成チャンクで検証する。

## 公式仕様参照

- Biome Definition: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/biomesreference/examples/components/biome_definition?view=minecraft-bedrock-stable
- minecraft:replace_biomes: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/biomesreference/examples/components/minecraftbiomes_replace_biomes?view=minecraft-bedrock-stable
- Mojang Bedrock Samples schema: https://github.com/Mojang/bedrock-samples/tree/main/metadata/json_schemas/server/biome

## 検証上の注意

Biome ReplacementはBedrock 1.21.110以降で実験トグルなしに利用できる公式機能だが、置換対象の分布を部分的に取り替える仕組みであり、TFCの独自大陸・山脈ジェネレーターそのものではない。JSON検証・CI成功とゲーム内生成確認は別の完了条件として扱う。


## Java TFC 1.21.xから確認したタグ所属

| Java TFC biome | 共通タグ | 追加タグ |
|---|---|---|
| collisional_mountains | tfc_veins | tfc_montane_veins, tfc_collisional_mountains_veins |
| old_mountains | tfc_veins | tfc_montane_veins, tfc_kaolin_veins |
| rolling_hills | tfc_veins | tfc_kaolin_veins |
| highlands | tfc_veins | tfc_kaolin_veins |
| plateau | tfc_veins | tfc_kaolin_veins |
| mountains | tfc_veins | tfc_montane_veins |
| glaciated_mountains | tfc_veins | tfc_montane_veins |
| river | tfc_veins | tfc_river_veins |

Java TFCのBiome JSONでは、たとえば `collisional_mountains` が一般鉱脈・山岳鉱脈・衝突山脈鉱脈を参照し、`plateau` / `rolling_hills` / `highlands` が一般鉱脈とカオリン鉱脈を参照する。これはBiome名だけから推測したものではなく、1.21.xの各Biome定義のfeature listを照合した結果。

## 現在の近似の限界

- Bedrockの `minecraft:replace_biomes` は既存Biome領域の一部をカスタムBiomeへ置き換える仕組み。TFCの大陸ノイズ、地形高、山脈の隆起、河川侵食を再現しない。
- 置換対象の選択はTFC Javaの地質・気候配置ロジックとの一対一対応ではない。代表的なBedrock地形Biomeへ近似配置したもの。
- `river` は `river` / `frozen_river` を対象とするが、実機で水路連続性・凍結境界を確認するまでは確定値ではない。
- 今回はBiome識別とFeature Ruleのタグ条件接続を優先し、Surface BuilderやTFC独自地層の完全実装は別工程に分けている。
