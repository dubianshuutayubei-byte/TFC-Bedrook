# 果樹枝ブロックの描画設計調査（2026-12-20）

## 結論

枝の接続形状は、全組み合わせを `permutations` で列挙する方式ではなく、**1つのカスタムgeometryとbone_visibility**を使う方式を第一候補にする。

枝ブロック状態は既存の純粋関数 `createFruitTreeBranchBlockStates()` が出力する6方向のboolean値を利用する。geometry側には中央部と6方向の枝パーツを別boneとして用意し、各boneの表示を対応する `query.block_state()` で切り替える設計にする。

## 公式仕様で確認した点

- 1.21.80以降、カスタムブロックで `minecraft:geometry` または `minecraft:material_instances` を使う場合は両方を定義する必要がある。
- `minecraft:geometry` は、geometry identifierに加えてbone_visibilityを指定できる。
- bone_visibilityはgeometry内のbone名をキーにし、Molang式で表示/非表示を決める。使用可能なqueryは `query.block_state()` に限定され、最大64項目。
- カスタムgeometryファイルはResource Packの `models/blocks` に配置する公式例がある。
- ブロック状態はboolean/数値/stringで定義でき、permutation条件でも `query.block_state()` を使える。ただし今回は全接続組み合わせのpermutationを作らず、bone_visibilityを利用する。

## 想定するbone

- `branch_core`: 中央の枝幹。常時表示。
- `branch_north`, `branch_east`, `branch_south`, `branch_west`: 水平枝。
- `branch_up`, `branch_down`: 垂直枝。

各方向boneの表示式は対応する `tfc:branch_*` 状態を読む。枝段階や苗木数に対応する追加boneは、実際のモデル設計時に必要性を確認してから追加する。

## 現在の実装との接続

- Behavior Packの枝状態生成: `packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs`
- テスト: `tests/fruit-tree-branch-service.test.mjs`
- 6方向の接続状態と枝段階・苗木数は純粋関数で生成済み。
- まだブロックJSON、geometry、texture、Script APIによる隣接再評価には接続していない。

## 実装時の注意

1. Resource Packに `models/blocks/fruit_tree_branch.geo.json` を追加し、geometry identifierとBehavior Packの指定を一致させる。
2. geometryとmaterial_instancesを両方定義する。
3. 6方向のbone_visibility式をJSONテストで検証する。
4. チャンク境界や未ロード近傍はunknownとして扱い、接続なしと決めつけた状態を保存しない。近傍情報が不完全な場合は更新を保留する。
5. 接続状態の更新は、隣接ブロック変更時と配置/破壊時に限定し、毎tickの全方向走査を避ける。
6. 枝の衝突/選択形状は描画geometryと別に検討し、まずは表示モデルのみで導入する。
7. 最終的な描画、状態更新、負荷はBedrock 26.60で実機確認する。

## 公式資料

- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_geometry?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockstatesandpermutations?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/documents/customblockrenderlighting?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_item_visual?view=minecraft-bedrock-stable

## 検証状況

この文書は公式仕様をもとにした設計調査。ゲーム内描画・bone_visibilityの実動作・チャンク境界の実機挙動は未検証。
