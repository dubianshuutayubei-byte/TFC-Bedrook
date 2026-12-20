# 果樹枝 Bedrock ブロック状態アダプター（2026-12-20）

## 追加内容

`createFruitTreeBranchBlockStates()` を追加し、既存の純粋な隣接判定結果をBedrockのカスタムブロック状態オブジェクトへ変換する。

- 水平4方向と上下2方向の接続をboolean状態へ射影
- 枝段階と枝上の苗木数を整数状態へ射影
- 枝段階・苗木数は許容範囲外なら安全な初期値0へ戻す
- 結果をfreezeし、呼び出し側での意図しない書き換えを防ぐ
- ワールドAPIやブロック書き込みは行わない

## 次の統合作業

この関数は状態値の生成のみ。実際のブロックJSON、Resource Packの枝形状、隣接ブロック分類、チャンク未ロード時の扱い、状態更新の失敗処理は未接続。Bedrock 26.60のブロック状態更新と形状描画を確認してから統合する。

## 公式仕様確認

Microsoft Learnのカスタムブロック資料では、ブロックJSONの `description.states` とResource Pack側の形状定義を分けて扱う。1.21.80以降はカスタムブロックにgeometryを明示する必要があり、geometryとmaterial_instancesは両方指定する。

- https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomdieblock?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_geometry?view=minecraft-bedrock-stable

## 検証範囲

Node.js単体テストで6方向の射影、未知近傍のfalse扱い、不正な枝段階・苗木数の初期化を検証する。実際のBedrockブロック描画・接続更新・Switch/iPad動作を検証したものではない。
