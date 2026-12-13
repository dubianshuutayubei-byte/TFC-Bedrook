import { ActionFormData } from "@minecraft/server-ui";
import { world } from "@minecraft/server";
import { calculateAmbientTemperatureC, getSeasonName, getBiomeClimateProfile } from "../core/climate-service.mjs";
import { deserializePlayerState } from "../core/player-state-service.mjs";
import { readStackFreshness } from "../core/food-stack-service.mjs";
import { getAchievementSummary, deserializeAchievementState } from "../core/achievement-service.mjs";

const UI_TITLE = "TerraFirmaCraft: Bedrook";
const PLAYER_STATE_KEY = "tfc:player_state";
const FOOD_LABELS = Object.freeze({ "tfc:raw_meat":"生肉", "tfc:cooked_meat":"焼いた肉", "tfc:grain":"穀物", "tfc:maize":"トウモロコシ", "tfc:potato":"ジャガイモ", "tfc:vegetable":"野菜", "tfc:fruit":"果物", "tfc:milk_bottle":"牛乳瓶", "tfc:cheese":"チーズ", "tfc:dried_meat":"干し肉", "tfc:dried_fruit":"干し果物", "tfc:dried_vegetables":"干し野菜", "tfc:salted_meat":"塩漬け肉", "tfc:smoked_meat":"燻製肉", "tfc:cheese":"チーズ", "tfc:barley":"大麦", "tfc:oat":"オーツ麦", "tfc:rye":"ライ麦", "tfc:beet":"ビーツ", "tfc:cabbage":"キャベツ", "tfc:carrot":"ニンジン","tfc:garlic":"ニンニク","tfc:onion":"タマネギ","tfc:squash":"カボチャ","tfc:lentils":"レンズ豆","tfc:soybean":"大豆","tfc:peanuts":"落花生","tfc:bread":"パン","tfc:rice":"米","tfc:cassava":"キャッサバ","tfc:green_beans":"インゲン","tfc:pumpkin":"パンプキン","tfc:melon":"メロン","tfc:tomato":"トマト","tfc:green_bell_pepper":"ピーマン","tfc:red_bell_pepper":"赤パプリカ","tfc:yellow_bell_pepper":"黄パプリカ","tfc:radish":"ラディッシュ","tfc:food/banana":"バナナ","tfc:food/blackberry":"ブラックベリー","tfc:food/blueberry":"ブルーベリー","tfc:food/bunchberry":"バンチベリー","tfc:food/cherry":"サクランボ","tfc:food/cloudberry":"クラウドベリー","tfc:food/cranberry":"クランベリー","tfc:food/elderberry":"エルダーベリー","tfc:food/gooseberry":"グーズベリー","tfc:food/green_apple":"青リンゴ","tfc:food/lemon":"レモン","tfc:food/olive":"オリーブ","tfc:food/orange":"オレンジ","tfc:food/peach":"モモ","tfc:food/plum":"スモモ","tfc:food/raspberry":"ラズベリー","tfc:food/red_apple":"赤リンゴ","tfc:food/snowberry":"スノーベリー","tfc:food/strawberry":"イチゴ","tfc:food/wintergreen_berry":"ウィンターグリーンベリー","tfc:shellfish":"貝類","tfc:spoiled_food":"腐敗した食品" });
const NUTRITION_LABELS = Object.freeze({
  grain: "穀物", fruit: "果物", vegetables: "野菜", protein: "タンパク質", dairy: "乳製品"
});

async function showForm(player, form) {
  try {
    return await form.show(player);
  } catch (error) {
    player.sendMessage("§cTFC-Bedrook: UIを開けませんでした。もう一度お試しください。");
    console.warn("[TFC-Bedrook] UI error:", error);
    return undefined;
  }
}

async function showInfo(player, title, body) {
  const form = new ActionFormData().title(title).body(body).button("メインメニューへ戻る");
  const response = await showForm(player, form);
  if (response && !response.canceled) await showMainMenu(player);
}

