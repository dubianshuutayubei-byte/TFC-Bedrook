# TFC-Bedrook

Minecraft Bedrock Edition 26.60 向けに TerraFirmaCraft（TFC）Java 1.21.1-4.2.16 のゲーム体験を独立再現するプロジェクト。

## 高速開発

- [高速開発フロー（無料構成）](docs/development/FAST_WORKFLOW_JA.md)

## 開発ツール

- [Minecraft Creator Tools / bridge. / TypeScript Starter 導入方針](docs/development/MINECRAFT_CREATOR_TOOLS_JA.md)
- VS Code互換環境向けに `.vscode/mcp.json` でMojang Minecraft Creator ToolsのMCP接続を設定。

## 開発方針

- 公式Field Guide / Documentationを仕様の基準にする。
- 日本語対応を前提とする。
- 大陸・海洋・山脈・谷・火山・河川・気候・地質を連動させる独自ワールド生成を目指す。
- 構造物・村は追加しない。
- 実験的機能・Beta APIは必要性と安定性を確認して使用する。
- CEID / Iパックとは現段階で統合しない。TFC-Bedrook単体で開発し、後で連携可能な構造を保つ。
- 外部アドオンのコード・アセットは、ライセンスと再利用許諾を確認せず流用しない。

## プレイヤー向け説明書

- [日本語プレイヤー完全ガイド（開発中・未実機検証の機能を明記）](docs/manual/PLAYER_MANUAL_JA.md)
- [2026-11-29 実装進捗（ゲーム内畜産ガイド・説明書・テスト）](docs/implementation-progress-2026-11-29.md)

## 設計・調査資料

- [外部Addon・公式サンプルの高速再利用監査](docs/research/addon-reference-reuse-audit-2026-11-28.md)
- [地形生成リファレンス監査](docs/research/terrain-generation-reference-audit.md)
- [ユーザー提供カスタム高山バイオームJSON監査](docs/research/bedrock-custom-biome-snippet-review.md)
- [独自地形再構成方式の検討](docs/research/terrain-reconstruction-design.md)
- [地形削り・Air置換の実現可能性調査](docs/research/air-replacement-feasibility.md)
- [TFC機能マッピング](docs/spec/tfc-feature-mapping.md)
- [TFC 1.21.1 Field Guide基準台帳（現行基準）](docs/research/field-guide-1.21.1-baseline.md)
- [Field Guide全項目照合台帳（1.20.1旧版）](docs/research/field-guide-completion-matrix.md)
- [TFC追加システム仕様台帳](docs/spec/tfc-additional-systems.md)
- [TFC公式ソース・バージョン監査](docs/research/tfc-source-version-audit.md)
- [TFC公式データ資産インベントリ](docs/research/tfc-data-inventory.md)
- [TFC鉱脈生成データベース](docs/spec/tfc-ore-vein-database.md)
- [TFC作物・植物気候データベース](docs/spec/tfc-climate-crop-plant-database.md)
- [TFC動物気候・生息条件データベース](docs/spec/tfc-fauna-climate-database.md)
- [NeoForge TFC 1.21.1-4.2.16 畜産仕様監査](docs/research/tfc-neoforge-1.21.1-4.2.16-livestock-audit.md)
- [TFCレシピ体系インベントリ](docs/research/tfc-recipe-system-inventory.md)
- [TFC作物・果樹気候データベース](docs/spec/tfc-crop-plant-climate-database.md)
- [TFC金属・合金データベース](docs/spec/tfc-metal-alloy-database.md)
- [Bedrock互換性・API基準](docs/compatibility/bedrock-version-matrix.md)
- [Bedrock実装アーキテクチャ](docs/architecture/bedrock-implementation-architecture.md)
- [UI設計・初期実装](docs/architecture/ui-design.md)
- [2026-11-28 実装進捗（工程1〜8）](docs/implementation-progress-2026-11-28.md)
- [ランタイム状態・セーブデータ設計](docs/architecture/runtime-state-model.md)
- [気候サービス試作](docs/architecture/climate-service-prototype.md)
- [金属・合金サービス試作](docs/architecture/metal-service-prototype.md)
- [熱・燃料サービス試作](docs/architecture/heat-service-prototype.md)

## 検証環境

