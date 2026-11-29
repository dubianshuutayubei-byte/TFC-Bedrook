# TFC Bedrook 機能追加テンプレート

このテンプレートは、既存のBedrock実装規約に沿って新しい機能を追加するための標準形です。既存コードを置き換えるものではありません。追加前に同種のService・Registry・Runtime接続がないか検索してください。

## 最小構成

| 対象 | 配置先 |
|---|---|
| 純粋なゲームルール | `packs/behavior_pack/scripts/core/<feature>-service.mjs` |
| Bedrockイベント・ワールド接続 | `packs/behavior_pack/scripts/gameplay-runtime.js` |
| データ定義 | 既存の `data/` または対応する `blocks/`・`entities/` |
| 単体テスト | `tests/<feature>-service.test.mjs` |
| 接続テスト | `tests/<feature>-runtime-integration.test.mjs` |
| 進捗・仕様 | `docs/implementation-progress-YYYY-MM-DD.md` と関連仕様書 |

## 作業手順

1. `rg` 相当の全文検索でID・関数・データ定義の重複を確認する。
2. Java版TFC 1.21.1-4.2.16の仕様と既存監査資料を確認する。推測値は公式値として扱わない。
3. 純粋ロジックをServiceに実装する。Bedrock API呼び出しをServiceへ混ぜない。
4. 入力値の境界・不正値・未指定値を処理する。
5. 正常系・境界値・異常系を単体テストにする。
6. RuntimeからServiceへの接続を追加し、イベントの多重登録・二重処理・保存競合を確認する。
7. 参照監査、API互換性、構文、全テストを実行する。
8. 進捗文書へ変更点、未実装点、実機未確認点を記録する。
9. 実機でワールド起動・操作・再起動後の保存を確認する。実機未確認を「動作確認済み」と書かない。

## 設計ルール

- 名前空間は既存規約の `tfc:` を使用する。
- 既存のService・プロフィール・Registryを優先して再利用する。
- ゲームルールは可能な限り副作用のない関数に分離する。
- World Dynamic Propertyなど永続化の形式は既存Stateモデルに合わせる。
- tick処理は毎tick全Entityを走査しない。既存の間隔制御・近傍検索方式を再利用する。
- EntityやBlockのIDを変更するときは、JSON・Script・Texture・Loot・Recipe・翻訳・テストの全参照を同時に更新する。
- 新規UUIDを手で複製しない。manifestのUUIDはパック固有である。
- Bedrock APIは `@minecraft/server` の固定依存バージョンで存在を確認する。
- Java版の仕組みをそのままBedrock APIとして書かない。

## 使い方

同じフォルダの `templates/` にあるService・テスト雛形をコピーし、`<feature>` などのプレースホルダーを実際の小文字ケバブケース名へ置き換えます。JSON雛形はJSONとして有効な状態を保って編集してください。

## 完了条件

- [ ] 既存機能との重複を確認
- [ ] TFC公式仕様との対応を記録
- [ ] Service単体テストを追加
- [ ] Runtime接続テストを追加（Runtime接続がある場合）
- [ ] API・参照・構文検査を通過
- [ ] 全テストを通過
- [ ] 実機確認の有無を明記
- [ ] 進捗・プレイヤー向け説明書を更新