async function showFieldGuide(player) {
  const form = new ActionFormData()
    .title("フィールドガイド")
    .body("TFCの主要な進行・自然環境システムを確認できます。")
    .button("序盤の進行")
    .button("地質・鉱石・気候")
    .button("金属加工・鍛冶")
    .button("農業・食品")
    .button("動物・畜産（基本）")
    .button("動物・畜産（繁殖・産出）")
    .button("食品保存・乾燥")
    .button("樽・塩漬け・酢漬け・乳製品")
    .button("堆肥・土壌肥沃度")
    .button("石臼・パン作り")
    .button("陶器・Pit Kiln詳説")
    .button("焚き火・燃料・温度")
    .button("設備・加工ジョブ")
    .button("金属の加熱・冷却")
    .button("皮素材・革加工")
    .button("実装状況・トラブル対応")
    .button("戻る");
  const response = await showForm(player, form);
  if (!response || response.canceled) return;
  const pages = [
    ["序盤の進行", "火打石を使うと5×5ナッピングUIが開きます。粘土玉を持ってスニーク+使用すると成形UIが開き、4個で未焼成土器、8個で未焼成インゴット鋳型または未焼成るつぼを作成できます。Pit Kilnで焼成してください。"],
    ["地質・鉱石・気候", "地質調査具を岩石に使うと、周囲9×9×5ブロックの範囲にあるバニラ鉱石を調査し、専用UIに検出数と量の目安を表示します。現段階では既存鉱石の痕跡調査で、TFC独自の鉱脈生成や岩石層による鉱石制限は地形工程に残しています。"],
    ["金属加工・鍛冶", "焚き火/Pit Kiln/るつぼは燃料を手に持って操作すると燃料を投入します。るつぼを燃料以外のアイテムで操作すると専用UIが開き、銅/錫インゴットを1個ずつ投入して配合比を確認できます。銅88〜92%、錫8〜12%、950°C以上、焼成済み鋳型で青銅を鋳造します。従来の銅・錫鉱石からの鋳造レシピも利用できます。加熱インゴットは金床で水冷し、金床で銅板/錫板/青銅板へ加工できます。水冷には近くに水源が必要です。"],
    ["農業・食品", "小麦・トウモロコシ・ジャガイモの種は既存レシピで作成できます。穀物・豆類・アルファルファ・カノーラ・ラディッシュの種は草地、野菜・トマト・パプリカ・ジュートの種はシダ、水稲・パピルス・サトウキビの種は水草、キャッサバなどは枯れ木から低確率で見つかります。通常の成熟作物は収穫時に対応する種が1つ戻りますが、赤/黄パプリカは実を摘み取るとピーマンを得られ、株を残して繰り返し収穫できます（種は戻りません）。穀物やトウモロコシは石臼で小麦粉にし、小麦粉と水入り土器を使って生地を作り、焚き火でパンを焼けます。TFC耕作土に対応する種を持って操作して植え付け、適温・適水分で成長し、トウモロコシ・インゲン・トマト・サトウキビ・ジュート・パピルスは2ブロックの高さまで育ちます。インゲンとトマトには隣接するトレリスが必要です。米は近くに淡水が必要です。赤/黄パプリカは成熟途中から実を繰り返し収穫できます。カボチャ/メロンは成熟後、周囲に最大2個の実ブロックを広げます。実を壊しても株は残り、再び実をつけます。アルファルファ・カノーラ・ラディッシュは土壌養分を補う被覆作物です。NPKは成長速度と土壌への養分出入りに影響します。肥沃度クラスは肥料効果を補正します。成熟後に操作して収穫します。大麦・オーツ麦・ライ麦・米は穀物、ビーツ・キャベツ・ニンジン・ニンニク・タマネギ・カボチャ・キャッサバ・インゲン・パンプキン・トマト・ピーマン・ラディッシュは野菜、レンズ豆・大豆・落花生はタンパク源として食品栄養と腐敗管理に接続しています。メロンは果物として扱います。野生果実・果樹は別系統で、クランベリー、バナナ、ブラックベリー、ラズベリー、ブルーベリー、エルダーベリー、スノーベリー、バンチベリー、グーズベリー、クラウドベリー、イチゴ、ウィンターグリーンベリーの季節性植物を登録しています。果樹はサクランボ、青リンゴ、レモン、オリーブ、オレンジ、モモ、スモモ、赤リンゴの8種で、苗木が成長すると幹・枝・樹冠へ置き換わり、葉ブロックの季節状態から果実を収穫します。ベリー類と果樹は種類ごとの適温・水分条件があり、季節外や気候不適合では結実しません。ブラックベリー、ラズベリー、ブルーベリー、エルダーベリーは周囲へ広がります。樹形・葉テクスチャ・果実の見た目は近似実装で、TFC固有モデルの完全再現は未完了です。食品は実時間換算で鮮度が下がり、腐敗すると腐敗食品へ変わります。メインメニューの「食品鮮度一覧」から、インベントリ内の食品をスタックごとに確認できます。乾燥棚では肉・果物・野菜や各種作物を長時間かけて干し、腐敗速度を抑えた保存食を作れます。乾燥食品も鮮度が下がりますが、生鮮食品より長持ちします。海洋Biomeの水源から土器で海水を採取し、樽で酢と海水を9:1の割合で混合して塩水（ブライン）を作ります。ブライン入り土器を焚き火で煮詰めると塩を回収できます。乾燥棚で生肉と塩を塩漬け肉に加工できます。燻製設備は隣接する燃焼中の焚き火（80°C以上）と落ち葉を使って燻製肉を作ります。粘土の封印具をチェストや樽などの容器に使うと封印状態になり、中の食品の腐敗速度が半分になります。容器を開くと自動で封印が解除されます。"],
    ["動物・畜産（基本）", "動物ごとに餌が異なります。動物を手ぶらで操作すると、性別・年齢・空腹・渇き・健康・なつき度・産出状態を確認できます。餌を持って操作すると給餌します。給餌は原則として1ゲーム日1回です。成体のなつき度上限は初期設定35%、幼体は100%まで上がります。なつき度30%以下の個体は、世話をしない期間が続くと少しずつ低下します。近くの水源を探して水分を回復し、草を食べる種は周囲の草ブロックなどを採食します。水入り土器を持って操作すると水を与えられる陸上動物もいます。動物の状態は個体ごとに保存されます。なお、公式78種のロスター登録とゲーム内完全実装は別です。専用Entity・自然スポーン・種別AIが未接続の種も残っています。"],
    ["動物・畜産（繁殖・産出）", "哺乳類の繁殖には、成体のオスとメス、十分な健康状態、空腹・渇きの管理、なつき度、給餌日、交配間隔が関係します。妊娠したメスは種ごとの妊娠期間を経て出産します。ウマとロバの組み合わせからラバが生まれる特別な経路もあります。乳畜は成体のメスから空き瓶で乳を採取し、羊毛を持つ種はハサミで毛を刈ります。産出回数には個体ごとの上限があり、繁殖回数も老齢化カウンターに関係します。ニワトリ・アヒル・ウズラは巣箱を探して産卵し、近くのオスによって受精した卵は巣箱で孵化します。現在の巣箱孵化処理はこの3種を対象としています。Java版TFC 1.21.xの成熟・妊娠・産出間隔は種別に異なります。すべての種の数値・AI・産出物がBedrookで完成したわけではありません。"],
    ["食品保存・乾燥", "作業台で棒6本と糸1本から乾燥棚を作れます。乾燥棚を設置して操作し、生肉・果物・野菜を時間をかけて乾燥。塩と生肉を組み合わせる塩漬けも可能です。燻製設備は隣接する燃焼中の焚き火と落ち葉を使い、燻製肉を作ります。干し肉・干し果物・干し野菜・塩漬け肉・燻製肉は生鮮食品より鮮度が長持ちします。"],
    ["樽・塩漬け・酢漬け・乳製品", "樽は材料スロットと液体タンクを持ち、液体容量は最大1,000mBです。同じ材料スタックは最大64個までまとめて投入でき、材料数と液体量から処理倍率を計算します。海水900mB＋酢100mBは9:1で即時混合されてブラインになります。対応食品＋ブライン125mBを3時間密封するとbrined特性、brined食品＋酢125mBを3時間密封するとpickled特性が付きます。pickled食品＋酢125mBを3時間密封すると追加保存特性が付き、開封すると解除されます。乳酢1mBを12時間密封すると凝乳1mBになり、凝乳625mBを24時間密封するとチーズ1個になります。樽は加工中に開封・追加投入できません。液体容器に残った液体は量を指定して取り出せます。革なめし、タンニン、砂糖、ジュート、膠、パピルス、モルタル、染色・脱色、油抽出などの公式樽レシピは未実装です."],
    ["堆肥・土壌肥沃度", "コンポスターでは緑素材と茶素材をそれぞれ最大16単位まで投入します。低・中・高素材は1・2・4単位として計算し、両方16に達すると標準条件で約10日かけて堆肥を熟成します。現行Bedrock版の緑素材はアルファルファ（低）、穀物類（中）、果物・野菜類（高）。茶素材は葉・カノーラ（低）、木灰・ジュート（中）、紙・ジュート繊維（高）です。骨・骨粉・骨ブロック・肉類は堆肥を腐敗させます。腐敗した高素材は2単位として計算します。地域降水量と隣接コンポスターは熟成時間に影響します。堆肥は窒素20・カリウム20、骨粉はリン10、木灰はリン10・カリウム20を補給します。堆肥は肥料として耕作土に使います。土壌の肥沃度クラスによって肥料の効果が変化します。大豆・レンズ豆などの豆類や、アルファルファ・カノーラ・ラディッシュなどの被覆作物は、作物ごとのNPK作用で土壌養分を戻します。注意：Java版TFCには多数の野草・植物を緑素材にするタグがありますが、Bedrook側に未登録の植物はまだ投入できません。またBedrookの地域降水量はBiome IDからの近似値であり、Java版TFCの実気候値と全素材タグの一致は未完了です."],
    ["石臼・パン作り", "石臼は上臼石と穀物を投入して操作すると、小麦粉を作れます。小麦粉を手に持って使用し、水入り土器をインベントリに用意すると生地を作り、空の土器が戻ります。生地を焚き火で焼くとパンになります。"],
    ["陶器・Pit Kiln詳説", "粘土玉を持ってスニーク＋使用すると粘土成形UIが開きます。土器は粘土玉4個、インゴット鋳型とるつぼはそれぞれ8個を使って未焼成品を作ります。Pit Kilnで焼成レシピを選び、必要な燃料を投入して加熱します。焼成済み土器は水の採取・飲用・塩水の保持などに使います。大型食品壺は粘土玉5個で成形してPit Kilnで焼成し、設置後のUIで9スロットに食品を保管できます。小型食品壺は粘土玉5個で成形・焼成し、手に持って使用すると4スロットに食品を収納できます。どちらも内部の食品の鮮度低下は半分になります。大型壺は粘土の封印具を使用して封印します。大型壺を壊すと収納品はドロップします。現在のBedrook版は食品保管を優先した簡易実装です。鋳型は金属鋳造、るつぼは金属溶解に使います。ナッピングの粘土容器レシピは5×5の四隅を削る方式です."],
    ["焚き火・燃料・温度", "焚き火・Pit Kiln・るつぼなどの加熱設備は、燃料を手に持って設備を操作すると燃料を投入できます。燃料ごとに燃焼時間と到達温度が異なります。加工レシピには必要温度と所要時間が設定され、温度が足りないと開始できません。燃料が切れると設備は冷却します。現行の熱モデルはBedrookの初期モデルで、Java版TFCの全熱容量・雨風・送風・熱伝達を再現したものではありません."],
    ["設備・加工ジョブ", "設備を操作すると、その設備に登録された加工レシピと必要素材・完成品・温度・時間を確認できます。乾燥棚は常温で時間をかけて乾燥し、コンポスターは長時間発酵、燻製設備は隣接する燃焼中の焚き火の煙を使います。石臼は上臼石を使う手動加工です。時間式の設備加工は開始後に離れてもジョブ状態を保存し、完了品は設備の位置に搬出します。搬出に失敗した場合は回収処理の対象として保持します."],
    ["金属の加熱・冷却", "銅・錫・青銅の加熱インゴットには個別の温度情報があります。インベントリ内で時間が経つと冷却し、金床の加工には対象金属の鍛造温度以上が必要です。加熱インゴットを金床で水冷するには、近くに水源が必要です。鋳造用の焼成済み鋳型は対応するレシピで再利用されます。現在は初期金属Tierの一部工程が対象で、鉄以降を含む全金属Tier・全鍛造アクション・溶接は未完成です."],
    ["皮素材・革加工", "小型・中型・大型の生皮、浸漬皮、削り皮、下処理済み皮を登録しています。確認済みの動物ドロップはシカ・ウシ・ヒツジです。樽では削り済み皮＋水300/400/500mBを6時間密封すると、同じサイズの下処理済み皮になります。さらに下処理済み皮＋タンニン300/400/500mBを6時間密封すると、革1/2/3個を得られます。生皮の浸漬に必要な石灰水の生成・供給と、その後の中間処理は未接続です。したがって現時点では革加工の全工程を最初から連続して進めることはできません。"],
    ["実装状況・トラブル対応", "このガイドの説明は現在のBedrook実装範囲です。公式TFCの全機能が完成したという意味ではありません。設備が動かない場合は、設備の種類・材料・燃料・温度・焼成済み型の有無を確認してください。UIが開かない場合はBP/RPの両方が有効か確認し、ワールドを保存して再起動してください。更新前には必ずワールドを複製してください。動物ロスター登録、レシピデータ登録、実際のEntity・AI・ゲーム内動作はそれぞれ別の完成判定です。Bedrock 26.60実機で未確認の機能は、検証済みとして扱いません."]
  ];
  if (response.selection === 16) return void await showMainMenu(player);
  const page = pages[response.selection];
  if (page) await showInfo(player, page[0], page[1]);
}


