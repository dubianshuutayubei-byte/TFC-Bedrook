import test from "node:test";
import assert from "node:assert/strict";
import { generateReport } from "../tools/report-development-progress.mjs";

const sample = {
  schemaVersion: 1,
  updated: "2026-12-17",
  policy: { terrainGeneration: "deferred_until_all_non_terrain_systems_complete" },
  tasks: [
    { id: "a", issue: 28, area: "農業", title: "水没稲", status: "implemented_in_open_pr", priority: "high", dependsOn: [] },
    { id: "b", issue: 33, area: "農業", title: "枯死作物", status: "audited_gap", priority: "medium", dependsOn: [] }
  ]
};

test("progress report counts states and keeps PR status distinct from merged", () => {
  const report = generateReport(sample);
  assert.match(report, /登録タスク: 2件/);
  assert.match(report, /implemented_in_open_pr \| 1/);
  assert.match(report, /audited_gap \| 1/);
  assert.match(report, /mainへの統合完了を意味しません/);
  assert.match(report, /非地形システム完了まで保留/);
});

test("progress report rejects duplicate task IDs and unknown states", () => {
  assert.throws(() => generateReport({ ...sample, tasks: [sample.tasks[0], sample.tasks[0]] }), /unique/);
  assert.throws(() => generateReport({ ...sample, tasks: [{ ...sample.tasks[0], status: "done-ish" }] }), /Invalid status/);
});