GitHub ActionsでJSON・manifestの静的検査、JavaScript構文検査、Node.js単体テストを実行する。気候計算、金属・合金判定、熱・燃料の基礎計算に関する純粋関数プロトタイプを追加済み。Behavior Packのmanifest・Script API起動点・初期UIは追加済み。Resource Packの初期版、専用アイテム・設備ブロック、石片成形UI、食品摂取、作物、シカEntityの初期接続を追加済み。

- [静的検査ツール](tools/validate-pack.mjs)
- [プレイヤー状態サービス](packs/behavior_pack/scripts/core/player-state-service.mjs)
- [農業・土壌サービス](packs/behavior_pack/scripts/core/agriculture-service.mjs)
- [食品・腐敗サービス](packs/behavior_pack/scripts/core/food-service.mjs)
- [食品プロファイルデータ](packs/behavior_pack/data/food-profiles.json)
- [動物・畜産サービス](packs/behavior_pack/scripts/core/fauna-service.mjs)
- [加工工程サービス](packs/behavior_pack/scripts/core/processing-service.mjs)
- [地質サービス](packs/behavior_pack/scripts/core/geology-service.mjs)
- [地形プロファイル試作](packs/behavior_pack/scripts/core/terrain-profile-service.mjs)
- [内部アイテムIDカタログ](packs/behavior_pack/data/item-catalog.json)
- [加工工程レシピ試作](packs/behavior_pack/data/processing-recipes.json)
- [作物データ](packs/behavior_pack/data/crops.json)
- [動物データ](packs/behavior_pack/data/fauna.json)
- [地質プロファイル](packs/behavior_pack/data/geology-profiles.json)
- [地形プロファイル](packs/behavior_pack/data/terrain-profile.json)
- [気候計算モジュール](packs/behavior_pack/scripts/core/climate-service.mjs)
- [気候計算テスト](tests/climate-service.test.mjs)
- [金属データ](packs/behavior_pack/data/metals.json)
- [合金比率データ](packs/behavior_pack/data/alloys.json)
- [金属・合金計算モジュール](packs/behavior_pack/scripts/core/metal-service.mjs)
- [金属・合金テスト](tests/metal-service.test.mjs)
- [燃料データ](packs/behavior_pack/data/fuels.json)
- [アイテム熱プロファイル](packs/behavior_pack/data/item-heat-profiles.json)
- [熱・燃料計算モジュール](packs/behavior_pack/scripts/core/heat-service.mjs)
- [熱・燃料テスト](tests/heat-service.test.mjs)
- [るつぼ・溶融金属サービス](packs/behavior_pack/scripts/core/crucible-service.mjs)
- [るつぼサービスの単体テスト](tests/crucible-service.test.mjs)
- [鋳型注入・冷却サービス](packs/behavior_pack/scripts/core/mold-casting-service.mjs)
- [鋳型注入・冷却テスト](tests/mold-casting-service.test.mjs)
- [金属容器の保存・復元Codec](packs/behavior_pack/scripts/core/metal-vessel-state-codec.mjs)
- [金属容器Codecテスト](tests/metal-vessel-state-codec.test.mjs)
- [金属容器ワールド保存アダプター](packs/behavior_pack/scripts/core/metal-vessel-world-store.mjs)
- [金属容器ワールド保存テスト](tests/metal-vessel-world-store.test.mjs)
- [金属容器の位置キー](packs/behavior_pack/scripts/core/metal-vessel-key.mjs)
- [金属容器位置キーのテスト](tests/metal-vessel-key.test.mjs)
- [るつぼ・鋳型の保存付き統合サービス](packs/behavior_pack/scripts/core/metal-vessel-runtime-service.mjs)
- [るつぼ・鋳型統合サービスのテスト](tests/metal-vessel-runtime-service.test.mjs)
- [鋳造品と加熱インゴットの接続](packs/behavior_pack/scripts/core/metal-vessel-item-bridge.mjs)
- [鋳造品アイテム接続テスト](tests/metal-vessel-item-bridge.test.mjs)
- [個別鋳型アイテム状態保存](packs/behavior_pack/scripts/core/metal-vessel-item-state.mjs)
- [鋳型アイテム状態保存テスト](tests/metal-vessel-item-state.test.mjs)
- [るつぼから個別鋳型への注湯・鋳造ワークフロー](packs/behavior_pack/scripts/core/metal-vessel-item-workflow.mjs)
- [個別鋳型鋳造ワークフローテスト](tests/metal-vessel-item-workflow.test.mjs)
- [焚き火・燃焼ランタイムモデル](packs/behavior_pack/scripts/core/firepit-service.mjs)
- [焚き火・燃焼テスト](tests/firepit-service.test.mjs)
- [GitHub Actions workflow](.github/workflows/static-validation.yml)

