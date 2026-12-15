# HTML開発ワークベンチ（iPad / iPhone）

## 目的
ブラウザ上でBehavior Pack / Resource Packのファイルを読み込み、JSON構文、manifest、UUID、Item / Block / Entity、Spawn Rule、Recipe、Texture Atlas、日本語翻訳の参照を一覧監査する。ローカルで選択したファイルはブラウザ内だけで処理し、外部サーバーへ送信しない。

## 使い方
1. GitHubのリポジトリからZIPをダウンロードする。
2. iPadの「ファイル」アプリでZIPを展開する。
3. GitHub Pagesで公開されたワークベンチを開く。
4. 「フォルダを選択」で展開したTFC-Bedrookフォルダを選ぶ。フォルダ選択が使えない場合はBP / RP内のJSON・lang・JSファイルを複数選択する。
5. 「監査を実行」を押し、エラー・警告を確認する。
6. 「監査レポートJSONを保存」で結果を出力するか、「AI修正指示をコピー」でレポート付きの修正依頼文をコピーする。

## GitHub Pagesの初回設定
リポジトリの Settings → Pages → Build and deployment → Source で「GitHub Actions」を一度選択する。以後、mainへワークベンチ関連ファイルが反映されると専用Workflowが自動公開する。

## 監査範囲
- JSON parse errors
- manifest必須項目、module entry存在、UUID重複・依存先
- Item / Block ID重複、Entity / Spawn Rule対応
- RecipeのカスタムItem出力・入力参照
- Item / Block Texture Atlasキー
- 日本語Item / Block名キー

## 制約
- 部分的なファイルだけ読み込むと、参照先が未選択のため誤検出することがある。原則としてプロジェクト全体を読み込む。
- 本ツールは補助監査であり、既存の `npm run verify`、GitHub Actions、Bedrock実機テストの代替ではない。
- ゲーム内Script APIの実行、Entity AI、UI操作、セーブ互換性、TPS / FPSは検証しない。
- HTML上でファイルを書き換えない。安全のためレポート出力に限定する。実ファイルの変更はGitHub上の変更差分を確認して行う。
- GitHub Personal Access Token、パスワード、アカウント情報を入力しない。
