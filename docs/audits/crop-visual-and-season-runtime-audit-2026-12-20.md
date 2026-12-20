# 作物表示・季節処理の実装監査 — 2026-12-20

## 確認した範囲

- `CROP_PROFILES` と配布用 `data/crops.json`
- `blocks/crop.json` の crop_type / age / part / condition states
- `textures/terrain_texture.json` の `tfc_crop` atlas entry
- `gameplay-runtime.js` の植え付け・成長・収穫時の季節判定
- `crop-season-cycle-service.mjs` と関連テスト

## 確認結果

1. 作物プロファイルは29種。crop block の `tfc:crop_type` に29種すべてが登録されている。
2. プロファイルと配布用 `data/crops.json` は既存テストで完全一致を確認している。
3. 種・収穫物のアイテム登録とアイコンatlas参照は既存の `crop-item-registration.test.mjs` で検査される。
4. 季節サービスは12区分を扱い、植え付け・成長・収穫の期間を別々に評価する。Runtimeでは植え付け時、成長tick、収穫直前に季節判定を呼び出している。
5. 公式TFC 1.21.x Field Guideの作物ページには、作物ごとの播種・成長・収穫季節ウィンドウが明記されていない。したがって29種の季節制限は現状未設定であり、推測値を追加しない方針を維持する。
6. 表示面では、crop block の全29 crop_type が共通の `minecraft:material_instances.*.texture = tfc_crop` を参照し、terrain atlas の `tfc_crop` は `textures/blocks/tfc_crop` 1枚を指す。crop_type / age による個別テクスチャ切替は現行 block JSON に存在しない。

## 残課題

- 作物29種それぞれの形状・成長段階を表す専用表示を実装する。現在の共通テクスチャ割当だけでは、TFCの作物ごとの外観差を再現できない。
- 画像素材を追加する場合は、RP atlas登録、BP permutation/material instance、形状・UV、全29種×成長段階の参照監査を同じ変更単位で行う。
- Bedrock 26.60実機で、成長段階・上段ブロック・水没作物・支柱作物の描画と当たり判定を確認する。

## 判定

作物データ・季節ロジックの静的接続は広く検査されている。一方、作物ごとの視覚的再現は未完了。季節制限については公式根拠が見つかるまで全作物の既定値（通年）を維持する。静的テストはゲーム内描画・成長の実機検証を代替しない。
