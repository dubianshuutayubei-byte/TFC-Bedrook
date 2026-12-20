# 果樹枝ブロック初期モデル実装（2026-12-20）

## 追加内容

- Behavior Packに `tfc:fruit_tree_branch` を追加。
- 北・東・南・西・上・下の6方向boolean状態を定義。
- 枝段階0..3、枝上苗木数0..3を定義。
- Resource Packにカスタムgeometryを追加。中央コアと6方向の枝パーツを独立boneにした。
- `minecraft:geometry.bone_visibility` から `query.block_state()` を参照し、状態に応じて方向パーツを表示する。
- Terrain atlasに専用テクスチャ名を登録。現段階では既存のcropテクスチャを仮割当てし、木肌テクスチャ完成後に差し替える。
- ブロック定義・geometry bone・状態参照・atlas登録の整合性テストを追加。

## 現段階の制限

- このブロックはまだ果樹の成長runtimeに接続されていない。既存の固定テンプレートを置き換えてはいない。
- 枝の接続状態はブロックJSONの状態値として定義したが、隣接ブロック変更時に更新するScript APIは未実装。
- 枝段階と苗木数は状態枠のみで、見た目や接ぎ木処理には未接続。
- 衝突・選択範囲は仮の全ブロック範囲。枝形状に沿う精密な形状ではない。
- テクスチャは仮割当て。
- Bedrock 26.60の実機でbone_visibilityとquery.block_stateの描画確認は未実施。

## 次の作業

1. 近傍6方向を安全に分類するScript APIアダプターを作る。
2. 配置・破壊・枝更新時だけ接続状態を再計算する。未ロード近傍がある場合は状態更新を保留する。
3. sapling growth runtimeから固定テンプレートではなく枝ブロックを生成する経路を別途用意し、旧経路をすぐに削除しない。
4. テクスチャと形状・衝突を調整する。
5. Bedrock 26.60で実機確認する。

## 公式仕様

- minecraft:geometry / bone_visibility: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_geometry?view=minecraft-bedrock-stable
- 1.26.0 creator update notes: https://learn.microsoft.com/en-us/minecraft/creator/documents/update1.26.0?view=minecraft-bedrock-stable
