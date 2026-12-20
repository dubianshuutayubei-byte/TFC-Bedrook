# 果樹の上方向枝成長（2026-12-20）

## 公式値
TFC 1.21.x の ServerConfig.java は fruitBranchGrowthTicks の既定値を
5 * ICalendar.PLAYER_TICKS_IN_DEFAULT_DAY と定義する。
ICalendar.PLAYER_TICKS_IN_DEFAULT_DAY は 60 * 20 * 24 なので 144000 ticks。
新しい成長枝には、余剰サイクルに応じて 5 * ICalendar.CALENDAR_TICKS_IN_DAY を加算する。
CALENDAR_TICKS_IN_DAY は 1000 * 24 = 24000。

## Bedrock側の実装
- 成長対象は branch_role=growing_tip のみ。
- 気候判定後、144000 tick の完了サイクルを消費する。
- 上方向の対象・2ブロック先・上部の水平4方向を事前確認する。
- 空気または同樹種の果樹葉だけを成長可能な空間として扱う。
- 成長時は既存先端を body にし、その上に growing_tip を生成する。
- 新しい枝の下接続・既存枝の上接続を設定する。
- 空いている隣接位置に同樹種の葉を追加する。
- 部分配置失敗時は枝・葉・保存状態を可能な範囲でロールバックする。
- 水平分岐は苗木数（接ぎ木）に依存する公式仕様のため、別途安全な機構設計を行うまで実装しない。

## 未確認
NodeテストとパッケージCIは実行対象だが、Bedrock 26.60実機での Script API ブロック更新・葉状態・チャンク境界の動作は未確認。
