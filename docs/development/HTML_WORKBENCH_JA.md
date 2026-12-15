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

## 農業データエディター

ワークベンチと同じGitHub Pages上に、農業JSON専用エディター `agriculture-editor.html` を配置している。

1. 「農業データエディター」を開く。
2. 作物・肥料・果樹の種類を選ぶ。
3. 既存の `crops.json` / `fertilizer-profiles.json` / `fruit-plants.json` を読み込むか、新規下書きを作成する。
4. JSONを編集し「形式を検査」を実行する。
5. エラーがなくなったらJSONを書き出す。
6. 書き出した内容をcanonical dataへ統合し、Runtimeミラー・参照監査・関連テストを更新する。

エディターは既存データの構造に合わせて以下を検査する。
- 作物：気温範囲、水分範囲、NPK数値、種・収穫物ID、作物カテゴリ
- 肥料：schemaVersion、重複ID、名前・入手元、窒素・リン・カリウム
- 果樹：植物種別、`tfc:food/<id>` 産物、12か月の生育段階、種類別の必須値

これは構造検査であり、TFC公式値の正しさ、アイテム登録、他ファイルとの参照整合性、ゲーム内挙動を保証しない。未確定の値を推測で埋めないこと。

## 農業エディターのフォーム・重複検査・テスト生成

追加機能：
- 作物：気温、水分、NPK需要量・土壌変化量、種・収穫物ID、分類をフォーム入力してJSON化
- 肥料：アイテムID、名前、入手元、NPKをフォーム入力してJSON化
- 果樹：植物種別、種類固有の収穫量・最大高さ・成長日数、12か月の生育段階をフォーム入力してJSON化
- 既存カタログを追加読み込みし、新規候補のID重複を検出
- 構造検査に成功したプロフィールからNode.jsテストコードを生成・書き出し

注意：
- 既存カタログとの重複検査は「新規候補」として使う場合に既存ファイルを読み込む。既存カタログ全体を検査する場合は重複用カタログを読み込まない。
- 生成テストはひな形。リポジトリの `tests/` に配置し、必要に応じてテスト名・ケースを整理して `npm test` を実行する。
- フォームは入力値の型と既存スキーマを確認する補助。農学的な正しさやTFC公式値を自動判定するものではない。
