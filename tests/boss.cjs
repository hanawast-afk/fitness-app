// 使い方: python3 -m http.server 8765 を動かし、PLAYWRIGHT=<playwrightの場所> node tests/boss.cjs [画像の保存先]
// 片方のブラウザだけ試すときは ENGINE=webkit または ENGINE=chromium を付ける。
// 週のボス戦の見本を1週間ぶん操作し、ダメージ・進化・保存なしを確かめる。音は使っていない。
const pw = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("node:assert/strict");
const shots = process.argv[2];

async function run(engine, width, height) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: "dark" });
  p.setDefaultTimeout(8000);
  const errors = [];
  let n = 0;
  p.on("pageerror", e => errors.push(e.message));
  p.on("response", r => { if (r.status() >= 400 && !r.url().includes("favicon")) errors.push(r.url()); });
  const G = () => p.evaluate(() => JSON.parse(JSON.stringify(bossMock.g)));
  const shot = async name => { if (shots) { await p.waitForTimeout(900); await p.screenshot({ path: shots + "/" + engine + width + "-" + String(n++).padStart(2, "0") + name + ".png" }); } };
  const tap = a => p.click('[data-do="' + a + '"]');
  const closeAll = async name => { while (await p.isVisible("#ev[open]")) { if (name) await shot(name); await p.click('#ev [data-do="close"]'); } };
  const train = async (hard, name) => {
    await tap(hard ? "challenge" : "normal");
    if (hard) await tap("ok");
    await p.click('[data-do="rate"] >> nth=2');
    await p.waitForFunction(() => bossMock.g.phase === "done" && (document.querySelector("#ev[open]") || document.querySelector('[data-do="next"]')));
    await closeAll(name);
  };
  await p.goto("http://127.0.0.1:8765/mock/boss.html");
  await shot("home");
  await tap("party"); await shot("party");
  await p.click('#ev [data-id="c01"]');
  assert.ok(await p.isDisabled('[data-do="set"]'));
  await p.click('#ev [data-id="c03"]'); await tap("set");
  assert.deepEqual((await G()).party, ["c02", "ama", "c03"]);
  // いつも通りの1日 = 80 + 7 + 10 + 7
  await train(false);
  assert.equal((await G()).hp, 196);
  assert.equal(await p.locator('[data-do="party"]').count(), 0); // 週の途中は入れ替え不可
  await shot("day1");
  await tap("next"); await tap("rest");
  assert.equal((await G()).hp, 196); // 休んでも変わらない
  assert.equal((await G()).turn, 1);
  await train(true);
  assert.equal((await G()).hp, 62);
  await tap("next"); await train(false, "goal");
  let g = await G();
  assert.equal(g.hp, 0); assert.equal(g.exHp, 260); // 余った攻撃は裏ボスへ流れない
  assert.equal(g.own.c02.s, 1); assert.equal(g.own.c03.s, 1); assert.equal(g.own.ama.w, 1);
  assert.equal(g.own.c01.w, 0); // 連れて行かなかった子は育たない
  await shot("extra");
  await tap("next"); await train(true); // 腕立て: 80+30+14+10+14
  assert.equal((await G()).exHp, 112);
  await tap("second"); await p.waitForSelector('[data-do="next"]');
  assert.equal((await G()).exHp, 92);
  await tap("next"); await tap("rest"); await tap("rest");
  g = await G();
  assert.equal(g.week, 2); assert.equal(g.hp, 300); assert.equal(g.exHp, 92); // 裏ボスだけ持ち越す
  await tap("fast"); await closeAll("ama");
  assert.equal((await G()).own.ama.s, 1);
  for (let i = 0; i < 4; i++) { await tap("fast"); await closeAll(); }
  assert.equal((await G()).own.ama.s, 2);
  await shot("week7");
  await tap("normal"); await p.click('[data-do="rate"] >> nth=0'); await p.waitForTimeout(200);
  await tap("reset"); await p.waitForTimeout(1200); // 攻撃の途中でやり直しても混ざらない
  g = await G();
  assert.equal(g.week, 1); assert.equal(g.hp, 300); assert.equal(g.done, 0);
  assert.equal(await p.evaluate(() => localStorage.length), 0);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("#page").scrollWidth <= document.querySelector("#page").clientWidth));
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("ok", engine, width);
}
const all = [["webkit", 402, 874], ["chromium", 320, 568]].filter(x => !process.env.ENGINE || process.env.ENGINE === x[0]);
Promise.all(all.map(x => run(...x))).catch(e => { console.error(e); process.exit(1); });
