# 小型食品壺 ItemStack 保存経路監査 — 2026-12-20

## 結論

小型食品壺の内容物は、壺アイテム自身の ItemStack dynamic property に JSON 文字列として保存される。現在の保存経路は、インベントリから取得した ItemStack のコピーにプロパティを設定し、同じスロットへ戻す方式である。

## リポジトリで確認した実装

- `packs/behavior_pack/items/small_vessel.json` は `minecraft:max_stack_size: 1`。
- `writeSmallVesselState(player, slot, state)` は `container.getItem(slot)` で ItemStack を取得し、`setDynamicProperty(SMALL_VESSEL_CONTENTS_KEY, JSON.stringify(state))` の後に `container.setItem(slot, stack)` する。
- `readSmallVesselState(stack, ...)` は同じプロパティを読み、JSON を解析して鮮度進行処理へ渡す。
- 収納・取り出しのフォームを開いた後は、対象スロットがまだ `tfc:small_vessel` か再確認してから変更する。
- プレイヤー死亡イベントに小型壺を再生成する独自処理は現状見当たらない。死亡時のドロップはMinecraft側の通常 ItemStack 処理に委ねている。

## API仕様との照合

Microsoft Learn の stable Script API リファレンスでは、次を確認できる。

- `ItemStack.clone()` はカスタムデータとプロパティを含む正確なコピーを作る。
- `Container.getItem()` はカスタムデータとプロパティを含む ItemStack のコピーを返す。
- `ItemStack.setDynamicProperty()` は非スタックアイテムでのみ使用できる。
- `isStackable` は最大スタック数が1より大きく、カスタムデータ/プロパティを持たない場合にスタック可能とされる。

参照:
- https://learn.microsoft.com/ja-jp/minecraft/creator/scriptapi/minecraft/server/itemstack?view=minecraft-bedrock-stable
- https://learn.microsoft.com/ja-jp/minecraft/creator/scriptapi/minecraft/server/containerslot?view=minecraft-bedrock-stable

## 判定

- インベントリ内での保存・読み戻し: コード経路あり。静的テスト追加済み。
- ItemStackコピー時のプロパティ保持: 公式API仕様で裏付けあり。
- 非スタック制約: アイテム定義の最大スタック数1で満たす。
- 持ち替え: アイテムスタック自体に状態を持つため、スロットに依存しない設計。
- 死亡ドロップ、地面への投棄、チェスト等への移動、ワールド再起動後: Script APIの型仕様だけでは実機上の全経路を保証できない。Bedrock 26.60での確認が必要。

## 未検証項目

Bedrock 26.60実機で以下を確認する:
1. 内容物を収納した壺を別スロットへ移動し、再度開いて内容が残る。
2. 壺を地面へ投げ、拾い直して内容が残る。
3. チェスト等へ移動し、取り出して内容が残る。
4. ワールドを保存・終了し、再起動後に内容が残る。
5. 死亡後にドロップした壺を回収し、内容が残る。

本監査はコードと公式API仕様の照合であり、上記のゲーム内試験を実施したものではない。
