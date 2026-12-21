# 外部Bedrock開発スターター監査

確認日: 2026-12-21  
目標: Minecraft Bedrock 26.71 / TFC-Bedrook（公式安定版対応は未確認）

> **重要な状態:** この文書の更新時点で、TFC-Bedrookの `main` はまだBedrock 26.60を基準としている。`manifest.json` は `min_engine_version: [1, 26, 60]`、Script API依存は `@minecraft/server@2.11.0` / `@minecraft/server-ui@2.3.0`。APIチェッカーも26.60を固定している。したがって「26.71対応済み」ではなく、「26.71への移行を調査中」と扱う。

この文書は、外部スターター2件をTFC-Bedrookへ安全に取り込むための監査記録。外部リポジトリを丸ごと上書き・混在させず、再利用可能な設計だけを選別する。

## 1. Minecraft_Addons_pnpm_Biome_Starter

- Upstream: https://github.com/takumin287877/Minecraft_Addons_pnpm_Biome_Starter
- 確認したコミット: `2089ba88ba01eb75c063ac1c0c163081a34775d0`
- ライセンス: MIT（READMEではMicrosoftの `microsoft/minecraft-scripting-samples` の `ts-starter` が基礎と説明）
- 主な構成: pnpm、Biome 2.3.2、`@minecraft/core-build-tasks`、`just-scripts`、TypeScript 5.9.3、BP/RPの分離、mcaddon生成タスク。
- 確認したScript API依存: `@minecraft/server@2.3.0`、`@minecraft/server-ui@^2.0.0`、`@minecraft/vanilla-data@1.21.120`。

### 採用判断

- **採用候補:** BiomeによるLint/format、pnpmのワークフロー、BP/RPのビルド・パッケージ工程の考え方。
- **現状では不採用:** Script API依存・manifest・ビルド設定の丸ごとコピー。API依存が古く、TFC-Bedrookの既存ビルド/検証工程と重複するため。
- **重要:** リポジトリ直下に `.env` が存在する。環境固有ファイルなので内容を取り込まず、秘密情報・ローカル設定をコピーしない。
- **地形生成:** biome starterという名称でも、確認したREADMEと設定だけではTFC相当の地形生成実装とは判断しない。地形生成コードの採用は別途ソースと動作を監査する。

## 2. scriptapi-addon-template

- Upstream: https://github.com/tutinoko2048/scriptapi-addon-template
- 確認したコミット: `830ebde52f6361edb863ff58d5f260a6fb895c08`
- ライセンス: MIT
- 主な構成: TypeScript、tsdown、pnpm、GitHub Actionsによるmcpack生成、`@bedrock-apis/env-types`。
- 確認した依存: `@minecraft/server@2.13.0-beta.1.26.71-stable`、`@minecraft/server-ui@2.5.0-beta.1.26.71-stable`、TypeScript 7.1.2、tsdown 0.23.11。
- manifest: format_version 3、min_engine_version 1.26.0、server/server-uiのbeta依存。

### 採用判断

- **有力な参照元:** 新しいScript API型定義、TypeScriptビルド、mcpack自動生成の構成。upstreamのバージョン文字列は参考情報であり、26.71安定版の公式リリース証明にはならない。
- **そのまま導入しない:** 依存バージョンはbeta表記。TFC-Bedrook側の現行依存（server 2.11.0 / server-ui 2.3.0）を一括更新せず、API差分・manifest互換性・実行時挙動を確認してから個別に移植する。
- `manifest.json` の空UUIDはテンプレート用。実パックへコピーする場合は一意なUUIDの生成が必要。
- Windows向け `mklink.bat` はiPad/iPhoneの開発手順には適用しない。

## 3. TFC-Bedrookへの統合方針

1. 現行の `package.json`、`tsconfig.bedrock.json`、ビルド/検証スクリプトを維持する。
2. 26.71の公式安定版リリースと対応APIが確認できるまでは依存を固定したままにする。公式型定義・API差分・実機での互換性を確認後、互換性のある部分だけを移植する。
3. Biomeは既存の検証・整形ルールとの競合を確認してから導入する。全リポジトリへの自動整形は行わない。
4. 外部ソースのライセンス表記と出典を保持する。
5. 既存のCIが通ることを確認するまで、依存更新や本番ビルド工程の置換を行わない。

## 4. 未実施・未確認

