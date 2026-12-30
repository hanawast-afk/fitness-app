// 「命が宿る」の見本を実際の画面で確かめる。
// NODE_PATH=<playwright のある node_modules> node tests/awaken.cjs [chromium|webkit] [画像の保存先]
const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const pw = require("playwright");
const root = path.resolve(__dirname, ".."), engine = process.argv[2] || "chromium", shots = process.argv[3];
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".svg":"image/svg+xml", ".png":"image/png" };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404).end(); return }
  r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  const browser = await pw[engine].launch(engine === "chromium" ? { channel: "chrome" } : {});
  async function open(ctxOpt = {}, before) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, ...ctxOpt });
    const p = await ctx.newPage(); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
    await p.addInitScript(() => { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a) } });
    if (before) await before(p);
    await p.goto("http://127.0.0.1:" + server.address().port + "/mock/awaken.html"); return p;
  }
  const shot = (p, n) => shots && p.screenshot({ path: path.join(shots, engine + "-" + n + ".png") });
  const txt = (p, s) => p.locator(s).textContent(), ready = p => p.waitForFunction(() => !document.querySelector("#go").disabled);
  const tap = async p => { await p.click("#go"); await ready(p) };
  const done = async p => { assert.equal(await p.evaluate(() => localStorage.length), 0); assert.deepEqual(p.errors, []); await p.context().close() };

  let p = await open(); await p.waitForTimeout(400); await shot(p, "0");
  assert.match(await txt(p, "#goal"), /あと5回/);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  for (let i = 1; i < 5; i++) {
    await tap(p); assert.match(await txt(p, "#goal"), new RegExp("あと" + (5 - i) + "回"));
    await p.waitForSelector(".amaLive.ready"); if (i === 4) { await p.waitForTimeout(900); await shot(p, "4-stir") }
    await p.waitForFunction(() => !document.querySelector(".amaLive.ready"), null, { timeout: 8000 }); // また止まる
  }
  await p.waitForTimeout(500); await shot(p, "4");
  await tap(p); const t0 = Date.now();
  for (const at of [700, 1500, 2300, 3150, 3700, 5000, 7000]) { await p.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await shot(p, "wake-" + at) }
  await p.waitForFunction(() => document.querySelector("#badge").textContent === "動く", null, { timeout: 15000 });
  await p.waitForTimeout(900); await shot(p, "loop"); assert.equal(await p.locator("#skip").isVisible(), false);
  await tap(p); await p.click("#skip"); assert.equal(await txt(p, "#badge"), "動く"); // もう一度とスキップ
  await p.click("#reset"); assert.match(await txt(p, "#goal"), /あと5回/); assert.equal(await p.locator(".amaLive.ready").count(), 0);
  for (let i = 0; i < 5; i++) await tap(p); // 続けて押しても届く
  await p.click("#skip"); assert.equal(await txt(p, "#badge"), "動く"); await done(p);

  p = await open({ viewport: { width: 320, height: 568 } }); await tap(p); await p.waitForTimeout(300); await shot(p, "small");
  assert.ok(await p.evaluate(() => document.querySelector("#ctl").getBoundingClientRect().bottom <= innerHeight + 1)); await done(p);

  p = await open({ reducedMotion: "reduce" }); for (let i = 0; i < 5; i++) await tap(p);
  assert.equal(await txt(p, "#go"), "動かす"); assert.equal(await p.locator(".amaLive.ready").count(), 0);
  await tap(p); assert.equal(await p.locator(".amaLive.ready").count(), 1); await done(p);

  p = await open({}, q => q.route("**/live/pose.webp", r => r.abort())); for (let i = 0; i < 5; i++) await tap(p); // 絵が届かないときは静止画のまま
  assert.match(await txt(p, "#say"), /表示できません/); assert.equal(await p.locator(".amaLive").count(), 0); await done(p);
  await browser.close(); server.close(); console.log("awaken " + engine + " passed");
})().catch(e => { console.error(e); process.exit(1) });
