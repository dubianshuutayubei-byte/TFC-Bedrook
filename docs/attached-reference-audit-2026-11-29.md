# 添付サンプル監査（2026-11-29）

この文書は今回受け取った4ファイルの内容確認結果。サンプルのコード・画像・構造物データはTFC-Bedrookへコピーしていない。地形生成はプロジェクト方針どおり最終工程まで保留する。

## 判定一覧

| 添付ファイル | 実体 | 判定 |
|---|---|---|
| `ExtraBiomes-main.mcaddon` | ExtraBiomesのBedrock/Javaソースツリーを含むZIP | 地形・バイオーム設計の参考として有用 |
| `Terrain_landscapes_V8.mcaddon` | カスタムバイオーム、Overworld multi-noise設定、構造物ベースの巨大樹木スクリプト | 地形パラメータの参考として有用。スクリプト方式は採用保留 |
| `bedrock-web-validator-master.zip` | Bedrock Web Validatorのアーカイブ済みソース | 現状そのままでは利用不可。設計思想のみ参考 |
| `TC_Venminer_v2.6.4.mcaddon` | TC VeinGlow / Vein Miner | バグ発見ツールではない。TFC地形・検証環境には直接採用しない |

## 1. ExtraBiomes

確認できた内容：
- Bedrock BPに26個のバイオーム定義、306個のfeature JSON、94個のfeature rule JSONがある。
- バイオーム定義では `minecraft:overworld_height`、`minecraft:surface_builder`、`minecraft:replace_biomes`、`minecraft:mountain_parameters` などを使用。
- 氷河・浮遊ジャングル等の定義に、既存バイオーム置換の対象・割合・ノイズ周波数を設定する例がある。
- BP manifestはJSONコメントを含むため、厳密なJSONパーサーではそのまま読めない。記載されたScript API依存は `@minecraft/server 2.1.0`、最小エンジンは `1.26.30`。
- READMEは26種の新バイオームを説明している。パックには構造物関連データも含まれる。

TFCへの扱い：
- 地形の標高・気候・表面材・既存バイオーム置換の設計パターンだけを参考にする。
- TFCの地質・気候・植生ルールに合わせて再設計し、定義をそのまま移植しない。
- Sky City等の構造物・村・建築物生成は今回のTFC地形目標から除外する。
- manifestの `script_eval` capabilityを必要とする構成は採用しない。調査したBedrockスクリプトから `eval()` / `new Function()` の使用は見つからなかったが、capability自体を持ち込む理由はない。

## 2. Terrain landscapes V8

確認できた内容：
- 独自バイオーム8定義と `worldgen/dimensions/overworld.json` のmulti-noise biome sourceを含む。
- 山地・山稜・山麓・平原・浅い川・深い川の `minecraft:overworld_height` に、`mountains`、`ridge`、`lowlands`、`plains`、`river` 等のnoise_typeを設定する例がある。
- Overworld設定ではsea_level 121とmulti-noiseパラメータを定義している。
- 巨大樹木部分はmarker entityを周期スキャンし、構造物データを分割配置するScript API実装。56ブロックセル、プレイヤー周辺の保護判定、既存樹木置換などを含む。
- BP manifestは最小エンジン `1.26.0`、`@minecraft/server 2.9.0`、`@minecraft/server-ui 2.0.0`。TFC-Bedrook側は `1.26.60` / server `2.11.0` なので、API・定義の実機互換性は別途検証が必要。
- 一部JSONにコメントやBridge由来ヘッダーがあり、標準JSONパーサーで直接読めないファイルがある。これはコメント付きファイルをJSONとして厳密解析した場合の検出であり、すべてがゲーム内エラーだと断定しない。

TFCへの扱い：
- 山地・河川・平原のnoise_typeとmulti-noise配置を研究用の参考値として保管。
- そのままOverworld dimensionを置き換えない。TFC側の標高、侵食、地質、気候帯、生物群系分布を設計してから新規生成する。
- 巨大樹木のmarker/entity/structure置換スクリプトは地形生成本体へ持ち込まない。定期スキャン負荷、建築物保護、既存チャンク改変のリスクがある。
- 構造物・村はTFCの今回の要件に含めない。

## 3. Bedrock Web Validator

READMEでリポジトリはArchivedと明記され、ホストもされていない。
- Vue/ViteのJSONエディタとFlaskのJSON Schema検証APIという構成。
- JSON SchemaはGit submodule `Blockception/Minecraft-bedrock-json-schemas` で取得する前提だが、今回のZIPにはsubmodule本体が含まれず、`schemas/` は空。
- フロントエンドは `http://127.0.0.1:5000` 固定でAPIを呼ぶ。
- したがって、添付状態のままではスキーマ検証を実行できない。

TFC-Bedrook側には既に `validate-pack`、`check-syntax`、`check-api`、`audit-references`、`audit-worldgen`、型検査、Nodeテスト、Runtime契約テストがある。現状はこの既存CIを主系統として維持する。必要なら後日、公式JSON Schemaのバージョン固定・ローカル実行・エラー箇所表示を既存検証へ統合する。古いWebアプリ自体は採用しない。

## 4. TC_Venminer v2.6.4

中身はToanCao作のVein Miner（鉱脈一括採掘）アドオン。
- BP/RPの2パック構成。
- BPは `@minecraft/server 2.8.0`、`@minecraft/server-ui 2.1.0` に依存。
- バグ検出・JSON検証ツールではないため、今回の開発環境強化には直接利用しない。
- TFCの採掘システムと競合し得るため、機能調査・互換性確認なしに統合しない。

## 現時点の決定

1. 添付ファイルは参照資料として保管し、TFC-Bedrook本体へ未統合。
2. 地形生成は最後。動物・農業・食品・金属・生活システムを優先。
3. 最終地形設計時にはExtraBiomesのバイオーム置換/feature ruleと、Terrain landscapesのmulti-noise/noise_typeを比較材料にする。
4. バグ検査は既存CIを維持し、必要な検査だけ公式スキーマ等で補強する。
5. 実機Bedrock 26.60での検証が終わるまでは、添付アドオンの互換性を保証しない。
