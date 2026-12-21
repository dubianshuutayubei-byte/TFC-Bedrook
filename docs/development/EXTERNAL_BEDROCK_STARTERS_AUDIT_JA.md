# 外部Bedrock開発スターター監査

確認日: 2026-12-21  
対象: Minecraft Bedrock 26.71 / TFC-Bedrook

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

- **有力な参照元:** 26.71世代のScript API型定義、TypeScriptビルド、mcpack自動生成の構成。
- **そのまま導入しない:** 依存バージョンはbeta表記。TFC-Bedrook側の現行依存（server 2.11.0 / server-ui 2.3.0）を一括更新せず、API差分・manifest互換性・実行時挙動を確認してから個別に移植する。
- `manifest.json` の空UUIDはテンプレート用。実パックへコピーする場合は一意なUUIDの生成が必要。
- Windows向け `mklink.bat` はiPad/iPhoneの開発手順には適用しない。

## 3. TFC-Bedrookへの統合方針

1. 現行の `package.json`、`tsconfig.bedrock.json`、ビルド/検証スクリプトを維持する。
2. まずScriptAPI 26.71の型定義とAPIチェックを比較し、互換性のある部分だけを移植する。
3. Biomeは既存の検証・整形ルールとの競合を確認してから導入する。全リポジトリへの自動整形は行わない。
4. 外部ソースのライセンス表記と出典を保持する。
5. 既存のCIが通ることを確認するまで、依存更新や本番ビルド工程の置換を行わない。

## 4. 未実施・未確認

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
