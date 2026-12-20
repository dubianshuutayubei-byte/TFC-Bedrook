# TFC果実の鮮度・腐敗データ雛形

## 目的

既存の `food-profiles.json` と `food-service.mjs` に直接接続できる、果実用の食品プロファイル生成器。アイテム定義の雛形とは別に、鮮度低下率・水分・栄養・保存状態を標準化する。

## 最小入力

```js
createFruitFreshnessProfile({
  name: "sample_berry",
  displayName: "試作ベリー",
  baseDecayPerHour: 0.04
});
```

生成IDは既存データと同じ `food/<name>`。栄養は `nutrition.fruit` に格納する。初期値は果物栄養12、水分5、未調理、保存処理なし。腐敗率 `baseDecayPerHour` は必須入力で、種ごとの違いを勝手に推定しない。

## 種別の上書き

```js
createFruitFreshnessProfile({
  name: "dried_sample",
  displayName: "干し試作果実",
  nutritionAmount: 16,
  hydration: 2,
  baseDecayPerHour: 0.012,
  preservation: "dried"
});
```

保存方法は既存 `food-service.mjs` と同じ `none / cooked / dried / salted / smoked / pickled / fermented / sealed` を使用する。

## 既存DBへの反映

`upsertFruitFreshnessProfile(database, input)` は元DBを変更せず、同じIDを置き換えた新しいDBを返す。生成後は `validateFoodDatabase` で検証できる。

## 重要なルール

- 腐敗率は必須。未設定値を標準値で埋めない。
- 鮮度は既存のItemStack lore追跡システムで管理する。ここでは種別ごとの基礎腐敗率を定義する。
- 既存20種の値はこの雛形を作っただけでは変更しない。
- 既存アイテムID・ランタイム腐敗テーブル・UIラベルとの同期は別途監査する。
- 数値は現行プロジェクトのバランス値。TFC Java版との完全一致を意味しない。
