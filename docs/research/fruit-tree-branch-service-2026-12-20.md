# 果樹枝接続サービス（2026-12-20）

## 実装範囲

`fruit-tree-branch-service.mjs` に、TFC 1.21.x の枝・苗木ルールを純粋関数として切り出した。MinecraftワールドAPIを呼ばず、呼び出し側が分類した隣接ブロック情報のみを受け取る。

- 上下左右の枝接続状態の分類
- 枝の生存判定（下側支持、隣接枝の下側支持、長い横枝の継続）
- 枝上に置く苗木の条件（枝段階0–1かつ水平接続あり）
- 接ぎ木の上限（枝上3、本来の地面側4）
- オフハンドのナイフを必要とする接ぎ木条件

## 公式ソースとの対応

- `PipePlantBlock.updateShape/getStateForPlacement/canSurvive`
- `FruitTreeBranchBlock.testDown/testUp/testHorizontal/canGrowLongSideways`
- `FruitTreeSaplingBlock.maySplice/canSurvive`

公式ソース:
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/PipePlantBlock.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeBranchBlock.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeSaplingBlock.java

## 安全上の設計

- `unknown` は支持ブロックとして扱わない。チャンク未ロードや取得失敗を「空気」や「枝」と推測しない。
- この段階ではBedrockブロックJSON、ランタイム、既存の固定樹形処理を変更しない。
- Bedrock 26.60でカスタム状態の接続同期・更新イベントを実機確認してからランタイム統合する。
- これはルールサービスのテストであり、ゲーム内ブロック挙動の検証ではない。