async function showAchievements(player) {
  const raw = player.getDynamicProperty("tfc:achievements");
  const summary = getAchievementSummary(deserializeAchievementState(typeof raw === "string" ? raw : ""));
  const categories = ["story", "world"];
  const labels = { story: "ストーリー", world: "ワールド" };
  const buttons = categories.map((category) => {
    const entries = summary.entries.filter((entry) => entry.category === category);
    const unlocked = entries.filter((entry) => entry.unlocked).length;
    return labels[category] + "進捗（" + unlocked + " / " + entries.length + "）";
  });
  const body = "TFC 1.21.x本家の進捗を再現しています。\n全体達成数: " + summary.unlocked + " / " + summary.total +
    "（" + Math.floor(summary.unlocked / Math.max(1, summary.total) * 100) + "%）\n\n確認する進捗ツリーを選んでください。";
  const form = new ActionFormData().title("TFC進捗").body(body);
  for (const button of buttons) form.button(button);
  form.button("メインメニューへ戻る");
  const response = await showForm(player, form);
  if (!response || response.canceled) return;
  if (response.selection === 0) return void await showAchievementCategory(player, "story", 0);
  if (response.selection === 1) return void await showAchievementCategory(player, "world", 0);
  await showMainMenu(player);
}

async function showAchievementCategory(player, category, page = 0) {
  const raw = player.getDynamicProperty("tfc:achievements");
  const summary = getAchievementSummary(deserializeAchievementState(typeof raw === "string" ? raw : ""));
  const labels = { story: "ストーリー", world: "ワールド" };
  const allEntries = summary.entries.filter((entry) => entry.category === category);
  const entries = allEntries.filter((entry) => !entry.hidden || entry.unlocked);
  const unlocked = allEntries.filter((entry) => entry.unlocked).length;
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  const currentPage = Math.max(0, Math.min(pageCount - 1, Math.floor(page)));
  const pageEntries = entries.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const lines = pageEntries.map((entry) => {
    const mark = entry.unlocked ? "§a[達成]" : "§7[未達成]";
    return mark + " §f" + entry.title + "\n§8" + entry.description;
  });
  const body = "達成数: " + unlocked + " / " + allEntries.length + "（隠し進捗を含む）\n" +
    "ページ: " + (currentPage + 1) + " / " + pageCount + "\n\n" +
    (lines.length ? lines.join("\n\n") : "未発見の隠し進捗のみです。") +
    "\n\n§8本家で非表示の進捗は、解除されるまで一覧に表示しません。";
  const form = new ActionFormData().title("TFC進捗｜" + labels[category]).body(body);
  let buttonIndex = 0;
  const previousIndex = currentPage > 0 ? buttonIndex++ : -1;
  if (previousIndex >= 0) form.button("前のページ");
  const nextIndex = currentPage + 1 < pageCount ? buttonIndex++ : -1;
  if (nextIndex >= 0) form.button("次のページ");
  const categoryIndex = buttonIndex++;
  form.button("進捗ツリー選択へ戻る");
  const menuIndex = buttonIndex;
  form.button("メインメニューへ戻る");
  const response = await showForm(player, form);
  if (!response || response.canceled) return;
  if (response.selection === previousIndex) return void await showAchievementCategory(player, category, currentPage - 1);
  if (response.selection === nextIndex) return void await showAchievementCategory(player, category, currentPage + 1);
  if (response.selection === categoryIndex) return void await showAchievements(player);
  if (response.selection === menuIndex) await showMainMenu(player);
}

