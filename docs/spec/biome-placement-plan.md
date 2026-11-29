# TFC-Bedrook バイオーム配置・鉱脈タグ接続計画

更新日: 2026-11-29

## 目的

鉱脈Feature Ruleが参照する5つのBiome Tagを、実際にワールド生成へ参加するTFCバイオームへ接続する。タグを定義しただけの未配置バイオームで監査警告を消すことはしない。

## 現在の実装状態

- `tools/generate-ore-vein-feature-rules.mjs` はTFC Java 1.21.x由来の配置グループをBedrockの `has_biome_tag` 条件へ変換する。
- 現在のFeature Ruleは `underground_pass` を使い、42ルールが生成済み。
- `tools/audit-worldgen.mjs` はBiome Tagの参照とカスタムBiome定義を照合し、未定義タグを警告する。
- Behavior Packにはまだ `biomes/` のカスタムBiome定義がない。したがって、鉱脈Feature Ruleは構文・参照監査を通過しても、現時点でワールド生成へ接続済みではない。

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
- 公式TFCのBiome TagとBiome分類の対応表を完成させる。
- カスタムBiome JSONのスキーマ・identifier・tags・surface builderを検査する。
- 5タグの付与漏れ、誤付与、重複identifierを検査する。

### Stage B: 部分置換
- 最初は小さい置換率の検証用Biomeを用意する。
- 置換対象・amount・noise_frequency_scaleを独立設定にし、元の地形分布を一気に上書きしない。
- 同じseedでの生成再現性、Biome境界、河川・海岸の連続性を確認する。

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