- Minecraft 26.71の公式安定版リリース、`min_engine_version`、対応する安定版Script API依存の確定。
- Minecraft 26.71実機での動作確認。
- beta依存から安定版への移行可否。
- Biome導入時の既存コードへのLint適用結果。
- 外部テンプレートを使ったmcpack/mcaddonの再現ビルド。
- 地形生成への適用可否（地形生成はプロジェクト方針どおり最後に実施）。

この監査は参照・移植判断の記録であり、外部スターターの全ファイルをTFC-Bedrookへ複製したことを意味しない。

## 5. 追加確認: scriptapi-addon-templateのビルド構成

追加で確認したファイル:
- `tsdown.config.ts`: ES2024ターゲット、neutral platform、Bedrock APIを外部依存として扱い、ソースマップを出力。
- `src/main.ts`: `world.afterEvents.worldLoad` でログを出す最小サンプル。
- `.github/workflows/mcpack.yml`: Release公開時にNode.js 24 / pnpmでビルドし、mcpackをRelease assetとして添付。
- `manifest.json`: format_version 3、min_engine_version 1.26.0、API依存はbeta表記。
- `tsconfig.json`: `@bedrock-apis/env-types` を型定義として使用し、noEmit。

### 移植に関する追加判断

- tsdownの `neverBundle` 設定でMinecraft組み込みAPIをバンドル対象外にする設計は参考になる。ただし、TFC-Bedrookは現在JavaScript ESMランタイムと独自のビルド/検証スクリプトを使うため、tsdownの導入は別タスクとして比較検証する。
- GitHub ActionsのRelease asset生成は、現行のbuild-packと成果物検証を置き換えず、将来の配布工程に限って参考にする。
- `@bedrock-apis/env-types` とbeta API型は、公式安定版APIと差分がある可能性がある。型チェック成功だけでゲーム内互換性を保証しない。
- テンプレートのmanifestはUUIDとバージョンが空/仮値で、`beta` 依存を指定するため、そのまま配布できない。

## 6. PR #111のCI確認

PR #111 head `dac31444f50d42ddcb132aaec0a251dd4d53e9d3` の確認時点:
- Node 24 compatibility: success
- Full verify + build: failure
- CodeQL: 実行中（確認時点）

Full verify + buildの失敗は `tests/crop-growth-stage-geometry.test.mjs` のテスト419「all crop types map both conditions and four growth stages」。このPRの変更対象はREADMEと監査文書のみであり、外部スターターの移植コードは含まない。既知の作物ジオメトリ基準テスト不整合がmainに残っているため、PR #106/#109側で修正された内容がmainへ反映される前のベースライン失敗として切り分ける。PR #111のCI全体成功とは扱わない。


## 7. 公式資料とのバージョン照合（2026-12-21）

公式資料で確認できた直近の26.70系情報:

- Minecraft 26.70の公式更新情報では、`@minecraft/server` 2.12.0がリリースされ、2.13.0はbetaとして追加された。
- `@minecraft/server-ui` の公式安定版一覧では2.4.0が安定版として掲載され、2.5.0は26.70-preview系のbetaとして掲載されている。
- Script APIのバージョン番号はMinecraft本体のバージョン番号と同一ではない。ゲーム本体が26.71だからAPIを2.13.0にする、という単純な対応付けはできない。
- 今回の公式資料照合では、Bedrock 26.71向けの正式な安定版対応表・安定版依存バージョンを確認できなかった。したがって26.71用として依存を更新しない。

参照:
- Minecraft 26.70公式更新情報: https://feedback.minecraft.net/hc/en-us/articles/50315932701837-Minecraft-Bedrock-Edition-26-70-Changelog
- `@minecraft/server` 公式API資料: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/minecraft-server?view=minecraft-bedrock-stable
- `@minecraft/server-ui` 公式API資料: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui?view=minecraft-bedrock-stable
- Script APIバージョン運用ルール: https://learn.microsoft.com/en-us/minecraft/creator/documents/scriptversioning

### いま採るべき移行手順

1. 26.71の正式な安定版情報が出るまで、`main` のmanifest/API依存を一括変更しない。
2. 26.70の公式安定版候補（server 2.12.0 / server-ui 2.4.0）についても、現在のコードが追加APIに依存していないか、型チェックとテストで確認してから別PRで更新する。
3. `tools/check-bedrock-api.mjs` の26.60固定値は、将来は単一の互換性設定ファイルから読む設計に変更する。manifestとチェッカーの目標値が別々にずれる状態を防ぐ。
4. 26.71実機での起動・UI・イベント・セーブデータ試験を通すまでは「26.71対応完了」と表示しない。
