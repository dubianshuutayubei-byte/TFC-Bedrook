# 実装進捗（2026-11-29）

## 今回の作業範囲

地形生成は引き続き保留し、TFC本体の生活・動物システムとプレイヤー向けガイドを優先した。

## 完了した変更

### ゲーム内フィールドガイド
- 動物・畜産の説明を「基本」と「繁殖・産出」の2ページに分割。
- 個体状態、1日1回の給餌、成体/幼体のなつき度上限、水分・採食、繁殖、ウマ×ロバのラバ、乳・羊毛・卵、巣箱孵化を説明。
- 公式78種ロスターの登録とゲーム内完全実装を明確に区別。
- ページ数と戻るボタンの選択番号を一致させた。

### プレイヤー完全説明書
- 動物章を個体状態、給餌、繁殖・成長、乳・羊毛・卵、Java 1.21.x参照値に分割。
- 実装済みの操作と未実装の種・機能を分けて記載。
- 未取得の気候値を推測で補わず、自然スポーン判定を保留する現行方針を明記。

### 自動テスト
- `tests/field-guide-ui.test.mjs` を追加。
- 畜産2ページのボタン/本文、9ページと戻る番号、給餌・巣箱説明、78種未完成の注意書きを検査。
- GitHub上の現行ファイルに対して同じ条件を読み取り検査し、9項目すべて一致することを確認。

## 検証状態

- UIの静的な構造チェック：成功。
- GitHub Actions：このコミットに紐づくCIステータスはまだ取得できていないため、成功扱いにしない。
- Minecraft Bedrock 26.60実機：未検証。
- Switch 2 / iPad / iPhone：未検証。

## 次の作業

1. 78種ロスターと実際のEntity/AI/スポーン登録の差分を再監査。
2. 未接続の家畜・野生動物を種別ごとに実装し、餌・生息条件・繁殖/産出・成長・死亡を結線。
3. 動物の個体数・スキャン頻度・近距離AIの負荷を抑えながら、捕食/逃走と採食を完成させる。
4. Field Guideとプレイヤー説明書を、実装が変わるたびに同期。
5. 動物システムが固まった後、農業・食品・金属・設備の残差分を埋め、最後に地形生成へ進む。

**完成判定:** 静的テスト成功だけでは完成としない。Bedrock 26.60での起動、個体状態の保存/復元、繁殖・産出・孵化、マルチプレイ負荷を実機で確認する。


## 追加作業：動物78種・家畜ライフサイクル監査

### 動物プロファイルの結線
- Java 1.21.xの公式生息条件プロファイル78件を、BedrookのEntityプロファイルへ静的照合。
- 78件すべてに対応するランタイム種別プロファイルが存在することを確認。
- ただし、これはEntity ID/ランタイム設定の接続確認であり、78種すべてのモデル・テクスチャ・専用AI・自然スポーン実機検証完了を意味しない。
- cat/dogは畜産ライフサイクル設定に存在するが、公式自然生息条件78件には含まれない。ペット種として別扱いを維持する。

### 成長・卵孵化
- 幼体から成体への切替条件を、Entity IDの固定許可リストから種別プロファイルの `adultAgeDays` に基づく共通処理へ変更。
- ニワトリ・アヒル・ウズラの孵化日数を固定値から1.21.x公式ライフサイクル設定へ接続。
- 公式ライフサイクル18種すべてについて、ランタイムEntityプロファイルへの対応を確認。
- 成熟日数と使用回数上限18種すべてが公式設定テーブルを参照することを静的照合。

### 繁殖使用回数の修正
- 繁殖成功時、妊娠するメスは受精状態になり、相手のオスだけに `recordBreedingUse` で5回分を加算（Java版の `male.addUses(5)` に一致）。
- オス個体は自分の種の `maxUses` を参照。
- 使用回数がしきい値を超えた後に老齢化予定日を設定。
- 動物の状態UIに、産出だけでなく繁殖使用回数も表示するよう変更。
- 追加テストで、オスのみの加算、しきい値到達/超過、産出・産卵の境界、無効な時刻、なつき度の2日猶予と日単位減衰を検査。
- 日本語プレイヤー説明書にもオス側のみの使用回数と、なつき度の2日猶予を追記。

### 追加したテスト
- `tests/fauna-coverage-1.21.test.mjs`
- `tests/fauna-breeding-use.test.mjs`

### 未解決の重要課題
- 1.21.xの生息条件には地下水・平均降水量・森林密度などが必要だが、現在のBedrock環境サンプラーでは取得できない値が残る。未取得値を推測で埋めず、現状は自然スポーン判定を保留する。これは「生息条件の完全再現」ではない。
- 78種すべての専用モデル/テクスチャ/移動・採食・捕食/逃走AI、自然スポーン、繁殖可否は個別の実装・実機検証が必要。
- Node単体テストとGitHub Actionsの成功はまだ確認していない。Bedrock 26.60実機検証も未実施。


## 追加修正：Java版1.21.xの繁殖・老齢化仕様へ再同期

公式ソース `TFCAnimalProperties.java` と `ServerConfig.java` を再確認し、前回の繁殖回数実装にあった差を修正。

- 交配成立時、妊娠するメスは受精状態になる。繁殖使用回数を5加算するのは相手のオスのみ（公式 `onFertilized` の `male.addUses(5)` に一致）。
- 老齢化予定日は使用回数が設定値と同じになった時点ではなく、設定値を超えた後に設定する（公式 `getUses() > getUsesToElderly()` に一致）。
- 乳・羊毛・卵の産出についても同じ「しきい値を超えた後」の老齢化判定に統一。
- しきい値と同じ使用回数では、老齢化予定日前の産出を許可する。
- 日本語説明書の誤った「両親両方に加算」という説明を訂正。
- テストを更新し、オスのみ5回加算、しきい値到達時、しきい値超過時、産出・産卵の境界を検査。

### 公式ソース
- [TFCAnimalProperties.java（1.21.x）](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/entities/livestock/TFCAnimalProperties.java)
- [ServerConfig.java（1.21.x）](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/config/ServerConfig.java)

### 検証状態
- GitHub上の現行ソースとテストを再取得し、老齢化条件・雌雄の使用回数・産出条件の静的照合：成功。
- Node.jsテスト実行とGitHub Actions：結果未取得。成功扱いにしない。
- Bedrock 26.60実機検証：未実施。



## 農業回帰テスト修正（2026-12-07）
- 成長時間の定数化に伴い、旧25ポイント/時間を前提にしていた統合テストを新しい定数と成長割当関数に同期。
- 作物期限の浮動小数点比較を許容誤差方式に変更。
- 不正な負の進捗値のクランプ後期待値を修正。
- 直前CIで検出した失敗8件のうち、テスト期待値・旧実装前提に由来するものを修正。次のCIで全体を再検証する。


## 農業修正：枯死状態を作物ブロック状態へ同期（2026-12-07）
- 作物の枯死状態はDynamic Property `crop_expired` に保存されていたが、ブロック側には健康/枯死の状態値がなく、リソースパック側で枯死表示へ分岐できなかった。
- `tfc:crop` に `tfc:condition`（healthy / dead）状態を追加。植え付け時はhealthy、作物更新ジャーナルの確定時にexpired値からlower/upper両方へ同期する。
- ジャーナル経由でブロック状態を同期するため、通常更新・再起動後のジャーナル復旧でも同じ状態へ収束する。
- 回帰テストでブロック状態一覧、植え付け初期値、lower/upperの同期経路を固定。
- 注意：今回追加したのはゲームロジックから参照可能な状態値。枯死専用テクスチャ/表示の切替はリソースパック側の次工程であり、現時点で見た目が枯死色へ変わるとは限らない。

## 農業修正：作物成長時間とTFC暦日スケールの整合（2026-12-07）
- 公式TFC 1.21.xの `ICalendar` は1時間=1000 calendar ticks、1日=24時間。公式 `CropHelpers.GROWTH_FACTOR` は1成長単位に24 calendar daysを要する基準。
- 既存Bedrookランタイムは3段階×100ポイントを25ポイント/時間で進めており、理想条件で約12時間成熟する設定だった。これはTFCの24日基準と大きく乖離していた。
- 3段階を正規化された成長量1.0へ対応させ、成長速度を300ポイント/576時間へ修正。保存済み段階内progressを含めた実成長量を計算し、成熟直前の過剰な養分/収量重み計上も防止。
- 総成長ポテンシャルは `elapsedHours / 576` と実際のNPK吸収ボーナスから計算し、実成長量との差分だけをexpiryへ割り当てる。成熟・成長停止時のexpiry計算との単位を統一。
- 単体テストに24日分の成長量、途中progress、成熟境界、異常値を追加。ランタイム統合テストは新しい時間スケールと成長配分を検査。
- 公式参照：[ICalendar.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/util/calendar/ICalendar.java)、[CropHelpers.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java)。
- 注意：Bedrock側の気候倍率・ランダム係数・NPKモデルは依然近似。今回一致させたのは暦日換算と成長量/expiryの単位構造であり、全条件でJava版と完全同値ではない。

## 農業修正：成長余剰分から作物期限を進める（2026-12-07）
- Java TFC 1.21.xの `CropHelpers.growthTickStep` を再確認。作物期限は単純な経過時間ではなく、総成長量から実際の成長へ割り当てた分を差し引いた余剰成長量で進む。
- Bedrookの農業サービスに `totalGrowthDelta` / `growthDelta` 入力を追加し、余剰分だけexpiryへ加算する経路を実装。旧呼び出し側との互換性のため、未指定時は従来の経過時間近似を維持。
- ランタイムから総成長ポテンシャルと実成長量を渡すよう接続。最低限の時間ベース成長ポテンシャルも確保し、成長停止中・成熟後に期限が止まる退行を防止。
- 追加テストで、成長に使われた分の除外、成長停止中/成熟後の期限進行、即時枯死条件、期限上限を検査。
- Java参照：[CropHelpers.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java)
- 注意：Bedrookの作物成長速度・栄養単位は引き続き近似値。今回の変更は期限の配分方式をJavaの構造へ近づけるもので、完全な数値一致を意味しない。

## 追加修正：なつき度減衰の公式タイミング

- TFC Java 1.21.xの `tickAnimalData` を確認。なつき度が30%未満の場合、最後の給餌から2日を超えてから減衰を開始する。
- 減衰量は1日あたり2ポイント（0.02）。経過した整数日分だけ適用し、日未満の端数時間を次回へ持ち越す。
- 旧実装は1日経過後から減衰し、端数日数をそのまま減算していたため修正。
- 産出回数の老齢化判定も「しきい値以上」ではなく「しきい値超過」に統一。
- テストに2日ちょうどでは減衰しないこと、2.5日で2ポイント減衰すること、端数時間の保持を追加。

**公式参照:** [TFCAnimalProperties.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/entities/livestock/TFCAnimalProperties.java)


## 追加作業：カスタム動物Entityと表示アセットの接続監査

- Behavior PackとResource PackのEntity一覧を比較し、カスタムTFC Entityの登録漏れを検出。
- ランタイムには `tfc:cat` / `tfc:dog` の種別プロファイルがある一方、BP Entity定義とRP Client Entity定義が存在しないことを発見。
- `tfc:cat` / `tfc:dog` のBP定義を追加。個体名、体力、移動、受動的な移動/注視/誘惑AI、幼体化・成長イベントを登録。
- 対応するRP Client Entity定義を追加。Mojang Bedrock Samplesで確認した `geometry.cat` / `geometry.wolf` とバニラの猫・オオカミ用テクスチャ/アニメーションを参照し、共通TFC描画コントローラーへ接続。
- カスタムTFCランタイムプロファイル59件、BP Entity 59件、RP Client Entity 59件が一致することを静的照合。欠落・余分なIDは0件。
- 公式78種の生息条件プロファイルは、引き続き78件すべてランタイムプロファイルへ接続されている。内訳は57種が専用TFC Entity、21種がバニラEntity。別枠のペット2種（猫・犬）を加え、カスタムTFC Entityは合計59件。
- `tests/fauna-entity-assets.test.mjs` を追加。BP/RP IDの一対一対応、ランタイムプロファイルとの一致、Geometry参照、Render Controller、Texture指定を自動監査する。
- カスタムGeometryは既存の56件を利用し、猫・オオカミ・ニワトリはBedrock標準Geometryを使う。独自モデルが不足していると誤判定しないよう明示的な許可リストを追加。

### 検証状態
- 新規cat/dogの4 JSONファイル：JSONとして読み取り可能。
- ランタイム59 / BP59 / RP59のID照合：一致。
- モデル/Client Entityの完全なNodeテスト：CI実行結果未取得。成功扱いにしない。
- Bedrock 26.60での描画・AI・繁殖・保存復元：未実機検証。


