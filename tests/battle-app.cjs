// 本番の画面で、カードを選ぶ → 「あと3回」つきで記録 → 攻撃 → 結果 → 進化までを通す。使い方は chapter-app.cjs と同じ（ENGINE、PLAYWRIGHT、画像の保存先）。
const pw = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("node:assert/strict");
const shots = process.argv[2];
async function run(engine, width, height, colorScheme) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport: { width, height }, colorScheme });
  p.setDefaultTimeout(9000);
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
    await p.waitForTimeout(350);
    await p.screenshot({ path: shots + "/bt-" + engine + width + "-" + String(n++).padStart(2, "0") + name + ".png" });
  };
  const empty = () => p.waitForFunction(() => !document.querySelector("#layer").firstChild);
  await p.goto("http://127.0.0.1:8765/index.html");
  assert.match(await p.textContent(".wkq.bt"), /最初のカードは、筋トレ3日目/); // カードがない初日も壊れない
  await shot("first");
  // 先週までに出会ったカードがある状態を作り、日付を月曜に固定する
  await p.evaluate(() => {
    const mon = "2027-01-04";
    window.today = () => mon;
    const day = n => addDays(mon, n);
    state = { records: [-14, -12, -10, -7, -5, -3].map((d, i) => ({ id: "r" + i, date: day(d), exercise: ["腕立て", "腹筋", "お尻のピラティス"][i % 3], feeling: 4, note: "" })),
      mon: { migrated: true, v2since: "2026-12-14", trainerExp: 120, ama: { seen: 1 }, chapter: { since: mon, read: 1 },
        owned: { c01: { exp: 0, evo: 0 }, c02: { exp: 0, evo: 1 }, c12: { exp: 0, evo: 0 }, c19: { exp: 0, evo: 0 } } } };
    normState(); syncLegends(); syncBattle(); mailSync(mon); mailReceiveAll(); save(); render();
  });
  await p.evaluate(() => document.querySelector(".wkq").scrollIntoView({ block: "start" }));
  await shot("panel");
  // 名前と攻撃力が枠の下に切れていない。「入れ替える」は横に伸びない
  assert.ok(await p.evaluate(() => [...document.querySelectorAll(".wkq .btc")].every(c => c.scrollHeight <= c.clientHeight + 1)));
  assert.ok(await p.evaluate(() => document.querySelector("[data-act=party]").offsetWidth < 130));
  await p.click("[data-act=party]");
  await shot("party");
  for (const id of await p.evaluate(() => battleNow(today()).party)) await p.click('.pick [data-v="' + id + '"]');
  assert.ok(await p.isDisabled("[data-act=partySet]"));
  for (const id of ["c01", "c02", "amaterasu"]) await p.click('.pick [data-v="' + id + '"]');
  await p.click("[data-act=partySet]"); await empty();
  assert.deepEqual(await p.evaluate(() => state.mon.battle.party), ["c01", "c02", "amaterasu"]);
  await p.click('.btparty [data-v="c01"]');
  assert.match(await p.textContent(".cardSheet"), /攻撃 14、腕立ての日は攻撃2倍/);
  await shot("info");
  await p.click("[data-act=closeLayer]"); await empty();
  // 「＋3回やった」を押し、読み込み直しても残っていること
  await p.evaluate(() => { document.querySelector("#view").scrollTop = 0; });
  assert.match(await p.textContent(".plusn"), /動画のあとに、あと3回/);
  await shot("note");
  await p.evaluate(() => { TS.trial = { k: curEx(), d: today() }; }); // 前の「小さな挑戦」の選びかけは引き継がない
  await p.click("[data-act=novideo]");
  assert.equal(await p.getAttribute(".trialb", "aria-pressed"), "false");
  await p.click(".trialb");
  await p.evaluate(() => { tload(); render(); });
  assert.equal(await p.getAttribute(".trialb", "aria-pressed"), "true");
  await shot("plus");
  await p.click('[data-act=feel] >> nth=1');
  await p.waitForSelector(".bthit");
  await shot("attack");
  await p.waitForSelector(".btend b"); // 飛ばさなくても最後まで進む
  await shot("total");
  await p.waitForSelector(".revealed");
  await shot("result");
  const closeAll = async () => { // 結果・章の一言・アマテラスの演出などを閉じて、ホームに戻る
    for (let i = 0; i < 40; i++) {
      if (await p.$("#chapNight[open]")) await p.click("#chapNight button");
      else if (await p.$("#layer > *")) await p.evaluate(() => { const s = document.querySelector("#layer").firstChild; if (!s.classList.contains("closing")) closeLayer(); });
      else { await p.waitForTimeout(350); if (!await p.$("#layer > *") && !await p.$("#chapNight[open]")) return; }
      await p.waitForTimeout(120);
    }
    throw new Error("閉じられない画面がある");
  };
  await closeAll();
  const day1 = await p.evaluate(() => ({ hp: state.mon.battle.hp, rec: state.records.at(-1), ok: state.menus.push.ok, n: state.records.length }));
  assert.equal(day1.hp, 300 - 80 - 30 - 7 - 14 - await p.evaluate(() => btCard("amaterasu").pow) * await p.evaluate(() => btCard("amaterasu").skill === "trial" ? 2 : 1));
  assert.equal(day1.rec.plus, 3); assert.equal(day1.ok, 1); assert.equal(day1.n, 7);
  // 演出の再生では何も変わらない
  const before = await p.evaluate(() => JSON.stringify(state));
  await p.evaluate(() => { go("home"); });
  await p.click("[data-act=reviewResult]");
  await p.waitForSelector(".btScene"); await closeAll();
  assert.equal(await p.evaluate(() => JSON.stringify(state)), before);
  await shot("cleared");
  // 2日目は計算で入れ、3日目を画面から
  await p.evaluate(() => { window.today = () => "2027-01-05"; recordWorkout({ date: today(), exercise: "腹筋" }); window.today = () => "2027-01-07"; TS.trial = null; render(); });
  await p.click("[data-act=novideo]");
  await p.click('[data-act=feel] >> nth=1');
  await p.waitForSelector(".btScene");
  await p.click(".btScene .tap");
  assert.match(await p.textContent(".btend"), /今週のボスを撃破/);
  await shot("win");
  await p.waitForSelector(".revealed");
  assert.match(await p.textContent(".res"), /紅蓮の腕立てリス攻撃 7 → 14、腕立ての日は攻撃2倍/);
  await p.waitForTimeout(1500);
  assert.ok(await p.$(".res")); // 進化したときは、読むまで閉じない
  await shot("evolve");
  await closeAll();
  await p.evaluate(() => { go("home"); document.querySelector(".wkq").scrollIntoView({ block: "start" }); });
  assert.match(await p.textContent(".wkq.bt"), /裏ボス/);
  assert.equal(await p.locator("[data-act=party]").count(), 0);
  await shot("extra");
  await p.evaluate(() => go("box"));
  await shot("box");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("#view").scrollWidth <= document.querySelector("#view").clientWidth));
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("battle", engine, width + "x" + height, colorScheme, "passed");
}
const sizes = [["chromium", 393, 852, "light"], ["chromium", 320, 568, "dark"], ["webkit", 393, 852, "dark"]];
Promise.all(sizes.filter(x => !process.env.ENGINE || x[0] === process.env.ENGINE).map(x => run(...x)))
  .catch(e => { console.error(e); process.exit(1); });