静的検査はゲーム内検証の代わりにはならない。地形生成・設備動作・セーブデータ・端末負荷はMinecraft実機で確認する。

- [初期ゲーム内アイテム・設備実装](packs/behavior_pack/scripts/gameplay-runtime.js)
- [Resource Pack](packs/resource_pack/manifest.json)

## 公式参照元

- [TFC Field Guide 1.21.x](https://terrafirmacraft.github.io/Field-Guide/20/en_us/)
- [TFC Documentation 1.21.x](https://terrafirmacraft.github.io/Documentation/1.20.x/)
- [Minecraft Creator Documentation](https://learn.microsoft.com/en-us/minecraft/creator/)

## 現在の状態

調査・仕様整理に加え、気候、金属・合金、熱・燃料、プレイヤー状態、加工工程（抽象インベントリの原子的処理を含む）、農業・土壌（水分収支・成長ポイント）、食品腐敗（鮮度区分・保存・栄養プロファイル）、動物・畜産（妊娠・産出クールダウン）、地質・地形プロファイルの基礎モジュールとNode単体テストを追加。Behavior Packのmanifest、プレイヤー参加時の状態初期化、`/scriptevent tfc:menu` で開く日本語UIを追加した。内部アイテムIDカタログと地形生成プロトタイプも追加済み。ただし、登録は初期セットに限られ、全TFCアイテム・レシピ・生態系を網羅していない。設備の燃料/温度、土壌水分・養分、シカの餌やり・繁殖・健康の初期ランタイムを追加済み。ただし雨/季節連動、複数種、完全なTFC熱処理、地形生成は未完成。完成アドオンやMinecraft実機検証済みビルドはまだ存在しない。


## 無料の開発環境（iPad / iPhone）

- [開発環境セットアップ手順（日本語）](docs/development/SETUP_JA.md)
- [無料自律メンテナンス環境（毎晩の自動検証・ビルド）](docs/development/FREE_AUTONOMOUS_ENVIRONMENT_JA.md)
- Node.js 22 / 24で検証する。開発時のみ公式Bedrock Script API型定義とTypeScriptを導入し、アドオン本体の依存関係とは分離する。
- `npm install` 後、`npm run verify` でJSON・manifest・Script API型・参照関係・Node.js単体テストを一括検査する。
- `npm run audit:graph` でアイテム・ブロック・レシピ・Entity・Spawn Ruleの参照グラフを生成する。
- `npm audit --audit-level=high` で開発依存パッケージの既知の高リスク脆弱性を検査する。
- テストワールドで `/scriptevent tfc:selftest` と `/scriptevent tfc:diagnostics` を実行し、Script内の自己診断と処理時間を確認する。
- `npm run build` で検査後にBehavior Pack / Resource Packの.mcpackと統合.mcaddonを生成する。
- GitHub Actionsはpush / pull request時に検査・ビルドし、生成した.mcaddonを14日間のArtifactとして保存する。
- GitHub Codespacesは個人アカウントの無料枠内で利用し、利用後は必ず停止する。課金設定を有効にしない。
- 自動検査・ビルドはMinecraft実機での動作保証ではない。最終確認はBedrock 26.60の実機で行う。

- [るつぼUI連携サービス](packs/behavior_pack/scripts/core/metal-vessel-gameplay-service.mjs)
- [ランタイム用金属・合金データ](packs/behavior_pack/scripts/core/metal-runtime-data.mjs)
- [るつぼUI連携テスト](tests/metal-vessel-gameplay-service.test.mjs)

- [ランタイム用金属・合金データ](packs/behavior_pack/scripts/core/metal-runtime-data.mjs)
- [るつぼUI連携サービス](packs/behavior_pack/scripts/core/metal-vessel-gameplay-service.mjs)
- [るつぼUI連携テスト](tests/metal-vessel-gameplay-service.test.mjs)
