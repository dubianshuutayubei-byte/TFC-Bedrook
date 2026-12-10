import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../packs/behavior_pack/scripts/ui/main-menu.js", import.meta.url),
  "utf8"
);

test("Japanese field guide exposes separate livestock basics and lifecycle pages", () => {
  assert.match(source, /\.button\("樽・塩漬け・酢漬け・乳製品"\)/);
  assert.match(source, /\["樽・塩漬け・酢漬け・乳製品",/);
  assert.match(source, /\.button\("動物・畜産（基本）"\)/);
  assert.match(source, /\.button\("動物・畜産（繁殖・産出）"\)/);
  assert.match(source, /\["動物・畜産（基本）",/);
  assert.match(source, /\["動物・畜産（繁殖・産出）",/);
});

test("field guide return index matches its sixteen content pages", () => {
  assert.match(source, /if \(response\.selection === 16\) return void await showMainMenu\(player\);/);
  const pageArrayStart = source.indexOf("  const pages = [");
  const pageArrayEnd = source.indexOf("\n  ];", pageArrayStart);
  assert.ok(pageArrayStart >= 0 && pageArrayEnd > pageArrayStart);
  const pageCount = (source.slice(pageArrayStart, pageArrayEnd).match(/^    \[/gm) ?? []).length;
  assert.equal(pageCount, 16);
});

test("livestock guide documents implemented limits without claiming full 78-species completion", () => {
  assert.match(source, /1ゲーム日1回/);
  assert.match(source, /巣箱/);
  assert.match(source, /公式78種のロスター登録とゲーム内完全実装は別/);
  assert.match(source, /この3種を対象/);
});

test("field guide includes detailed pottery, heat, station, metal and troubleshooting chapters", () => {
  for (const title of ["陶器・Pit Kiln詳説","焚き火・燃料・温度","設備・加工ジョブ","金属の加熱・冷却","実装状況・トラブル対応"]) {
    assert.ok(source.includes('.button("' + title + '")'), title + " button");
    assert.ok(source.includes('["' + title + '",'), title + " page");
  }
  assert.match(source, /搬出に失敗した場合は回収処理の対象/);
  assert.match(source, /Bedrock 26\.60実機で未確認/);
});

test("field guide documents the implemented leather barrel stages and remaining gaps", () => {
  assert.match(source, /\.button\("皮素材・革加工"\)/);
  assert.match(source, /\["皮素材・革加工",/);
  assert.match(source, /下処理済み皮/);
  assert.match(source, /石灰水の生成・供給と、その後の中間処理は未接続/);
});

test("leather guide button and page stay aligned before troubleshooting", () => {
  assert.ok(source.indexOf('.button("皮素材・革加工")') < source.indexOf('.button("実装状況・トラブル対応")'));
  assert.ok(source.indexOf('["皮素材・革加工",') < source.indexOf('["実装状況・トラブル対応",'));
});

test("agriculture guide distinguishes repeat-harvest peppers and documents seasonal fruit plants", () => {
  assert.match(source, /通常の成熟作物は収穫時に対応する種が1つ戻りますが、赤\/黄パプリカは実だけを繰り返し収穫するため種は戻りません/);
  for (const name of ["クランベリー","バナナ","ブラックベリー","ラズベリー","ブルーベリー","エルダーベリー","スノーベリー","バンチベリー","グーズベリー","クラウドベリー","イチゴ","ウィンターグリーンベリー","サクランボ","青リンゴ","レモン","オリーブ","オレンジ","モモ","スモモ","赤リンゴ"]) {
    assert.ok(source.includes(name), name + " fruit guide entry");
  }
  assert.match(source, /種類ごとの適温・水分条件/);
  assert.match(source, /季節外や気候不適合では結実しません/);
  assert.match(source, /樹形・葉テクスチャ・果実の見た目は近似実装/);
});
