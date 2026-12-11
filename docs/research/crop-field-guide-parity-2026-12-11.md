# 1.21.x TFC Field Guide 作物データ照合

更新日：2026-12-11

## 対象と判定

Bedrock実装の作物29種を、公式TFC 1.21.x Field Guideの作物ページと照合した。気温範囲・水分範囲・N/P/Kの消費/補充量・カテゴリ・明記された特殊形状/水没要件を照合対象とする。

**現状：29種すべての基礎数値はField Guide記載値と一致。** 数値の一致はデータ照合結果であり、Bedrock内の水分/温度スケールや成長速度までJava版と同一であることを意味しない。

## 公式仕様で重要な例外

- Rice：淡水1ブロック深の水中に植え、作物ブロック自体がwaterloggedである必要がある。
- Green Beans / Tomato：支柱が必要な2ブロック作物。
- Maize / Sugarcane / Jute / Papyrus：2ブロック作物。
- Pumpkin / Melon：spreading crop。
- Alfalfa / Canola / Radish：cover crop。3栄養素を土壌へ補充する。
- Legume（Cassava / Green Beans / Lentils / Peanuts / Soybean）：窒素を補充し、リン・カリウムを消費する。

## 監査の自動化

`tests/crop-official-field-guide-parity.test.mjs` は29種すべてについて、気温・水分範囲、N/P/K需要、N/P/K効果、主要な特殊フラグを照合する。公式値を変える場合は、Field Guideの更新根拠と一緒にテスト期待値も更新する。

## 公式ソース

- TFC Field Guide 1.21.x — Crops: https://terrafirmacraft.github.io/Field-Guide/en_us/food/crops.html
- TFC Field Guide 1.21.x — Wild Crops: https://terrafirmacraft.github.io/Field-Guide/en_us/the_world/wild_crops.html
- TFC 1.21.x source / Field Guide generator: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/resources/generate_book.py

## 範囲外

季節ごとの播種・収穫月はField Guideの作物ページに明記されていないため、推測で追加しない。野生作物の自然分布（気温・降雨）も栽培用の作物気候範囲とは別仕様として管理する。