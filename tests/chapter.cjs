// 使い方: python3 -m http.server 8765 を動かし、PLAYWRIGHT=<playwrightの場所> node tests/chapter.cjs [画像の保存先]
// ホムラの章の見本を通しで操作する。音は出力しない。
const pw = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("node:assert/strict");
const shots = process.argv[2];

async function run(engine, width, height) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport:{ width, height }, colorScheme:"dark" });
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
    await p.screenshot({ path:shots + "/" + engine + width + "-" + String(n++).padStart(2, "0") + name + ".png" });
  };
  const go = async (times, name) => {
    for (let i = 0; i < times; i++) { if (name) await shot(name); await p.click("#chapScene [data-go]"); }
  };
  await p.goto("http://127.0.0.1:8765/mock/chapter.html");
  await go(5, "open");
  await shot("home");
  await p.click("#rest");
  assert.match(await p.textContent(".hqsay"), /おかえり/);
  assert.match(await p.textContent("#home"), /あと6回/); // 休んでも減らない
  for (let i = 0; i < 6; i++) {
    await p.click("[data-log]");
    if (i === 0 || i === 4) { await p.waitForTimeout(1300); await shot("log"); }
    await p.click("#chapNight button");
  }
  await shot("stormhome");
  await p.click("#storm");
  await go(5, "storm");
  await shot("choose");
  await p.click(".view"); // 選ぶ場面は、絵のタップでは決まらない
  assert.ok(await p.isVisible("[data-stay]"));
  await p.click("[data-stay]");
  await p.click("#storm"); // 見送っても、また来られる
  await go(6);
  await p.waitForTimeout(2600);
  await shot("evolving");
  await p.waitForFunction(() => !document.querySelector("#chapEffect").classList.contains("play"));
  await shot("evolved");
  await p.click("#chapEffect button");
  await go(4, "dawn");
  assert.match(await p.textContent("#home"), /消えない火/);
  await shot("done");
  await p.click("[data-next=abs]");
  await p.evaluate(() => { document.querySelector("main").scrollTop = 9999; });
  await shot("next");
  // 腕立てだけでも最後まで進み、教わっていない言葉は思い出さない
  await p.click("#restart");
  await go(5);
  for (let i = 0; i < 6; i++) {
    if (await p.$("[data-pick=push]")) await p.click("[data-pick=push]");
    await p.click("[data-log=push]");
    await p.click("#chapNight button");
  }
  await p.click("#storm");
  await go(3);
  assert.match(await p.textContent(".words"), /腕がぜんぶ/);
  assert.equal(await p.evaluate(() => localStorage.length), 0);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(engine, width + "x" + height, "passed");
}
// ENGINE=chromium / webkit で片方だけ動かせる
const sizes = [["chromium", 393, 852], ["chromium", 320, 568], ["webkit", 393, 852]];
Promise.all(sizes.filter(x => !process.env.ENGINE || x[0] === process.env.ENGINE).map(x => run(...x)))
  .catch(e => { console.error(e); process.exit(1); });
