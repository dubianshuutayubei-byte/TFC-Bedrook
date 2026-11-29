# TFC-Bedrook 強化開発環境セットアップ（iPad / iPhone）

## 構成
- GitHub Codespaces：iPadのSafariから使えるLinux + VS Code環境
- Node.js 22 / 24：複数バージョンでの検証
- TypeScript：公式Minecraft Script API型定義によるJavaScript検査
- GitHub Actions：自動検査・ビルド・セキュリティ監査
- GitHub Artifact：.mcaddonと参照グラフの取得

## 1. Codespacesを開く
1. Safariで https://github.com/dubianshuutayubei-byte/TFC-Bedrook を開く
2. Code → Codespaces を選ぶ
3. Create codespace on main を押す
4. 起動後、Terminalを開く

## 2. 依存パッケージをインストール
    npm install
開発時の検査用パッケージだけを導入する。Minecraft本体に配布するScript APIのバージョンはmanifestで別管理する。

## 3. 一括検証
    npm run verify
JSON・manifest・UUID・依存Pack・Script entry・JavaScript構文・Bedrock API型・参照関係・Node.js単体テスト・ゲーム内自己診断コードをまとめて検査する。

## 4. セキュリティ検査
    npm audit --audit-level=high
依存パッケージの既知の高・重大リスクを確認する。GitHub Actionsでも自動実行する。

## 5. 参照関係グラフ
    npm run audit:graph
dist/reference-graph.json にアイテム・ブロック・レシピ・Entity・Spawn Rule・公式動物ロスターの接続関係をJSON出力する。

## 6. アドオンをビルド
    npm run build
dist/ にBehavior Pack、Resource Pack、統合MCAddonを生成し、ZIP内部のファイル構成・CRC・manifestを検証する。

## 7. ゲーム内自己診断
新規テストワールドでBP/RPを有効にし、チートを有効にして実行する。
    /scriptevent tfc:selftest
    /scriptevent tfc:diagnostics
- tfc:selftest：プレイヤー状態保存、ニーズ計算、土壌水分、気候、暦などの純粋サービスをゲーム内Script環境から自己診断する。
- tfc:diagnostics：計測済みランタイム処理の実行回数・失敗数・直近/平均/最大時間を表示する。
これはゲーム内から呼び出す自己診断機能。実際のEntityスポーン、UI操作、ブロック操作、セーブ再読込、マルチプレイ、iPad/Switch 2のFPS/TPSを自動保証するものではない。

## 8. CI / 無料枠
GitHub Actionsはpush / Pull Request / 週次でNode.js 22・24の両方を検証する。Node.js 22側だけが配布Artifactを保存する。
Codespacesは使い終わったらStopする。Prebuildを設定せず、支払い設定を有効にしない。利用可能時間・ストレージはGitHub Billingで確認する。

## 制約
- 型検査はAPIの型とコードの整合性を検査する。実際のMinecraftエンジンの挙動は保証しない。
- npm auditは既知の依存パッケージ脆弱性を検出する。アドオン全体の安全性を証明するものではない。
- 参照グラフは登録情報の接続を可視化する。ゲーム内での機能完成度とは別。
- 実機検証前に大切なワールドへ導入しない。必ず新規テストワールドを使う。
