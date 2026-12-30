// PLAYWRIGHT=<playwrightのパス> node tests/memory-app.cjs [画像の保存先]
// 本番の記念カード：出会う日、過去の記録、消しても残ること、ボス戦に出ないこと、画面での出会い。
const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path"), vm = require("node:vm");
const root = path.join(__dirname, "..");

// ---- ロジック ----
const data = new Map();
const app = vm.createContext({ localStorage: { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, v) } });
for (const f of ["monsters", "core", "ama-fx", "ui"]) vm.runInContext(fs.readFileSync(root + "/js/" + f + ".js", "utf8"), app);
const START = "2027-01-04", EX = ["腕立て", "腹筋", "お尻のピラティス"];
let now = START;
app.today = () => now;
const begin = s => { data.clear(); now = START; if (s) data.set(app.KEY, JSON.stringify(s)); app.initState(); };
const recs = n => Array.from({ length: n }, (_, i) => ({ id: "r" + i, date: app.addDays(START, i - n), exercise: EX[i % 3], feeling: 4, note: "" }));
const day = i => app.memProgress(now)[i].day;

begin();
const met = {};
for (let d = 0; d < 32; d++) {
  now = app.addDays(START, d);
  const r = app.recordWorkout({ exercise: EX[d % 3], date: now });
  for (const id of r.mem) met[id] = d + 1;
  assert.equal(app.recordWorkout({ exercise: EX[d % 3], date: now }).mem.length, 0); // 2セット目は日数に入らない
}
assert.deepEqual(met, { memDuo: 14, memWood: 30 });
assert.ok(app.btCards().every(c => !c.id.startsWith("mem")));
assert.equal(app.btCard("memDuo"), null);
app.memMarkSeen("memDuo");
const was = day(0);
for (const r of app.state.records.slice()) app.deleteRecord(r.id);
assert.equal(day(0), was); assert.equal(app.memProgress(now)[0].seen, true);
const backup = JSON.stringify(app.exportData());
begin(); app.applyImport(app.importData(backup).d);
assert.equal(day(0), was); assert.equal(app.memProgress(now)[0].seen, true);

// 前からの記録もさかのぼって数え、記録そのものは変えない
begin({ records: recs(30), mon: { migrated: true } });
assert.equal(app.memUnseen().length, 2);
assert.deepEqual(JSON.parse(JSON.stringify(app.state.records)), recs(30));
begin({ records: recs(13), mon: { migrated: true, memory: "こわれた値" } });
assert.equal(day(0), "");
console.log("memory core OK");

// ---- 画面 ----
const pw = require(process.env.PLAYWRIGHT || "playwright");
const TYPE = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/json" };
const server = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(s);
});
async function run(engine, width, height, colorScheme) {
  const browser = await pw[engine].launch();
  const p = await browser.newPage({ viewport: { width, height }, colorScheme });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("response", r => { if (r.status() >= 400 && !r.url().includes("favicon")) errors.push(r.url()); });
  await p.addInitScript(() => {
    const c = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a); };
  });
  const shot = n => process.argv[2] && p.screenshot({ path: path.join(process.argv[2], engine + width + "-" + n + ".png") });
  const empty = () => p.waitForFunction(() => !document.querySelector("#layer").firstChild);
  const setup = n => p.evaluate(([n, ex]) => {
    const mon = "2027-01-04";
    window.today = () => mon;
    state = { records: Array.from({ length: n }, (_, i) => ({ id: "r" + i, date: addDays(mon, i - n), exercise: ex[i % 3], feeling: 4, note: "" })),
      mon: { migrated: true, v2since: "2026-12-01", ama: { seen: 1 }, reishia: { first: 1 }, chapter: { since: mon, read: 1 }, owned: {} } };
    normState(); syncLegends(); syncBattle(); mailSync(mon); mailReceiveAll(); save(); go("home");
  }, [n, EX]);
  await p.goto("http://127.0.0.1:" + server.address().port + "/index.html");
  // 出会う前：鍵のかかったカードに、いまの日数が出る
  await setup(13);
  assert.equal(await p.locator("[data-act=memNew]").count(), 0);
  await p.evaluate(() => go("box"));
  await p.click("#memDuo");
  assert.match(await p.textContent(".cardSheet"), /腕立て 5 \/ 5日　腹筋 4 \/ 5日/);
  await shot("locked");
  await p.click("[data-act=closeLayer]"); await empty();
  // 14日目の記録のあとに出会う。閉じるとホームに戻り、お知らせは残らない
  await p.evaluate(() => afterRecord(recordWorkout({ date: today(), exercise: "腹筋", feeling: 4 })));
  for (let i = 0; i < 40 && !await p.locator(".memSheet").count(); i++) {
    await p.evaluate(() => { const b = document.querySelector("dialog[open] button, #layer button"); if (b && !document.querySelector(".memSheet")) b.click(); });
    await p.waitForTimeout(300);
  }
  assert.match(await p.textContent(".memSheet"), /炎と雫/);
  await p.waitForTimeout(1800);
  await shot("meet");
  await p.click("[data-act=closeLayer]"); await empty();
  assert.equal(await p.locator("[data-act=memNew]").count(), 0);
  // 前から30日ぶんの記録がある人：ホームのお知らせから2枚を順に見る
  await setup(30);
  for (const name of ["炎と雫", "芽吹き"]) {
    await p.evaluate(() => go("home"));
    assert.equal(await p.locator("[data-act=memNew]").count(), 1);
    if (name === "炎と雫") { await p.locator("[data-act=memNew]").scrollIntoViewIfNeeded(); await shot("home"); }
    await p.click("[data-act=memNew]");
    assert.equal(await p.textContent(".memSheet h2"), name);
    await p.waitForTimeout(1800);
    await shot("sheet-" + (name === "芽吹き" ? "wood" : "duo"));
    await p.click("[data-act=closeLayer]"); await empty();
  }
  await p.evaluate(() => document.querySelector("#memWood").scrollIntoView({ block: "center" }));
  await p.waitForTimeout(400);
  await shot("box");
  await p.evaluate(() => go("home"));
  assert.equal(await p.locator("[data-act=memNew]").count(), 0);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("memory app OK", engine, width);
}
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  await Promise.all([run("webkit", 390, 844, "dark"), run("chromium", 360, 640, "light")]);
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
