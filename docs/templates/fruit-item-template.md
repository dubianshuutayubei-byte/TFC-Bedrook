# TFC果実アイテム雛形

この雛形は、新しい食用果実を追加するときの共通ベース。Bedrock 1.26.60のアイテム定義と、TFC側の `tfc:consume_food` を同じ入力から生成する。

## ファイル

- 実装：`packs/behavior_pack/scripts/core/fruit-item-template.mjs`
- テスト：`tests/fruit-item-template.test.mjs`
- 生成結果は通常のBPアイテムJSONとして保存する。factory自体はゲーム内で実行しない開発用コード。

## 最小入力

```js
createFruitItemDefinition({
  name: "sample_berry",
  displayName: "試作ベリー"
});
```

既定値は最大スタック64、Minecraft食料栄養4、飽和度0.4、TFC水分0、TFC果物栄養12、食べる時間1.6秒。種ごとに値を上書きできる。

## 種ごとの入力例

```js
createFruitItemDefinition({
  name: "juicy_fruit",
  displayName: "果汁の多い果実",
  nutrition: 5,
  saturationModifier: 0.6,
  hydration: 8,
  foodNutrition: 15
});
```

## 共通仕様

- identifier：`tfc:food/<name>`
- icon：既定で `tfc_<name>`
- カテゴリ：`fruit`
- 食べるアニメーション：`eat`
- Minecraft食料コンポーネントとTFC栄養・水分コンポーネントを両方生成
- 数値の範囲と識別子を生成時に検証

## まだ自動化していない範囲

この雛形は果実アイテム定義のみを生成する。鮮度・腐敗データ、乾燥果実、レシピ、テクスチャ、収穫ブロック、植物の季節・気候・収量は別定義。既存20種の値は一括変更せず、今後この雛形との互換性を監査してから統一する。