### GitHub Actions 最終検証（2026-11-29）
- [Static Pack Validation](https://github.com/dubianshuutayubei-byte/TFC-Bedrook/actions/runs/46166945886)：成功。
- JSON/manifest検証：成功。
- JavaScript構文検査：成功。
- Node.jsユニットテスト：437件成功、失敗0件。
- 途中の失敗は、ペットを自然スポーン対象と誤認した古い監査テスト、表示UI/孵化設定の古い期待値など。仕様に合わせてテストを修正し、最終実行で全件成功。
- これは静的検証の成功であり、Bedrock 26.60の実機描画・AI・セーブ復元の合格を意味しない。


### 追加検証：猫・犬の表示名とCI再実行
- 猫・犬の日本語/英語のEntity名と召喚アイテム名を追加。
- `fauna-entity-assets.test.mjs` に翻訳キーの存在検査を追加。
- [Static Pack Validation](https://github.com/dubianshuutayubei-byte/TFC-Bedrook/actions/runs/46167111388)：成功。
- JSON/manifest検証、JavaScript構文検査、Node.jsユニットテストすべて成功。
- Node.jsテスト：438件成功、失敗0件。


## 追加修正：出生・孵化時のなつき度時計

- TFC Javaの `setBabyTraits` に合わせ、子個体のなつき度継承（親が90%未満なら半分、90%以上なら90%）を維持。
- 出生・孵化した時点のゲーム内日付を `lastFamiliarityDecay` に保存するよう修正。
- これにより、親から引き継いだなつき度が30%未満でも、出生直後から減衰が始まる問題を防止。
- 巣箱から孵化した個体と、妊娠・出産した個体の両方に適用。
- currentDay未指定時は未初期化値を維持し、最初のランタイム更新で時計を開始する。
- テストで未指定値、出生時刻の保存、2日猶予、猶予後の減衰を検査。

### CI
- [Static Pack Validation](https://github.com/dubianshuutayubei-byte/TFC-Bedrook/actions/runs/46167253313)：成功。
- Node.jsユニットテスト：439件成功、失敗0件。


## 追加修正：給餌・繁殖判定をTFCの24時間時計へ統一

公式 `TFCAnimalProperties.isHungry()` と `CommonAnimalBehavior` を照合し、カレンダー日付ベースだった給餌判定を修正。

- 個体状態に小数日単位の `lastFedAt` を追加。旧セーブの `lastFedDay` からも読み替える。
- 再給餌は前回給餌から24時間を超えた後に許可。日付変更だけでは再給餌できない。
- 繁殖は両親が空腹でないことを条件にし、前回給餌から24時間以内かを小数日で判定。
- 交配成立時は雌雄ともに「前回給餌を1日前」に更新し、TFC同様に次の給餌を要求。
- 卵の産出条件から「当日給餌」を削除。TFCの卵産出は成体・なつき度・産出間隔などで判定し、手動給餌の当日条件を要求しない。
- 巣箱の受精判定も日付一致ではなく、24時間以内の給餌状態を参照。
- 手動給餌、ドロップ餌の摂取、採食処理で小数日タイムスタンプを保存。
- 日本語説明書の「1ゲーム日1回」「当日給餌」表記を24時間基準へ訂正。

### CI
- [Static Pack Validation](https://github.com/dubianshuutayubei-byte/TFC-Bedrook/actions/runs/46167592795)：成功。
- JSON/manifest検証、JavaScript構文検査、Node.jsユニットテスト成功。
- Node.jsテスト：439件成功、失敗0件。


## 追加実装：粘土容器のレシピ式ナッピング

- 5×5の成形UIに「粘土容器」レシピを追加。
- TFC 1.21.x公式レシピの粘土容器パターン（四隅の4マスを削る）に合わせた。
- 粘土玉4個を消費し、未焼成粘土容器を1個作成。既存Pit Kiln焼成工程へ接続。
- 選択中のレシピとマス位置をプレイヤーの動的プロパティへ保存し、UIを閉じても再開可能。
- 成形対象変更とキャンセル時の安全な終了処理を追加。
- 旧形式の選択途中データ（単純な配列）を読み込み、従来の石片処理を壊さず移行。
- 日本語プレイヤー説明書のナッピング/陶器章に、操作順と位置番号を追記。
- tests/pottery-knapping-runtime.test.mjs を追加し、パターン、材料消費、出力、進捗保存を検査。

### 検証状態
- GitHub Actions run 46168023138：失敗。
- 442件中439件成功、3件失敗。失敗は既存の畜産・乳産出テストが、直前に更新したランタイム条件と古い期待値のまま不一致になっているもの。今回追加した陶器テストの失敗とは確認されていない。
- JavaScript構文検査を含むCI全体の合格は未確認。Bedrock 26.60実機テストも未実施。
- 畜産ロジックの追加開発はここで停止し、未解決の3テストは別途仕様再照合が必要。


## 追加作業：TFCゲーム内フィールドガイドを14ページへ拡張

### 5段階作業の記録
1. 既存の食品・農業・加工設備・陶器の実装範囲を監査し、すでにある機能の重複追加を避けた。
2. ゲーム内フィールドガイドに「陶器・Pit Kiln詳説」を追加し、粘土成形から焼成までの流れを整理。
3. 「焚き火・燃料・温度」を追加し、燃料投入、温度条件、現行熱モデルの制限を明記。
4. 「設備・加工ジョブ」「金属の加熱・冷却」を追加し、時間式ジョブの保存/搬出、加熱インゴットの冷却と鍛造温度を説明。
5. 「実装状況・トラブル対応」を追加し、未実装・実機未検証を区別。日本語プレイヤー説明書とUI構造テストも更新。

### 変更ファイル
- `packs/behavior_pack/scripts/ui/main-menu.js`
- `tests/field-guide-ui.test.mjs`
- `docs/manual/PLAYER_MANUAL_JA.md`

### 方針
- 動物AIの新機能追加は停止したまま。
- 細かい数値・バランス・端末別調整は、最終段階で開発環境を整えてからまとめて実施。
- 今回は既存機能の説明・導線を改善したものであり、未実装のJava版機能を完成扱いしない。
- Bedrock 26.60実機テストは未実施。

### CIで把握している未解決項目
直近の失敗run `46168065900` はNode.jsテスト442件中439件成功、3件失敗。失敗テストは牛の乳産出条件と乳採取UIの条件表示に関する既存期待値の不一致。JSON/manifest検証とJavaScript構文検査は成功。これは今回のガイドUI変更に起因すると確認されたものではない。数値・条件の細部は最終調整工程で公式1.21.x仕様と再照合し、テストと実装を同時に更新する。


## 追加実装：大型食品壺の保管・封印基盤

- TFC 1.21.xの大型容器を参考に、Bedrock用の大型食品壺ブロックと設置アイテムを追加。
- 粘土玉8個で未焼成大型食品壺を成形し、Pit Kilnで焼成するレシピを登録。
- 設置後の専用UIで最大9スタックを収納・選択取り出しできるようにした。
- 粘土の封印具で封印/開封を切り替え、封印中の食品鮮度低下を通常の50%にする。
- 壺の内容・封印状態・食品鮮度・更新時刻はワールド動的プロパティに保存し、再度開いた際に経過時間を反映。
- 加熱状態を動的プロパティで保持する金属インゴットは、現段階では収納対象から除外して熱情報の消失を防止。
- Java版の液体タンク、樽の密封レシピ、酢漬け・ジャーリングは未実装。今回の大型壺は食品保管機能の初期接続であり、全容器システム完成を意味しない。
- 最終調整段階で容器UI、破壊時の中身回収、セーブ/復元、腐敗時間、実機マルチプレイをまとめて検証する。


### 大型食品壺の実装追記・CI結果
- 設置ブロック破壊時に、壺内の9スロットをドロップとして回収する処理を追加。
- 粘土成形UIに大型食品壺を追加し、必要粘土玉8個を表示。
- アイテムカタログを更新し、登録アイテム114件・ブロック15件に同期。
- 大型壺の保存サービス、9スロット容量、封印中の鮮度低下半減、取り出し制限、焼成レシピ、破壊時回収の静的テストを追加。
- GitHub Actions run `46170649170`：JSON/Manifest検証成功、JavaScript構文検査成功、Node.jsテスト450件中447件成功・3件失敗。
- 今回追加した大型壺関連テスト、Pit Kilnレシピ数・順序、アイテム/ブロックカタログ件数は成功。
- 残る3件は牛の乳産出条件・乳採取UIの既存期待値不一致。今回の大型壺変更とは無関係。動物AIの追加開発は停止方針のため、最終仕様照合工程で扱う。
- 大型壺の実際の設置UI、破壊時回収、ワールド再起動後の保存、マルチプレイはBedrock 26.60実機で未検証。最終確認工程に残す。


### 大型壺の封印操作と回収仕様の追記
- 大型壺の封印/開封に粘土の封印具を必須化。UIの操作ボタンとアイテムを直接使用する経路を同じ処理へ接続。
- 大型壺では汎用のコンテナ封印処理へ誤って流れないよう分岐。
- 不要なBlock Entity定義を除去。壺の状態は座標キー付きワールド動的プロパティで保持し、追加のブロックエンティティ負荷を避ける。
- GitHub Actions run `46170772218`：JSON/Manifest検証とJavaScript構文検査は成功。Node.jsテスト450件中447件成功・3件失敗。大型壺関連テストは成功し、残る3件は以前からの乳産出条件/乳採取UIテスト。
- 大型壺の操作・保存・破壊時回収はコードと単体テストまで。Bedrock 26.60実機では未確認。


## 追加実装：小型食品壺（携帯容器）

- 未焼成小型食品壺と焼成済み小型食品壺を追加。
- 粘土玉4個で成形し、Pit Kilnで焼成する工程を追加。
- 小型壺を手に持って使用すると専用UIが開き、インベントリ内のスタックを4枠に収納・取り出しできる。
- 中身は小型壺ItemStackの動的プロパティにJSON保存し、壺を持ち運んでも内容を維持する設計。
- 食品は小型壺内で通常の50%の速度で鮮度が低下し、取り出す際にLoreの鮮度情報へ戻す。
- 加熱状態を持つ金属と入れ子の容器は収納候補から除外し、動的情報の消失・無制限な入れ子を防止。
- Java版TFCの小型容器（4スロット・食品保存）を参考にしたBedrock初期実装。実機でのItemStack動的プロパティ保存、スタック移動、UI中のインベントリ変更、マルチプレイは最終確認待ち。


### 陶器の粘土量と食品容器の収納範囲を公式ガイドに合わせて整理
- 1.21.1公式Field Guideの粘土ナッピング説明では、粘土ナッピング開始に粘土5個が必要。小型壺・大型壺の成形コストを両方5個へ修正。
- 公式ガイドでは小型壺4枠、大型壺9枠。Bedrookの保存UIもその枠数を維持。
- 食品保存容器としての役割を明確にし、両容器の収納対象を食品アイテムに限定。保存対象外アイテムの動的状態が壺内で失われることも防止。
- 焼成温度・熱モデルは現在のBedrook初期値のまま。公式Field Guideの陶器焼成温度との最終同期は、開発環境整備後の最終調整で行う。


## 追加修正：乳・卵の産出条件が健康・空腹・渇きを判定するよう修正

- `canProduce` が受け取っていた `minimumHealth` / `maximumHunger` / `maximumThirst` を実際の判定に反映。以前は引数が存在していても条件比較に使われず、弱った個体でも産出可能になる不整合があった。
- `canLayEgg` にも同じ条件判定を接続。
- 乳の採取UIで健康40未満、空腹61以上、渇き61以上の場合に理由を表示し、採取を停止する。
- 乳の採取ランタイムから公式条件として健康40以上・空腹60以下・渇き60以下を明示的に渡す。
- これは畜産AIの新機能追加ではなく、既存の乳・卵産出条件の不具合修正。動物AIの機能拡張は引き続き停止。
- 追加テスト `tests/animal-product-condition-thresholds.test.mjs` で閾値境界と不適合条件を確認。
- Bedrock 26.60実機検証は未実施。


## 農業UI拡張（2026-11-29）
- 作物を操作したときの状態画面を追加。成長段階、進捗、品質、気温、水分、NPK、養分充足度を表示。
- 作物ごとの淡水・トレリス・高さ条件と、気温/水分の不適合理由を表示。
- 成熟作物・繰り返し収穫型作物は状態画面から収穫できる。
- 種まき前の空間/淡水/トレリス条件を共通関数で評価し、不適合時に種を消費しない。
- 追加した純粋関数の境界テストを実装。Bedrock 26.60実機UI確認は未実施。

- `tests/crop-profile-registration.test.mjs` を追加。29種すべてがBedrock作物ブロックの `tfc:crop_type` 状態に登録されていること、気温/水分/種/収穫物定義の欠落、種ID重複、特殊条件の宣言を監査する。


## 農業修正：Biome由来の土壌特性を耕作土へ接続（2026-11-29）
- 既存のBiome推定関数が用意されていた一方、実際のreadSoilでは呼び出されず、耕作土の肥沃度が既定値entisol、地域降水倍率が1.0のまま固定される経路を確認。
- 耕作土の初期読み込み時に、その座標のBiome IDから肥沃度クラスと地域降水倍率を推定するよう修正。
- ワールドに保存済みのfertilityClass / rainfallMultiplierはBiome推定値より優先し、プレイ中に土壌特性が勝手に再分類されないようにした。
- 取得失敗時はminecraft:plainsを安全なフォールバックとして使用。
- tests/agriculture-biome-runtime-wiring.test.mjsを追加し、Biome取得、保存値優先、推定関数の接続を静的監査。
- これにより肥沃度クラスが肥料効果へ、地域降水倍率が雨天時の土壌水分回復へ実際に反映される。
- Biome IDに基づく近似であり、TFC Javaの土壌マップ・長期降水量分布の完全再現ではない。
- Node.jsテストとBedrock 26.60実機動作は、この変更時点では未実行・未確認。


## 農業監査 #1・#2：作物アイテム登録と季節仕様（2026-11-29）
- 29種の作物プロファイルが参照する種・収穫物IDを、Behavior Packのitems/*.jsonと照合する自動テストを追加。
- 各参照アイテムのminecraft:iconがResource Pack item_texture.jsonに登録されているか監査するテストを追加。
- 小麦は専用小麦種ではなく既存の共通ID tfc:crop_seed を使う設計であり、minecraft:wheat_seedsから作るレシピを検査対象に含めた。
- TFC 1.21.1 Field Guideでは通常作物の成長条件は気温・水分・個別条件で示され、月限定の植え付け/成長ゲートは記載されていない。季節によって気温・降水が変化する仕様を確認。
- Java TFC 1.21.x Month.javaの月別温度係数（Jan -1, Feb -0.866, Mar -0.5, Apr 0, May 0.5, Jun 0.866, Jul 1, Aug 0.866, Sep 0.5, Oct 0, Nov -0.5, Dec -0.866）と現行96日温度曲線の月初値を照合。月ごとの温度曲線は一致する一方、既存getSeasonNameの季節境界が誤って3か月単位で区切れていたため修正。
- 96日を12か月×8日として扱い、冬=1〜2月/12月、春=3〜5月、夏=6〜8月、秋=9〜11月に修正。作物状態UIへ月・日・季節を表示。
- TFC仕様に合わせ、季節名だけで作物を植え付け不可にする独自ゲートは追加しない。季節変化後の気温・土壌水分と作物固有条件で成長を判定する。
- 追加テスト：tests/crop-item-registration.test.mjs、tests/climate-season-calendar.test.mjs。コード・静的テストを追加した段階であり、Node実行結果・Bedrock 26.60実機・GitHub Actions成功は未確認。


## 農業監査 #3・#4：Java作物仕様と土壌回復循環（2026-11-29）
- Java TFC 1.21.xのCrop enum 29作物のN/P/K方向をソースと照合。BedrookのnutrientEffectsはJavaの正負方向と一致することを確認する自動テストを追加。数値量はBedrock側の独自スケールで、JavaのCropBlockEntity内部値を直接再現したものではない。
- Java CropHelpersの成長ロジックを確認。2日ごとのカレンダー更新、気温/水分の開始・終了値、養分消費と土壌への戻し、栄養充足度に応じた収量、枯死/期限の仕組みを確認。Bedrookは現在、一定間隔の簡易成長・品質補正であり、Javaの累積成長/expiry/吸収量/収量計算と完全一致ではない。作物の正確な段階・成長速度の最終調整は別工程に残す。
- Javaの代表的な気候範囲を照合：小麦(-7〜22°C, 水分15〜85)、トウモロコシ(-7〜27°C, 最低水分50)、米(8〜31°C, 最低水分35)、インゲン(-2〜25°C, 水分25〜90)。Bedrookの該当値は一致することをテストに追加。
- 土壌回復をシミュレーションするテストを追加。穀物による養分消費、豆類による窒素固定方向、被覆作物によるNPK回復、堆肥によるN/K補給、肥沃度クラスによる補正と0〜100範囲の上限/下限を検証する設計。
- 既存コンポスターの問題：汎用tfc:vegetable/tfc:fruitだけでなく、実際の収穫物IDからも堆肥を作れる必要がある。野菜16種を4個+落ち葉16個、穀物6種を8個+落ち葉16個で処理するレシピを追加。既存の果物/汎用野菜レシピも維持。
- 既存の約10日固定時間式ジョブと堆肥アイテムの畑への施肥接続は維持。作物収穫→コンポスター→堆肥→耕作土の実用経路を拡張。
- Javaのコンポスターは緑/茶素材の段階投入、腐敗素材による堆肥腐敗、降水量による熟成速度補正、隣接コンポスターの遅延を実装。Bedrookは現状固定レシピ式のため、この差分をゲーム内ガイドとプレイヤー説明書に明記。今後の完全再現候補として残す。
- 追加テスト：tests/crop-java-reference-and-soil-cycle.test.mjs、tests/composter-crop-input-coverage.test.mjs。実行結果は未確認。GitHub Actionsも未確認。


## 農業・畜産・加工テスト整合とCI復旧（2026-11-29）
- 直近の失敗CI（run 46219397002）のNodeログを調査し、487件中479件成功・8件失敗の原因を分類。
- 作物ランタイムの静的テストが古い変数名・処理式（旧maize上段生成、旧pepper成長式、未使用のcrop_spread_usedリセット）を要求していたため、現行コードの実装契約に合わせて検査式を更新。
- コンポスターは実収穫物に対応する24レシピへ拡張済みだったため、旧2レシピ期待を24へ更新。加工レシピ全体も実登録65件へ検査期待値を同期。
- 家畜の産出・産卵テストに、minimumHealth / maximumHunger / maximumThirstの条件を満たさないケースをtrueとする古い期待値があったため、仕様どおりfalseを期待するよう修正。乳・卵産出の本体ロジックは変更していない。
- tests/composter.test.mjs、tests/crop-runtime-connection.test.mjs、tests/fauna-service.test.mjs、tests/processing-recipes.test.mjs を更新。
- GitHub Actions run 46221339456：JSON/Manifest検証成功、JavaScript構文検査成功、Node.jsテスト487件成功・失敗0件。
- この作業は既存実装と自動テストの不整合解消であり、Bedrock 26.60実機動作、ワールド生成、マルチプレイ、全TFC仕様再現の確認ではない。実機検証は最終工程に残す。


## コンポスター動的システム実装（2026-11-29）
- 固定レシピ24件によるコンポスター処理を廃止し、専用状態モデル `core/composter-service.mjs` に移行。
- Java TFC 1.21.xの `ComposterBlockEntity` / `BuiltinItemTags` を参照し、緑・茶素材のLOW/MEDIUM/HIGHを1/2/4単位として分類。茶素材優先、各容量16、骨・骨粉・骨ブロック・肉類の腐敗判定、腐敗堆肥量 `floor(min(green,brown)/4)` を実装。
- 熟成は標準240,000ゲームtick。降水量が150mm未満/350mm超でJava式の遅延倍率を適用し、隣接コンポスターごとに5%増加。
- Bedrockのコンポスター操作UI、手持ち素材1個の投入、堆肥/腐敗堆肥の回収、状態のWorld Dynamic Property保存を接続。
- ブロックに1200tick周期の `minecraft:tick` と独自 `tfc:composter_tick` を追加し、熟成状態を更新。
- `tfc:rotten_compost` アイテム、カタログ登録、日本語表示名を追加。
- テストを固定レシピ期待から状態モデル・素材分類検査へ移行。
- 制限：Bedrock側にJava TFCの地域降水量データがないため、現段階の平均降水量はBiome IDに基づく近似値。Java版の全アイテムタグ、BlockState段階表示、腐敗食品の全タグ判定、実機でのtick/再起動/マルチプレイ検証は未完了。
- 最新の自動検証はGitHub Actionsで実行中。成功結果を確認するまではCI合格と扱わない。


## 樽・発酵・食品保存の実装（2026-11-29）

- `core/barrel-service.mjs` を追加。樽の1スロット材料、液体ID/容量、封印状態、加工ジョブ、完成品をワールド保存可能な状態データとして管理。
- 樽容量は最大1,000mB。材料スタックは複数個保持でき、加工完了ごとに1個ずつ消費。未封印・加工開始前なら材料を取り出せる。残液も容器へ回収可能。
- 加工工程：
  - 対応食品＋塩水125mB → brined特性（3,000 tick / 3時間）
  - brined食品＋酢125mB → pickled特性（3,000 tick / 3時間）
  - 牛乳瓶＋酢1mB → 凝乳入り土器（12,000 tick / 12時間）
  - 凝乳入り土器 → チーズ（24,000 tick / 24時間）
  - pickled食品と酢125mBを入れて封印すると追加保存特性を付与。開封で解除。
- 樽の設置ブロック・設置用アイテム・クラフトレシピ・日本語名・食品アイテムを登録。樽の破壊時は投入品・完成品・残液をドロップ回収。
- 加工進捗は `world.getAbsoluteTime()` を基準にし、ワールド再起動後のtickカウンター初期化による長時間停止を避ける設計。
- ゲーム内フィールドガイドを15ページに拡張。プレイヤー完全ガイドに操作・工程・制限を追記。
- 自動検証：GitHub Actions run 46223166897 でJSON/Manifest検証、JavaScript構文検査、Node.jsテスト506件すべて成功（506/506）。
- 未完了・要実機検証：Bedrock 26.60でのブロック配置/破壊/Script API動作、マルチプレイ同期、再起動後の加工継続、樽の見た目（現状は陶器テクスチャ仮使用）、Java版の全レシピ・全流体・全食品Traits・温度条件。塩水入り土器は現段階で海水をブライン代替として使い、Java版の塩水＋酢による厳密なブライン混合は未実装。


## 樽の乳酢・乳製品および副次加工を拡張（2026-11-29）

- Java TFC 1.21.xの `BarrelRecipes.java` と生成済みレシピJSONを照合し、海水＋酢のブライン混合に加えて、牛乳＋酢の9:1乳酢混合を追加。
- 乳酢1mBを密封12時間で凝乳へ変換し、凝乳625mBを密封24時間でチーズ1個へ加工。チーズ加工後の残り凝乳は樽に保持。
- 液体容器の対応を牛乳瓶・乳酢入り土器・凝乳入り土器まで拡張。牛乳瓶の投入後は空きガラス瓶を返却。
- 樽の追加加工として、ジュート＋水200mB→ジュート繊維、サトウキビ＋水600mB→砂糖、パピルス＋水200mB→浸漬パピルス片を各6時間で追加。
- 新規アイテム2種、アイコン参照、日本語表示名、アイテムカタログを更新。登録アイテム数は125。
- プレイヤーガイドとゲーム内フィールドガイドに乳酢・凝乳・チーズおよびジュート/砂糖/パピルス工程を反映。
- 自動検証：GitHub Actions run 46224708393 で513/513テスト成功。JSON/Manifest検証とJavaScript構文検査も成功。
- 未完了：革なめし用の生皮サイズ別アイテム・石灰水・タンニン・タンニン材木タグ、膠・モルタル・石膏・ろうそく・染料除去・油抽出などの公式樽レシピ。実機での液体容器動作、マルチプレイ同期、再起動後の継続確認も未実施。


## 樽・食品保存工程の追加実装（2026-11-29）
- Java TFC 1.21.xの `BarrelRecipes.java` を直接照合し、公式レシピ群のうち現在のBedrook素材で成立する工程を追加。
- ジュート＋水200mB→ジュート繊維、サトウキビ＋水600mB→砂糖を密封6ゲーム時間で処理。
- オーク／シラカバ原木＋水1000mB→タンニン液1000mBを密封6ゲーム時間で抽出。タンニン入り土器を追加し、樽から液体回収可能に接続。
- ブライン塩漬け・酢漬けで付与された `brined` / `pickled` Traitsを食品Loreから読み取り、食品鮮度計算に反映。brinedは塩漬け係数、pickledは酢漬け係数で腐敗を遅らせる。
- 酢漬けの密封処理完了後も、残液がある場合は `preserved_in_vinegar` Traitを出力食品へ保持するよう修正。
- 樽のtick処理間隔を20tickから200tickへ変更し、毎秒の不要な監視負荷を低減。加工完了は次のtickまたは樽操作時に反映。
- ゲーム内フィールドガイドとプレイヤーマニュアルに操作・材料量・時間・未実装の皮処理工程を反映。
- 自動検証：GitHub Actions run 46224726770、513 tests passed / 0 failed。JSON/Manifest検証・JavaScript構文検査も成功。
- 未完了：Java版のTANNIN_LOGS全タグ、皮の浸漬・脱灰・準備・なめし、膠・パピルス・モルタル、染色/脱色、オイル抽出、実機・マルチプレイ検証。


## 樽システムのJava版仕様照合・修正（2026-11-29）
- Java版TFC 1.21.xの `BarrelRecipes.java` と生成済みレシピJSONを直接照合。
- Java版のゲーム内時間換算に合わせ、3/6/12/24時間の密封加工をそれぞれ3,600/7,200/14,400/28,800tickへ修正（1ゲーム時間=1,200tick）。
- 加工完了判定を終了tick到達時（`now >= endsAtTick`）に統一。従来は終了tickを1tick超えるまで完了しない境界バグがあった。
- 「酢漬け」と「酢中保存」を別レシピに分離。酢漬け完了だけでは `preserved_in_vinegar` を付与せず、pickled食品＋酢125mBを追加して3時間密封した場合にのみ付与。樽を開封すると同Traitを解除。
- チーズ・凝乳・ブライン・ジュート・砂糖・タンニン・パピルスの時間と、保存Traitの遷移を514件のNodeテストで検証。
- 参照元：Java版 `src/data/java/net/dries007/tfc/data/recipes/BarrelRecipes.java`、生成済み `brined.json`、`src/main/java/net/dries007/tfc/common/TFCTags.java`。
- GitHub Actions run 46225066361：JSON/Manifest検証、JavaScript構文検査、Nodeテスト **514/514 PASS**。
- 未実装：革なめし一式（サイズ別の生皮・浸漬・削り・準備済み皮・革）、膠、モルタル、ライム水、染色・脱色、漂白、オイル抽出、全公式液体/素材タグ。今回の更新でこれらを実装済みとは扱わない。
- 実機でのBedrock 26.60動作、ワールド再起動後の樽ジョブ継続、マルチプレイ同期、液体容器の全組合せは最終検証待ち。


## 樽システム検証・説明書整合（2026-11-29 追記）

- 樽の純粋ロジック、ワールド保存状態、ゲーム内操作イベントの接続を再確認。樽は材料・液体・封印・加工ジョブ・完成品を保存し、ゲーム内tickで加工完了を処理する。
- ブライン（海水＋酢 9:1）、乳酢（牛乳＋酢 9:1）、塩漬け、酢漬け、凝乳、チーズの各工程をテストで確認。
- 直近のGitHub Actions run **46225854025** はJSON/manifest検証、JavaScript構文検査、Node.jsテストの全ステップ成功。507テスト中507成功（0失敗）。
- ゲーム内フィールドガイドの樽ページを、実装済みの液体混合・食品保存・乳製品の実際の工程に合わせて修正。牛乳瓶を直接使う誤記と重複説明を除去。
- 公式Java版TFCの全樽レシピ再現は未完了。現状は食品保存・乳製品と一部素材加工に限定。革なめし、タンニン全種、酒類、油抽出、染色、モルタル等は引き続き監査・実装対象。
- 507/507は自動テスト結果であり、Bedrock 26.60実機でのUI、tick継続、ワールド再起動後の状態保持、マルチプレイ動作を保証しない。これらは最終実機検証で確認する。


## 堆肥素材タグ監査の追加修正（2026-11-29 追記）

- Java版TFC 1.21.xの生成済みアイテムタグを参照し、Bedrock側のコンポスター素材分類を追加監査。
- 茶素材の葉タグに、Pale Oak Leaves・Azalea Leaves・Flowering Azalea Leaves・Hanging Rootsを追加。低ランク茶素材として扱う。
- 腐敗要因の肉類に、Bedrook側の加工肉（焼き肉・干し肉・塩漬け肉・燻製肉）を追加。骨・骨粉・骨ブロックと同様に腐敗判定へ接続。
- 腐敗後のコンポスターは、緑・茶素材だけでなく有害素材も含めて追加投入を拒否する仕様をテストで確認。
- 最新のCI run **46226105256** ではJSON/manifest検証、JavaScript構文検査、Node.jsテストがすべて成功。
- まだBedrookに存在しないTFC植物アイテム群（数百種の低ランク緑素材、つる・地被植物等）は、対応アイテム自体の実装後にタグ接続する。Java版タグをそのまま列挙して未登録アイテムを投入可能と誤認させない。


## コンポスター実装監査・状態表示接続（2026-11-29 追記）

- Java版TFC 1.21.xの生成タグJSON（compost_greens / compost_browns / compost_poisons）を直接照合。Bedrookに登録済みのアイテムを対象に、葉ブロック、吊り根、保存肉を含む分類を補完。Java版タグに存在する全植物アイテムをBedrookへ追加したわけではない。
- 腐敗後のコンポスターが通常素材を受け付けてしまう判定漏れを修正。腐敗後は緑・茶・有害素材すべてを拒否し、状態を変更しない。
- 降水量補正と隣接コンポスター補正の整数丸めをJava実装の更新順に合わせた。
- ブロックに `tfc:stage`（0〜8）と `tfc:type`（normal / ready / rotten）状態を追加。投入量、熟成完了、腐敗、回収時にランタイムからブロック状態を同期する。
- 専用UI・ワールド保存・熟成tick・堆肥回収に加え、ブロック状態の登録と同期を自動テストで確認。
- 最新GitHub Actions run **46226302497**：JSON/manifest検証成功、JavaScript構文検査成功、Node.jsテスト **515/515成功**。
- 未確認：Bedrock 26.60実機での状態反映・見た目、長時間経過、チャンク再読み込み、マルチプレイ。段階別モデル／テクスチャもまだ最終品質ではない。


## コンポスター実動線・素材タグ監査（2026-11-29 追記）

- ゲーム内の設備操作イベントから専用コンポスター画面へ遷移していなかった接続漏れを修正。`station()`の先頭で`id === "composter"`を専用`composterStation()`へルーティングする。
- 公式TFC 1.21.xの生成済みアイテムタグ（compost_browns/greens low・medium・high、compost_poisons）を再確認。Bedrockに実在するアイテムIDだけを分類対象にし、未登録の`flower_cutting`、`red_bell_pepper`、`yellow_bell_pepper`、`humus`、`driftwood`、`pinecone`などの誤った受け入れを除外。
- 現在のBedrock対応素材：緑＝アルファルファ（低）、穀物類（中）、果物・野菜類（高）。茶＝葉・カノーラ（低）、木灰・ジュート（中）、紙・ジュート繊維（高）。骨類・肉類は腐敗原因。腐敗した高素材は2単位。
- ゲーム内フィールドガイドとプレイヤー説明書を実装内容に合わせて更新。未登録のJava版野草・植物タグと、Biome IDによる降水量近似は未完了事項として明記。
- GitHub Actions run **46226526312**：JSON/manifest検証、JavaScript構文検査、Node.jsテスト成功。**518/518テスト成功**。
- 自動テストはコード上の設備ルーティングと状態ロジックを検証する。Bedrock 26.60実機でのUI表示、時間経過、ブロック状態描画、再起動後の保存、マルチプレイは未検証。最終実機検証で確認する。


- 追加修正：コンポスター画面を開いた時点の状態保存に失敗した場合は操作を中止する。堆肥回収時にアイテム生成が失敗した場合は、保存状態だけでなくブロックの`stage/type`表示も元へ戻す。
- GitHub Actions run **46226597838** で再確認：**518/518テスト成功**。JSON/manifest、JS構文、Node.jsテストの各工程が成功。


- マルチプレイ時の競合対策：コンポスターUI表示中に他プレイヤーが素材投入・回収したり、ブロックを破壊したりする可能性があるため、フォーム応答後に対象ブロックの存在と種類を再確認し、最新の保存状態を読み直してから投入・回収するよう修正。
- GitHub Actions run **46226759699**：**518/518テスト成功**。BP/RPデータ検証、Behavior Packスクリプト全体の構文検査、Node.jsテストすべて成功。


## 追加監査：コンポスターの公式素材タグ・ランタイム接続（2026-11-29）

### 公式1.21.xタグとの照合
- Java版TFC 1.21.xの生成済みタグ compost_greens/{low,medium,high}.json、compost_browns/{low,medium,high}.json、compost_poisons.json を直接確認。
- Bedrookに存在する作物アイテムのうち、穀物（grain / maize / barley / oat / rye / rice）は緑・中、登録済みの野菜・果物は緑・高として分類。
- アルファルファは緑・低。カノーラと葉ブロックは茶・低、木灰とジュートは茶・中、紙とジュート繊維は茶・高。
- Java版タグに含まれる大量の野草・植物アイテムは、Bedrook側に対応アイテム定義がないものを無理に追加せず、未実装として残す。
- 骨・骨粉・骨ブロック・肉類は腐敗素材。腐敗した高ランク素材は4単位ではなく2単位。
- 堆肥の肥料値は公式データ compost.json と一致（窒素0.2、カリウム0.2）。Bedrook内部の0〜100スケールでは各20として扱う。骨粉はリン0.1＝10。

### ランタイム接続
- コンポスターの操作イベントを汎用の固定レシピ処理から専用 composterStation へルーティング。
- 専用tick処理が保存状態を読み、降水量・隣接台数に応じて熟成完了を判定し、ブロック状態（段階・通常/熟成完了/腐敗）を同期。
- UI表示後に対象ブロックが残っているか再確認してから投入・回収を実行する。
- 素材投入時はインベントリ消費とワールド状態保存を順に実施し、保存失敗時は素材を返却。回収失敗時は状態を復元する。
- ブロック定義は1200 tick間隔で専用tickイベントを実行。降水量は現状Biome IDからの近似値であり、Java版の実気候データ再現ではない。

### 検証
- tests/composter-service.test.mjs に登録済み穀物・野菜・果物の素材ランク境界を追加。
- tests/composter.test.mjs に専用UIルーティング、tick完了保存、ブロック状態同期、回収後リセットの静的接続監査を追加。
- GitHub Actions run 46226908001：JSON/manifest検証、JavaScript構文検査、Node.jsテストすべて成功。520件成功、失敗0件。
- この結果は自動検証であり、Bedrock 26.60実機での見た目、ワールド再起動、マルチプレイ、長時間tickの確認を代替しない。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x/src/generated/resources/data/tfc/tags/item
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/tfc/fertilizer/compost.json
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blockentities/ComposterBlockEntity.java


## コンポスター公式タグ再照合（2026-11-29 追記）

- Java版TFC 1.21.xの生成済みタグJSON（compost_greens/low,medium,high、compost_browns/low,medium,high、compost_poisons）を直接照合。
- 照合で見つかった移植漏れを修正：tfc:flower_cutting は公式の緑・低Tier（1単位）。Bedrookの判定を修正し、回帰テストとゲーム内ガイドにも反映。
- 公式タグ上の茶・高Tierには humus / driftwood / pinecone、茶・低Tierには複数の野草、緑・低Tierには大量の野草が含まれる。これらの多くはBedrookにアイテム自体がまだ登録されていないため、IDだけを先行追加せず「未登録素材」として残す。現時点ではBedrook登録済みアイテムの対応範囲に限定している。
- 公式の毒タグは骨・骨粉・骨ブロックと共通食料タグ c:foods/meat。Bedrook側では現登録の肉系アイテムIDを対応させている。今後、肉アイテム追加時はこの対応表も同時更新する。


- 追加確認：公式タグに含まれる `tfc:flower_cutting` はBedrookの現行アイテム定義・登録一覧に存在しないため、入力対象には追加しない方針へ修正。公式タグの存在とBedrook側で投入可能なアイテムの存在を混同しないようにし、テストと説明書も登録済み素材限定に戻した。


## 追加修正：樽の封印・中断・酢保存TraitをJava 1.21.xへ同期

### 公式仕様照合
- Java版公式 `BarrelRecipes.java` と 1.21.x レシピ仕様を再確認。
- 密封加工は封印中だけ進行し、途中で開封すると加工進捗が中断される仕様へ修正。
- 中断時は投入済み材料・液体を保持し、再封印後は加工時間を最初から計測する。
- `preserved_in_vinegar` は独立した3時間レシピではなく、pickled食品と酢125mB以上がある状態で封印した際の on-seal Trait として付与し、開封時に解除する。
- 旧来の誤った有限時間レシピを削除。
- ゲーム内説明書を上記仕様に同期。

### 変更ファイル
- `packs/behavior_pack/scripts/core/barrel-service.mjs`
- `tests/barrel-service.test.mjs`
- `docs/manual/PLAYER_MANUAL_JA.md`

### 検証状態
- 変更ファイルはGitHub mainへコミット済み。
- 新規回帰テスト：開封時の進捗中断、材料保持、再封印後のタイマー再開始、on-seal/on-unseal Trait。
- 既存の樽テストも更新。
- CIステータスは取得できていないため合格扱いにしない。
- Bedrock 26.60実機での樽UI・保存復元・マルチプレイ動作は未検証。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/recipes/BarrelRecipes.java
- https://github.com/TerraFirmaCraft/Documentation/blob/main/1.21.x/recipes.md


## 追加監査：公式樽レシピの不足範囲（2026-11-29）

Java版TFC 1.21.xの `BarrelRecipes.java` と `BuiltinItemTags.java` を照合した。

### 現在Bedrookに実装済みの主な樽工程
- ジュート繊維、砂糖、パピルス浸漬
- オーク/シラカバ原木からタンニン液
- 塩漬け、酢漬け、酢保存Trait
- 乳酢、凝乳、チーズ

### 公式に存在するがBedrook側に未実装の主な工程
- 生皮＋石灰水 → 浸漬皮（サイズ別）
- 削り皮＋水 → 下処理済み皮（サイズ別）
- 下処理済み皮＋タンニン液 → 革（サイズ別）
- 骨粉＋石灰水 → 膠
- 砂＋石灰水 → モルタル
- 石膏鉱石＋石灰水 → アラバスター
- 糸＋獣脂 → ろうそく
- アルコール発酵（大麦粉・果物・砂糖・米粉・ジャガイモ・小麦粉・トウモロコシ粉・ライ麦粉）
- 果物＋アルコール → 酢
- 染料液による染色、灰汁による脱色
- オリーブ油水/キャノーラ油水＋ジュートネットによる油抽出
- 泥化、塩水生成、硬化粘土の再加工などの即時レシピ

### 実装ブロッカー
- 現在のBedrookアイテム登録は皮素材・石灰/石灰水・膠・モルタル・石膏・獣脂・ろうそく・染料液・灰汁・油抽出用液体を網羅していない。
- そのため、これらを樽サービスだけに仮IDで追加すると、実在しない素材を参照する壊れたレシピになる。素材・液体・タグ・レシピの順で追加する。
- 公式 `TANNIN_LOGS` はオーク/シラカバだけではなく、チェスナット、ダグラスファー、ヒッコリー、メープル、セコイアも含む。Bedrookには対応する木材/原木セットが未登録のため、現在の2種対応を完全再現と扱わない。

### 今回の修正
- プレイヤー説明書の「酢で追加保存＝3時間」を誤記として訂正。公式は時間式レシピではなく、封印時/開封時のTrait modifier。
- 食品保存の3時間工程（brined/pickled）と、封印状態の間だけ有効な追加保存Traitを区別。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/recipes/BarrelRecipes.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/providers/BuiltinItemTags.java


## 追加監査：公式樽レシピの不足範囲（2026-11-29）

Java版TFC 1.21.xの `BarrelRecipes.java` と `BuiltinItemTags.java` を照合した。

### 現在Bedrookに実装済みの主な樽工程
- ジュート繊維、砂糖、パピルス浸漬
- オーク/シラカバ原木からタンニン液
- 塩漬け、酢漬け、酢保存Trait
- 乳酢、凝乳、チーズ

### 公式に存在するがBedrook側に未実装の主な工程
- 生皮＋石灰水 → 浸漬皮（サイズ別）
- 削り皮＋水 → 下処理済み皮（サイズ別）
- 下処理済み皮＋タンニン液 → 革（サイズ別）
- 骨粉＋石灰水 → 膠
- 砂＋石灰水 → モルタル
- 石膏鉱石＋石灰水 → アラバスター
- 糸＋獣脂 → ろうそく
- アルコール発酵（大麦粉・果物・砂糖・米粉・ジャガイモ・小麦粉・トウモロコシ粉・ライ麦粉）
- 果物＋アルコール → 酢
- 染料液による染色、灰汁による脱色
- オリーブ油水/キャノーラ油水＋ジュートネットによる油抽出
- 泥化、塩水生成、硬化粘土の再加工などの即時レシピ

### 実装ブロッカー
- 現在のBedrookアイテム登録は皮素材・石灰/石灰水・膠・モルタル・石膏・獣脂・ろうそく・染料液・灰汁・油抽出用液体を網羅していない。
- そのため、これらを樽サービスだけに仮IDで追加すると、実在しない素材を参照する壊れたレシピになる。素材・液体・タグ・レシピの順で追加する。
- 公式 `TANNIN_LOGS` はオーク/シラカバだけではなく、チェスナット、ダグラスファー、ヒッコリー、メープル、セコイアも含む。Bedrookには対応する木材/原木セットが未登録のため、現在の2種対応を完全再現と扱わない。

### 今回の修正
- プレイヤー説明書の「酢で追加保存＝3時間」を誤記として訂正。公式は時間式レシピではなく、封印時/開封時のTrait modifier。
- 食品保存の3時間工程（brined/pickled）と、封印状態の間だけ有効な追加保存Traitを区別。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/recipes/BarrelRecipes.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/providers/BuiltinItemTags.java


## 樽レシピカタログ構造監査（2026-11-29）

- `validateBarrelRecipeCatalog()` を樽サービスへ追加。
- レシピIDの形式・重複、入力液体ID/量、加工時間、封印必須、入力種別、出力種別と出力量を検査する。
- 現行の樽レシピ一覧が構造検査を通ること、および重複ID/不正液量を検出する回帰テストを追加。
- これはレシピ定義の構造検査であり、Bedrock実機での樽動作や素材IDの実在を保証するものではない。
- 今回はCI実行結果を取得できていない（GitHub combined statusにチェック結果なし）。
- 石灰水・革・膠・モルタル等は対応する素材/液体のBedrock定義が不足しているため、未実装のまま依存関係監査対象として維持。


## 皮加工素材の登録基盤（2026-11-29）

- Java版TFC 1.21.xの `HideItemType` を照合。段階は PREPARED / RAW / SCRAPED / SHEEPSKIN / SOAKED、サイズは SMALL / MEDIUM / LARGE。
- 公式の樽工程では各サイズについて、生皮＋石灰水（300/400/500mB）→浸漬皮、削り皮＋水（同量）→下処理済み皮、下処理済み皮＋タンニン液（同量）→革（1/2/3枚）、各6時間。
- Bedrookには小型/中型/大型の生皮・浸漬皮・削り皮・下処理済み皮、計12アイテムのBP定義を追加。アイテムカタログにも登録。
- アイコンは現行の既存肉アイコンを暫定再利用。専用テクスチャは後のアート工程で置き換える。
- 未接続：動物の皮ドロップ、ナイフでの削り操作、石灰/石灰水の生成と液体登録、樽レシピ3系列、革出力との統合。これらを完了扱いしない。
- 公式参照：https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/items/HideItemType.java および https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/recipes/BarrelRecipes.java


## 追加作業：公式Loot Table照合に基づく皮素材ドロップ

- TFC Java 1.21.xの生成済みLoot Tableを直接照合。
- deer：`tfc:medium_raw_hide` を1個。
- cow：`tfc:large_raw_hide` を1個。
- sheep：`tfc:small_sheepskin_hide` を1個。Bedrock側に不足していた小型羊皮アイテム定義・カタログ登録・日本語名を追加。
- `animal-hide-service.mjs` に監査済み種のみを登録し、`world.afterEvents.entityDie` からドロップを生成するランタイム接続を追加。
- 未監査種にはドロップを割り当てず、推測による誤実装を回避。

### 公式参照
- [deer loot table](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/loot_table/entities/deer.json)
- [cow loot table](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/loot_table/entities/cow.json)
- [sheep loot table](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/loot_table/entities/sheep.json)

### 未完了・注意
- 公式Loot Tableの `tfc:not_predated` 条件（捕食済み個体の皮ドロップ抑制）はまだBedrock側に再現していない。
- 現時点のドロップ監査はシカ・ウシ・ヒツジの3種のみ。残りの動物は種別ごとの公式Loot Table確認後に追加する。
- Bedrock 26.60実機でのイベント発火・ドロップ確認は未実施。CIの実行結果もこの変更については未確認。


## 追加監査：公式畜産ライフサイクル全種のランタイム結線

- 公式 official-animal-lifecycle.json の18種すべてを、共通アダプター OFFICIAL_LIVESTOCK_LIFECYCLE とランタイム ANIMAL_PROFILES へ照合する自動テストを追加。
- 成熟日数・最大使用回数の全種一致、繁殖対象種の妊娠日数、乳・羊毛の産出間隔、卵の産卵間隔・孵化日数が、公式アダプター経由で参照されていることを検査。
- 乳・羊毛・卵について、TFC公式のなつき度しきい値（15%相当）と各生産経路の接続も検査。
- 追加ファイル：tests/livestock-lifecycle-runtime-integrity.test.mjs

### 検証上の注意
- この追加は既存コードの参照整合性を強化する静的テストであり、畜産機能そのものを新たに完成させたものではない。
- GitHub Actionsの実行結果は別途確認が必要。Bedrock 26.60実機での繁殖・産出・孵化・セーブ復元は引き続き未確認。


## 追加修正：巣箱の非同期回収と孵化ランタイム監査

- 巣箱UIを開いている間に動物の産卵・孵化進行tickが発生すると、UI表示時点の古い卵リストで最新状態を上書きする可能性があったため、回収操作の確定後に巣箱データを再読込するよう修正。
- 再読込後の最新データから未受精卵だけを選択し、受精卵・新規産卵分を巻き込んで消さないようにした。
- 巣箱ブロックのonTick / onPlayerInteract接続、受精済みのニワトリ・アヒル・ウズラの孵化、産卵時の状態保存を検査するランタイム統合テストを追加。
- 追加ファイル：tests/nest-box-runtime-integration.test.mjs
- 修正ファイル：packs/behavior_pack/scripts/gameplay-runtime.js

### 未確認事項
- 今回の修正は非同期UIと状態保存の競合を防ぐもの。Bedrock実機でのUI操作、卵のドロップ、孵化Entityの生成・再起動後の復元はまだ未確認。


## 追加修正：繁殖時の給餌履歴を保持

- 繁殖開始処理が、妊娠する個体の `lastFedAt` / `lastFedDay` を繁殖時刻から逆算した値へ書き換えていたため、実際の給餌履歴を保持するよう修正。
- 繁殖相手側のランタイム処理でも給餌時刻を上書きしないよう修正。繁殖時刻・繁殖使用回数は従来どおり更新。
- 回帰テストを追加し、繁殖成立後も両親の給餌記録を誤って更新しない契約を検査。
- これは状態データの正確性修正。繁殖AI・妊娠・出産のBedrock実機動作は未確認。


## 追加：機能スキャフォールド自動生成

- `npm run scaffold:feature -- --name <lower-kebab-case>` でServiceと単体テストの雛形を生成するCLIを追加。
- 既存ファイルの上書きを拒否し、機能名を小文字ケバブケースに制限。生成先ルートを `--root` で指定可能。
- CLIの正常生成・不正名拒否・上書き拒否を検査するテストを追加。
- 生成後のTFC仕様実装、Runtime接続、API検査は別工程。雛形生成だけで機能完成とは扱わない。


## 農業修正：土壌水分更新をゲーム内経過時間へ統一（2026-11-29）
- 耕作土のカスタムブロック onTick ごとに固定1分を経過させていた更新処理を修正。ブロック更新コールバックの発生頻度に水分変化が依存しないよう、ワールドの絶対ゲームtick（day × 24,000 + timeOfDay）を保存。
- 24,000ゲームtickを24ゲーム時間として換算し、前回更新からの経過時間に応じて降雨・蒸発・隣接水源の補水を比例計算する。
- ワールド再読込後も日付・時刻を基準に差分を計算できるよう、system.currentTickではなくワールド時刻を使用。初回更新・時刻巻き戻りでは過剰な水分変化を起こさない。
- 追加テスト：初回更新、経過時間換算、時計巻き戻り、土壌状態への更新時刻保存、ランタイム接続。
- 降雨量0.8mm/ゲーム内時間・水源補水0.5/ゲーム内時間は既存モデルの値を時間比例化したBedrook側の近似値であり、TFC Javaの地域気候シミュレーションと完全一致を意味しない。
- Node.jsテスト・GitHub Actions・Bedrock 26.60実機検証は未実行/未確認。

- 追加監査で、作物の成長進捗・土壌水分消費・NPK変化もブロック onTick の呼び出し回数に依存していたことを確認。作物ごとに最終更新ゲームtickを保存し、経過ゲーム時間に比例して成長ポイント・水分消費・養分変化を計算するよう修正。
- 植え付け時・収穫後に作物時計を初期化し、気温/水分/淡水/支柱などの条件不適合期間を後から成長時間として取り戻さないよう、成長判定前に時計を進める。
- 追加の静的統合テストで時間比例計算と植え付け/収穫時の時計初期化を監査。ゲーム内の成長速度・複数段階の時間経過時の追いつき挙動は実機最終調整で確認する。


## 農業修正：蓄積した作物成長段階の一括反映（2026-11-29）
- 長期間チャンクが更新されなかった場合、経過時間に応じた成長ポイントが100を複数回超えても、従来関数が段階進行をbooleanでしか返さず、1回のonTickで1段階しか反映できなかった。
- `advanceCropGrowthProgress` が進行段階数と余りを返すよう変更。ランタイムは成長段階を最大3で上限処理し、複数段階を一度に反映する。
- 2ブロック作物は成長が段階2を飛び越えた場合も上部ブロックを生成。成熟した拡散型作物の果実生成も最終段階で実行。
- 既存の農業統合テストに残っていた旧固定tick計算の期待値を、前回導入した経過時間計算へ更新。
- 単体テストに複数段階の繰り越しと余り計算、統合テストに成熟上限・2ブロック作物の上部生成・果実生成の接続検査を追加。
- Node.jsテスト・CI・Bedrock 26.60実機検証は未実行。成長量の長期バランスは最終調整対象。


## 農業修正：非同期収穫の状態再検証（2026-11-29）
- 収穫UIを開いている間に作物が成長段階を失った/別の作物へ置き換わった場合、古いUI表示に基づく誤収穫を防ぐため、UI確定後にブロック種別・作物ID・現在の成熟段階を再検証する。
- 通常作物は成熟段階3、摘み取り型作物は段階2以上、拡散型作物は直接収穫不可という判定を `canHarvestCrop` に集約し、UI表示時と確定時で同じルールを使用。
- 同時に複数の収穫UIが開かれても、先に確定した収穫で段階が戻った後は、後続UIが古い成熟状態のまま二重収穫できない。
- 単体テストとランタイム統合テストを追加。Node.jsテストは未実行、CI未確認、Bedrock 26.60実機未確認。


## 農業修正：収穫量の生涯養分充足度モデル（2026-11-29）
- Java版TFC 1.21.x `CropHelpers` の公式定数 `YIELD_MIN=0.2` / `YIELD_LIMIT=1.0` を確認し、Bedrookの収穫量補正下限を従来40%から20%へ修正。
- 収穫品質を「一番悪かったtickの養分値」で固定する方式から、成長量で重み付けした養分充足度の累積平均へ変更。作物ごとに `crop_yield_weight` を保存し、植え付け・収穫後に初期化。
- Java版は実際のN/P/K吸収量・土壌残量・成長量から nutrientSatisfaction を算出する。Bedrookの現行NPKモデルはまだ近似であり、今回の変更は累積平均と20〜100%の公式レンジを反映したもの。NPK吸収アルゴリズム自体の完全一致ではない。
- 単体テストとランタイム統合テストを追加。テスト未実行、CI未確認、Bedrock 26.60実機未確認。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/util/loot/CropYieldProvider.java


## 農業修正：作物の健康帯・寿命（expiry）管理（2026-11-29）

### 公式仕様との照合
- Java版TFC 1.21.xの `CropHelpers.growthTickStep` を再確認。公式は「現在成長できる気候（growing）」と「まだ生存できる気候（healthy）」を別判定し、成長できない期間は成長進捗ではなくexpiryへ割り当てる。
- 成熟後も作物は更新対象であり、成長上限到達後の余剰成長量はexpiryへ進む。expiry上限到達、またはhealthy条件を外れた場合は枯死する。
- 公式の `EXPIRY_LIMIT=2`、`GROWTH_FACTOR=1/(24×CALENDAR_TICKS_IN_DAY)` を確認。

### Bedrook今回の実装
- `evaluateCropGrowth` に `growing/suitable` と `healthy` を分離して追加。healthy側の温度・水分許容帯は、公式ClimateRangeのwiggleをまだ移植していないため、現在は温度±max(2°C,範囲幅10%)・水分±max(5,範囲幅10%)の近似。
- `advanceCropLifecycle` を追加。成長停止中および成熟後にexpiryを進め、healthy帯を外れた場合は即時枯死状態へ遷移。
- ランタイムは成熟済み作物にもexpiry更新を適用。枯死状態は `crop_expired` として保存し、収穫UIを拒否。植え付け・通常収穫・摘み取り後にexpiryを初期化。
- expiryの時間換算は1単位=約24ゲーム内日、上限2=約48ゲーム内日とするBedrook近似。公式Javaはカレンダーtick差分、成長modifier、ランダム係数、実際の養分吸収量から算出するため、現状は完全一致ではない。

### 未完了
- 枯死作物専用ブロック（公式のdead crop、成熟/未成熟表示）とドロップ処理は未実装。現状は作物ブロックを残したまま内部状態を枯死にし、操作時に枯死メッセージを表示する。見た目が枯れないため、表示面は明確な未完了。
- 公式ClimateRangeのwiggle判定、天候/季節変動の区間サンプリング、養分吸収量ベースのexpiry連動は未移植。
- Node.jsテストは追加したが未実行。CI未確認、Bedrock 26.60実機未確認。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/crop/CropBlock.java


## 農業修正：NPK吸収・土壌供給サイクル（2026-11-29）

### Java版TFC 1.21.x照合
- `CropHelpers.growthTickStep` の定数・処理順を確認。
- 公式は作物が存在する限り成長/健康状態とは独立して養分を消費し、作物ごとのN/P/K要求量と土壌残量で吸収量を制限する。
- 成長量に応じて土壌へ養分を戻し、土壌グレード補正はVery Rich=1.2、Rich=1.1、Normal=1.0、Poor=0.9、Very Poor=0.8。
- 公式の養分消費定数は `1/(12 * CALENDAR_TICKS_IN_DAY)`。Bedrookはゲーム時間との換算が異なるため、288ゲーム内時間で作物の要求予算を消費する近似を採用。

### 実装
- `advanceCropNutrientCycle` を追加。NPKごとに土壌残量を上限として吸収し、作物個体ごとの累積吸収量を返す。
- 吸収は成長停止中・成熟後も作物が存在する限り進行。土壌供給は実際の成長量と吸収充足度に応じて適用。
- 肥沃度補正は既存の土壌グレード倍率を使用。
- ランタイムは作物ごとの `crop_absorbed_nutrients` を保存し、植え付け/収穫時に初期化。
- 収穫品質の期間平均に、現在の土壌残量比ではなく、その更新期間の実際のNPK吸収充足度を渡す。
- 作物確認UIに株ごとの累積N/P/K吸収量を表示。

### 近似・未完了
- 公式はカレンダーtick区間を2日ごとに処理し、区間の始点/終点気候、乱数0.9〜1.1、cropGrowthModifier/cropExpiryModifier、growthLimitを用いて成長・expiryを配分する。Bedrookの288ゲーム内時間換算と時間単位更新はまだ近似。
- 公式の土壌グレードはFarmland block tagsで決定。Bedrookは現状バイオーム推定クラスを使っているため、地形/土壌ブロックの公式分類との完全一致は未達。
- Crop profileのNPK需要/供給値はBedrook側のデータセットを維持。Java版全作物の各値との完全な照合は別途必要。
- Node.jsテスト未実行、CI未確認、Bedrock 26.60実機未検証。

### 変更ファイル
- `packs/behavior_pack/scripts/core/agriculture-service.mjs`
- `packs/behavior_pack/scripts/gameplay-runtime.js`
- `tests/agriculture-service.test.mjs`
- `tests/agriculture-runtime-integration.test.mjs`


### NPKサイクル追加監査（同日）
- 追加監査で、NPK要求量がゼロのアルファルファ等が土壌供給できない条件分岐を発見。要求量ゼロの場合の充足度を1.0とし、供給型作物が成長量に応じてNPKを戻せるよう修正。
- 長時間チャンク非読み込み後に複数成長段階を一度に進めた場合、養分供給・品質の重みが最大1段階分で打ち切られる問題を修正。成長可能な残り段階数までgrowthDeltaを積算。
- 収穫時の個体吸収量リセットは通常収穫・摘み取り型収穫の両方に実装済みであることをランタイム再取得で確認。
- 追加テスト：要求量ゼロの供給型作物、複数段階成長の養分返還。
- テスト実行・CI・Bedrock実機検証は引き続き未実施。


### Java版TFCの養分供給式との追加照合
- `IFarmland.produceNutrients` の実装を確認。土壌供給作物は `(0.3 + 0.7 × 他養分の充足率) × |crop nutrient coefficient| × growthDelta` を土壌へ戻す。
- Bedrookの供給式をこの基礎30%＋充足率連動70%へ修正。養分要求量ゼロの被覆作物も基礎供給は行う一方、収穫品質用の養分充足率は0のまま（公式CropHelpersと同じ扱い）。
- 追加テストでN/P/Kそれぞれの基礎供給値を確認するケースを追加。
- なお、公式のyield satisfactionは `totalGrowthDelta / growthDelta × nutrientsAvailable / nutrientsRequired` であり、Bedrookの現在の簡略充足率とはまだ差がある。次の農業監査でここを合わせる。


### 収穫品質計算の公式式への接近
- Java版 `CropHelpers.growthTickStep` は、土壌から実際に消費した量そのものではなく、更新時点の `nutrientsAvailable` / `nutrientsRequired` と `totalGrowthDelta / growthDelta` を使って収穫品質を評価する。
- Bedrookに `calculateCropNutrientSatisfaction` を追加し、利用可能養分/必要養分比を品質の入力に使用。成長量ゼロ時は1、必要養分ゼロ時は0とする公式分岐を反映。
- 現在のBedrookはTFCの `totalGrowthDelta` に含まれる乱数・成長modifier・養分消費ボーナスをまだ完全再現していないため、比率のgrowth補正は実際のgrowthDeltaを使用する近似。
- 単体テストとランタイム統合テストを追加/更新。未実行。


## 農業修正：収穫品質の総成長量・養分吸収ボーナス（2026-11-29）
- Java版TFC 1.21.x `CropHelpers.growthTickStep` を再照合。総成長量は基礎成長量に加え、実際の養分吸収量/作物の正の養分要求総量×0.5を加算し、実成長量との比率を収穫品質へ反映する。
- Bedrookに `calculateCropTotalGrowthDelta` を追加。ランタイムは現在の成長モデルから得た基礎成長量と、実際のNPK吸収量・作物の正の養分要求総量を使い、総成長量を計算して収穫品質式へ渡す。
- TFCの乱数0.9〜1.1、カレンダーtick、成長/expiry modifier、気候区間サンプリングはまだBedrook側で完全再現していない。基礎成長量はBedrook現行モデル由来の近似。
- 単体テストとランタイム統合テストを追加。テスト・CI・Bedrock 26.60実機検証は未実行。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java


## CI修正メモ（2026-11-29）
- 直近のGitHub Actions `TFC-Bedrook CI and Build` が失敗。原因は新規畜産ランタイム整合性テストの正規表現リテラル構文エラー（`tests/livestock-lifecycle-runtime-integrity.test.mjs`）で、アプリ本体の検査に到達する前に構文検査で停止していた。
- milk/wool判定の正規表現を有効な条件式へ修正。次のpushでCIを再実行して結果を確認する。


## 地質システム：TFC 1.21.x岩石層グラフと鉱脈カタログ（2026-11-29）

### 岩石層
- 公式1.21.x Overworld presetの層グラフを TFC_ROCK_LAYER_SETTINGS として移植。land / ocean_floor / volcanic / uplift のroot pool、岩石カテゴリ間の遷移、bottom poolを保持する。
- sampleTfcRockStrata はroot poolの重みを配列の重複で保持し、指定乱数から深度順の岩石系列を生成する。
- 従来の岩石間対応表はField Guideの説明を確認するために残す。実際の公式world presetの層遷移を表すのはgraph sampler側。
- 層の深さ幅・Bedrock地形との接続はまだ未実装。現状の depthBand は層順序を示すindexであり、ブロック座標や実際の厚さを意味しない。

### 鉱脈カタログ
- 旧版v3.2.26の41種類カタログは廃止し、公式TFC 1.21.x configured_feature/veinの52種類へ更新。Disc / Cluster / Pipe / Kaolin Disc、rarity、density、Java側minY/maxY、size、host rock、placement group、indicatorを保持。
- JSONデータベースとScript runtime catalogueの52件全てについてID・生成パラメータ・母岩・placement groupの一致を自動監査。
- evaluateOreVeinPlacement と getEligibleOreVeinProfiles を追加。Java側sourceY範囲、母岩、Biome Tagの条件だけを評価し、該当鉱脈候補を返す。
- rarity / densityはTFC独自の抽選・配置アルゴリズムに渡す値であり、Bedrockの生成確率へ直接変換していない。Java Y座標をBedrock Y座標として直接使用していない。
- 52件のID一意性、鉱脈タイプ、host rock、深度境界、placement group、Kaolin条件をテストに追加。

### 未完了
- 21岩石種の実ブロック（raw / hardened / gravel / cobble等）と岩石層へのブロック配置は未接続。
- 52鉱脈のBedrock Feature / Feature Rule接続、母岩ブロック置換、鉱石ブロック・露頭indicatorの配置、チャンク生成イベントとの統合は未実装。形状確率と有限範囲内の候補座標列挙は純粋関数として実装済み。
- Java座標とBedrock標高/地下深度の変換モデルは未決定。実際のTFC地形生成と整合するheight mappingが必要。
- GitHub Actionsは複数回キャンセルされており、今回の鉱脈カタログを含む最終CI成功は未確認。Bedrock 26.60実機検証も未実施。

### 公式参照
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x/src/main/resources/data/tfc/worldgen/configured_feature/vein
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/resources/data/tfc/worldgen/world_preset/overworld.json
- https://terrafirmacraft.github.io/Field-Guide/20/en_us/the_world/geology.html


### 鉱脈形状サンプラー（追加実装）
- 公式TFC 1.21.xのDisc / Cluster / Pipe / Kaolin Discの配置式を照合し、メタボール場・垂直減衰・Pipeの傾斜/偏りを純粋関数として実装。
- 乱数関数を注入可能にし、決定的なシード付き乱数へ後から接続できる形にした。乱数の具体的な生成器とJava版Xoroshiroシード処理は未接続のため、現段階では形状式の移植であり、Java版と同一配置結果ではない。
- 公式JSONからDiscのheight/project/project_offset、Pipeのheight/radius/skew/slant/sign、Sulfurのnear_lava、Kaolinのindicator metadataを追加。
- テストは形状別の配置確率、垂直範囲、密度、Pipe境界、Kaolinの例外処理を対象とする。
- 実ブロックの母岩置換、チャンク跨ぎの近傍鉱脈共有、Feature Rule接続、露頭配置は未実装。


### TFC 1.21.xデータ同期監査（追加）
- 公式1.21.xの鉱脈定義52件とScript runtime catalogue 52件を比較。ID・形状・rarity・density・minY/maxY・size・host rock・placement groupの差分は0件。
- 旧v3.2.26由来の41件テストが残っていたため、1.21.xの52件に更新。鉱脈配置グループの条件判定も旧Biome Tag前提からplacement group基準へ修正。
- Java版の鉱脈配置結果と同一であること、Bedrock実際の生成ができることはまだ保証しない。

### 鉱脈形状の候補座標列挙
- `enumerateOreVeinCandidates` を追加。Disc / Cluster / Pipe / Kaolin Discの形状サンプラーを指定した有限範囲で走査し、配置chanceが0より大きい座標だけを返す。
- 境界の整数検証、min/max逆転検証、範囲外アクセス防止、同一入力での決定性をテスト。
- これは候補座標とchanceの計算まで。ワールドSeed RNG、母岩の置換タグ、実際のブロック配置、チャンク生成イベントへの接続は別工程。


### 鉱脈調査具（Prospector's Pick相当）の調査範囲・判定更新
- 公式Field GuideとPropickItem.javaを参照し、調査範囲を中心ブロックから各軸±12（25×25×25）へ変更。
- サンプル量の分類を公式しきい値へ修正：1～9 Traces、10～19 Small、20～39 Medium、40～79 Large、80以上 Very Large。
- 以前の「個数×12」換算は誤りとして撤去。未実装の金属鉱脈ブロックや代表ブロック統合、Tierごとのfalse-negative（0.3～0）と座標seed決定性は未接続。
- Bedrock実行時の15,625ブロック参照負荷は実機測定が必要。現在はプレイヤーが手動で調査具を使った時だけ走査し、定期tickには接続しない。


## 岩石ブロック群（2026-11-29）
- 21岩石種すべてのraw block定義を追加。identifier、terrain atlas key、日本語表示名を登録。
- 21種のブロック登録と表示名/atlas参照を確認するテストを追加。
- テクスチャは汎用画像への仮接続。hardened/gravel/cobble/加工ブロック、地形生成、採掘・ドロップ、鉱脈置換は未接続。


## 鉱脈出力ブロック登録（2026-11-29）
- 公式TFC 1.21.x鉱脈52件の replacementGroups を走査し、置換先のユニークな出力ID 327件を抽出。
- 327件すべてにBedrock block JSON定義を追加し、日本語表示名キーを登録。母岩置換先のidentifierがBP内で未定義のまま残る問題を解消するための登録基盤を作成。
- 現段階のブロック表示テクスチャは共通の既存陶器atlas画像を仮参照している。鉱石ごとの専用テクスチャではなく、完成アセットではない。
- 採掘loot table、鉱石ドロップ、採掘道具tier、露頭表示、実ワールドへのFeature/Feature Rule配置は未実装。ブロック定義の存在を鉱脈生成完成とは扱わない。
- geology-rock-blocks.test.mjs に327出力IDすべてのJSON定義・identifier・atlas key・日本語表示名の一括監査を追加。


## 地質調査具とTFC鉱脈ブロックの接続（2026-11-29）
- geology-service.mjs に getProspectingOreBlockMap() を追加。公式1.21.x鉱脈データの replacementGroups から、鉱石・鉱床ブロックIDを鉱物キーへ集約する。poor/normal/rich 品位は同一鉱物へまとめ、岩脈・砂利・母岩は除外。
- gameplay-runtime.js の地質調査具は、従来のバニラ鉱石に加えてTFCの鉱石/鉱床ブロックも走査し、日本語の鉱物名で集計する。
- これは既に配置されたブロックの周辺スキャンであり、未生成鉱脈を予測したり、Java TFCのprospecting算法を完全再現したりする機能ではない。
- GitHub Actions run 46245668998: Node.js 22 / 24 の両方でJSON・manifest・script・API baseline・reference audit・607+ tests・Bedrock pack build・reference graph build が成功。


## 鉱脈置換ブロック決定ロジック（2026-11-29）
- geology-service.mjs に resolveOreVeinBlockPlacement() を追加。地層プロファイルから母岩を決め、公式鉱脈のY/母岩/配置グループ条件と形状サンプルを評価し、配置確率ロール後に replacementGroups の重み付き出力ブロックを選ぶ。
- 乱数関数を注入可能にし、CIで再現可能なテストを追加。母岩・地質条件が不適合、形状外、配置ロール失敗の場合は配置せず理由を返す。
- 現段階は純粋関数による「1ブロックの配置候補決定」。ワールドチャンク走査、チャンクシード由来の決定論的乱数、Bedrock Feature/Feature Rule登録、実際のブロック書き込みは未接続。ゲーム内鉱脈生成完了とは扱わない。


## 気候モデルのTFC 1.21.x式移植（2026-11-29）
- 月温度係数、Z緯度・半球、TFC SolarCalculatorの日照時間、日変動温度、標高/地下温度減衰、季節降水量、瞬間地下水量を純粋関数で追加。
- 公式Java式に対する境界・半球・昼夜・地下深度・降水・地下水のテストを追加。
- Java Xoroshiro RNGと地域のRegionGenerator/ChunkDataノイズを含む完全一致は未完了。Bedrock向けの乱数と地域平均値の供給が必要。


## 気温計算のゲームプレイ接続（2026-11-29）
- 作物/動物などが参照するruntime気温をTFC式へ接続。位置Y/Z、96日暦、Bedrock時刻、日別の決定的乱数を渡す。
- 日別乱数はBedrock用ハッシュでありJava Xoroshiroとは一致しない。年間平均気温もBiome family暫定値のまま。


## TFC鉱石分類・採掘ドロップの公式対応表（2026-11-29）
- TFC 1.21.x Ore.java / TFCItems.java に基づく32鉱石の分類データを追加。graded 12、normal 4、normal_with_powder 4、gem 9、item_only 3。
- 品位別鉱石アイテムID（poor/normal/rich）、通常鉱石ID、宝石アイテムID、粉末アイテム登録パス、金属系統を解決する ore-processing-service.mjs を追加。
- 金属対応は公式 Ore.metal() の分岐を反映（例：hematite/magnetite/limonite→cast_iron、malachite/tetrahedrite/native_copper→copper）。
- これはデータ分類・ID解決層。実際のブロック採掘ドロップ、ツール適性、粉砕・選鉱・加熱レシピのゲーム内接続は未完了。


## 地域気候フィールド基盤（2026-11-29）
- TFC 1.21.x RegionGeneratorの大域温度・降水三角波、沿岸補正、海洋影響、降水季節変動幅の計算を移植。
- 地域ノイズはOpenSimplex2SではなくBedrock向けvalue-noise FBm近似。Region distance入力も未接続のため、Javaと同一気候分布ではない。


## TFC鉱石アイテムと採掘ドロップ接続（2026-11-29）
- 公式1.21.x Ore/TFCItemsデータから32鉱石分類を基準に、品位別鉱石、通常鉱石、宝石、粉末、小さな鉱石片の計103アイテムIDを登録。日本語表示名を追加。
- ore-drop-service.mjs は公式鉱脈replacement出力を鉱石アイテムIDへ変換。poor/normal/richの区別、宝石鉱石の未加工鉱石アイテム、鉱床ブロックの自己ドロップ、bituminous coal/lignite/haliteの特殊ドロップを扱う。
- gameplay-runtime.js の playerBreakBlock から採掘ドロップを生成。haliteは塩粉1～3個。
- アイコンは既存の石テクスチャを暫定使用。専用鉱石・粉末・宝石アイコン、道具適性/幸運/シルクタッチ、採掘速度、耐久消費は未実装。ゲーム内での採掘動作は未検証。


## TFC鉱石の加熱・溶融量プロファイル（2026-11-29）
- 公式TFC 1.21.x HeatRecipes.java の addOres() に基づき、12種の金属系鉱石について加熱時の溶融金属量を実装。
- 小型鉱石ブロック=10mB、貧鉱=15mB、普通鉱=25mB、富鉱=35mB。温度は対応金属の公式 metals.json meltTemperatureC を参照。
- getOreHeatingProfile() と getOreHeatingProfiles() を追加。合計48通りの鉱石×入力形態を検証するテストを追加。
- 現段階はレシピ計算データのみ。Bedrockのるつぼ/液体容量/鋳型/金属流体へのランタイム接続は未実装。JavaのFluidStackとBedrock側の表現差も残る。
- 公式参照: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/data/java/net/dries007/tfc/data/recipes/HeatRecipes.java


### 鉱石加熱温度の公式レシピ同期（2026-11-29）
- TFC 1.21.x生成済み heating/ore レシピ48件（12金属鉱石×小鉱石片/poor/normal/rich）を照合。
- 出力量は小鉱石片10 mB、poor 15 mB、normal 25 mB、rich 35 mB。鉱石別加熱温度を鉱石データへ明示し、旧 metals.json の温度値に暗黙依存しない構造へ変更。
- 鉱石ごとの加熱温度：native_copper 1080°C、native_gold 1060°C、hematite/magnetite/limonite 1535°C、native_silver 961°C、cassiterite 230°C、bismuthinite 270°C、garnierite 1453°C、malachite/tetrahedrite 1080°C、sphalerite 420°C。
- 現状は加熱レシピデータと純粋な結果解決まで。Bedrock内のるつぼブロックUI・溶融流体の保管/合金化/鋳型への注入は未接続。


## るつぼ・溶融金属のトランザクション基盤（2026-11-29）

### 実装
- `crucible-service.mjs` を追加。るつぼ容量、金属別溶融温度、比熱容量を使った投入時の温度更新、合金比率判定、鋳型容量チェック、部分注入、残液保持を純粋関数として実装。
- 複数金属の混合は登録済み合金レシピの全成分比率に一致した場合だけ合金として確定。複数金属の未確定混合物は注入不可。
- 注入はmB量を指定し、各金属成分を同じ比率で分割。残液の成分比・合金ID・温度を保持し、空になった場合は温度と合金状態を初期化。
- 入力は不変更新。温度不足、未知金属、るつぼ容量超過、合金不成立、鋳型容量超過、残量不足は元状態を変更せず拒否。
- `tests/crucible-service.test.mjs` に空状態、温度加重平均、容量境界、合金判定、部分注入、残液保存、失敗時の原子性を検査する8ケースを追加。

### 現在の境界
- これはゲーム内UIやワールド保存へ未接続の純粋関数層。るつぼブロックの設置・操作、溶融流体アイテム、鋳型の実Entity/Block接続、再参加後の状態復元は未実装。
- 比熱容量を使う温度平均はBedrook側のmBベース近似。TFC JavaのFluidStack/Forge fluid capabilityの内部表現と同一ではない。
- 追加テストはCI実行待ち。Bedrock 26.60実機検証は未実施。


## 鋳型への注入・冷却・完成品取り出し基盤（2026-11-29）

### 実装
- `mold-casting-service.mjs` を追加。焼成済み鋳型の空/充填/冷却済み状態、容量制限、溶融金属成分、合金ID、温度を保持する純粋関数を実装。
- るつぼから受け取る注入ペイロードの合計量と成分量が一致することを検証し、混合金属は確定済み合金IDがある場合のみ受理。
- 鋳型が空でない場合の再注入、容量超過、成分量不整合、未確定合金の注入を拒否。
- 冷却は出力金属の登録済み `solidificationTemperatureC` を優先し、未登録時は `meltTemperatureC` を暫定境界として使用。これはBedrock側の簡易モデルで、TFC Javaの凝固曲線の完全移植ではない。
- 冷却完了後のみ鋳造品を取り出せる。取り出し後は鋳型が空に戻り、再利用可能。
- `tests/mold-casting-service.test.mjs` に8ケースを追加（容量、占有、成分整合性、合金確定、冷却、未知金属、抽出、入力不変性）。

### 未接続・制限
- 今回は鋳型状態機械と検証テストの追加。既存の `crucibleStation` UIは旧式の即時鋳造/投入金属保存方式のままであり、新サービスとのゲーム内接続は次工程。
- 実際の鋳型アイテムへの動的プロパティ保存、ワールド再参加後の復元、完成品の登録ID照合、冷却tick処理は未接続。
- GitHub Actionsの実行結果とBedrock 26.60実機検証は未確認。


### るつぼ温度計算の監査修正（2026-11-29）
- 混合金属投入時、既存溶湯の比熱を新規投入金属の比熱で代用していた計算誤りを修正。
- 既存成分ごとに金属データベースの比熱を参照し、既存溶湯全体と投入金属の熱容量を合算して温度を算出する方式へ変更。
- 既存成分の金属ID・比熱が不明または不正な場合は投入を拒否し、NaN温度や不正状態の保存を防止。


## るつぼ・鋳型の保存/復元Codec（2026-11-29）

### 実装
- `metal-vessel-state-codec.mjs` を追加。るつぼと鋳型の状態を `schemaVersion=1` 付きJSONへ正規化し、復元時にスキーマ・容量・温度・成分量・合金IDを検証。
- るつぼは容量、温度、金属別mB、確定合金IDを保存。鋳型は空/充填/冷却済み、成分、温度、容量を保存。
- JSON破損、未知スキーマ、異常な数値、成分合計不一致、合金IDのない混合金属、上限8KiB超の保存文字列を拒否。
- `tests/metal-vessel-state-codec.test.mjs` に6ケースを追加。るつぼ合金状態、空/熱い/冷却済み鋳型の往復、破損データの拒否を対象とする。

### 接続状況
- このCodecは保存形式の純粋関数であり、現時点では `gameplay-runtime.js` の `readWorldState/writeWorldState` やBlock Dynamic Propertiesへまだ接続していない。
- 既存のCrucible UIは旧式の鉱石即時鋳造/2成分投入方式。新Codecをゲーム内保存へつなぐ作業は次工程。
- CIとBedrock 26.60実機の実行結果は未確認。


## 金属容器のWorld Dynamic Properties保存アダプター（2026-11-29）

### 実装
- `metal-vessel-world-store.mjs` を追加。既存Codecを通して、るつぼ/鋳型の状態をWorld Dynamic Propertiesへ保存・復元・削除する薄いアダプター。
- 保存キーは `tfc:metal_vessel:v1:` 名前空間で分離。位置・ディメンションなどを含むキーを呼び出し側から渡す。
- 未保存、読み込み失敗、破損データ、保存失敗、削除失敗を例外で隠さず結果コードとして返す。破損時は呼び出し側のfallbackを維持し、勝手に上書きしない。
- `tests/metal-vessel-world-store.test.mjs` に6ケースを追加。偽Worldアダプターで保存/復元、欠損、破損、API失敗、削除、キー検証を検査する。

### 接続状況と制約
- 今回はWorld Dynamic Properties用アダプターまで。既存 `gameplay-runtime.js` のCrucible UIは旧式の即時鋳造フローのままで、実際のプレイヤー操作から新ストアへ保存する接続は未実装。
- 現状の保存キーは呼び出し側が一意性を保証する必要がある。設備位置の正規化・旧セーブ移行・同時操作の排他制御はランタイム統合時に行う。
- World Dynamic Propertiesの実際の26.60実機保存/再起動確認、CI結果は未確認。


## るつぼ・鋳型の保存付き統合サービス（2026-11-29）

### 実装
- `metal-vessel-key.mjs` を追加。ディメンションID、ブロック座標、容器種別から一意で再現可能な保存キーを生成。小数座標はブロック座標へfloorし、ディメンション/容器種別の衝突を防止。
- `metal-vessel-runtime-service.mjs` を追加。ワールド保存アダプター、るつぼ、鋳型の各サービスを組み合わせ、容器のロード、新規金属投入、合金確定、鋳型への注湯、冷却状態の更新、冷却後の鋳造品取り出しを行う。
- 注湯は鋳型とるつぼの両方の保存が成功した場合のみ完了扱い。るつぼ側の保存に失敗した場合、鋳型を元の状態へ戻すロールバックを試み、ロールバック失敗も別結果として返す。
- 注湯直後に自動冷却しないよう修正。鋳型は注湯後も高温状態を維持し、冷却処理を別操作として明示的に実行する。
- `tests/metal-vessel-key.test.mjs` に4ケース、`tests/metal-vessel-runtime-service.test.mjs` に6ケースを追加。保存、復元、材料温度不足、合金注湯、鋳型占有、保存失敗時のロールバック、冷却後の取り出しを対象とする。

### 接続状況と制約
- ここまでで、純粋な金属処理サービスとWorld Dynamic Properties保存を結ぶ統合層ができた。ただし `gameplay-runtime.js` のUIイベント、実際のインベントリ操作、ブロック破壊イベントにはまだ接続していない。
- 冷却は現状、呼び出し時の周囲温度と凝固温度を比較する状態遷移。時間経過に応じた徐冷・熱伝導は未実装。
- るつぼ/鋳型の2キー間更新は補償ロールバック方式であり、Minecraftの単一トランザクションではない。同時操作の排他制御とクラッシュ中断への完全な原子性は未実装。
- 実際のBedrock Dynamic Properties、26.60実機、CIの動作結果は未確認。


## 鋳造品と加熱インゴットの接続（2026-11-29）

- `metal-vessel-item-bridge.mjs` を追加。鋳型から取り出した金属/合金情報をBehavior Packに登録済みのインゴットIDへ変換する。
- 銅・錫・青銅は既存の `heated_*_ingot` へ対応付け、既存の鍛造・冷却システムが使う温度Dynamic Property（`tfc:temperature_c` / `tfc:heat_updated_tick`）を付与するItemStack生成関数を実装。
- 加熱インゴットの温度・熱容量・鍛造温度プロフィールを新ブリッジへ集約。既存 `gameplay-runtime.js` のインベントリ冷却処理は同じプロフィールをimportするよう変更し、定義重複を解消。
- `tests/metal-vessel-item-bridge.test.mjs` に6ケースを追加。銅/錫/青銅の出力ID、未知プロフィール金属の通常インゴット名、未確定混合金属拒否、温度Dynamic Property、実アイテム定義との照合、runtime共有を検査する。

### 接続範囲
- 鋳造品→実アイテムID/温度プロフィールの変換層を既存runtimeの熱管理へ接続した。
- ただし、新しい保存付きるつぼ/鋳型サービスそのものはまだ旧 `crucibleStation` UIから呼び出していない。既存の旧UI・旧保存データは保持している。次は互換性を壊さない段階移行と、焼成済み鋳型の消費/返却・実インベントリ操作・ブロック破壊回収を行う。
- Bedrock 26.60実機、CI実行は未確認。


## 個別鋳型アイテムへの注湯・鋳造（2026-11-29）

### 実装
- `metal-vessel-item-state.mjs` を追加。ItemStack Dynamic Propertiesに鋳型内容物を個別保存し、読み込み・保存・消去・破損データ検出を提供。
- 当初は両鋳型を最大スタック数1にしたが、後続監査で未焼成鋳型は個別状態を持たないため64へ戻した。状態を保持する焼成済み鋳型のみ最大スタック数1。
- `metal-vessel-item-workflow.mjs` を追加。ワールド保存されたるつぼから、プレイヤーが保持する個別の焼成済み鋳型ItemStackへ注湯できる。鋳型側の状態を先に保存し、るつぼ保存に失敗した場合は鋳型の元状態へ戻す補償処理を行う。
- 同ワークフローで鋳型の冷却、冷却後の鋳造品生成、鋳型内容物の消去までを提供。銅・錫・青銅は既存の加熱インゴットIDと温度プロパティを使う。
- テストを追加：個別ItemStack保存、別スタックとの分離、破損値拒否、冷却状態保持、注湯、二重注湯拒否、保存失敗時のロールバック、冷却前取り出し拒否、加熱インゴット生成、焼成済み鋳型のスタック数1・未焼成鋳型のスタック数64の検査。

### まだ残る作業
- この時点では処理サービスのみ。後続の「るつぼの新UI接続」で `gameplay-runtime.js` へ接続済み。
- ItemStack Dynamic Propertiesの実機での永続化・アイテム移動/ドロップ/再ログイン後の保持、Bedrock 26.60実機テストは未確認。
- 旧ワールドから残る複数個スタックは自動分割しない。焼成済み鋳型の操作時に amount=1 を要求して誤った共有保存を防ぐ。プレイヤー側で1個ずつに分ける必要がある。
- 旧るつぼUIと既存保存データはこの変更では削除していない。


## るつぼの新UI接続（2026-11-29）

- `gameplay-runtime.js` のるつぼ操作を新メニューに接続。加熱銅・錫・青銅インゴットの投入、手持ち焼成済み鋳型への注湯、鋳型冷却、鋳造品取り出しを選択可能にした。
- 新方式のるつぼ内容物は専用Dynamic Propertyキーに保存し、従来の `crucible_charge` 保存領域とは分離。旧方式UIも選択肢として残し、旧保存データを削除・自動変換しない。
- 入力アイテムはるつぼへの保存成功後にだけ手持ちから1個減らす。鋳型は個別ItemStackのDynamic Propertiesを更新して同じスロットへ戻す。取り出し時は鋳型を空にしてから完成品をインベントリへ追加し、満杯時は足元へ出す。
- 実装サービスで扱う加熱インゴットは、現在ランタイムで温度プロファイルが登録済みの銅・錫・青銅に限定。投入量は仮設定100 mB/個。
- 追加テストはサービス層の連携テスト。実際のBedrock UI・アイテムDynamic Properties・ワールド保存は実機未確認。


## 既存ワールドの鋳型スタック保護（2026-11-29）

- 個別状態を保持する焼成済み鋳型のみ `minecraft:max_stack_size: 1`。未焼成鋳型は従来どおり64個スタックを維持。
- `readMoldItemState` / `writeMoldItemState` / `clearMoldItemState` に amount=1 の検査を追加。過去ワールドから残った複数個スタックに鋳造データを書き込まない。
- ゲーム内UIでも複数個スタックを拒否し、プレイヤーに1個ずつ分けるよう表示する。既存スタックを自動変換・分割してアイテム消失を招く処理は入れていない。
- 鋳型状態サービスのテストに複数個スタックの読込・保存・消去拒否を追加。


## 開発速度の改善（2026-11-29）

- CIをNode.js 22の完全検証・ビルドと、Node.js 24の軽量互換性検査に分割。
- 検証後の `npm run build` による全検証の二重実行を避け、ビルド工程を直接呼び出す。
- 複数ファイルの変更はGit Tree APIで一つのコミットにまとめる運用へ移行。
- 機能単位でService・Runtime・データ・テスト・説明書をまとめて実装し、最後に一括検証する方針を追加。


## 鋳型の時間経過冷却（2026-11-29）

- ゲームプレイ経路を即時冷却から経過tickに応じた段階冷却へ変更。
- 金属成分ごとの `specificHeatCapacity` と鋳造量から熱容量を計算（るつぼの混合温度計算と同じ量×比熱の考え方）。
- 凝固温度に達した時点で冷却済みになり、鋳造品を取り出せる。
- 焼成済み鋳型のDynamic Propertyに冷却基準tickを保存。既存の鋳型状態データ形式は変更せず、旧データを読み込める。
- tickカウンターが巻き戻った場合は負の経過時間を適用せず、新しいtickを基準に冷却を継続。
- UIで冷却途中の温度・凝固温度・残りtick概算を表示。
- Node.jsテストを追加。Bedrock 26.60実機でのtick永続性とUI表示は未確認。


## 鋳型の時間経過冷却（2026-11-29）

- 鋳造ゲームプレイ経路を即時冷却から、経過tickに応じた段階冷却へ変更。
- 鋳造量と各金属の `specificHeatCapacity` から熱容量を計算し、るつぼの混合温度計算と同じ「量 × 比熱」のモデルを使用。
- 凝固温度に到達した時点で冷却済みになり、鋳造品を取り出せる。
- 焼成済み鋳型のDynamic Propertyに冷却基準tickを保存。既存の鋳型状態データ形式は変更せず、旧データの読み込み互換を維持。
- サーバーtickカウンターが巻き戻った場合、負の経過時間を適用せず、新しいtickを基準に冷却を継続。
- UIで冷却途中の温度・凝固温度・残りtick概算を表示。
- Node.jsテストを追加。Bedrock 26.60実機でのtick永続性・UI表示は未確認。


## 鋳型冷却UIのtick同期・途中状態保存修正（2026-11-29）

- 新方式るつぼUIの冷却操作が固定値20を現在tickとして渡していた不具合を修正。system.currentTickを渡し、注湯後の経過時間が冷却計算へ反映される。
- 冷却途中（凝固温度未到達）の結果でもItemStackを選択スロットへ書き戻す。BedrockのインベントリItemStackが値オブジェクトとして扱われる場合でも、途中温度・最終更新tickの保存を失わない。
- UIは現在温度、凝固温度、残りtick概算を表示し、凝固完了時のみ取り出し可能と案内する。
- UI接続契約テストを追加。Node.js側の検査で固定tick再発と途中状態の書き戻し漏れを検知する。
- 実機Bedrock 26.60でのActionForm・ItemStack Dynamic Propertiesの挙動は引き続き要確認。


## 金属鋳造の出力アイテム整合性監査（2026-11-29）

- 金属データベースに定義されていることと、Bedrockの実アイテム定義が存在することを区別。
- 現在Behavior Packに実在する加熱インゴット（銅・錫・青銅）のみを鋳造出力として許可する明示的な出力レジストリを追加。
- 銀・金・鉄系・その他の金属/合金は、アイテム定義と熱プロファイルが未実装のため、存在しないItemStackを生成せず明示的に拒否する。
- 出力レジストリの全IDについて、実際のitems/*.jsonと熱プロファイルを照合するテストを追加。
- これにより金属データベース上の28金属がすべて鋳造可能であるかのような誤動作を防止。未対応金属の追加はアイテム定義・テクスチャ/表示名・熱プロファイル・鍛造接続を揃えた段階で行う。


## 合金比率データの数学的実現可能性監査（2026-11-29）

- 各構成金属の個別min/maxが正しくても、全構成比率の合計が100%に届かない/100%を超える場合、成立しない合金レシピが登録できる問題を修正。
- バリデーターで全min合計が1以下、全max合計が1以上であることを検証。
- 現行公式由来9レシピの全件に対して100%構成が可能であることをテスト。
- 合計が100%未満/超過になる不正レシピを拒否する回帰テストを追加。


## 革加工の後半樽工程を追加（2026-11-29）

- Java TFC 1.21.xの BarrelRecipes.java と生成済みレシピJSONを照合し、削り済み皮から下処理済み皮への水洗浄、および下処理済み皮から完成革へのタンニン処理を追加。
- 小型/中型/大型の順に水・タンニンを300/400/500mB使用。完成革の出力数は1/2/3個。
- 各工程は公式の6ゲーム時間（7,200tick）に設定。既存の樽サービスを利用し、封印・中断・残液処理の共通動作を維持。
- 樽UIの材料名表示に12種類の皮アイテムと完成革の日本語名を追加。
- tests/barrel-service.test.mjs に3サイズの下処理・タンニン加工テストを追加し、出力数・残液・所要時間を検査。
- プレイヤー説明書を更新し、実装済み工程と未接続工程を区別。
- 未完了：石灰水の生成/供給、生皮の浸漬、浸漬皮から削り済み皮への中間工程。したがって革加工の全工程はまだ連続プレイできない。
- GitHub Actionsの実行結果およびBedrock 26.60実機検証は未確認。CI成功扱いにはしない。


## ゲーム内フィールドガイドに革加工ページを追加（2026-11-29）

- メインメニューのフィールドガイドを15ページから16ページへ拡張。
- 皮サイズ、確認済みドロップ、削り済み皮から水洗浄・タンニン処理を経て完成革にするBedrook側の実装範囲を説明。
- 石灰水の生成/供給と前段階の中間処理が未接続であることを明記し、全工程完成と誤認しない案内にした。
- ボタンと本文の順番、戻るボタンの選択番号、ページ数を検査するUIテストを追加。
- プレイヤー完全ガイドのページ数と革加工説明も同期。
- Node.jsテスト実行・GitHub Actions・Bedrock 26.60実機での画面確認は未確認。


## 動物AIの近距離スケジューリング分離（2026-11-29）

- 捕食者・被食者のスクリプト相互作用が、成長/繁殖/空腹などの1,200tick周期に同居していたため、反応が遅くなる構造を確認。
- 近距離の生態AIだけを独立した100tick周期（約5秒）へ分離。プレイヤー周辺24ブロックの動物familyのみを取得し、登録済みANIMAL_PROFILESだけを処理する。
- 複数プレイヤーの検索範囲が重なっても、同じEntityを1周期内に重複処理しない。
- 既存の捕食/逃走処理内にあるEntityごとの100tickクールダウンと、5ブロック以内の局所検索は維持。全ワールド/全種の走査は追加しない。
- 成長・繁殖・空腹/渇きなどのライフサイクル処理は従来どおり1,200tick周期を維持し、重い処理を頻繁に回さない。
- `tests/fauna-ecosystem-ai.test.mjs` に周期分離、プレイヤー中心検索、重複Entity除外、登録済み動物のみ処理する契約テストを追加。
- Node.jsテスト、GitHub Actions、Bedrock 26.60実機での実際のAI反応/負荷は未確認。


## 幼獣の親追従AI監査・修正（2026-11-29）

- 幼獣生成イベントを持つ動物エンティティを横断監査し、アヒルとウズラだけ juvenile component group に `minecraft:behavior.follow_parent` が欠けていることを確認。
- 両種の幼獣グループへ親追従AI（priority 5 / speed multiplier 1.1）を追加。成長イベントでグループを外す既存設計は維持。
- 他の幼獣対応種も含め、全ての `tfc:spawn_baby` が親追従コンポーネントを持ち、`tfc:grow_up` で幼獣グループを解除することを検査する回帰テストを追加。
- 群れ全体の成獣追従・群れ形成・巣への帰巣は別機能であり、今回の修正で完成したとは扱わない。
- Bedrock 26.60実機での親追従挙動は未確認。


## 動物AI：同種グループの緩やかな集合行動（2026-11-29）

- 同種の群れを作る草食・家畜・地上性鳥類を対象に、近くの同種個体の重心へ弱く寄る集合行動を追加。
- 対象種は社会性対象リストで明示し、捕食者・魚類・水生生物は対象外。別種個体を同じ群れとして扱わない。
- プレイヤー中心24ブロックの既存近距離スケジューラを再利用。対象個体だけ12ブロック範囲で同種を検索し、個体ごとに200tickのクールダウンを設定。
- 移動補正は水平の低強度Impulse（係数0.025）のみ。群れ全体の瞬間移動や強制的な隊列形成は行わず、既存の通常移動AIを優先する。
- 純粋関数テストで同種判定、距離閾値、異種除外、群れ重心方向を検証。ランタイム接続と負荷制限も静的回帰テストを追加。
- 群れのリーダー選出、幼獣を含む家族単位の識別、逃走時の群れ連動、鳥の flocking、水生群れは未実装。Bedrock 26.60実機でImpulseとAI競合の挙動は未確認。


### 群れAIの負荷抑制修正（追記）
- 同種個体が近くにいない場合、集合ベクトルが得られずクールダウンが保存されないため、100tickごとに全対象個体が近傍検索を繰り返す問題を修正。
- 検索開始前に200tickのクールダウンを保存し、孤立個体も検索頻度を最大10秒に1回へ制限。検索APIが失敗した場合も連続再試行を防ぐ。
- 無効座標・無効距離条件のテストを追加。


## 動物AI：公式種別食性テーブルの接続（2026-11-29）
- TFC 1.21.1-4.2.16の公式動物Food Tagデータを再利用し、Bedrock側で実在するアイテムIDへ対応付けた22種の食性レジストリを追加。
- アルパカ・ラクダ類・ウシ・ヤギ・ウマ類・ヒツジ・ジャコウウシ・ヤク・家禽3種・ブタ・ウサギ・カエル・オセロット・ペンギン・ヒョウアザラシ・カメ類を収録。
- ドロップアイテム摂取処理は、公式食性データがある種ではそのリストを優先し、公式データがない種は従来の種別feedItemsへフォールバック。未定義の食物を推測で追加しない。
- 公式タグのBedrock対応アイテム全件、TFCアイテム定義の存在、種別分離、未知種の空リスト、ランタイム接続を自動テスト。
- これは「プレイヤーが落とした食物を拾って摂取する」経路の食性接続。野生採食・植物の選択・捕食後の食事演出・全78種の完全な食性実装は未完了。Bedrock 26.60実機での摂取動作は未確認。


## 動物AI：採食スキャンと草消費の負荷制御（2026-11-29）
- 動物ごとの周辺ブロック採食スキャンを200tick間隔へ制限。スキャン時刻は個体の動的プロパティへ保存。
- 実際に草ブロック/草を消費する処理は別の1200tickクールダウンを追加し、短い間隔で草地を削り続ける挙動を抑制。
- 空腹度25以上の場合のみ採食。水源の近傍判定は同じ限定スキャンで共有。
- 古い minecraft:tallgrass 識別子を除去し、現行の minecraft:short_grass / minecraft:tall_grass を使用。
- 自動テストでスキャン間隔・採食間隔・空腹条件・旧ID排除を検査。
- 現段階の採食ブロックは既存の各種 grazeBlocks に基づく簡易モデル。種ごとの植物選好、季節性、草地の自然回復、実機での動作は未完成/未検証。


## 動物AI：鳥類の群れ追従パラメータ（2026-11-29）
- 鶏・アヒル・ライチョウ・クジャク・キジ・ウズラ・シチメンチョウを鳥類の群れ行動対象として明示。
- 鳥類は同種個体との距離2〜8ブロックを基準に弱い追従力（0.018）を適用。大型草食獣などの群れは従来の4〜12ブロック/0.025を維持。
- 個体別200tickクールダウンとプレイヤー周辺の限定検索は維持し、群れ行動を細分化しても検索頻度を増やさない。
- 自動テストで鳥類対象一覧・距離・力の差・ランタイム接続を検査。
- 実際の飛行/遊泳や自然な群れの隊形、実機での挙動は未検証。現在の群れ行動は地上移動への弱い補正であり、完全な鳥類AIではない。


## 動物AI：種別ごとの群れ検索範囲を統合（2026-11-29）
- 群れ行動の種別設定（鳥類8ブロック／大型草食動物など12ブロック）を、実際のBedrock近傍Entity検索へ接続。
- 群れの中心方向を計算する際も同じ種別別の最小・最大距離を利用し、検索範囲とベクトル計算の条件が食い違わないよう統一。
- 鳥類の移動補正は0.018、その他の社会性動物は0.025を使用。X/Z両方向の適用をテスト対象に追加。
- テストは、種別別検索距離・ベクトル距離境界・移動補正の両軸を検査。
- GitHub Actions run 46263028727 は現時点でpending。CI成功は未確認。Bedrock 26.60実機での群れ挙動・負荷も未検証。


## 動物AI：アヒル・ウズラの餌誘導を公式食性に接続（2026-11-29）
- アヒルとウズラにBedrockの `minecraft:behavior.tempt` を追加し、公式TFC 1.21.1食性データから変換した餌アイテムだけでプレイヤーへの追従誘導を行う。
- 餌アイテム一覧は、穀物・果実・野菜・種・パンのBedrock対応表と完全一致させた。
- 自動テストで両Entityの誘導アイテムが公式食性データと一致することを検証。
- 実機での追従距離・経路探索・複数プレイヤー時の挙動は未検証。


## 動物AI：淡水魚の同種スクーリング（2026-11-29）
- 公式TFC 1.21.1淡水魚16種の一覧を基準に、同種個体の緩やかな集合方向を計算する独立サービスを追加。
- X/Y/Zの3次元重心を使用し、水中で上下方向も含めて弱い補正を行う。異種魚は対象外。
- 個体ごとに240 tickのクールダウンを設け、プレイヤー周辺の既存100 tickスケジューラから呼び出す。
- これはBedrock向けの軽量な群泳近似であり、Java版TFCの専用魚移動コントローラそのものではない。実際の水中経路探索・衝突・群れの自然さは実機確認が必要。


## 動物AI：鳥類の地上採食（2026-11-29）
- ニワトリ、アヒル、ライチョウ、クジャク、キジ、ウズラ、シチメンチョウに種別の地上採食プロファイルを追加。
- 草地の短い草・背の高い草が周囲にある場合、空腹度25以上かつ種別クールダウン経過後に採食状態を進める。
- 種別ごとにクールダウン（1,400〜1,800 tick）と空腹回復量を分け、鳥類の採食負荷を抑える。
- 地形を壊さない非破壊型の採食近似。草ブロックや草を削除しない。実機での採食アニメーション・探索AIは未検証。


## 動物AI：鳥類の地上採食と野鳥の餌誘導（2026-11-29）
- 地上採食対象をニワトリ、アヒル、ライチョウ、クジャク、キジ、ウズラ、シチメンチョウに拡張。草地の短草・長草を採食候補として検知するが、地形ブロックは破壊しない。
- 種別別の採食間隔と空腹回復量を設定し、既存の200 tick周辺走査を再利用。
- ライチョウ、クジャク、キジ、シチメンチョウに小麦の種を使ったプレイヤー追従誘導を追加。公式食性データに個別定義がない野鳥は、既存ランタイムの登録餌（小麦の種）をそのまま利用。
- 自動検証：Node 22テスト795/795、Node 24互換性3/3、Bedrock 26.60 API互換性検査成功、参照監査エラー0・警告0。
- 実機での採食モーション、追従距離、自然な群れ行動は未検証。


## 動物AI：公式食性に基づく大型草食家畜の餌誘導（2026-11-29）
- アルパカ、フタコブラクダ、ヒトコブラクダ、ヤクに minecraft:behavior.tempt を追加。
- 餌アイテムは公式TFC 1.21.1食性テーブルから変換したBedrock側リストと完全一致。アルパカ/ラクダ類は穀物・果実、ヤクは穀物のみ。
- 既存の通常移動・捕食者回避AIは維持し、餌を持つプレイヤーへ近づく誘導だけを追加。
- Node.jsテストで4種の餌リストが公式食性レジストリと一致することを検証。
- 実機での誘導距離・経路探索・複数プレイヤー時の挙動は未確認。


## 動物AI：ペンギンの陸上・水中両用移動（2026-11-29）
- ペンギンを歩行専用ナビゲーションから両生ナビゲーションへ変更し、陸上歩行・水中遊泳・水場への移動・陸地への移動を設定。
- 空気と水中の両方で呼吸できる設定を追加。魚類食性（タラ・サケ）に基づく餌誘導も接続。
- 既存の通常移動・ランダム散策を維持しつつ、歩行専用コンポーネントを両生移動と競合しないよう除去。
- 自動テストで両生ナビゲーション、呼吸設定、公式魚食リストとの一致を検証。
- Bedrock 26.60実機での水中経路探索・陸地選択・呼吸切替は未確認。


## 動物AI：水生・半水生動物の公式食性誘導（2026-11-29）
- ヒョウアザラシはタラ/サケ、池ガメはTFC乾燥昆布/乾燥海藻を持つプレイヤーへ近づく餌誘導を追加。
- 餌アイテムは公式TFC 1.21.1食性テーブルと完全一致させ、他種の餌を誤認しない。
- Node.jsテストで両種の誘導アイテム・優先度を検証。
- 実機での水中/陸上での追従、餌の受け渡し、実際の摂食は未確認。餌誘導と摂食処理は別機能。


## 動物AI：ペンギンの同種群れ行動（2026-11-29）
- ペンギンを同種集合行動と鳥類専用群れパラメータの対象へ追加。
- 鳥類と同じ2〜8ブロックの距離帯・低強度0.018の水平補正を使用。水中の上下移動は既存の両生ナビゲーションに任せ、群れ補正でY方向を強制しない。
- 自動テストで社会性対象・鳥類対象・距離・補正係数を検証。
- 水中での自然な隊列・実機でのナビゲーションとの競合は未確認。


## 動物AI：公式食性に基づく全カスタム動物の餌誘導監査（2026-11-29）
- カスタムEntityを持つ公式食性対象を横断確認し、アルパカ、ラクダ2種、ジャコウウシ、ヤク、ニワトリ、アヒル、ウズラ、ペンギン、ヒョウアザラシ、池ガメの11種を餌誘導対象として接続。
- ニワトリは種だけでなく公式食性対応表にある穀物・果実・野菜・パンまで誘導対象を拡張。ジャコウウシも穀物の公式リストに統一。
- 公式食性テーブルとの完全一致をテストし、Node 22テスト799/799、Node 24互換性3/3、Bedrock 26.60 API互換性検査成功、参照監査エラー0・警告0を確認。
- これは「プレイヤーが餌を持つと近づく」行動。食物を拾う/食べる処理、実際の栄養摂取、Bedrock実機での追従経路は別途確認が必要。


## 動物AI：ワニの陸水両用行動（2026-11-29）
- ワニの歩行専用ナビゲーションを両生ナビゲーションへ置き換え、陸上歩行・水中遊泳・水場/陸地への移動を追加。
- 空気と水中の両方で呼吸可能に設定。既存の獲物ターゲット選択・近接攻撃は維持。
- 自動テストで両生移動コンポーネントと捕食AIの共存、旧歩行専用コンポーネント除去を検証。
- Bedrock 26.60実機で水中経路探索、待ち伏せ、陸上復帰、攻撃対象への追跡は未確認。


## 動物AI：淡水魚とワニの捕食対象接続（2026-11-29）
- 公式淡水魚16種のうちBedrock独自Entityとして実装している15種へ `tfc_prey` ファミリーを追加。ワニなどの捕食者が共通ファミリー条件で淡水魚を検出できるようにした。
- ワニの攻撃対象へBedrock標準 `fish` ファミリーも追加し、バニラのタラ・サケなども候補に含めた。
- 既存のヒョウアザラシの `tfc_small_fish` / `fish` ターゲット設定や、捕食ランタイムの局所検索は変更していない。
- 自動テストで15種の prey family 登録とワニのカスタム魚/標準魚ターゲット条件を検査。
- これはターゲット候補の接続。水中での実際の追跡・捕獲成功・摂食・魚側の逃走はBedrock 26.60実機で未検証。

- 追加監査でランタイムの捕食関係表にもワニ→公式淡水魚15種の関係を追加。魚側の既存の脅威逆引きにも反映され、近距離の逃走応答がワニを脅威として認識する。


## 動物AI：淡水魚の捕食者回避（2026-11-29）
- 前回のCIで検出された失敗を調査。原因は、`tfc_prey` を付与した独自淡水魚に `tfc_predator` 回避行動が未設定だったこと。
- 公式淡水魚16種のうち独自Entityの15種へ `minecraft:behavior.avoid_mob_type` を追加。共通捕食者ファミリーを12ブロック以内で検知し、歩行/遊泳速度倍率を上げて回避する構成。
- バニラサケは独自Entityではないため対象外。ワニの捕食ターゲット候補には引き続き標準 `fish` ファミリーを含む。
- 15種全ての回避設定を検査するテストを追加。実際の水中経路回避と捕食回避の挙動はBedrock 26.60実機で未確認。


## 動物AI：海洋捕食者の分類とシャチの追跡行動（2026-11-29）
- ヒョウアザラシとシャチを共通 `tfc_predator` ファミリーへ登録。淡水魚側の捕食者回避AIでも検出可能にした。
- シャチへ獲物ターゲット選択と近接攻撃コンポーネントを追加。TFC小型魚、Bedrock標準魚、イカ、イルカの各ファミリーを候補にする。
- 自動テストでシャチの捕食者分類、4種類の獲物ファミリー、追跡/攻撃コンポーネントを検証。
- シャチの実際の遊泳追跡・攻撃成功、ヒョウアザラシの陸水移動と狩りはBedrock 26.60実機で未検証。コンポーネント設定だけで完全なJava版AI再現とはみなさない。


## 動物AI：シャチの浮上・呼吸行動（2026-11-29）
- シャチは水中で呼吸できない海生哺乳類として、`breathes_air: true` / `breathes_water: false` を維持。
- Bedrock公式の `minecraft:behavior.swim_up_for_breath` を優先度1で追加し、呼吸供給が少なくなった際に水面の空気へ移動するAIを接続。
- コンポーネント要件に合わせEntity定義の `format_version` を1.21.20へ更新。
- テストで空気呼吸、水中呼吸不可、浮上行動、フォーマットバージョンを検査。
- 水面到達の成功率、深い海での経路探索、長時間の酸素管理はBedrock 26.60実機で未確認。


## 仕様監査による淡水魚AIの方針修正（2026-11-29）
- 公式TFC 1.21.1の `FreshwaterFish.java` を直接確認。淡水魚はバニラの `Salmon` を継承し、`TFCFishMoveControl`、`GetHookedGoal`、`replaceAvoidEntityGoal` を使用する。
- Java側の独自クラスに群れ処理は直接書かれていないが、親クラスが `Salmon` であるため、サケ由来の群れ行動を引き継ぐ前提を見落としていた。
- 独自スクリプトの重心追従AI（`fauna-schooling-service.mjs`）は撤去したままにし、Bedrock標準の `minecraft:flocking` を16種すべてへ追加。Bedrockサケのネイティブ群れ制御を、Java Salmon継承の近似として利用する。
- これはAIの完全一致ではない。群れサイズ・間隔・移動の自然さはBedrock 26.60実機で未確認。
- 参照：[Fish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/aquatic/Fish.java)、[FreshwaterFish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/aquatic/FreshwaterFish.java)。


## 動物AI：淡水魚のプレイヤー回避を公式仕様へ修正（2026-11-29）
- 公式 `FreshwaterFish.java` は `EntityHelpers.replaceAvoidEntityGoal(this, goalSelector, 2)` を使用し、`TFCAvoidEntityGoal` はプレイヤーを8ブロック範囲で回避対象にする。
- 公式 `TFCAvoidEntityGoal.java` では、陸上で静止/スニークしているプレイヤーは回避対象にしない。また、釣り針に掛かっている間は回避を停止する。
- 独自淡水魚15種の `avoid_mob_type` を `tfc_predator` から `player` ファミリーへ変更し、距離を8ブロックに統一。魚の回避対象を公式コードに合わせた。
- Bedrock側の標準AIコンポーネントでは、静止/スニーク条件と釣り針状態による停止条件までは再現していないため、現時点では近似実装として記録。速度倍率もBedrock向けの控えめな値で、JavaのfarSpeed/nearSpeedを完全再現したものではない。
- 15種のプレイヤー回避対象と距離をテスト。陸上家畜・野生動物の捕食者回避テストとは分離した。
- 公式参照：[FreshwaterFish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/aquatic/FreshwaterFish.java)、[TFCAvoidEntityGoal.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/ai/TFCAvoidEntityGoal.java)、[EntityHelpers.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/EntityHelpers.java)。


## 公式サケEntityの登録漏れを修正対象として明示（2026-11-29）
- 公式 `Fish.java` の16種すべてが `FreshwaterFish` を使うことを確認。`BuiltinEntityTags.java` は `TFCEntities.FRESHWATER_FISH.get(Fish.SALMON).get()` を参照し、公式IDは `tfc:salmon`。
- 既存の「サケはバニラEntityで代用」という記録は誤り。Bedrock側の `minecraft:salmon` ランタイムアダプターは残すが、TFC独自 `tfc:salmon` と同等扱いしない。
- `fauna-roster.json` のサケ状態を `missing_custom_entity` に変更し、16種中15種のカスタムEntity実装済み、サケのカスタムEntity/Client Entity/Spawn Ruleが未実装であることをカバレッジとテストへ反映。
- 公式 `TFCSalmonRenderer` は `SalmonRenderer` を継承し、サケの音もバニラ音イベントを使う。モデル・音の再利用は可能性があるが、BedrockのカスタムEntityとして登録する作業は別途必要。
- 公式参照：[Fish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/aquatic/Fish.java)、[FreshwaterFish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/aquatic/FreshwaterFish.java)、[BuiltinEntityTags.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/data/java/net/dries007/tfc/data/providers/BuiltinEntityTags.java)、[TFCSalmonRenderer.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/client/render/entity/TFCSalmonRenderer.java)。


## 動物AI：TFCサケを独自Entityとして登録（2026-11-29）
- 公式TFC 4.2.16の16種すべてが `FreshwaterFish` 系の独自Entityであることを確認し、サケも `tfc:salmon` として登録。
- `tfc:salmon` のBehavior Entity、Client Entity、`water_animal` Spawn Ruleを追加。クライアント側は既存の `geometry.tfc.fauna.rainbow_trout` と `textures/entity/tfc_fauna_atlas` を暫定参照。サケ専用モデル/テクスチャではなく、見た目は未完成。
- `ANIMAL_PROFILES` に `tfc:salmon` を追加。既存の `minecraft:salmon` はバニラEntity用アダプターとして残し、両者を混同しない。
- サケの公式識別子、Entity/Client Entity/Spawn Rule、バケツ回収・水中移動・呼吸設定を自動テスト対象へ追加。カスタムEntity数は55から56へ更新し、サケの種固有AI未完成を残作業リストに含めた。
- Bedrock実機で共有トラウト形状/アトラスがカスタムIDで正しく描画されるか、スポーン・バケツ回収・放流・個体データ保持が成立するかは未確認。


## 動物AI：淡水魚16種の当たり判定寸法を公式値へ同期（2026-11-29）
- 公式 `Fish.java` プロファイルの寸法に合わせ、ブルーギルを0.5×0.3、残る15種を0.7×0.4へ統一。
- Behavior Entityの `minecraft:collision_box` を更新。サケを含む16種すべての幅/高さを公式プロファイルと照合するテストを追加。
- これはEntityの当たり判定寸法の一致であり、モデル形状・見た目の実寸や実機での泳ぎやすさを保証するものではない。


## 動物AI：淡水魚のスポーン規則から誤ったバイオーム制限を除去（2026-11-29）
- 公式 `ClimatePlacement.java` を確認。`ignoreRivers()` は河川バイオームを避ける指定ではなく、平均地下水量の代わりに平均降水量を気候判定へ使うフラグ。
- 淡水魚16種のBedrock Spawn Ruleから、暫定で付けていた `ocean` / `river` バイオームタグ制限を削除。水中配置は維持し、TFC側の温度・降水量・季節判定は既存の公式Habitat evaluatorへ委ねる。
- Bedrock側で平均降水量/平均地下水量・季節を全地点で正確に測れるわけではないため、これを完全な自然スポーン再現とは扱わない。取得不能な値は推測せず未判定のまま残す。
- テストを「バイオームタグ必須」から「TFC気候条件をバイオーム名で代用しない」へ変更。
- 公式参照：[ClimatePlacement.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/world/placement/ClimatePlacement.java)、[BuiltinFauna.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/data/java/net/dries007/tfc/data/providers/BuiltinFauna.java)。


## 動物AI：淡水魚16種の継承AIを公式クラス階層に合わせて統一（2026-11-29）
- 公式 `FreshwaterFish.java` は全種共通でバニラ `Salmon` を継承し、`super.registerGoals()` を呼び出す。したがってサケ由来の群泳AIも全16種へ継承される。
- 以前の種ごとに不統一だった `minecraft:flocking` を16種すべてへ統一。水中群れ、最小4/最大8匹の設定を共通化し、公式継承元と整合させた。
- `minecraft:behavior.avoid_mob_type` の速度倍率が一部Entityで誤った `entity_types` 内に置かれていたため、全16種でコンポーネント直下へ統一。プレイヤーのみ、8ブロック、歩行1.3/疾走1.6。
- TFC独自の `TFCFishMoveControl` は水中浮力と3軸誘導を加えるが、Bedrockは標準の泳ぎ移動・水中ナビゲーション・遊泳AIによる近似。TFCの釣り針誘引 `GetHookedGoal` は対応する餌/釣り針エンティティが未実装のため保留。
- `tests/freshwater-fish-capture-release.test.mjs` が16種すべての群泳、回避対象、回避距離、速度倍率、バケツ回収、水中移動を検証。実機での群泳・泳ぎ・バケツ往復は未確認。
- 公式参照：[FreshwaterFish.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/aquatic/FreshwaterFish.java)、[TFCFishMoveControl.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/ai/TFCFishMoveControl.java)、[GetHookedGoal.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/common/entities/ai/GetHookedGoal.java)。


## 畜産仕様監査：フタコブラクダの羊毛産出を公式実装で確定（2026-11-29）
- 公式 `BactrianCamel.java` を確認。フタコブラクダは `IShearable` を実装し、成体かつ産出準備完了時に羊毛を採取できる。
- 公式産出クールダウンは `168 * PLAYER_TICKS_PER_DEFAULT_HOUR`（このプロジェクトの換算では7日）。なつき度は0.15超が条件。
- 公式 `getWoolItem()` は通常1個、なつき度0.99超で2個。Bedrockランタイムの0〜100スケールでは100超の比較に対応させた既存処理を維持。
- 以前の「産出種別未確認」マーカーを解除し、公式ライフサイクル表を `kind: wool` に修正。羊毛ランタイム接続を回帰テストで固定。
- 公式参照：[BactrianCamel.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/entities/livestock/camel/BactrianCamel.java)、[ServerConfig.java](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/config/ServerConfig.java)。
- 実機でのハサミ操作、産出アイテム、クールダウン保存は未確認。


## 動物AIの近距離スキャン統合・CI復旧（2026-11-29）

### 実装
- プレイヤー周辺の動物一覧を1回取得し、同じEntityスナップショットを群れの結束AIと捕食・逃走AIの両方へ渡す構造に変更。
- 取得半径を36ブロック、実際にAIを動かす範囲をプレイヤーから24ブロック以内に分離。最大12ブロックの群れ判定余白を確保しつつ、余白内の遠い個体へAI処理を実行しない。
- 1個体を複数プレイヤーの検索範囲から重複処理しない既存の重複排除を維持。
- 社会行動・捕食/逃走のハンドラーは、共有スナップショットが渡された場合に個別のEntity検索を行わない。単体呼び出し互換のため、スナップショット未指定時は従来のローカル検索へフォールバック。
- フタコブラクダの羊毛再産出間隔を公式ライフサイクル設定とランタイム側で同期。
- 動物AIの共有スナップショット利用、検索半径、プレイヤー中心の処理範囲をテストで固定。

### CI・検証
- 途中のCI失敗は、ランタイム関数の引数変更に対してテスト側の関数シグネチャ・呼び出し期待値が古いままだったことが原因。実装を戻さず、テストを新しい共有スナップショット契約へ更新。
- GitHub Actions run `46270182662`：成功。
- Node.js 22のフル検証・ビルド：成功。
- Node.js 24互換性チェック：成功。
- CodeQLは別ワークフローで継続確認が必要。Bedrock 26.60実機での動物の挙動・負荷・マルチプレイは未検証。

### 次の作業
1. 78種のうち、専用Entity/AI/移動/採食/捕食/逃走の実装差分を種別ごとに洗い出す。
2. 魚類16種の水中AIを、水域判定・群泳・バケツ回収・死亡/ドロップまで一貫して監査する。
3. 家畜の繁殖・産出・成長と野生動物の生態AIを分離し、不要な全個体処理を減らす。
4. 自然スポーン条件に必要な未取得環境値は推測で補わず、Bedrockで取得可能な情報だけで実装できる範囲を確定する。
5. 動物システムの後に農業・食品・金属・設備の残差分を進め、地形生成は最後に行う。


## 動物個体状態スケジューラの一括検索化（2026-11-29）

### 実装
- これまで3ディメンションそれぞれで、ANIMAL_PROFILESの全81種を個別に検索していた定期更新を見直し。
- カスタムTFC動物と通常の陸上・水生動物は `families:["animal"]` の一括検索で取得。
- Bedrock標準の魚類アダプター4種（cod / salmon / tropicalfish / pufferfish）は、標準のanimal family検索だけに依存せず、専用の型検索グループで追加取得。
- 検索結果はEntity IDで重複排除し、ANIMAL_PROFILESに登録された個体だけを状態更新する。
- これにより、1ディメンションあたり最大81回だった型別検索を、動物family検索1回＋標準魚類検索4回へ変更。3ディメンション合計では最大243回から15回へ削減する構造。
- 全カスタムTFC動物プロファイルがanimal familyを持つこと、標準魚類4種の例外検索、重複排除、未登録Entityの除外を自動テストで確認。

### 検証
- GitHub Actions run `46270606011`：成功。
- Node.js 22フル検証：成功。
- Node.js 24互換性チェック：成功。
- Behavior Pack / Resource Packのビルドとビルド検証：成功。
- 機械可読リファレンスグラフ生成：成功。
- この回数は検索API呼び出し箇所・上限の比較であり、実際のTPS改善率を測定したものではない。Bedrock 26.60実機での個体数別負荷測定は未実施。


## 動物の捕食・逃走AIの二重検索除去（2026-11-29）

### 監査で見つかった問題
- 先行実装で群れAIと捕食・逃走AIはプレイヤー中心の共有Entityスナップショットを利用していたが、1200 tickごとの全個体状態更新 `animalTick` にも捕食・逃走AIの呼び出しが残っていた。
- そのため、専用スケジューラとは別に個体ごとの近距離Entity検索が発生し、先行の検索回数削減だけでは全体の重複検索を除去できていなかった。

### 修正
- 捕食・逃走AIの実行を100 tickごとのプレイヤー中心スケジューラに集約。個体状態更新は空腹・水分・成長・繁殖・産出などの状態管理に専念。
- 共有スナップショットは `families:["animal"]` に加えて `families:["fish"]` も取得。Bedrock標準のcod / salmon / tropical fish / pufferfishがanimal familyに含まれない場合も、捕食対象として候補に入る。
- 36ブロックで候補を取得し、24ブロック以内の個体だけAIを実行。複数プレイヤーの検索範囲に重なるEntityはIDで重複排除。
- 捕食・逃走ハンドラーの単体呼び出し互換フォールバックは維持。ただし通常の全個体状態更新からは呼び出さない。

### 検証
- GitHub Actions run `46270995367`：Full verify + build 成功。
- Node.js 22：809テスト成功、失敗0。
- 追加互換性テスト：3テスト成功、失敗0。
- Node.js 24互換性チェック：成功。
- Behavior Pack / Resource Pack / mcaddon生成：成功。
- CodeQLは別ワークフローで確認中。Bedrock 26.60実機での狩猟・逃走・標準魚類ファミリー検索は未検証。


## 動物の採食ブロック検索をNeeds連動に変更（2026-11-29）

- 旧処理では空腹・渇きが満たされている個体も200 tickごとに周囲3×3×3（最大27ブロック）の採食・水場スキャンを行っていた。
- `state.hunger >= 25 || state.thirst > 0` の場合だけスキャンするよう変更。満腹かつ水分需要なしの個体は採食ブロック検索をスキップする。
- 採食・飲水の仕組み、採食候補、地形ブロックの変更条件、クールダウンは維持。空腹または渇きが発生すれば次の200 tick間隔で探索を再開する。
- これは不要なBlock API呼び出しを抑える最適化。実測TPS改善率は未計測。
- `tests/animal-grazing-runtime.test.mjs` に需要がない場合の検索スキップを検査する回帰テストを追加。


## 淡水魚16種のランタイム登録監査（2026-11-29）

### 監査結果と訂正
- 初回の文字列検索では、既存7種のプロフィールがキー/値を引用符付きで記述していたため検出できず、登録漏れと誤判定した。
- その誤判定に基づいて7種を追加した結果、同じキーの重複定義が発生。GitHub Actionsで重複IDと既存のプロファイル数固定テストの失敗を検出した。
- 重複追加分を削除し、既存のプロフィールを維持。公式淡水魚16種は元からランタイム登録済みであることを再確認した。
- 魚類カタログ16件がランタイムの水生プロフィールに存在することを、引用符の有無に依存しない回帰テストで検査する。
- ANIMAL_PROFILESの全体数は81件。誤って追加した7件の重複定義を除去し、既存の81件を維持。

### 検証境界
- 重複定義は削除済み。テストを修正してCIを再実行する。
- Bedrock 26.60実機でのスポーン・移動・バケツ往復は未検証。


## 捕食者の獲物ターゲットを種別ファミリーへ精密化（2026-11-29）

### 実装
- 捕食者Entityに残っていた一括ターゲットの `tfc_prey` / `tfc_livestock` を廃止し、公式生態系グラフに記載された獲物の種別ファミリーへ分解。
- シカは従来 `tfc_prey` だけだったため、専用の `tfc_fauna_deer` ファミリーを追加。これによりライオン、クーガー、オオカミ類などがシカだけを指定して狙える。
- 淡水魚16種は既存の `tfc_fauna_<species>` ファミリーを利用し、クロコダイルが公式獲物一覧の16種を個別にターゲットする。ヒョウアザラシも同様に魚種別指定を利用。
- オルカはサケを種別指定し、バニラのcod/tropical fishなどはBedrock共通の `fish` ファミリーで扱う。バニラ魚の種別ファミリーは個別に分割できないため、ここだけは近似を残す。
- サーベルタイガー、クーガー、クマ類、ハイエナ、ライオン、パンサー、トラ、オオカミ類などのターゲット設定を監査・修正。
- スクリプト側の捕食・逃走ロジックは従来どおり種別生態グラフを基準とし、Entity JSONのターゲットは近接追跡候補の範囲を狭める役割に限定。

### 回帰テスト・CI
- 捕食者Entityが広い `tfc_prey` / `tfc_livestock` ファミリーを直接ターゲットにしないことを検証。
- カスタム種別ターゲットが `FAUNA_ECOLOGY` の獲物リストと一致し、無関係な種を狙わないことを検証。
- 淡水魚16種すべてに種別ファミリーがあり、クロコダイルが16種を個別にターゲットすることを検証。
- GitHub Actions run `46278627150`：Full verify + build 成功。
- Node.js 22：813テスト成功、失敗0。追加互換性テスト3件成功。
- Node.js 24互換性チェック：成功。
- CodeQL：この記録時点では実行中。
- Bedrock 26.60実機での追跡・捕食挙動は未検証。バニラ魚の `fish` ファミリーは複数種を含むため、スクリプト側の種別判定で補完する。

### 釣り針反応のAPI監査
- Bedrock 26.60の `world.afterEvents.projectileHitEntity` と `ProjectileHitEntityAfterEvent.getEntityHit()` はAPI資料で確認。
- バニラ釣り針Entityの識別子は `minecraft:fishing_hook`、ファミリーは `projectile` / `fishing_hook`。
- ただし、釣り針が魚に接触した際にこのイベントが実際に発火するかは資料だけでは確定できない。実機でのイベント確認前に釣り針反応を実装しない。TFCの `GetHookedGoal` 相当は保留。


## 群れAIの高度差フィルター（2026-11-30）

- 同種個体の水平距離だけで群れ中心を計算していたため、洞窟の上下階・崖の上下など、垂直方向に離れた個体へ横方向に引き寄せられる可能性があった。
- 群れ結束ベクトルの候補判定に高度差を追加し、上下4ブロックを超える個体は同じ群れ中心の計算から除外する。
- 既存の水平距離、種別一致、群れの最小距離、インパルス強度、クールダウン、共有Entityスナップショットは維持。
- Y座標を持たない既存の純粋関数呼び出しとの互換性も維持し、実Entityでは高度差判定を適用。
- 回帰テストで同じ高度帯の個体は群れに含め、8ブロック上の同種個体は無視することを検証。
- Node.jsテスト・CIとBedrock 26.60実機での挙動は、更新後のActions結果を確認する。


## 捕食・逃走AIのバニラEntity種別ID正規化（2026-11-30）

### 監査で見つかった不整合
- 生態系グラフは `cod`, `salmon`, `tropical_fish`, `turtle`, `squid`, `dolphin` のような種名キーを使用する一方、Bedrock標準Entityの `typeId` は `minecraft:cod` 等の名前空間付きID。
- 既存の候補登録は `tfc:` だけを除去していたため、バニラ魚・カメ・イカ・イルカが生態系グラフの種名と一致せず、スクリプト側の狩猟/逃走候補から漏れる経路があった。
- バニラ熱帯魚はID表記 `tropicalfish` と生態系キー `tropical_fish` の差もあった。

### 修正
- `normalizeFaunaSpeciesId` を追加し、`tfc:` / `minecraft:` の名前空間を除去。
- `minecraft:tropicalfish` は生態系キー `tropical_fish` に正規化。
- 捕食者自身と周囲候補Entityの両方で同じ正規化関数を使用。カスタムTFC種は既存の `speciesId` を優先する。
- 捕食範囲・空腹条件・攻撃力・逃走範囲・共有スナップショット・クールダウンは変更しない。

### 回帰テスト
- cod / salmon / tropicalfish / pufferfish / turtle / squid / dolphin のバニラID変換を検査。
- カスタム種の明示 `speciesId` が優先されること、ランタイムの捕食/逃走候補構築で正規化関数が使われることを検査。
- Bedrock 26.60実機での標準魚・海洋生物の狩猟/逃走は引き続き実機確認待ち。


## 捕食者回避AIの上下方向ベクトル修正（2026-11-30）

- 監査で、捕食者との水平座標が同じ場合に逃走ノックバックの水平ベクトルがゼロとなり、垂直方向の脅威に対して常に上向きの力だけが加わることを確認。
- 逃走インパルスを生態系サービスへ分離し、通常時は従来どおり水平に脅威から離れる方向へ移動。
- 捕食者が真上にいる場合は下向き、真下にいる場合は上向きの垂直インパルスを適用。高度差がほぼない場合は従来の上向きノックバックを維持。
- Entity.applyKnockback(VectorXZ, verticalStrength) の現行Script APIシグネチャに合わせて呼び出し、水平ベクトルと垂直強度を分離。
- 純粋関数テストで水平逃走、真上/真下の脅威、位置データ欠落を検証。
- 公式API参照：[Entity.applyKnockback](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable)。
- Bedrock 26.60実機で負の垂直強度が想定どおり反映されるかは未確認。CI成功と実機挙動は区別して扱う。


## 捕食・逃走対象の最近傍選択（2026-11-30）

- 生態系AIの対象選択が、APIから返るエンティティ配列の先頭一致（`.find()`）に依存していたため、最も近い獲物・捕食者を選ぶ保証がなかった。
- 3D距離を使う共通関数 `getNearestFaunaCandidate` を追加し、捕食対象（1.8ブロック以内）と逃走対象（5ブロック以内）の双方で最近傍個体を選ぶよう変更。
- 高度差も距離に含め、範囲外・位置データ不正の候補は除外。
- 最近傍優先、高度差、距離上限、不正座標をテスト。
- これはAIの対象選択改善であり、Bedrock実機での追跡経路探索や攻撃アニメーション追加ではない。


### 農業・枯死作物の撤去監査（2026-12-02）
- 枯死フラグ `crop_expired` を操作時に先に確認し、収穫UIを拒否する既存挙動を確認。
- 枯死作物を破壊した場合は、上下2ブロック作物の相方ブロックと作物メタデータを撤去し、収穫物・種をドロップしないことを回帰テストで固定。
- 通常作物は成熟状態に応じて収穫物・種をドロップする従来挙動を維持。
- 枯死の内部状態・撤去挙動は実装済みだが、専用の枯死テクスチャ/見た目は未実装。Bedrockのブロック状態とリソースパックのテクスチャ参照を確認したうえで別工程として扱う。
- 今回の検証は静的テスト。Bedrock実機での破壊イベント順序、2ブロック作物の消去、ドロップ抑止は引き続き確認が必要。


## 農業・食品連携とCI修復（2026-12-02）

### 収穫・保存の安全性
- 収穫前のインベントリスナップショット取得を例外保護し、読み取り失敗時は収穫処理を開始しない。
- 出力適用中に失敗した場合は、適用済みスロットを逆順に復元。復元完了なら作物状態を戻し、復元不完全なら重複取得防止を優先して収穫済み状態を維持する。
- 枯死作物は収穫不可・撤去専用とし、上下2ブロック作物の相方と関連メタデータを清掃する。
- 非公式の独自実績ID `first_crop` は使用しない。TFC公式実績IDのみを使う方針を維持。

### 食品・果樹連携
- 既存食品プロファイルに不足していたTFC果物20種類（ベリー類・果樹の実）を追加し、栄養カテゴリ・水分・腐敗速度を食品腐敗ランタイムと同期。
- 腐敗食品は栄養0・水分0・追加腐敗なしのプロファイルとして登録し、アイテム側の消費データも一致させた。
- 食品鮮度UIに20果物と腐敗食品の表示名を追加。リソースパック日本語名も追加。
- 食品プロファイル数は56件。食品データ、アイテム定義、鮮度UIの対応を回帰テストで確認。

### テスト・監査
- 作物ジャーナル再生、二段作物の上下ブロック、収穫ロールバック、枯死撤去、食品プロファイル、果物実績のテストを現行ランタイムAPIに同期。
- 農業植え付け条件の純粋関数で環境引数が省略された場合は必要空間を既定値とし、実ゲーム呼び出しでは実測空間を引き続き使用。
- アイテム/ブロックカタログの登録数を現在の定義ファイル数（アイテム262、ブロック370）に同期。

### 検証結果
- GitHub Actions Node.js 22の全検証・ビルド：成功
- Node.js 24互換性チェック：成功
- Bedrock 26.60実機での農業イベント順序・二段作物破壊・収穫ロールバックは未確認。
- 枯死作物専用テクスチャは未実装。農業全体のJava版TFC 1.21.xとの細部照合も継続課題。


## 農業修正：休眠・生育停止中のNPK吸収を停止（2026-12-02）
- 農業ランタイムの養分サイクルを監査し、気温/水分条件などで成長できず growthDelta が0の作物でも、経過時間だけでNPKを吸収してしまう不整合を確認。
- `advanceCropNutrientCycle` の吸収必要量を active growth 時のみ計算するよう修正。休眠・気候不適合・成長停止中は土壌NPKを消費しない。
- 成長中は従来の288時間スケールと作物別の累積吸収上限を維持。
- `tests/crop-dormant-nutrient-uptake.test.mjs` を追加し、96時間の成長停止でNPKが変化しないこと、成長中はNPKを吸収することを検査。
- コード変更コミット：`c7a8ffa`。テスト追加コミットは別途記録。
- GitHub Actionsの実行結果はまだ取得できていない。Bedrock 26.60実機での休眠/再成長、セーブ復元は未確認。


## 農業修正：収量品質計算に実成長量を使用（2026-12-02）
- 作物の長時間更新処理を監査し、収量品質の養分満足度計算へ、成熟段階で上限処理される前の潜在成長量（growthPoints / 100）を渡している不整合を確認。
- 成熟直前の作物や長い経過時間をまとめて処理する場合、実際の成長量（growthDelta）より大きな値で養分満足度の成長比率を評価する可能性があった。
- calculateCropTotalGrowthDelta へ渡す基準成長量を、成熟上限を適用済みの growthDelta に修正。NPK吸収量・成熟時間・成長ポイント計算そのものは変更しない。
- ランタイム統合テストに、実成長量を使うことと潜在成長量を直接渡さないことを追加。
- コード変更コミット：370421f。回帰テストコミット：027a0da。
- GitHub Actionsの更新後実行結果およびBedrock 26.60実機での収量比較は未確認。


## 農業修正：成熟後の時間をNPK吸収から除外（2026-12-02）
- 長時間更新で作物が更新途中に成熟した場合、NPKサイクルへ更新区間全体のelapsedHoursを渡していたため、成熟後の時間も養分吸収に計上される可能性を確認。
- 作物の保存済み進捗と成長倍率から成熟までの残り時間を算出し、NPKサイクルへ渡す時間を実際の成長時間（activeGrowthHours）に制限。
- 成熟後の残り時間は従来どおり寿命メーターへ計上。成長ポイント・成熟時刻・収量品質の計算順序を整合。
- 収量品質計算も成熟上限適用後のgrowthDeltaを使用するよう修正済み。
- ランタイム統合テストに、成熟後の時間がNPK吸収へ加算されないことを追加。
- コード変更コミット：9b4d60f。回帰テストコミット：1e6ccd7。
- GitHub Actionsの更新後実行結果およびBedrock 26.60実機での長時間オフライン成長は未確認。


## 農業修正：29作物プロファイルの不変化と全件スキーマ検証（2026-12-02）
- CROP_PROFILES は外側の一覧だけ Object.freeze され、各作物定義と nutrientDemand / nutrientEffects は実行時に書き換え可能だった。
- 作物プロファイル本体と2つのネストした養分テーブルも凍結し、ランタイムの参照側が共有定義を誤変更して他の作物処理へ波及するリスクを防止。
- 全29作物について気温・水分の範囲、seed/harvest ID、NPKキー、需要量の非負有限値、養分効果の有限範囲を検証するテストを追加。
- コード変更コミット：3c2dd9d。テストコミット：ea2bfac。
- テスト実行結果およびBedrock 26.60実機ロードは未確認。


## 農業修正：成熟後の成長進捗・水分消費を停止（2026-12-02）
- 前回、成熟後のNPK吸収時間は止めたが、成長進捗と土壌水分消費には全経過時間を使っていた。
- cropTick の進捗加算と水分消費も activeGrowthHours に統一し、成熟に到達した時点以降の時間では作物成長・水分消費・養分吸収が発生しないよう修正。
- 成熟後の経過時間は従来どおり作物の寿命／枯死判定に使用する。
- ランタイム修正：5bf6431。統合テスト：155871d。
- テスト実行およびBedrock 26.60実機確認は未実施。


## 農業監査：作物定義とBedrock登録コンテンツの整合性（2026-12-02）
- 29作物すべての seed / harvest ID を behavior pack のアイテム登録と照合。現時点で未登録IDは0件。
- pumpkin / melon の fruitBlock も対応するブロック定義が存在することを確認。
- crop.json の tfc:crop_type 状態一覧と CROP_PROFILES のキーを完全一致させる回帰テストを追加。これにより、作物定義だけ追加してブロック状態を忘れる／存在しない収穫アイテムを参照する不整合を検出できる。
- テストコミット：dff2911。
- この変更は整合性検査の追加であり、収穫バランス値そのものは未変更。テスト実行・実機確認は未実施。


## 農業回帰テストの仕様同期とCI再検証（2026-12-02）
- GitHub Actions の前回実行で、古いテスト5件が現在の成熟時刻カットオフ仕様と矛盾して失敗していたことを確認。
- 失敗原因は、養分吸収に elapsedHours を要求する古い期待、成熟後の養分吸収を否定するテスト自身の誤った否定アサーション、成長量計算に未制限の growthPoints/100 を要求する古い期待、休眠中にも養分消費を要求するテストだった。
- 回帰テストを activeGrowthHours / 実際の growthDelta に同期し、休眠中は吸収・供給が発生せず、成長中のみ養分交換が発生することを検証する形に更新。
- 関連テストコミット：01e36b2、7941f06、8d0b657、a09fed5。
- CI実行 46856259534：Node.js 22 の完全検証・全テスト・Bedrockパックビルド・ビルド検証・参照グラフ生成が成功。Node.js 24互換性チェックも成功。
- CI成功は自動検証結果であり、Bedrock 26.60の実機・Realmでの動作確認を意味しない。


## 農業監査：カボチャ・メロン果実ブロックの収穫接続（2026-12-02）
- pumpkin / melon の作物プロファイルが `spreading: true` と各 `fruitBlock` を参照し、成熟後に隣接する果実ブロックを生成する既存実装を確認。
- 果実ブロック破壊イベントが `tfc:pumpkin` / `tfc:melon` を各1個生成すること、対応ブロックJSONと収穫アイテムJSONの識別子が一致することを自動テストで固定。
- 既存の上限（株の周囲2個）、生成候補の地面条件、成熟後の生成呼び出しも既存回帰テストで確認。
- テストコミット：`08fc535`。
- GitHub Actions実行 `46856990015`：Node.js 22完全検証、全テスト、Bedrockパックビルド、参照グラフ生成、成果物アップロードが成功。Node.js 24互換性チェックも成功。
- 実機での果実生成確率・破壊イベントによるドロップ数は未確認。テストはコード/JSON接続の自動検査。


## 農業監査：二段作物6種類の植え付け空間テスト（2026-12-02）
- `twoBlock: true` の全作物（maize / green_beans / tomato / sugarcane / jute / papyrus）をカタログから抽出して検証。
- 1ブロックしか空いていない場合は `insufficient_space` で拒否し、2ブロック空間がある場合は受け入れることを純粋関数テストで確認。
- 支柱を要求する作物については支柱条件を満たした状態で空間条件だけを比較し、テストの判定対象を明確化。
- テストコミット：`1f917f7`。
- GitHub Actions実行 `46857263357`：Node.js 22完全検証・全テスト・Bedrockパックビルド・参照グラフ生成・成果物アップロード成功。Node.js 24互換性チェック成功。
- この検査は植え付け条件の純粋関数を対象とする。Bedrock 26.60実機でのブロック配置・上半分生成・破壊連動は既存の静的テストとは別に実機確認が必要。


## 農業監査：全作物NPK需要と土壌効果の整合性（2026-12-02）
- 29作物プロファイルについて、N/P/Kの需要値が正で有限、土壌効果値が -1〜1 の範囲であることをテスト化。
- 負の土壌効果は対応する養分需要を必須とし、正の土壌効果と同一養分の需要が同時に定義されないことを検査。
- テストコミット：`bb814f2`。
- GitHub Actions実行 `46857643760`：Node.js 22完全検証・全テスト・Bedrockパックビルド・参照グラフ生成・成果物アップロード成功。Node.js 24互換性チェック成功。
- このテストはプロファイル定義の内部整合性を検査するもので、実際の土壌消費量・作物収量がTFC公式数値と完全一致することを保証するものではない。


## 農業監査：全29作物の収穫可能段階（2026-12-02）
- `canHarvestCrop` の収穫条件を全29作物プロファイルに対して検証するテストを追加。
- 果実拡散型（カボチャ・メロン）は親株を直接収穫できず、ピッキング型（赤・黄パプリカ）は成長段階2から収穫可能、通常作物は段階3で収穫可能であることを確認。
- 特殊収穫方式（拡散型・ピッキング型）の重複指定も禁止。
- テストコミット：`f098f79`。
- GitHub Actions実行 `46858649922`：Node.js 22全検証、Bedrockパックビルド、参照グラフ生成が成功。Node.js 24互換性チェックも成功。成果物アップロードの最終完了確認は別途必要。
- 実機での収穫操作・季節進行の確認は未実施。


## 果樹・ベリー類：全20種の季節カレンダー検証（2026-12-02）
- `tests/fruit-plant-service.test.mjs` に全20種×12か月の初期ライフサイクル照合を追加。
- 結実期のみ初期果実数を保持し、その他の季節では果実数が0になることを検査。
- 96日周期の年越し後も状態が有効で、休眠時に果実数が残らないことを検証。
- 最初のCI実行でテスト側の `FRUIT_PLANT_PROFILES` import漏れを検出。importを修正し、再実行で解消。
- 修正コミット：`7ba4e0d`。
- GitHub Actions実行 `46859170881`：Node.js 22全検証、Bedrockパックビルド、参照グラフ生成、成果物アップロード成功。Node.js 24互換性チェック成功。
- 注意：今回確認したのは季節データとサービスロジック。20種すべてがゲーム内に配置可能なわけではなく、現行ランタイム統合は10種のベリー茂みに限られる。果樹苗木・果樹の実際の生成処理と、クランベリー・バナナ等の配置/水辺条件は未統合。


## 果樹苗木：成長日数の成熟境界を修正（2026-12-02）
- 果樹苗木サービスの成熟判定が `accumulatedGrowthDays > growthDays` となっており、設定日数ちょうどでは成熟せず、実際には1日余分に必要となる境界不整合を確認。
- 成長日数に達した時点で成熟判定する `>=` に修正。気候判定も設定成長日数到達時に行う。
- サクランボの境界テストと、果樹8種類すべての設定成長日数・休眠停止・成熟時気候判定テストを同期。
- ロジック修正コミット：`fb2014e`。テスト更新コミット：`c5b516e`。
- GitHub Actionsの最新コミットでの完了結果は未確認。Bedrock 26.60実機で苗木の配置・樹木生成・収穫は未実装/未確認。


## 果樹苗木：8種のゲーム内配置と成長ランタイムを追加（2026-12-02）
- 公式果樹8種（cherry / green_apple / lemon / olive / orange / peach / plum / red_apple）に苗木ブロック定義と対応する植え付けアイテムを追加。
- 各苗木ブロックに growing / mature / dead の状態を定義し、専用カスタムコンポーネントから苗木サービスを呼び出すようランタイムへ接続。
- 苗木状態はディメンション・座標単位のワールドDynamic Propertyへ保存。時間経過、季節休眠、設定成長日数、成熟時の気候適合判定を反映。
- 成長状態の表示操作を追加。成熟時は「成長完了（樹木化処理は未実装）」と明示し、樹木が生成されたように偽装しない。
- 日本語表示名と8種すべてのブロック/アイテム/ランタイム接続テストを追加。
- ランタイム修正コミット：`9cf1410`。苗木定義・表示名・統合テストは各ファイル単位でコミット済み。統合テストコミット：`7d33d54`。
- GitHub Actionsの統合テスト結果は確認待ち。Bedrock 26.60実機での配置・成長・セーブ再読込は未確認。
- 未完了：苗木成熟後の公式樹木構造生成、果樹ブロックの季節別結実/収穫接続、適切な苗木専用テクスチャ。現状の苗木見た目は既存作物テクスチャを仮使用。


## 果樹苗木：破壊時データ破棄と状態同期の最適化（2026-12-02）
- 苗木を破壊して同じ座標に植え直した際、旧苗木の成長データが残って即時成熟扱いになる可能性を修正。
- `tfc:fruit_tree_sapling` に `onBreak` を追加し、座標・ディメンション単位のDynamic Propertyを破棄。
- ブロック状態が変わっていない場合はPermutationを書き換えず、定期tick時の不要な更新を抑制。
- 破壊時データ削除と状態同期の統合テストを追加。
- ランタイム修正：`9eb5aac`。テスト：`efd81c5`。
- GitHub Actionsの完了結果は確認待ち。実機での破壊・再植え付け試験は未実施。


## 果樹苗木CI失敗の修正（2026-12-02）
- 8種の成長テストが「植え付け後の経過日数」と「実際に成長可能な日数」を混同していたため、各樹種の季節カレンダーを進めて成熟を検証する方式へ修正。
- 休眠テストは全樹種の実際の休眠月を参照するよう修正（固定の7月を全樹種に適用しない）。
- ランタイムのimport文字列テストを実際のimport構成に合わせて修正。
- 苗木アイテムが `items/plant/` サブディレクトリにあるのに、登録監査が直下のみを走査していた問題を修正。アイテム/ブロックを再帰走査し、カタログ数をアイテム270・ブロック378へ更新。
- 修正コミット：`61b47f1`（ランタイム検証）、`6c6c9e2` / `2e7eb48`（季節成長テスト）、`ee4ceb5` / `cb12f2b`（再帰監査・カタログ）。
- これら修正後のCI完了結果は確認待ち。


## 果樹8種の結実・収穫ロジック検証を拡張（2026-12-02）
- 8種すべてについて、プロファイルで定義された結実月に果実状態を作成でき、収穫後に健康状態へ戻り、果実数が0になることをテスト。
- 苗木の成熟テストは暦年をまたぐ季節進行を含めて修正し、休眠月を樹種ごとの定義から取得する。
- 追加テストコミット：`f7e09c5`。CI結果は確認待ち。


## 果樹苗木：破壊時ドロップ処理を追加（2026-12-02）
- 苗木ブロック破壊時に、対応する苗木アイテムを1個ドロップする処理を追加。
- 既存の成長データ削除と同じ `onBreak` コールバックで処理し、破壊後に同じ座標へ植え直しても古い成長状態を引き継がない。
- ランタイム：`ed5e364`。ドロップ統合テスト：`3611999`。
- 最新コミットのGitHub Actionsは待機中。

## 農業：29作物のField Guide分類を統合（2026-12-07）
- 公式TFC Field Guide 1.21系の作物ページを照合し、29種すべてに分類メタデータを追加。
- 分類は穀物、豆類、野菜、広がる野菜、摘み取り野菜、被覆作物、その他の7区分。
- 作物状態UIに日本語分類を表示し、分類値をスキーマ検証する回帰テストを追加。
- 参照： https://terrafirmacraft.github.io/Field-Guide/ja_jp/food/crops.html
- 分類はプレイヤー向け情報であり、成長・収穫計算の数値には影響させない。

## 農業データ同期修正：作物分類カタログ（2026-12-07）
- 前回追加した29作物のcategoryが実行時canonical moduleにのみ存在し、data/crops.jsonの生成ミラーに反映されていない不整合を確認。
- data/crops.jsonへ29種すべてのcategoryを同期。
- crop-runtime-connectionテストへ、作物ID・分類・種・収穫物・各種挙動フラグのcanonical/mirror一致テストを追加。
- 既存のitem registrationテストはすでに全29種の種/収穫物IDとitem atlas iconを検査しているため、重複する別監査は作らず、同期漏れを優先修正。

## 農業監査：内部アイテムカタログと全作物実績の照合（2026-12-07）
- 29種すべてのcrop profileについて、seed/harvest IDがitem-catalog.jsonに存在することを照合。欠落なし。
- 29種すべてのseed IDがruntimeのTFC_ALL_CROP_SEED_ITEMS（全作物実績トラッカー）に含まれることを照合。欠落なし。
- tests/crop-item-registration.test.mjsへ、item-catalogとのseed/harvest整合性および全作物実績トラッカーとのseed整合性を検査するテストを追加。
- 種・収穫物のBehavior Pack登録とitem atlas iconの既存テストに加え、内部カタログと実績トラッカーまで横断監査できるようにした。

## 農業UI：収穫見込みと種回収の事前表示（2026-12-07）
- 作物状態画面に、現在の累積品質から算出した収穫見込み個数を表示。
- 通常作物（基礎収量3）、ジャガイモ（2）、摘み取り作物（1）の実際の収穫計算と同じ基礎値を使用し、未成熟時は個数を表示しない。
- 収穫後の種回収について、通常作物は種1個、摘み取り作物は株を残すため追加種回収なしと明示。
- UI表示と実際の収穫処理の計算式が一致する回帰テストを追加。ゲーム内実機表示は未確認。


## 農業修正：成熟後の経過時間を収量品質評価から分離（2026-12-07）
- 収穫サイクル監査で、成熟前に成長を完了した後の経過時間まで、収量品質の養分満足度比率へ含めている不整合を確認。
- 枯死/寿命判定には更新区間全体の成長ポテンシャルを引き続き使用し、成熟後の時間が作物寿命へ進む挙動は維持。
- 収量品質評価専用に `activeGrowthTotalDelta` を追加し、成熟までの実成長時間だけを分母へ使用。成熟後の時間で品質が不当に押し上げられないよう修正。
- 収穫後リセットは作物側の累積吸収量・品質・進捗のみを初期化し、土壌NPKは別Dynamic Propertyとして保持される既存構造を確認。摘み取り作物はage 1から再成長し、通常作物はage 0から再植え付け可能。
- 回帰テストで「寿命計算は全経過時間」「収量品質は実成長時間」の分離を検査。
- GitHub ActionsとBedrock 26.60実機での最終確認は変更後に実施。


## 農業気候：季節別降水量を土壌水分へ接続（2026-12-07）
- TFC 96日暦の季節降水変動を、既存の降雨イベントによる土壌水分補給へ接続。
- 南北半球で雨季・乾季の位相を反転し、同じ緯度モデルに沿う季節変化を表現。
- ワールド離脱中の長時間更新は、現在の季節係数を全期間へ遡及適用せず、経過期間の日単位サンプル平均を使用。96日以上の経過では完全な年周期平均（係数1）へ戻す。
- 地域ごとの降水振幅は未接続のため、現段階では正規化振幅0.25の明示的な近似値を使用。TFCの地域気候サンプラー・ワールド設定と統合する工程は残る。
- 単体テストで南北半球の反転、年間平均の維持、96日以上の長期経過を検証。Bedrock 26.60実機での降雨・水分変化は未確認。


## 農業NPK仕様の公式ソース照合を再反映（2026-12-10）
- 以前の「休眠・生育停止中はNPK吸収を停止」という12月2日の実装判断は、TFC 1.21.x `CropHelpers.growthTickStep` の挙動と一致しないことを再確認したため、後続修正で置き換えた。
- 作物が存在する間は、成長停止中も経過時間に応じて養分を消費する。気温・水分などの条件が戻っても、停止中に消費した養分は累積吸収量に保持される。
- ただし土壌への正の養分生産は、作物が実際に成長した分だけ発生する。水分消費と成長進捗も引き続き実成長時間で計算する。
- 2026-12-10の実装・テスト・調査資料を最新の仕様記録とする。過去の「休眠中は消費しない」という記述は履歴であり、現在の挙動を表さない。


## 農業肥料：TFC 1.21.x公式NPK値との再照合（2026-12-10）
- 公式Field Guideの肥料一覧と生成済み bone_meal.json の双方を確認し、骨粉はリンを0.1補給する既存実装が正しいことを再確認。ドキュメントのカスタムデータ例にあるカリウム表記とは食い違うため、Field Guideと生成済みデータを優先する。
- 既にアイテム登録・カタログ登録済みだった硝石粉末（tfc:powder/saltpeter）を肥料として接続。窒素0.1、カリウム0.4を補給する。
- 既存の堆肥（N0.2/K0.2）、木灰（P0.1/K0.2）、シルバイト（K0.5）は公式Field Guide値と一致することを確認。
- 内部NPKスケール（0〜100）では公式値を×100して保持。ランタイム肥料表・正規JSON・アイテム登録・カタログ登録の一致テストを追加。
- 参照：TFC 1.21.x Field Guide生成元 resources/generate_book.py（Fertilizers entry）、公式肥料データ。
- Minecraft Bedrock 26.60実機での使用確認は未実施。

- 同じ監査で8種類の土壌肥沃度倍率（Entisol 1.0、Andisol/Fluvisol/Alfisol 1.1、Mollisol 1.2、Podzol/Aridisol 0.9、Oxisol 0.8）がField Guide記載と一致することを確認。倍率は肥料と作物による養分再供給へ適用し、同じNPK量なら土壌クラスだけで作物成長速度が変わらないことを回帰テストで固定。
- 土壌クラス自体の割当ては現在BedrockバイオームIDからの近似推定。TFC地形・土壌生成が最後の工程のため、正確な地理分布への接続は地形実装時に行う。


## 農業収穫：インベントリ配送計画を純粋サービスへ分離（2026-12-14）
- 収穫物の配布処理を監査し、出力計画とBedrockインベントリAPIによる実適用が同じ関数に混在していたため、計画部分を `crop-harvest-inventory-service.mjs` へ分離。
- 全出力の空き容量を先に検査し、容量不足時は操作リストを空で返す all-or-nothing の計画に変更。適用前に複数出力（収穫物・種）をまとめて予約する。
- 鮮度Lore付き食品スタックには混ぜず、通常スタックだけを再利用。スロット上限と元数量を計画に保持し、実適用時のロールバック情報として使用。
- ランタイムは純粋サービスの計画を受けてからインベントリを変更し、途中失敗時は適用済みスロットを逆順で復元。復元不完全時は従来どおり重複取得防止を優先。
- 新規単体テスト5件：既存スタック補充、複数出力の事前予約、鮮度Loreスタック保護、複数出力のスロット競合防止、不正入力/容量上限の拒否。
- これは計画ロジックと静的回帰テストの改善。Bedrock 26.60実機のInventory APIでの例外・ロールバックは未確認。GitHub Actionsの結果確認待ち。


## 農業：土壌肥沃度の互換性監査（2026-12-14）

- 土壌肥沃度クラスの許可値チェックで使用していた `Object.hasOwn` を `Object.prototype.hasOwnProperty.call` に置き換え、Bedrock の組み込み JavaScript ランタイムで新しめの静的メソッドに依存しない形へ変更。
- 8種類の登録済み肥沃度クラスを維持しつつ、`toString` / `constructor` / `__proto__` / 未登録値を既定値 `entisol` に正規化する回帰テストを追加。
- GitHub Actions の Node 22/24 検証と CodeQL は前回の収穫配送変更で成功。今回の変更分は新しい CI 実行で確認中。
- Minecraft 26.60 実機での API ランタイム確認は未実施。


## 公式TFC 1.21.xとの再照合：自動採食の撤去（2026-12-21）

- 公式 `TFCAnimalProperties.mobInteract/eatFood/isFood` と `LivestockAi`、`PreyAi` を再確認。
- 公式家畜の給餌は、プレイヤーが対象個体に対して、種別の食物タグに一致するアイテムを使う処理。家畜AI・野生の獲物AIには、草ブロック採食やドロップアイテムの自動摂取行動が登録されていない。
- 以前のBedrook実装にあった、周辺の草/植物ブロックを消費する採食、鳥類の地上ついばみ、落ちている食物を拾って食べる処理は、公式TFC 1.21.xの再現ではない近似だったため、ランタイムから撤去。
- 種別の食物データとプレイヤーによる手動給餌は維持。水場の近傍検出は食物取得とは別処理として残した。
- `grazeBlocks` のプロファイル項目と、使用されなくなった `grazeAnimal` 状態ヘルパーも削除。AI監査レポートから地上採食を実装済み能力として数える処理を除去。
- 旧日付の進捗記録にある自動採食の説明は、当時の近似実装の履歴であり、現行仕様ではない。

### 検証状態
- 公式Javaソースの静的照合：完了。
- GitHub Actions：このPRの再実行待ち。
- Bedrock 26.71実機での手動給餌、セーブ復元、マルチプレイ挙動：未検証。