async function showFoodInventory(player) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return void await showInfo(player,"食品鮮度一覧","インベントリを読み取れませんでした。");
  const rows=[];
  for(let slot=0;slot<inventory.size;slot++){
    const stack=inventory.getItem(slot);
    if(!stack)continue;
    const name=FOOD_LABELS[stack.typeId];
    if(!name&&stack.typeId!=="tfc:spoiled_food")continue;
    let freshness=0;
    if(stack.typeId!=="tfc:spoiled_food"){
      try{freshness=readStackFreshness(stack.getLore()).freshness;}catch{freshness=100;}
    }
    const stage=stack.typeId==="tfc:spoiled_food"||freshness<=0?"腐敗":freshness>=75?"新鮮":freshness>=40?"劣化中":"腐敗間近";
    const color=stage==="新鮮"?"§a":stage==="劣化中"?"§e":"§c";
    rows.push(color+"スロット "+(slot+1)+"｜"+(name??"腐敗食品")+" ×"+stack.amount+"｜鮮度 "+Math.round(freshness)+"%｜"+stage);
  }
  const body=rows.length?rows.join("\n")+"\n\n各行は別々のItemStackです。同じ種類でもスタックごとに鮮度が異なる場合があります。":"インベントリに対象食品はありません。";
  await showInfo(player,"食品鮮度一覧",body);
}

