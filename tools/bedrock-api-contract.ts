import { BlockPermutation, ItemStack, Player, system, world } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";

// Compile-time contract against the stable API versions pinned in the BP manifest.
export function verifyBedrockApiContract(): void {
  // Compile-time checks for the world/chunk/biome APIs used by wild-crop generation.
  const seed: string = world.seed;
  const overworld = world.getDimension("overworld");
  const chunkLoaded: boolean = overworld.isChunkLoaded({ x: 0, y: 64, z: 0 });
  const topmost = overworld.getTopmostBlock({ x: 0, z: 0 });
  const biome = overworld.getBiome({ x: 0, y: 64, z: 0 });
  const cropPermutation = BlockPermutation.resolve("tfc:wild_crop", {
    "tfc:wild_crop_type": "wheat",
    "tfc:wild_crop_state": "mature",
    "tfc:wild_crop_part": "single"
  });
  if (topmost && chunkLoaded && seed.length >= 0 && biome.id.length >= 0) {
    topmost.setPermutation(cropPermutation);
    topmost.setWaterlogged(false);
  }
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
