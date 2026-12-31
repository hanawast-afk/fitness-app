// 使い方は chapter.cjs と同じ（ENGINE、PLAYWRIGHT、画像の保存先）。
// シズクとフタバの章の見本を、両方の順番で通す。音は出力しない。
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
  const shot = async (name, bottom) => {
    if (!shots) return;
    if (bottom) await p.evaluate(() => { document.querySelector("main").scrollTop = 9999; });
    await p.waitForTimeout(300);
    await p.screenshot({ path:shots + "/ch2-" + engine + width + "-" + String(n++).padStart(2, "0") + name + ".png" });
  };
  // 物語を閉じるまで（または選ぶ場面まで）進める。文がボタンに押し出されていないかも見る
  const scenes = async (name, stopAtChoice) => {
    const texts = [];
    while (await p.isVisible("#chapScene")) {
      texts.push(await p.textContent("#chapScene .words"));
      assert.ok(await p.evaluate(() => { const b = document.querySelector("#chapScene"); return b.scrollHeight <= b.clientHeight + 1; }), "場面がはみ出す: " + texts.at(-1));
      if (name) await shot(name);
      if (stopAtChoice && await p.isVisible("[data-stay]")) break;
      await p.click("#chapScene [data-go]");
    }
    return texts.join("\n");
  };
  const evolve = async (k, name) => {
    await p.click("#climax");
    const said = await scenes(name && name + "climax", true);
    await p.click(".view"); // 選ぶ場面は、絵のタップでは決まらない
    await p.click("[data-stay]");
    await p.click("#climax"); // 見送っても、また来られる
    await scenes("", true);
    await p.click("#chapScene [data-go]");
    await p.waitForTimeout(3000);
    if (name) await shot(name + "evolving");
    await p.waitForFunction(() => !document.querySelector("#chapEffect").classList.contains("play"));
    assert.match(await p.textContent("#newTitle"), k === "abs" ? /潮騒の奏者 シズク/ : /若葉の精霊使い フタバ/);
    if (name) await shot(name + "evolved");
    await p.click("#chapEffect button");
    await p.waitForSelector("#chapScene[open]");
    await scenes(name && name + "dawn");
    return said;
  };
  await p.goto("http://127.0.0.1:8765/mock/chapter2.html");
  assert.equal(await p.locator("[data-next]").count(), 2);
  assert.equal(await p.locator("#begin").count(), 0); // 選ぶまでは始まらない
  await shot("choose");

  // シズク：いつもの順番で6日。途中で休んでも減らない
  await p.click("[data-next=abs]");
  await shot("chosen");
  await p.click("#begin");
  await scenes("A-open");
  await shot("A-home");
  for (let i = 0; i < 6; i++) {
    if (i === 2) {
      await p.click("#rest");
      assert.match(await p.textContent("#home"), /あと4日/);
      assert.match(await p.textContent(".hqsay"), /おかえり/);
    }
    await p.click("[data-log]");
    if (i % 2) { await p.waitForTimeout(1300); await shot("A-log"); }
    await p.click("#chapNight button");
  }
  await shot("A-ready");
  assert.match(await evolve("abs", "A-"), /だれだっけ[\s\S]*海は逃げやしない/);
  assert.match(await p.textContent("#home"), /次は、フタバの番/);
  await shot("A-done");
  await shot("A-done2", true);

  // フタバ：お尻だけに偏っても進み、言われていない言葉は思い出さない
  await p.click("#begin"); // 残り1人なら、選ばずに始められる
  await scenes("B-open");
  await shot("B-home");
  for (let i = 0; i < 6; i++) {
    if (await p.isVisible("[data-pick=glute]")) await p.click("[data-pick=glute]");
    await p.click("[data-log=glute]");
    if (i % 2) { await p.waitForTimeout(1300); await shot("B-log"); }
    await p.click("#chapNight button");
  }
  const alone = await evolve("glute", "B-");
  assert.match(alone, /耳がぜんぶ/);
  assert.doesNotMatch(alone, /半分ちょうだい|あと一拍/);
  assert.match(await p.textContent("#home"), /三人とも/);
  await shot("B-done");
  await shot("B-done2", true);

  // 逆の順番：フタバから
  await p.click("#restart");
  await p.click("[data-next=glute]");
  await p.click("#begin");
  await scenes("");
  await p.click("#jump");
  assert.match(await evolve("glute", ""), /半分ちょうだい[\s\S]*あと一拍/);
  assert.match(await p.textContent("#home"), /次は、シズクの番/);
  assert.equal(await p.evaluate(() => localStorage.length), 0);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(engine, width + "x" + height, "passed");
}
const sizes = [["chromium", 393, 852, "dark"], ["chromium", 320, 568, "light"], ["webkit", 393, 852, "dark"]];
Promise.all(sizes.filter(x => !process.env.ENGINE || x[0] === process.env.ENGINE).map(x => run(...x)))
  .catch(e => { console.error(e); process.exit(1); });
