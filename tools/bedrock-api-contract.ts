import { ItemStack, Player, system, world } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";

// Compile-time contract against the stable API versions pinned in the BP manifest.
export function verifyBedrockApiContract(): void {
  const eventSignal = system.afterEvents.scriptEventReceive;
  eventSignal.subscribe((event) => {
    const source = event.sourceEntity;
    if (source instanceof Player) source.sendMessage("TFC-Bedrook diagnostic event");
  });

  world.afterEvents.playerSpawn.subscribe((event) => {
    const player: Player = event.player;
    const saved = player.getDynamicProperty("tfc:player_state");
    if (typeof saved === "string") player.setDynamicProperty("tfc:player_state", saved);
  });

  system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
      const stack = new ItemStack("minecraft:stick", 1);
      if (stack.amount > 0) player.sendMessage("TFC-Bedrook API contract");
    }
  }, 200);

  void new ActionFormData().title("TFC").body("API contract").button("OK");
  void new ModalFormData().title("TFC").textField("Name", "Name");
}
