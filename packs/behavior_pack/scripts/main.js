import { world, system } from "@minecraft/server";
import { showMainMenu } from "./ui/main-menu.js";
import { initializeGameplay } from "./gameplay-runtime.js";
import { createPlayerState, deserializePlayerState, serializePlayerState, advancePlayerNeeds } from "./core/player-state-service.mjs";
import { recordRuntimeTask, formatRuntimeDiagnostics, formatAgricultureStorageDiagnostics } from "./core/runtime-diagnostics.mjs";
import { runRuntimeSelfTests } from "./runtime-self-tests.mjs";

initializeGameplay();

const MENU_EVENT_ID = "tfc:menu";
const PLAYER_STATE_KEY = "tfc:player_state";
const NEEDS_UPDATE_INTERVAL_TICKS = 200;

function loadPlayerState(player, nowTick) {
  const raw = player.getDynamicProperty(PLAYER_STATE_KEY);
  const state = typeof raw === "string"
    ? deserializePlayerState(raw)
    : createPlayerState();
  // Offline time is not simulated yet; reset the clock on join to avoid
  // treating a server restart or offline period as active survival time.
  const synchronized = { ...state, lastUpdated: nowTick };
  player.setDynamicProperty(PLAYER_STATE_KEY, serializePlayerState(synchronized));
}

world.afterEvents.playerSpawn.subscribe((event) => {
  const player = event.player;
  if (!player) return;
  loadPlayerState(player, system.currentTick);
});

system.runInterval(() => {
  const startedAt = Date.now();
  let failed = false;
  const nowTick = system.currentTick;
  for (const player of world.getAllPlayers()) {
    try {
      const raw = player.getDynamicProperty(PLAYER_STATE_KEY);
      const state = deserializePlayerState(typeof raw === "string" ? raw : "");
      const elapsedTicks = state.lastUpdated > 0 && nowTick >= state.lastUpdated
        ? nowTick - state.lastUpdated
        : NEEDS_UPDATE_INTERVAL_TICKS;
      const next = advancePlayerNeeds(state, elapsedTicks, nowTick);
      player.setDynamicProperty(PLAYER_STATE_KEY, serializePlayerState(next));
    } catch (error) {
      failed = true;
      console.warn("[TFC-Bedrook] Player needs update failed:", error);
    }
  }
  recordRuntimeTask("player-needs-interval", startedAt, failed);
}, NEEDS_UPDATE_INTERVAL_TICKS);

system.afterEvents.scriptEventReceive.subscribe((event) => {
  const player = event.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;
  if (event.id === "tfc:diagnostics") {
    player.sendMessage("§6[TFC-Bedrook] Runtime diagnostics\\n" + formatRuntimeDiagnostics());
    return;
  }
  if (event.id === "tfc:agriculture_storage") {\n    try { player.sendMessage("§6[TFC-Bedrook] Agriculture storage\\n" + formatAgricultureStorageDiagnostics(world)); }\n    catch (error) { player.sendMessage("§c農業ストレージ診断に失敗しました: " + error); }\n    return;\n  }\n  if (event.id === "tfc:selftest") {
    const results = runRuntimeSelfTests();
    const passed = results.filter((result) => result.ok).length;
    const failed = results.filter((result) => !result.ok);
    player.sendMessage("§6[TFC-Bedrook] Self-test: " + passed + "/" + results.length + " passed");
    for (const result of failed) player.sendMessage("§cFAIL " + result.name + ": " + result.error);
    if (failed.length === 0) player.sendMessage("§a基礎サービスの自己診断に成功しました。実際のブロック・Entity操作テストは別途必要です。");
    return;
  }
  if (event.id === MENU_EVENT_ID) void showMainMenu(player);
});
