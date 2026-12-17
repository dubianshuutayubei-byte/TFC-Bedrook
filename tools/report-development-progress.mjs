#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const allowed = new Set(["planned", "needs_reference_audit", "audited_gap", "in_progress", "implemented_in_open_pr", "merged", "runtime_verified", "blocked"]);
export function generateReport(queue) {
  if (!queue || queue.schemaVersion !== 1 || !Array.isArray(queue.tasks)) throw new Error("Invalid development queue schema");
  const ids = new Set();
  for (const task of queue.tasks) {
    if (!task.id || ids.has(task.id)) throw new Error("Task IDs must be present and unique");
    ids.add(task.id);
    if (!allowed.has(task.status)) throw new Error(`Invalid status for ${task.id}: ${task.status}`);
    if (!["high", "medium", "low"].includes(task.priority)) throw new Error(`Invalid priority for ${task.id}`);
    if (!Array.isArray(task.dependsOn)) throw new Error(`dependsOn must be an array for ${task.id}`);
  }
  const counts = Object.fromEntries([...allowed].map(status => [status, queue.tasks.filter(t => t.status === status).length]));
  const lines = [
    "# TFC-Bedrook 開発進捗レポート",
    "",
    `- キュー更新日: ${queue.updated ?? "未設定"}`,
    `- 登録タスク: ${queue.tasks.length}件`,
    `- 地形生成: ${queue.policy?.terrainGeneration === "deferred_until_all_non_terrain_systems_complete" ? "非地形システム完了まで保留" : "方針要確認"}`,
    "",
    "## 状態別件数",
    "",
    "| 状態 | 件数 |",
    "|---|---:|",
    ...Object.entries(counts).filter(([, count]) => count > 0).map(([status, count]) => `| ${status} | ${count} |`),
    "",
    "## タスク一覧",
    "",
    "| 優先度 | 分野 | タスク | 状態 | Issue |",
    "|---|---|---|---|---:|",
    ...queue.tasks.map(t => `| ${t.priority} | ${t.area} | ${t.title.replaceAll("|", "\\|")} | ${t.status} | ${t.issue ? `#${t.issue}` : "—"} |`),
    "",
    "## 注意",
    "",
    "- `implemented_in_open_pr` は実装がPRに存在する状態で、mainへの統合完了を意味しません。",
    "- `merged` はmainに取り込まれた状態です。",
    "- `runtime_verified` はMinecraft Bedrock 26.60実機で確認済みの状態です。",
    "- Node.jsテスト・CI成功だけで実機確認済みに変更しないでください。",
    "- このレポートはキューに登録されたタスクのみを集計し、プロジェクト全体の完成率を推測しません。",
    ""
  ];
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const queuePath = path.join(root, "automation/development-queue.json");
  const outputPath = path.join(root, "automation/reports/development-progress.md");
  try {
    const queue = JSON.parse(await readFile(queuePath, "utf8"));
    const report = generateReport(queue);
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, report, "utf8");
    console.log(`Progress report written: ${path.relative(root, outputPath)}`);
  } catch (error) {
    console.error(`Progress report failed: ${error.message}`);
    process.exitCode = 1;
  }
}
