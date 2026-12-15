# TFC Bedrook 機能追加テンプレート

新機能の土台はリポジトリ直下で次のコマンドから生成できます。

```sh
npm run scaffold:feature -- --name soil-cycle
```

## 自動生成される4ファイル

| ファイル | 用途 |
|---|---|
| `packs/behavior_pack/scripts/core/<feature>-service.mjs` | Bedrock APIに依存しない純粋ロジック |
| `tests/<feature>-service.test.mjs` | 単体テスト |
| `tests/<feature>-runtime-integration.test.mjs` | Runtime接続テストのTODO |
| `docs/development/generated/<feature>-checklist.md` | 実装・監査・検証チェックリスト |

生成器は既存ファイルを上書きしません。また、Registry・Runtime・ゲームデータへの自動登録もしません。これは既存の登録経路を飛ばしたり、重複したServiceを作ったりしないための仕様です。

## 作業手順

1. 小文字ケバブケースの機能名でテンプレートを生成する。
2. 既存ID・Service・Registry・Runtime・データ定義を全文検索し、重複を確認する。
3. Java版TFC 1.21.xの仕様と監査資料を確認する。推測値は公式値として扱わない。
4. 純粋ロジックをServiceへ実装し、Bedrock API呼び出しを混ぜない。
5. 正常系・境界値・異常系を単体テストにする。
6. World / Entity / Blockイベントが必要な場合だけRuntimeへ接続し、生成されたTODOテストを実テストへ置き換える。
7. canonical dataとミラー・生成データがある場合は同時に更新する。
8. 参照監査、API互換性、構文、全テストを実行する。
9. 進捗・仕様書・プレイヤー向け説明書を更新する。
10. Bedrock 26.60実機で起動・操作・再起動後の保存を確認する。未確認を「動作確認済み」と書かない。

## 設計ルール

- 名前空間は既存規約の `tfc:` を使用する。
- 既存のService・プロフィール・Registryを優先して再利用する。
- ゲームルールは可能な限り副作用のない関数に分離する。
- 永続化形式は既存Stateモデルに合わせる。
- tick処理で毎tick全Entityを走査しない。既存の間隔制御・近傍検索方式を再利用する。
- EntityやBlockのIDを変更するときはJSON・Script・Texture・Loot・Recipe・翻訳・テストの全参照を監査する。
- UUIDを複製しない。manifestのUUIDはパック固有。
- Bedrock APIは固定依存バージョンで存在を確認する。
- Java版の仕組みをそのままBedrock APIとして書かない。

## 完了条件

- [ ] 既存機能との重複を確認
- [ ] TFC公式仕様との対応を記録
- [ ] Service単体テストを追加
- [ ] 必要なRuntime接続テストを実装（TODOのまま残さない）
- [ ] API・参照・構文検査を通過
- [ ] 全テストを通過
- [ ] 実機確認の有無を明記
- [ ] 進捗・プレイヤー向け説明書を更新
