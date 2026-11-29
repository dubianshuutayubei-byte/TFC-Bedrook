# TFC-Bedrook 無料開発環境セットアップ（iPad / iPhone）

## 構成

- GitHub Codespaces：ブラウザ上のLinux + VS Code環境
- Node.js 22：検証・ビルド
- GitHub Actions：push / pull request時の自動検査・ビルド
- GitHub Artifact：ビルド済み .mcaddon の受け取り
- Blockbench：必要になった段階でモデル制作に使用

このリポジトリは追加npmパッケージなしで検証・パッケージ化できる構成を採用する。

## 1. Codespacesを開く

1. Safariで https://github.com/dubianshuutayubei-byte/TFC-Bedrook を開く。
2. 緑色の **Code** を押す。
3. **Codespaces** タブを選ぶ。
4. **Create codespace on main** を押す。
5. 起動後、下部のTerminalを開く。

初回作成には少し時間がかかる場合がある。

## 2. 環境を確認する

ターミナルで次を実行する。

```bash
node --version
npm --version
```

Node.jsがv22以上であることを確認する。依存パッケージのインストールは不要。

## 3. 一括検証する

```bash
npm run verify
```

このコマンドは次を順番に実行する。

1. Behavior Pack / Resource Pack内のJSON構文検査
2. manifestの必須項目・UUID・依存関係の基本検査
3. packs / tools / tests内のJavaScript構文検査
4. tests内のNode.js単体テスト

## 4. アドオンをビルドする

```bash
npm run build

ビルド後は自動でZIP内部のCRC・ファイル構成・Behavior/Resource Packのmanifestを検査します（`npm run verify:build`）。
```

成功すると `dist/` に次の3ファイルが生成される。

- `TFC-Bedrook-Behavior.mcpack`
- `TFC-Bedrook-Resources.mcpack`
- `TFC-Bedrook.mcaddon`

生成物はGit管理対象外。GitHub Actionsの成功した実行からArtifactとして取得できる。

## 5. 自動ビルドを使う

mainブランチへpushするかPull Requestを作成すると、GitHub Actionsが自動で次を行う。

- npm run verify
- .mcpack / .mcaddon生成
- .mcaddonを14日間Artifactとして保存

GitHubの **Actions** → 成功した **TFC-Bedrook CI and Build** → **Artifacts** から取得する。

## 6. 無料枠を守る

- Codespacesを使い終わったら、Codespaces画面から **Stop codespace** を実行する。
- 放置時の自動停止だけに頼らない。
- Prebuildは設定しない。
- 支払い方法や有料枠を追加しない。
- https://github.com/settings/billing で利用量を確認する。
- 無料枠を使い切った場合は、翌月の更新までCodespacesを停止しておく。
- GitHub Actionsは公開リポジトリの標準ランナーを使う。

GitHub Free個人アカウントのCodespaces無料枠は月120 core-hours / 15 GB-month。2-core環境なら最大約60時間相当だが、ストレージ使用量も別に計算される。無料枠を超えると、支払い設定がなければ利用が制限される。実際の残量はBilling画面で確認する。

## 7. iPadでの実機確認

1. GitHub ActionsのArtifactから `TFC-Bedrook.mcaddon` を取得する。
2. iPadのファイルアプリでファイルを開く。
3. 共有メニューからMinecraftに渡す。
4. Minecraftでインポート結果を確認する。
5. 新規テストワールドでBehavior PackとResource Packを有効にする。
6. エラー、UI、アイテム、ブロック、Entity、セーブ・再読み込みを確認する。

既存ワールドではなく、必ず新規テストワールドで先に確認する。大切なワールドに直接導入しない。

## 制約

- GitHub Actionsの成功は静的検査・単体テスト・ZIP生成の成功を意味する。Minecraftエンジン内での動作を保証しない。
- Script APIの実機互換性、UI、描画、自然スポーン、ワールド生成、端末負荷はBedrock 26.60で確認する。
- ZIP形式のパッケージを生成するだけで、未実装機能が完成するわけではない。
- Codespacesは無料枠があるが、常時稼働の無料サーバーではない。
\n\n## 強化された品質検査\n\n- `npm run fix`：JSONの整形のみを安全に自動修正します（値・キー・構造は変更しません）。\n- `npm run check:api`：manifestのScript API依存関係、バージョン形式、相対importを検査します。\n- `npm run audit:refs`：アイテム・ブロック・レシピ・テクスチャAtlas・日本語翻訳の参照関係を監査します。\n- `npm run test:runtime`：ゲーム起動エントリポイントのイベント接続契約をモック前提の静的スモークテストで確認します。Bedrock実機そのものを起動するテストではありません。\n- `npm run verify`：上記すべてと既存テストを一括実行します。\n

## Bedrock 26.60 API互換性の基準

このプロジェクトの基準エンジンは `1.26.60` です。公式26.60更新ノートで `@minecraft/server 2.11.0` がリリースされたことを確認し、manifestでは `@minecraft/server-ui 2.3.0` を使用します。検査ツールはこの組み合わせから外れた場合に検出します。

- 公式26.60更新ノート: https://feedback.minecraft.net/hc/en-us/articles/49852828563853-Minecraft-Bedrock-Edition-26-60-Changelog
- @minecraft/server 2.11.0: https://learn.microsoft.com/minecraft/creator/scriptapi/minecraft/server/minecraft-server?view=minecraft-bedrock-stable
- @minecraft/server-ui 2.3.0: https://learn.microsoft.com/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui

API依存バージョンを変更するときは、対象Bedrock版の公式更新ノートと型定義を確認してから互換性基準を更新してください。Script APIのバージョンはMinecraft本体のバージョン番号とは別管理です。
