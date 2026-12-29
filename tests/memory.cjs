// PLAYWRIGHT=<playwrightのパス> node tests/memory.cjs [スクリーンショットの保存先]
// 思い出カードの見本：2枚の表示、出会う日、保存領域に触れないこと。
const assert = require("node:assert/strict");
const path = require("node:path");
const http = require("node:http");
const fs = require("node:fs");
const { webkit } = require(process.env.PLAYWRIGHT || "playwright");
const root = path.join(__dirname, "..");
const TYPE = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp" };
const server = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(s);
});
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark" });
  const bad = [], shot = async n => { if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], n + ".png") }); };
  page.on("pageerror", e => bad.push(e.message));
  page.on("response", r => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) bad.push(r.url()); });
  await page.goto("http://127.0.0.1:" + server.address().port + "/mock/memory.html", { waitUntil: "networkidle" });
  const box = page.locator(".duo .mc");
  assert.equal(await box.count(), 2);
  assert.equal(await page.locator(".duo .mc.shut").count(), 0);
  await shot("1-cards");
  for (const [i, name] of [[0, "炎と雫"], [1, "芽吹き"]]) {
    await box.nth(i).click();
    assert.equal(await page.locator("#evT").textContent(), name);
    assert.equal(await page.locator("#ev img").evaluate(e => e.complete && e.naturalWidth), 864);
    await shot("2-detail-" + i);
    await page.click("[data-next]");
  }
  // 今日の番の順に1日ずつ。炎と雫は14日目、芽吹きは30日目
  await page.click("[data-view=try]");
  assert.equal(await page.locator(".duo .mc.shut").count(), 2);
  await shot("3-locked");
  const met = {};
  for (let d = 1; d <= 32; d++) {
    await page.click("#rec");
    if (await page.locator("#ev").evaluate(e => e.open)) {
      met[await page.locator("#evT").textContent()] = d;
      await page.waitForTimeout(2300);
      await shot("4-meet-" + d);
      await page.click("[data-next]");
    }
  }
  assert.deepEqual(met, { "炎と雫": 14, "芽吹き": 30 });
  await page.click("#reset");
  assert.equal(await page.locator(".duo .mc.shut").count(), 2);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(bad, []);
  await browser.close(); server.close();
  console.log("memory OK");
})().catch(e => { console.error(e); process.exit(1); });
