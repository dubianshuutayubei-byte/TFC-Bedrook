# TFC 1.21.x 鉱脈データベース

更新日：2026-11-29  
基準：公式 TerraFirmaCraft `1.21.x` ブランチ  
取得対象：`src/main/resources/data/tfc/worldgen/configured_feature/vein/*.json`

## 現行データ

`packs/behavior_pack/data/ore-vein-profiles-1.21x.json` に、公式ディレクトリの **52種類すべて**を抽出した。各レコードにはID、鉱脈形状、rarity、density、Java側のmin_y/max_y、size、母岩リスト、indicator設定（存在する場合）を保持している。

- Disc：層状・円盤状
- Cluster：塊状
- Pipe：パイプ状
- Kaolin Disc：専用のカオリン鉱床

## 重要なバージョン差

以前の監査メモはTFC 3.2.26のデータを参照していた。今回の対象はTFC 1.21.xであり、値が異なる鉱脈があるため、古い表を1.21.xの根拠として使わない。たとえば、1.21.xのmontane cassiteriteはrarity 2、Y 80～300、size 15。旧版の値を流用していない。

## 移植上の制約

- Javaのmin_y/max_yは元の座標値のまま保存している。Bedrockの高さ範囲や地表相対深度への変換は未実装。
- rarity/densityはTFCのFeature配置・試行方式と結びつくため、Bedrockの配置確率へ直接コピーしない。
- 母岩は公式JSONの `tfc:rock/raw/*` の置換対象から抽出。Pipe dike等がgravel/hardenedも置換する場合でも、基本母岩一覧はraw rockの集合で正規化している。
- Indicatorの配置と地下鉱脈の位置関係、地域条件、鉱脈生成順序は次の統合工程で接続する。
- 52定義の抽出と構造検査は完了したが、Bedrockの鉱脈生成Featureとして実際に生成する工程は未完了。

## 公式一次資料

- [TFC 1.21.x configured feature vein directory](https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x/src/main/resources/data/tfc/worldgen/configured_feature/vein)
- [TFC 1.21.x overworld preset](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/generated/resources/data/tfc/worldgen/world_preset/overworld.json)
- [TFC 1.21.x RockLayerSettings](https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/world/settings/RockLayerSettings.java)
- [TFC Field Guide: Geology](https://terrafirmacraft.github.io/Field-Guide/20/en_us/the_world/geology.html)
