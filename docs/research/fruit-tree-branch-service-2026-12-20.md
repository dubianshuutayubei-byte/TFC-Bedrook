# 果樹枝接続サービス（2026-12-20）

## 実装範囲

`fruit-tree-branch-service.mjs` に、TFC 1.21.x の枝・苗木ルールを純粋関数として切り出した。MinecraftワールドAPIを呼ばず、呼び出し側が分類した隣接ブロック情報のみを受け取る。

- 上下左右の枝接続状態の分類
- 枝の生存判定（下側支持、隣接枝の下側支持、長い横枝の継続）
- 枝上に置く苗木の条件（枝段階0–1かつ水平接続あり）
- 接ぎ木の上限（枝上3、本来の地面側4）
- オフハンドのナイフを必要とする接ぎ木条件

## 公式ソースとの対応

- `PipePlantBlock.updateShape/getStateForPlacement/canSurvive`
- `FruitTreeBranchBlock.testDown/testUp/testHorizontal/canGrowLongSideways`
- `FruitTreeSaplingBlock.maySplice/canSurvive`

公式ソース:
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/PipePlantBlock.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeBranchBlock.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeSaplingBlock.java

## 安全上の設計

- `unknown` は支持ブロックとして扱わない。チャンク未ロードや取得失敗を「空気」や「枝」と推測しない。
- この段階ではBedrockブロックJSON、ランタイム、既存の固定樹形処理を変更しない。
- Bedrock 26.60でカスタム状態の接続同期・更新イベントを実機確認してからランタイム統合する。
- これはルールサービスのテストであり、ゲーム内ブロック挙動の検証ではない。


## 枝の成長間隔（本家デフォルト値の照合）

- TFC 1.21.x の `ServerConfig.java` は `fruitBranchGrowthTicks` の初期値を `5 * ICalendar.PLAYER_TICKS_IN_DEFAULT_DAY` と定義する。
- `ICalendar.java` の `PLAYER_TICKS_IN_DEFAULT_DAY` は `60 * 20 * 24 = 24,000`。
- HOURS_IN_DAY は24、PLAYER_TICKS_IN_DEFAULT_HOUR は1,200なので、1日分は28,800プレイヤーティック。よって初期値は **144,000プレイヤーティック（標準日換算5日）**。
- Bedrock側サービスに `FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS` として定数化し、回帰テストを追加した。
- これは本家の設定初期値との一致確認であり、Bedrockランタイムの枝成長を有効化したものではない。設定変更可能性、気候判定、枝先単位の成長状態、配置・ロールバック統合は別途必要。

公式参照:
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/config/ServerConfig.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/util/calendar/ICalendar.java


## 枝の気候ゲート（純粋判定）

- evaluateFruitTreeBranchClimate() を追加し、本家 GrowingFruitTreeBranchBlock.randomTick() の判定を純粋関数化した。
- 水分量・平均気温は種ごとの ClimateRange の上下限を含む範囲で判定する（checkBoth(..., false) と同じく wiggle は適用しない）。
- 範囲外では成長カウンターをリセットする。サンプル不足・未取得時はリセットせず defer とする。
- natural=true は本家同様、気候判定を迂回する。
- Bedrockランタイムの水分量・平均気温サンプリングには未接続。ゲーム内一致確認も未実施。
- 公式参照: GrowingFruitTreeBranchBlock.randomTick() と ClimateRange.checkBoth()（TFC 1.21.x）。


## 苗木成熟時の初期 sapling_count

- 公式 FruitTreeSaplingBlock.createTree() は地面上の苗木では既存の SAPLINGS 値を引き継ぐ。
- 既定の1本苗木の場合、50%の確率で内部 sapling 数を2に増やす。
- 枝上に植えた苗木は内部値3を使う。
- Bedrock側の苗木ブロックには SAPLINGS スタック状態がまだないため、地面上の既定値1を前提に50%で1または2を設定する。
- 枝上の苗木配置・接ぎ木経路は別監査対象。今回の初期生成処理は地面上の苗木のみを対象とする。
- 公式参照: FruitTreeSaplingBlock.createTree()（TFC 1.21.x）。


## 枝上に植えた苗木の成熟初期状態

- 成熟時に苗木の1ブロック下が果樹枝なら、枝上配置として初期 branch_stage=1、sapling_count=3 を設定する。
- 地面上では branch_stage=0 とし、既定苗木数1から50%の確率で2へ増やす。
- createFruitTreeSaplingMatureBranchState() に分離し、乱数値を引数で渡してテスト可能にした。
- 接ぎ木操作・ナイフ条件の処理には変更を加えていない。


## 枝上に置いた苗木の生存判定

- 本家TFC 1.21.xでは、真下が果樹枝の場合、枝段階が2より大きいと苗木は生存できない。
- 枝段階が0または1でも、枝の水平接続のうち少なくとも1方向が有効である必要がある。
- Bedrock版では苗木の定期tickで真下の枝状態を確認し、条件を満たさない枝上苗木を除去する。読み取り不能時は削除せず次回へ延期する。
- 通常の土壌上の設置可否はこの枝専用判定の対象外。別途、TFCのBushBlock基準との照合が必要。

## 通常土壌上の苗木支持判定

- TFC 1.21.x の `FruitTreeSaplingBlock.canSurvive()` は、枝上の特別条件を先に判定し、それ以外はバニラ `BushBlock` の生存条件、または `tfc:bush_plantable_on` タグを許可する。
- 本家タグは `#minecraft:dirt`、`#tfc:farmlands`、`#tfc:clays` の3系統。
- Bedrock側はタグをそのまま参照できないため、現行バニラ土壌IDとTFCのfarmland/clay系IDを明示した純粋関数で照合する。
- 読み取り不能な下ブロックは既存どおり defer。既知の非対応ブロック上では苗木を除去する。
- TFC 1.21.x公式参照:
  - FruitTreeSaplingBlock.canSurvive(): https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeSaplingBlock.java
  - bush_plantable_on: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/tags/block/bush_plantable_on.json
  - farmlands: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/tags/block/farmlands.json
  - clays: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/tags/block/clays.json
- 注意: TFC clay系ブロックIDは将来の対応用に含めている。現行Bedrock BPに未登録のIDはワールド内では出現しない。

## 果樹の成熟・枝成長に使う気候地点

- TFC 1.21.x の `FruitTreeSaplingBlock.randomTick()` は `stemPos` を取得し、`stemPos.below()` の水分と `Climate.getAverageTemperature(level, stemPos)` の年平均気温で成熟直前の適性を判定する。
- `GrowingFruitTreeBranchBlock.randomTick()` も枝の根元を基準にした水分と `Climate.getAverageTemperature(level, pos)` の年平均気温で成長を継続するか判定する。
- Bedrock側は幹位置の推定、根元土壌の保存水分、バイオーム年平均気温と高度補正を使用するよう更新。枝上苗木の幹位置は本家 `findBaseOfTree()` の水平枝探索・下方向探索を安全な64ブロック上限付きで近似。
- 本家のチャンク気候データをBedrockに完全移植したものではない。バイオーム年平均気温・降水量からの推定と、土壌シミュレーション値を組み合わせた互換近似。
- 公式参照:
  - https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/FruitTreeSaplingBlock.java
  - https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/common/blocks/plant/fruit/GrowingFruitTreeBranchBlock.java
  - https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/util/climate/OverworldClimateModel.java
