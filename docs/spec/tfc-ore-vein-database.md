# TFC 1.21.x 鉱脈データベース

更新日：2026-11-29  
基準：公式 TerraFirmaCraft `1.21.x` ブランチ  
取得対象：`src/main/resources/data/tfc/worldgen/configured_feature/vein/*.json` および配置用tag

## 現行データ

`packs/behavior_pack/data/ore-vein-profiles-1.21x.json` に、公式configured-featureディレクトリの **52種類すべて**を抽出した。ランタイム用の `core/ore-vein-profiles.mjs` にも同じ52件を反映し、以下を保持している。

- ID、形状タイプ、rarity、density、Java側min_y/max_y、size、height
- 母岩リストと配置グループ（通常、montane、river、collisional_mountains、kaolin）
- Disc/Cluster/Pipeの形状パラメータ（Pipeのradius/skew/slant/signを含む）
- project、project_offset、near_lava、random_name
- Indicatorのdepth、rarity、地下indicatorの試行条件とブロック

形状タイプは4系統。
- Disc：2D Metaballsによる層状鉱脈
- Cluster：3D Metaballsによる塊状鉱脈
- Pipe：傾き・ねじれ・先細りを持つパイプ状鉱脈
- Kaolin Disc：カオリン専用のDisc。地表投影と独自置換処理を持つ

## 重要なバージョン差

以前の監査メモはTFC 3.2.26のデータを参照していた。今回の対象はTFC 1.21.xであり、値が異なる鉱脈があるため、古い表を1.21.xの根拠として使わない。たとえば、1.21.xのmontane cassiteriteはrarity 2、Y 80～300、size 15。旧版の値を流用していない。

## 実装状況

- 52件のconfigured-feature定義を抽出し、データ構造検査を追加。
- ランタイム用profile catalogueを1.21.xへ更新。
- Disc/Cluster/Pipeの形状パラメータ生成と座標ごとのchance評価を追加。
- 候補座標の列挙機能を追加。範囲は呼び出し側が明示し、host置換と最終乱数rollは別工程としている。
- 鉱脈配置tagのグループと、公式RockLayerSettingsの岩石層グラフを別データとして保持。

## Bedrock移植上の制約

- Javaのmin_y/max_yは元の座標値のまま保存している。Bedrockの高さ範囲や地表相対深度への変換は未実装。
- rarity/densityはTFCのFeature配置・試行方式と結びつくため、Bedrockの配置確率へ直接コピーしない。
- Pipeの半径端部noise、Java XoroshiroとBedrock乱数の完全一致、world seed/chunk placementとの統合は未完了。Pipeのchance関数にはedgeNoise入力を用意し、未接続時は0として扱う。
- 母岩置換のweighted outputは、52件の配置定義からhost-rock集合を抽出した段階。各岩石ごとの全weighted replacement blockとBedrock側ブロック登録の完全接続は未完了。
- Indicatorの実配置、地下indicatorの探索、地表投影、near-lava判定、地域タグによるworldgen配置は未接続。
- したがって、現段階は「公式データベース＋地質グラフ＋鉱脈形状計算」の基盤完成であり、Bedrockの鉱脈生成Featureがゲーム内で生成される完成状態ではない。

## 公式一次資料

- [TFC 1.21.x configured feature vein directory](https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x/src/main/resources/data/tfc/worldgen/configured_feature/vein)
- [TFC 1.21.x vein placement tags](https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x/src/main/resources/data/tfc/tags/worldgen/placed_feature/in_biome/veins)
- [TFC 1.21.x vein feature implementation](https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x/src/main/java/net/dries007/tfc/world/feature/vein)
- [TFC 1.21.x overworld preset](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/worldgen/world_preset/overworld.json)
- [TFC 1.21.x RockLayerSettings](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/world/settings/RockLayerSettings.java)
- [TFC Field Guide: Geology](https://terrafirmacraft.github.io/Field-Guide/20/en_us/the_world/geology.html)
