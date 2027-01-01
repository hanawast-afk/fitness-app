// 本番の画面で、ホムラの章が終わったデータから、次の相手を選ぶ → 6日 → 進化 → もう1人、までを通す。使い方は chapter.cjs と同じ。
const pw = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("node:assert/strict");
const shots = process.argv[2];
async function run(engine, width, height, colorScheme, first) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport:{ width, height }, colorScheme });
  p.setDefaultTimeout(12000);
  const errors = [], second = first === "abs" ? "glute" : "abs";
  let n = 0;
  p.on("pageerror", e => errors.push(e.message));
  p.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  await p.addInitScript(() => {
    const c = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a); };
    // 日付を進められるようにする（開き直しても続く）
    window.addEventListener("DOMContentLoaded", () => {
      const real = today();
      window.today = () => addDays(real, +sessionStorage.getItem("plus") || 0);
      if (!window.__re) { window.__re = 1; initState(); render(); }
    });
  });
  const shot = async (name, sel) => {
    if (!shots) return;
    if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block:"center" }), sel);
    await p.waitForTimeout(300);
    await p.screenshot({ path:shots + "/next-" + engine + width + "-" + String(n++).padStart(2, "0") + name + ".png" });
  };
  const play = async () => {
    await p.waitForSelector("#chapScene[open]");
    const texts = [];
    while (await p.isVisible("#chapScene")) {
      texts.push(await p.textContent("#chapScene .words"));
      await p.click("#chapScene [data-go]");
    }
    return texts.join("\n");
  };
  const nextDay = () => p.evaluate(() => { sessionStorage.setItem("plus", (+sessionStorage.getItem("plus") || 0) + 1); TS.pick = null; render(); });
  const view = () => p.textContent("#view");
  // 画面から1回記録し、章の一言が出たらその文を返す
  const record = async () => {
    await p.evaluate(() => { state.mon.ama = { seen:9 }; state.mon.reishia = {}; });
    await p.click("[data-act=novideo]");
    await p.click("[data-act=feel]");
    const night = p.locator("#chapNight[open]"), cheer = p.locator("#layer button", { hasText:"やったね" });
    await cheer.or(night).first().waitFor();
    if (await cheer.isVisible()) await cheer.click();
    await night.waitFor();
    await p.waitForTimeout(500);
    const text = await night.textContent();
    return text;
  };
  const settle = async () => { // 一言を閉じ、あとに続くカードの演出も閉じる
    await p.click("#chapNight button");
    await p.waitForTimeout(600);
    for (let i = 0; i < 8 && await p.evaluate(() => !!document.querySelector("#layer").firstChild); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(500); }
    await p.evaluate(() => { go("home"); delete state.mon.newBuddy; render(); });
  };
  const evolve = async k => {
    await p.click("[data-act=chapStorm]");
    const said = await play();
    assert.equal(await p.evaluate(k => JSON.parse(localStorage.getItem(KEY)).mon.chapters[k].evolved === today(), k), true); // 演出が終わる前に保存されている
    await p.waitForFunction(() => { const x = document.querySelector("#chapEffect"); return x.open && !x.classList.contains("play"); });
    await shot("evolved");
    await p.click("#chapEffect button");
    await play();
    return said;
  };

  await p.goto("http://127.0.0.1:8765/index.html");
  await p.evaluate(() => { state.settings.sound = true; state.mon.chapter = { since:addDays(today(), -20), ready:addDays(today(), -1), evolved:addDays(today(), -1), read:1 }; save(); render(); });
  const before = await p.evaluate(() => JSON.stringify(state.mon.chapter));
  assert.match(await view(), /次は、誰を助ける/);
  assert.match(await view(), /消えない火/);
  assert.equal(await p.locator("[data-act=chapStart]").count(), 0); // 選ぶまでは始まらない
  await shot("choose", "[data-act=chapPick]");
  await p.click("[data-act=chapPick][data-v=" + second + "]"); // 選び直せる
  await p.click("[data-act=chapPick][data-v=" + first + "]");
  await shot("chosen", "[data-act=chapStart]");
  await p.click("[data-act=chapStart]");
  await play();
  assert.match(await view(), /あと6日/);
  assert.equal(await p.locator("[data-act=chapPick]").count(), 0);
  await shot("started", ".pq.chapter");
  await p.click("[data-act=chapRead]");
  await play();

  const help = [];
  for (let i = 0; i < 6; i++) {
    if (i) await nextDay();
    help.push(await record());
    if (i === 1) await shot("night");
    await settle();
    if (i === 2) { await p.reload(); assert.match(await view(), /あと3日/); await p.evaluate(() => { nextOverlay(); }); }
  }
  assert.equal(new Set(help).size, 6);
  assert.match(help[5], /その夜/);
  assert.ok(await p.evaluate(() => document.querySelector("#view").firstElementChild.classList.contains("storm")));
  await shot("ready");
  await evolve(first);
  // 進化した日のうちに、残りの1人を始められる。今日は記録ずみなので、次の日から数える
  assert.match(await p.textContent("#view > :first-child"), first === "abs" ? /次は、フタバの番/ : /次は、シズクの番/);
  await p.evaluate(() => { document.querySelector("#view").scrollTop = 0; });
  await shot("second");
  await p.click("[data-act=chapStart]");
  await play();
  assert.match(await view(), /次に筋トレした日から進みます/);
  await shot("wait", ".pq.chapter");
  await nextDay();
  assert.doesNotMatch(await view(), /次に筋トレした日から進みます/);
  await p.evaluate(() => { for (let i = 0; i < 6; i++) { state.records.push({ id:"z" + i, date:addDays(today(), i), exercise:"お尻のピラティス" }); } sessionStorage.setItem("plus", +sessionStorage.getItem("plus") + 5); syncChapter(chapterNow()); save(); render(); });
  await evolve(second);
  assert.match(await view(), /次の章は準備中/);
  assert.deepEqual(await p.evaluate(() => EXORDER.map(trainerStage)), [1, 1, 1]);
  await shot("alldone", "[data-act=chapReplay]");
  // 担当の絵とセリフ、成長タブ、詳細、進化の見直し
  await nextDay();
  for (const k of ["abs", "glute"]) {
    await p.evaluate(k => { TS.pick = { k, d:today() }; render(); document.querySelector("#view").scrollTop = 0; }, k);
    assert.doesNotMatch(await p.textContent(".hqsay"), /火なら/);
    await shot("today-" + k);
  }
  await p.evaluate(() => go("growth"));
  await shot("growth");
  await p.evaluate(() => trainerDetail("abs"));
  assert.match(await p.textContent(".dawnSheet"), /潮騒の奏者/);
  await shot("detail");
  await p.click(".dawnSheet [data-act=chapReplay]");
  await p.waitForFunction(() => { const x = document.querySelector("#chapEffect"); return x.open && !x.classList.contains("play"); });
  await p.click("#chapEffect button");
  await play();
  await p.reload();
  assert.deepEqual(await p.evaluate(() => EXORDER.map(trainerStage)), [1, 1, 1]);
  assert.equal(await p.evaluate(() => JSON.stringify(state.mon.chapter)), before); // ホムラの章の保存は変わらない
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // 物語の画面が読めなくても、ホームと記録は使える
  await p.route(/js\/chapter\.js/, r => r.fulfill({ contentType:"text/javascript", body:"" }));
  await p.evaluate(() => { delete state.mon.chapters.glute; save(); });
  await p.reload();
  assert.ok(await p.isVisible("[data-act=novideo]"));
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("next", engine, width + "x" + height, first, "passed");
}
const sizes = [["chromium", 393, 852, "light", "abs"], ["chromium", 320, 568, "dark", "glute"], ["webkit", 393, 852, "dark", "glute"]];
Promise.all(sizes.filter(x => !process.env.ENGINE || x[0] === process.env.ENGINE).map(x => run(...x)))
  .catch(e => { console.error(e); process.exit(1); });
