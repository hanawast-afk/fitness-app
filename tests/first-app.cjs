// 初めて開いた人の画面：案内、個人用の設定が出ないこと、最初の記録で案内が消えること。使い方は chapter.cjs と同じ。
const pw = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("node:assert/strict");
const shots = process.argv[2];
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const CASES = [
  ["ios", IOS, 393, "dark", /Safariの共有ボタン/],
  ["line", IOS + " Line/15.0.0", 320, "light", /ブラウザで開き直す/],
  ["android", "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36", 360, "light", /Chromeの右上/],
  ["mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", 393, "dark", null]
];
async function run(engine, [name, userAgent, width, colorScheme, put]) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport:{ width, height:800 }, colorScheme, userAgent });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.addInitScript(() => {
    const c = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a); };
  });
  await p.goto("http://127.0.0.1:8765/index.html");
  const guide = p.locator(".firstg");
  assert.match(await guide.textContent(), /はじめての方へ/);
  if (put) assert.match(await guide.textContent(), put); else assert.equal(await p.locator(".firstg .put").count(), 0);
  if (shots) await p.screenshot({ path:shots + "/first-" + engine + "-" + name + ".png" });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("#view").scrollWidth <= document.querySelector("#view").clientWidth));
  await p.evaluate(() => go("set"));
  assert.doesNotMatch(await p.textContent("#view"), /アンクル|10kg|前の版/);
  await p.evaluate(() => go("home"));
  await p.click("[data-act=novideo]");
  assert.equal(await guide.count(), 0);
  await p.click("[data-act=undo]");
  assert.equal(await guide.count(), 1);
  await p.click("[data-act=novideo]");
  await p.click("[data-act=feel]");
  await p.waitForFunction(() => state.records.length === 1);
  await p.reload();
  assert.equal(await guide.count(), 0);
  // 前から使っている人：保存ずみの重りと、前の版への入口は残る
  await p.evaluate(() => { state.menus.glute.weight = "片足 10kg"; state.records.push({ id:"old", date:"2026-12-01", exercise:"腹筋" }); save(); });
  await p.reload();
  await p.evaluate(() => go("set"));
  assert.match(await p.textContent("#view"), /片足 10kg[\s\S]*前の版/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("first", engine, name, "passed");
}
Promise.all(CASES.map(c => run(process.env.ENGINE || "webkit", c))).catch(e => { console.error(e); process.exit(1); });
