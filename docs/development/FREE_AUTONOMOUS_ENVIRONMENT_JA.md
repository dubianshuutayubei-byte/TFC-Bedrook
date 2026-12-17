# 無料自律メンテナンス環境

## 目的
iPad / iPhone からGitHubを使い、2時間ごとの検証・安全な既存整形・ビルド・結果保存を自動実行する。変更とレポートは `automation/free-autonomous-dev` ブランチだけに保存し、`main` は直接変更しない。

## 現在の自動処理
1. 2時間ごとに起動する（UTC基準。日本時間でも2時間間隔）。
2. Node.js 22で開発依存をインストールする。
3. 既存の `npm run fix` を実行する。
4. `npm run verify` でJSON、manifest、API型、参照整合性、各種テストを検証する。
5. 検証成功時に.mcaddonをビルドして検証する。
6. `automation/reports/latest.md` に結果を保存する。
7. 検証・ビルド成功時だけ整形済み変更も含めて専用ブランチへコミットする。失敗時はレポートだけ保存する。

## 重要な制約
- GitHub Actionsは自動実行環境であり、それ自体は生成AIではない。
- 無料・APIキーなしで、AIが定期実行新機能を考案して実装し続ける仕組みにはなっていない。このワークフローは検査・既存の安全な整形・ビルド・報告を自律実行する。
- LLMによるコード生成を追加する場合は、利用できる無料枠・利用規約・APIキーの保管方法を別途確認する必要がある。秘密情報をコードやログへ書かない。
- テスト成功はMinecraft実機での動作保証ではない。Bedrock 26.60の新規テストワールドで確認する。
- 自動変更の対象は専用ブランチだけ。mainへの自動マージ、セーブデータ形式の変更、既存データの破壊的変更は行わない。

## 有効化手順
GitHub Actionsの `schedule` はデフォルトブランチ上のworkflowだけを定期起動する。したがって、この専用ブランチのワークフローを毎晩動かすには、内容を確認したうえでPull Requestを作成し、デフォルトブランチへ取り込む必要がある。取り込み後も、コードの自動変更先は専用ブランチのまま。

## 手動実行
GitHubリポジトリ → Actions → TFC-Bedrook Free Autonomous Maintenance → Run workflow。

## Copilotの定期自動起動に関する公式制約（2026-12-17確認）

GitHub公式ドキュメントでは、Copilot cloud agentのAutomations（スケジュール・イベント・APIによる自動起動）は、Copilot Pro / Pro+ / Max / Business / Enterpriseが対象で、プライベートまたは内部リポジトリでのみ利用できる。公開リポジトリでは利用できず、Copilot Freeも対象プランに含まれない。

このリポジトリは公開リポジトリのため、現状の「無料優先・公開リポジトリ」の条件を維持したまま、公式Copilot Automationsで2時間ごとにAIコーディングを自動起動することはできない。

現実的な運用は次のとおり。
1. GitHub Actionsの定期ワークフローは、検査・安全な整形・ビルド・レポートを担当する。
2. AIによる実装はCopilotのセッションまたはIssue割当から開始する。利用可能なプラン・利用枠に従う。
3. Copilotの変更は専用ブランチとPRに限定し、人が差分・テスト結果を確認する。
4. PATなどの個人トークンを追加して自動起動を無理に実装しない。利用制限・承認待ち・認証エラーでは停止する。

公式資料：
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/create-automations
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-on-github