async function showPlayerStatus(player) {
  const raw = player.getDynamicProperty(PLAYER_STATE_KEY);
  const state = deserializePlayerState(typeof raw === "string" ? raw : "");
  const dayOfYear = ((world.getDay() % 96) + 96) % 96;
  const season = getSeasonName(dayOfYear);
  let biomeId = "minecraft:plains";
  try { biomeId = player.dimension.getBiome({ x: Math.floor(player.location.x), y: Math.floor(player.location.y), z: Math.floor(player.location.z) }).id; } catch {}
  const temperatureC = calculateAmbientTemperatureC({ ...getBiomeClimateProfile(biomeId), dayOfYear, timeOfDay: world.getTimeOfDay(), elevationM: Math.max(0, player.location.y - 63), diurnalAmplitudeC: 3 });
  const nutrition = Object.entries(state.nutrition)
    .map(([key, value]) => `${NUTRITION_LABELS[key] ?? key}: ${Math.round(value)} / 100`)
    .join("\n");
  const inventory = player.getComponent("minecraft:inventory")?.container;
  const freshnessByFood = {};
  if (inventory) for (let slot = 0; slot < inventory.size; slot++) {
    const stack = inventory.getItem(slot);
    if (!stack || !FOOD_LABELS[stack.typeId]) continue;
    const freshness = readStackFreshness(stack.getLore()).freshness;
    if (!freshnessByFood[stack.typeId]) freshnessByFood[stack.typeId] = [];
    freshnessByFood[stack.typeId].push(freshness);
  }
  const freshnessLines = Object.entries(freshnessByFood)
    .map(([id, values]) => `${FOOD_LABELS[id]}: ${Math.round(Math.min(...values))}%（${values.length}スタック）`)
    .join("\n");
  await showInfo(player, "プレイヤー情報", [
    `季節: ${season}（${dayOfYear + 1} / 96日）`,
    `推定気温: ${temperatureC.toFixed(1)}°C`,
    "",
    `水分: ${Math.round(state.hydration)} / 100`,
    "",
    "栄養状態:",
    nutrition,
    "",
    "インベントリ食品の鮮度:",
    freshnessLines || "鮮度計測中 / 対象食品なし",
    "",
    "※食品は時間経過で鮮度が低下し、腐敗すると腐敗食品へ変換されます。鮮度は食品スタックごとに保存され、インベントリ移動後も引き継がれます。開いた収納箱も追跡対象として保存され、箱の中の食品も腐敗します。同じスタック内の食品は同じ鮮度です。"
  ].join("\n"));
}

