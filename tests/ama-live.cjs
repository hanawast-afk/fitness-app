// 動くカード（アマテラス「朝焼けの天衣」）を実際の画面で確かめる。
// NODE_PATH=<playwright のある node_modules> node tests/ama-live.cjs [chromium|webkit] [画像の保存先]
const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const pw = require("playwright");
const root = path.resolve(__dirname, ".."), engine = process.argv[2] || "chromium", shots = process.argv[3];
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".svg":"image/svg+xml", ".png":"image/png" };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404).end(); return }
  r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
});
// 保存データは試験用。6日で降臨、その後2週で「朝焼けの天衣」
const pad = n => String(n).padStart(2, "0"), day = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) };
const seed = seen => JSON.stringify({ records: Array.from({ length: 12 }, (_, i) => ({ id: "d" + i, date: day(i + 1), exercise: "腕立て" })), mon: { ama: { day6: day(20), day12: day(5), seen } } });

(async () => {
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await pw[engine].launch(engine === "chromium" ? { channel: "chrome" } : {});
  async function open(url, seen, opt = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, ...opt.ctx });
    const page = await ctx.newPage(); page.errors = []; page.live = [];
    page.on("pageerror", e => page.errors.push(e.message));
    page.on("request", q => { if (q.url().includes("/live/")) page.live.push(q.url()) });
    await page.addInitScript(() => { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a) } });
    if (seen !== null) await page.addInitScript(s => { if (!localStorage.getItem("fitness-app-v1")) localStorage.setItem("fitness-app-v1", s) }, seed(seen));
    if (opt.before) await opt.before(page);
    await page.goto(base + url); return page;
  }
  const shot = (p, n) => shots && p.screenshot({ path: path.join(shots, engine + "-" + n + ".png") });
  const move = p => p.locator(".amaMove"), ready = p => p.waitForSelector(".amaLive.ready", { timeout: 15000 });

  // 解放済み：開くと動き、止められ、ほかの姿に替えると片づく
  let p = await open("index.html#amaterasu", 2);
  await ready(p); await p.waitForFunction(() => document.querySelector(".amaMove").textContent === "一時停止");
  assert.equal(p.live.length, 5);
  const box = await p.evaluate(() => ["img", "canvas"].map(k => { const r = document.querySelector(".amaSheet .reiArt " + k).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) }));
  assert.deepEqual(box[0], box[1]);                          // 静止画とずれない
  const fps = await p.evaluate(() => new Promise(r => { let n = 0; const s = performance.now(); (function f() { n++; performance.now() - s > 1500 ? r(n / 1.5) : requestAnimationFrame(f) })() }));
  await p.waitForTimeout(500); await shot(p, "play");
  const data = await p.evaluate(() => localStorage.getItem("fitness-app-v1"));
  await move(p).click(); assert.equal(await move(p).textContent(), "動かす");
  await move(p).click(); assert.equal(await move(p).textContent(), "一時停止");
  await p.click('.amaSheet [data-act=amaOpen][data-v="0"]');
  assert.equal(await p.locator(".amaLive").count(), 0); assert.equal(await move(p).isVisible(), false);
  for (let i = 0; i < 20; i++) { await p.click('.amaSheet [data-act=amaOpen][data-v="1"]'); await p.click('.amaSheet [data-act=amaOpen][data-v="0"]') } // 何度替えても重くならない
  await p.click('.amaSheet [data-act=amaOpen][data-v="1"]'); await ready(p); assert.equal(await p.locator(".amaLive").count(), 1);
  await p.click(".amaSheet [data-act=closeLayer]"); await p.waitForFunction(() => !document.querySelector(".amaLive"));
  assert.equal(await p.evaluate(() => localStorage.getItem("fitness-app-v1")), data); // 見ても保存データは変わらない
  assert.deepEqual(p.errors, []); await p.context().close();

  // まだ見ていない姿は影のまま。動く絵も読み込まない
  p = await open("index.html#amaterasu", 1); await p.click('.amaSheet [data-act=amaOpen][data-v="1"]'); await p.waitForTimeout(300);
  assert.equal(await p.locator(".amaSealed").count(), 1); assert.equal(await p.locator(".amaLive").count(), 0); assert.equal(p.live.length, 0);
  await p.context().close();

  // 動きを減らす設定：押すまで読み込まず、押せば動く
  p = await open("index.html#amaterasu", 2, { ctx: { reducedMotion: "reduce" } }); await p.waitForTimeout(300);
  assert.equal(await move(p).textContent(), "動かす"); assert.equal(p.live.length, 0);
  await move(p).click(); await ready(p); await p.context().close();

  // 絵が届かない・WebGL が使えないとき：静止画のまま、ボタンも消える
  for (const before of [q => q.route("**/live/pose.webp", r => r.abort()), q => q.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === "webgl" ? null : g.call(this, k, ...a) } })]) {
    p = await open("index.html#amaterasu", 2, { before }); await p.waitForFunction(() => document.querySelector(".amaMove").hidden && !document.querySelector(".amaLive"));
    assert.ok(await p.evaluate(() => document.querySelector(".amaSheet .reiArt img").naturalWidth > 0)); assert.deepEqual(p.errors, []); await p.context().close();
  }

  // 体験ページ：押すと動き、保存しない
  p = await open("mock/amaterasu.html", null); await p.click("#live"); await ready(p); await p.waitForTimeout(400);
  await p.locator("#live").scrollIntoViewIfNeeded(); await shot(p, "trial");
  assert.equal(await p.evaluate(() => localStorage.length), 0); assert.deepEqual(p.errors, []);
  await browser.close(); server.close();
  console.log("ama-live " + engine + " passed / " + Math.round(fps) + "fps");
})().catch(e => { console.error(e); process.exit(1) });
