# 開発タスクキューと進捗集計

## 目的
`automation/development-queue.json` をタスク状態の機械可読な台帳として扱い、同じ情報から進捗Markdownを生成する。完了率を根拠なく推測せず、PR上の実装・main統合・Bedrock実機確認を別状態にする。

## 状態
- `planned`: 未着手
- `needs_reference_audit`: 公式TFC仕様・実装との照合が必要
- `audited_gap`: 不足を確認済み、実装前
- `in_progress`: 実装中
- `implemented_in_open_pr`: PRに実装あり、未マージ
- `merged`: mainへ統合済み
- `runtime_verified`: Minecraft Bedrock 26.60実機で確認済み
- `blocked`: 依存・仕様・環境などで停止

## 使い方
```bash
npm run report:progress
npm test -- tests/development-progress-report.test.mjs
```

生成先: `automation/reports/development-progress.md`

## 運用ルール
1. タスク追加・状態変更はJSON台帳を更新する。
2. PRが開いているだけなら `implemented_in_open_pr`。マージ後に `merged`。
3. 実機確認を実際に行った場合だけ `runtime_verified`。
4. Issue本文・PR・テストの根拠が変わったら notes も更新する。
5. 地形生成は全非地形システムの安定後までキューに追加しない。
6. この集計は登録済みタスクの状態集計であり、アドオン全体の完成率ではない。