async function showSystemOverview(player) {
  const body = [
    "実装状況（開発ブランチ）",
    "",
    "・プレイヤー状態: 保存・初期化・プレイ中の水分/栄養減少あり",
    "・気候 / 金属 / 熱: 基礎計算モジュールあり",
    "・農業 / 土壌 / 肥料: 複数品種（穀物・根菜・葉菜・豆類・果菜等）を適温/水分とNPKで判定。8種の肥沃度クラスが肥料効果を補正。コンポスター・堆肥・木灰を実装。バイオーム系統別の地域気温を作物成長に反映。栽培中の最低栄養充足率が収穫量を補正",
    "・食品: 鮮度・腐敗・栄養/水分に接続。乾燥・塩漬け・燻製・樽の発酵/酢漬け/乳加工・容器封印による保存工程を実装",
    "・動物: シカとバニラ牛/羊/ニワトリの状態・給餌・採食・繁殖処理あり。成体の牛から瓶でミルク採取",
    "・地質 / 地形分類: 基礎モデルあり",
    "・専用アイテム: 石片・食品・土器・銅素材・設備を登録",
    "・設備: 焚き火 / Pit Kiln / るつぼ / 金床 / 乾燥棚 / 燻製設備 / コンポスター / 石臼 / 樽。加工ジョブ保存、初期金属加工、食品保存、発酵・酢漬け・乳加工、堆肥発酵あり",
    "",
    "農業は降雨はバイオーム系統別の降水係数を反映し、96日季節/昼夜気温・地域気温・標高補正も適用。地域値はバニラBiome IDからの大まかな推定で、TFC気候データへの置換は地形資料と合わせて実施。動物の採食は近傍草ブロックによる簡易モデルです。食品鮮度はItemStack Loreに保存し、72000 ticksを実時間1時間として換算、季節/昼夜/標高/バイオームの推定気温でスタックごとに腐敗計算します。開いた収納箱は座標をワールド保存し、箱内の食品も追跡します。Loreの保存・分割/統合・摂取イベント、ワールドに落ちた食品の腐敗、完全な金属熱伝達、乾燥棚の温湿度による乾燥速度調整、26.60実機互換性は引き続き確認が必要です。"
  ].join("\n");
  await showInfo(player, "システム一覧", body);
}

export async function showMainMenu(player) {
  const form = new ActionFormData()
    .title(UI_TITLE)
    .body("自然環境・採集・加工・生活をつなぐTFC再現アドオン")
    .button("フィールドガイド")
    .button("プレイヤー情報")
    .button("システム一覧")
    .button("食品鮮度一覧")
    .button("TFC進捗")
    .button("閉じる");
  const response = await showForm(player, form);
  if (!response || response.canceled) return;
  switch (response.selection) {
    case 0: await showFieldGuide(player); break;
    case 1: await showPlayerStatus(player); break;
    case 2: await showSystemOverview(player); break;
    case 3: await showFoodInventory(player); break;
    case 4: await showAchievements(player); break;
    default: break;
  }
}
