# 動物78種・実装残差分の優先順位監査（2026-12-23）

## 監査対象と基準

対象は TerraFirmaCraft Java 1.21.1-4.2.16（tag v4.2.16）に登録された公式動物78種。ソースは `fauna-runtime-coverage.json`、`official-fauna-habitat-1.21x.json`、`official-fauna-spawn-profiles.json`、`official-livestock-lifecycle.json` と、現行の `gameplay-runtime.js` を照合した。

この監査では「Entity IDが存在する」「ランタイム状態更新が接続されている」「種固有AI/生態が完成している」「Bedrock実機で動作確認済み」を別の達成条件として扱う。

## 現状スナップショット（静的監査。実機動作を保証しない）

- 公式ロスター: 78種
- Bedrock Entity / Client Entity / Spawn Rule の登録: 78種
- ランタイム状態プロファイル: 78種
- カスタムTFC Entity定義: 56種
- バニラEntityアダプター: 21種
- 既存のカスタムdeer Entity: 1種
- 種固有実装が必要な残件: 56種
- 自然スポーンの配置カテゴリと気候プロファイル: 78種分のソースデータあり
- Bedrock 26.71実機での動作検証: 未完了
- CI: Node.js 22フル検証、Node.js 24互換性、アドオン生成・検証は2026-12-23のmainコミットで成功
- 26.71向けAPI依存: @minecraft/server 2.12.0 / @minecraft/server-ui 2.4.0

上記の78種登録は「78種完成」を意味しない。現在のカバレッジ監査も、Entity登録とランタイム状態更新の接続を確認するものであり、各種の専用AI、餌、繁殖、産出、正確な生息地、描画・アニメーションの完成を証明しない。

## 優先順位

### P0 — 生息地サンプラーと自然スポーンの成立条件

78種分の公式1.21.1生息条件データは保持している。一方で Bedrock側から地下水、森林密度、平均降水量などのTFC相当値を正確に取得できない項目が残る。

- 不足値を推測値で埋めない。
- ocean/river等のバニラBiomeタグを、TFCの気候・地下水条件の代用にしない。
- サンプラーで取得可能な値と未取得値を種別に分ける。
- すべての必須値が取得できた種だけ自然スポーン判定を有効化する。
- 未取得の条件を含む種は「スポーン実装済み」と数えない。

### P1 — 淡水魚16種の専用挙動

対象: arctic_char, bluegill, burbot, crappie, lake_trout, largemouth_bass, muksun, northern_pike, pacu, peacock_bass, rainbow_trout, red_piranha, salmon, smallmouth_bass, spotted_gudgeon, tilapia。

現在の共通Bedrock近似:
- 水中移動、bucketable、native flocking、プレイヤー回避の一部を接続。
- Java版の専用移動制御を完全再現していない。
- 釣り針/釣り浮きへの反応は未実装。
- 静止プレイヤーおよび水外でのスニークプレイヤーの回避免除は未実装。
- 水中のみの環境音は未実装。
- バケツ捕獲後の個体状態保持と実際の再放流は実機未検証。
- salmonの表示は rainbow_trout のGeometry/Atlasを使う暫定プレースホルダー。

次の魚作業は、Bedrock Script APIで釣り浮き・魚Entityの関係を安全に検出できるかを先に調査する。イベント/コンポーネントで根拠のない実装を作らない。

### P2 — 捕食者・被食者の生態

部分実装がある種:
- crocodile: 淡水魚とバニラ魚への捕食ターゲット、陸水両用移動の近似。
- orca: 小型魚・魚・イカ・イルカへのターゲット、浮上呼吸の近似。
- leopard_seal: 魚類へのターゲット、陸水両用移動の近似。

いずれも経路探索、捕食成功、呼吸、獲物の減少、負荷を実機で確認していない。種固有の食性資料が揃うまで攻撃対象を広げない。

### P3 — その他55種の種固有実装

`fauna-runtime-coverage.json` の `requiresSpeciesImplementation` を正本として管理する。対象には大型草食獣、肉食獣、鳥類、爬虫類、両生類、無脊椎動物、海洋動物が含まれる。

種ごとに次の項目を監査してから実装する:
1. Java 1.21.1の食性・餌タグ・採食方法
2. 移動方式（陸上/水中/両生/飛行）と逃走・追跡
3. 群れ・縄張り・社会行動
4. 性別、成長、繁殖、妊娠、産卵、孵化
5. 産物、クールダウン、老齢化条件
6. 死亡・ドロップ・個体データ保存
7. Entity/Client Entity/Geometry/Texture/Spawn Rule
8. 負荷上限とマルチプレイ時の重複更新

根拠がない項目は中立挙動のまま保留し、仮の餌・繁殖・スポーン条件を追加しない。

## データソースの世代分離

`scripts/core/fauna-profiles.mjs` の `OFFICIAL_FAUNA_PROFILES` は TFC 3.2.26 の63種の旧気候データであり、現行の1.21.1 4.2.16の78種ロスターの代替ではない。旧データは既存のサービス単体テスト用として保持する。

1.21.1の生息地の正本は `data/official-fauna-habitat-1.21x.json` と `scripts/core/official-fauna-habitat-profiles.mjs`。スポーン配置/78種登録の正本は `data/official-fauna-spawn-profiles.json`。ライフサイクルの正本は `data/official-animal-lifecycle.json` とする。データ世代を混ぜて値を上書きしない。

## 完了判定

種ごとに、静的登録、ソース照合、Nodeテスト、パッケージ検証、Bedrock 26.71実機、セーブ/再起動、マルチプレイを個別に記録する。CI成功だけで実機動作を完了扱いしない。

## 2026-12-23の監査運用更新

- `npm run audit:fauna-ai` を通常の `npm run verify` に組み込み、78種の静的AIカバレッジ監査がCIから漏れないようにする。
- 監査値は「登録・データ・AI機能の静的接続」の指標であり、Bedrock実機の行動成立、セーブ復元、マルチプレイ性能の証明には使わない。
- 魚類16種の釣り浮き反応、静止プレイヤー回避除外、水外スニーク回避除外は未実装として維持する。APIで実現できる根拠を確認せず、推測でイベント名やコンポーネントを追加しない。

## 次の具体作業

1. 1.21.1の魚釣り反応に必要なBedrock API/Entityイベントの実現可能性調査。
2. 生息地サンプラーが取得できる値の棚卸しと、スポーン条件の未取得値を種ごとに列挙。
3. 56種の種固有実装を、一次ソースが揃ったものから小さな単位で追加。
4. 変更ごとにランタイム接続テスト、参照監査、Node 22/24 CI、パッケージ検証を実行。
5. 地形生成は引き続き最後まで保留。

## 参照

- [TFC 1.21.1-4.2.16 BuiltinFauna.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/data/java/net/dries007/tfc/data/providers/BuiltinFauna.java)
- [TFC 1.21.x Faunas.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/entities/Faunas.java)
- [TFC 1.21.x Fish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/entities/aquatic/Fish.java)
- [TFC 1.21.x FreshwaterFish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/entities/aquatic/FreshwaterFish.java)
