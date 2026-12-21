# Minecraft Creator Tools / bridge. / TypeScript Starter 導入方針

## 結論

このリポジトリには、3つのツールを丸ごとコピーせず、役割を分けて導入する。

| 提供物 | TFC-Bedrookでの扱い | 理由 |
|---|---|---|
| [Mojang Minecraft Creator Tools](https://github.com/Mojang/minecraft-creator-tools) | MCP接続設定と利用手順を導入 | Bedrock向けの公式作成・検証・プレビュー・パッケージ機能を提供。MITライセンス。ただし `res/latest/van` の素材はMinecraft EULA対象なので複製しない |
| [bridge. editor](https://github.com/bridge-core/editor) | 外部エディターとして利用。ソースは同梱しない | 独立したBedrock向けエディター。ソースはGPL-3.0で、このMIT主体のアドオンリポジトリへ無条件に混在させない |
| [Minecraft Scripting TypeScript Starter](https://github.com/microsoft/minecraft-scripting-samples/tree/main/ts-starter) | 雛形コードは取り込まない。必要な考え方だけ参照 | 同梱版は `@minecraft/server 1.1.0-beta.preview.1.19.50.22` とTypeScript 4.4系を前提とする古い雛形。現行26.71向けの依存関係として使わない |

## 1. Minecraft Creator Tools

- Webエディター: https://mctools.dev
- 公式ドキュメント: https://learn.microsoft.com/minecraft/creator/documents/mctoolsoverview
- CLI/MCP: https://github.com/Mojang/minecraft-creator-tools
- 必要環境: Node.js 22以上、npm 10以上。
- VS Code互換環境では、リポジトリ内の `.vscode/mcp.json` からMCPサーバーを起動できる。
- MCPでの新規コンテンツ作成にはMinecraft EULAへの同意が必要。AIに代行させず、利用者本人が公式CLIの `mct eula` で確認・同意する。
- Windows上のMinecraftへの直接デプロイ機能は、このiPad中心の開発環境では前提にしない。`.mcaddon` の生成・受け渡しを基本とする。

### 安全な使い方

1. 最初は `mct validate -i .` で既存アドオンを読み取り検証する。
2. 警告・エラーを確認し、既存の `npm run verify` と結果を照合する。
3. `mct fix` の一括自動修正は、差分と対象仕様を確認するまで実行しない。
4. Creator Toolsの検証ルールが26.71の機能・独自TFCデータを正しく扱うと確認できるまでは、CIの必須ゲートにしない。
5. Creator Toolsの検証成功はMinecraft実機での動作成功を意味しない。

### MCP設定

`.vscode/mcp.json` はVS Code互換環境向けの設定。実行環境がMCPのstdioサーバー起動を許可していない場合は、Webエディターまたは既存のGitHub Actions検証を使う。

## 2. bridge. editor

- Web版: https://bridge-core.app/
- 日本語README: https://github.com/bridge-core/editor/blob/dev/README_jp.md
- bridge.はBP/RPのJSON・リソースを視覚的に確認・編集する補助ツールとして扱う。
- bridge.のソースや依存物はこのリポジトリへコピーしない。必要なら公式配布版を独立して利用する。
- bridge.上で編集したファイルを取り込む場合も、必ずGit差分、manifest、参照監査、テストを通す。
- bridge.のライセンスはGPL-3.0。bridge.本体の改変・再配布は同ライセンス条件を確認する。

## 3. TypeScript Starter

アップロードされたStarter ZIPの `package.json` は、Minecraft Script APIのBeta版1.1.0（Bedrock 1.19.50世代）とTypeScript 4.4系を指定している。TFC-Bedrookは既に現行API型定義とTypeScriptを独自管理しているため、Starterのmanifest・依存関係・gulp設定を上書きしない。

参照元:
- https://github.com/microsoft/minecraft-scripting-samples/tree/main/ts-starter
- https://learn.microsoft.com/minecraft/creator/scriptapi/

## TFC-Bedrook側の不変条件

- APIターゲットはプロジェクトで指定したBedrock 26.71基準を維持する。
- アドオン本体と開発補助ツールの依存関係を混ぜない。
- Creator Toolsやbridge.の自動修正で、TFC公式仕様・既存セーブ互換性・独自IDを壊さない。
- 地形生成は既定の優先順位どおり、他のTFCシステム完成後に扱う。
- すべての外部ツールは補助。最終的な正は公式TFC 1.21.x資料、Bedrock公式Script API、プロジェクト内テストと実機確認とする。
