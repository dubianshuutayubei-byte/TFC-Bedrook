# 野生イチゴ自然生成パイロット（2026-12-20）

## 目的
固定型ベリーの自然生成をBedrock Feature/Feature Ruleで成立させるため、イチゴを最初の小規模パイロットとして追加した。

## 実装
- `features/wild_strawberry_single_feature.json`: `tfc:plant/strawberry_bush` を配置。
- `features/wild_strawberry_scatter_feature.json`: 入力位置を地表へ投影して配置。
- `feature_rules/wild_strawberry_rule.json`: `surface_pass`、バイオームタグ `plains`、抽選率 1/8。
- 配置先は草ブロック・土・ポドゾル・粗い土の上に限定。
- 置換対象は空気・短い草・背の高い草に限定。
- ブロックの配置・生存ルール検証を有効化。

## 意図的な制限
これはTFCのイチゴ分布を完全再現したものではなく、Bedrock側の生成経路を検証するための暫定パイロットである。Java版TFCの固定型ベリー配置条件には、単純な平原限定ルールがないため、`plains` と 1/8 はBedrock上での初期検証値であり、公式TFCの確定条件として扱わない。

## 検証
- CIのJSON/参照監査・ビルドを通過。
- テストで配置ブロックID、支持面、置換対象、placement pass、biome filter、scatter chanceを固定。
- Bedrock 26.60の新規チャンクでの実生成・密度・既存草との共存は未確認。実機確認後に調整する。

## 次の段階
1. Bedrock 26.60で新規チャンク生成を確認。
2. 生成位置が地表上に正しく出るか、草・土・ポドゾルの各支持面で確認。
3. 過密/疎すぎる場合に抽選率を調整。
4. 合格後、残りの固定型ベリーへ展開。
5. 群生型、果樹、バナナ、クランベリーは別方式として設計する。
