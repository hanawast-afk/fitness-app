// 本番の画面で、記録6日 → 嵐の夜 → 進化までを通す。使い方は chapter.cjs と同じ（ENGINE、PLAYWRIGHT、画像の保存先）。
const pw = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("node:assert/strict");
const shots = process.argv[2];
async function run(engine, width, height, colorScheme) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport:{ width, height }, colorScheme });
  p.setDefaultTimeout(12000);
  const errors = [];
  let n = 0;
  p.on("pageerror", e => errors.push(e.message));
  p.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  await p.addInitScript(() => {
    const c = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a); };
  });
  const shot = async name => {
    if (!shots) return;
    await p.waitForTimeout(300);
    await p.screenshot({ path:shots + "/app-" + engine + width + "-" + String(n++).padStart(2, "0") + name + ".png" });
  };
  const go = async times => { for (let i = 0; i < times; i++) await p.click("#chapScene [data-go]"); };
  await p.goto("http://127.0.0.1:8765/index.html");
  await p.evaluate(() => { state.settings.sound = true; save(); });
  await shot("home");
  await p.click("[data-act=chapRead]");
  await go(5);
  assert.match(await p.textContent("#view"), /あと6日/);
  // 5日ぶんは計算で入れ、6日目は実際の画面で記録する
  await p.evaluate(() => {
    state.mon.chapter.since = addDays(today(), -10);
    ["腕立て", "腹筋", "お尻のピラティス", "腕立て", "腹筋"].forEach((x, i) => recordWorkout({ date:addDays(today(), i - 6), exercise:x }));
    state.mon.ama = { seen:9 };
    delete state.mon.newBuddy;
    save(); render();
  });
  await shot("day5");
  await p.click("[data-act=novideo]");
  await p.click("[data-act=feel]");
  // 週3日目・5日目に当たる曜日は、新しいカードの「やったね！」を押すと先へ進む
  const cheer = p.locator("#layer button", { hasText:"やったね" });
  await cheer.or(p.locator("#chapNight[open]")).first().waitFor();
  if (await cheer.isVisible()) await cheer.click();
  await p.waitForSelector("#chapNight[open]");
  await p.waitForTimeout(1200);
  await shot("night");
  await p.click("#chapNight button");
  // 同じ記録でアマテラスも降臨するので、終わらせてから戻る
  await p.waitForTimeout(500);
  if (await p.$(".amaExit")) {
    await p.click(".amaExit");
    await p.waitForSelector(".amaFinale button");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => !document.querySelector("#layer").firstChild);
  }
  await p.evaluate(() => go("home"));
  await shot("storm");
  assert.ok(await p.evaluate(() => document.querySelector("#view").firstElementChild.classList.contains("storm")));
  await p.click("[data-act=chapStorm]");
  await go(6);
  assert.equal(await p.evaluate(() => trainerStage("push")), 1); // 演出が終わる前に保存されている
  await p.waitForFunction(() => { const x = document.querySelector("#chapEffect"); return x.open && !x.classList.contains("play"); });
  await p.click("#chapEffect button");
  await go(4);
  await p.evaluate(() => { TS.pick = { k:"push", d:today() }; render(); });
  await shot("done");
  await p.reload();
  assert.match(await p.textContent("#view"), /消えない火/);
  await p.evaluate(() => go("growth"));
  await shot("growth");
  await p.evaluate(() => { document.querySelector(".gq").scrollIntoView({ block:"center" }); });
  await shot("gq");
  await p.evaluate(() => { go("home"); trainerDetail("push"); });
  assert.match(await p.textContent(".dawnSheet"), /狐火の巫女/);
  await shot("detail");
  // 進化した次の日の結果画面
  await p.evaluate(() => { closeLayer(); const t = addDays(today(), 1); window.today = () => t; TS.pick = null; });
  await p.waitForFunction(() => !document.querySelector("#layer").firstChild);
  await p.evaluate(() => { TS.pick = { k:"push", d:today() }; render(); });
  await shot("nextday");
  await p.click("[data-act=novideo]");
  await p.click("[data-act=feel]");
  await p.waitForSelector(".revealed");
  await shot("result");
  assert.equal(await p.evaluate(() => !!document.querySelector("#chapNight[open]")), false);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("app", engine, width + "x" + height, colorScheme, "passed");
}
const sizes = [["chromium", 393, 852, "light"], ["chromium", 320, 568, "dark"], ["webkit", 393, 852, "dark"]];
Promise.all(sizes.filter(x => !process.env.ENGINE || x[0] === process.env.ENGINE).map(x => run(...x)))
  .catch(e => { console.error(e); process.exit(1); });
