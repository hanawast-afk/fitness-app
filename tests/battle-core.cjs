// node tests/battle-core.cjs　週のボス戦の計算と保存（画面なし）
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map();
const app = vm.createContext({ localStorage: { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) } });
for (const file of ["monsters", "core", "ui"]) vm.runInContext(fs.readFileSync(__dirname + "/../js/" + file + ".js", "utf8"), app);
const plain = v => JSON.parse(JSON.stringify(v));
const MON = "2027-01-04"; // 月曜
let now = MON;
app.today = () => now;
const at = (w, d) => app.addDays(MON, w * 7 + d);
const begin = state => { data.clear(); if (state) data.set(app.KEY, JSON.stringify(state)); app.initState(); };
const add = (exercise, more) => app.recordWorkout({ exercise, date: now, ...more });
const bt = () => app.state.mon.battle;
const recs = (dates, x = "腹筋") => dates.map((date, i) => ({ id: "o" + i, date, exercise: x, minutes: null, feeling: 4, note: "" }));
const mon = (owned, more) => ({ migrated: true, v2since: "2026-12-14", owned, ...more });

// ---- 今までのデータの引き継ぎ：記録・カード・週数・EXPはそのまま。今週やった日のぶんは先に減る ----
now = at(0, 2);
const oldRecs = recs([at(-3, 0), at(-3, 2), at(-3, 4), at(-2, 0), at(-2, 2), at(-2, 4), at(-1, 0), at(-1, 2), at(-1, 4), at(0, 0)]);
const cards = { c01: { exp: 9, evo: 1 }, c02: { exp: 0, evo: 0 }, c09: { exp: 0, evo: 0, w: 1 }, c14: { exp: 0, evo: 0, w: 2 } };
begin({ records: oldRecs, mon: mon(cards, { trainerExp: 340 }) });
assert.deepEqual(plain(app.state.records), oldRecs);
assert.deepEqual(JSON.parse(data.get(app.KEY + "-before-battle")).mon.owned, cards); // 始まる前のデータの写し
assert.deepEqual(plain(app.state.mon.owned), cards);
assert.equal(app.state.mon.trainerExp, 340);
assert.equal(app.reiProgress(now).weeks, 2); // 前のルールで積んだ週数から続ける
assert.equal(bt().w.reishia, 2);
assert.equal(bt().hp, 200);
assert.equal(bt().party.length, 3);
assert.ok(bt().party.every(id => app.btCard(id).left > 0)); // 進化ずみより、これから育つ子が先
const once = JSON.stringify(app.state);
app.initState();
app.viewHome(); app.viewBox(); app.viewGrowth();
assert.equal(JSON.stringify(app.state), once); // 開き直しても、画面を見ても変わらない

// ---- 週3日で倒せる。育つのは連れて行った3枚だけ ----
now = MON;
begin({ records: [], mon: mon({ c01: { exp: 0, evo: 0 }, c02: { exp: 0, evo: 0 }, c03: { exp: 0, evo: 0 }, c04: { exp: 0, evo: 0 }, c19: { exp: 0, evo: 0 } }) });
assert.equal(app.setParty(["c01", "c02"]), false);
assert.equal(app.setParty(["c01", "c02", "c18"]), false); // 持っていない
assert.equal(app.setParty(["c01", "c02", "c02"]), false);
assert.equal(app.setParty(["c01", "c02", "c03"]), true);
let r = add("腕立て");
assert.equal(r.battle.sum, 101);
assert.equal(bt().hp, 199);
assert.equal(app.setParty(["c01", "c02", "c19"]), false); // 攻撃したら来週まで固定
r = add("腕立て"); // 2セット目は20だけ、1日1回
assert.equal(r.battle.sum, 20);
assert.equal(add("腹筋").battle, null);
assert.equal(bt().hp, 179);
now = at(0, 1);
r = add("腹筋");
app.deleteRecord(r.rec.id); // 消して入れ直しても、もう一度は攻撃しない
assert.equal(add("腹筋").battle, null);
assert.equal(bt().hp, 78);
now = at(0, 4); // 休んでも回復しない
assert.equal(app.battleNow(now).hp, 78);
r = add("お尻のピラティス");
assert.equal(r.battle.win, true);
assert.equal(bt().hp, 0);
assert.equal(bt().exHp, 260); // 余った攻撃は裏ボスへ流れない
assert.deepEqual([...r.evolved].sort(), ["c01", "c02", "c03"]);
assert.ok(!app.state.mon.owned.c04.w && !app.state.mon.owned.c19.w);
app.TS = { vsel: {} };
app.rememberResult(r); app.tload();
assert.equal(app.todayResult().battle.sum, 101);

// ---- 技。過去の日の記録では攻撃しない。週が変わると週のボスは戻り、裏ボスは残りから ----
now = at(0, 5);
r = add("腕立て"); // 80 + 紅蓮28 + 14 + 14
assert.equal(r.battle.sum, 136);
assert.equal(bt().exHp, 124);
assert.equal(add("腕立て", { date: at(-1, 3) }).battle, null);
now = at(1, 0);
assert.equal(app.battleNow(now).hp, 300);
assert.equal(app.battleNow(now).exHp, 124);
assert.equal(app.state.mon.battle.hp, 0); // 見るだけでは書き換えない
assert.equal(app.setParty(["c19", "c04", "c01"]), true);
const w19 = app.monWeeks(app.state.mon.owned.c19);
for (const d of [0, 1, 2]) { now = at(1, d); r = add("腹筋"); }
assert.equal(app.monWeeks(app.state.mon.owned.c19), w19 + 1);
assert.equal(app.state.mon.owned.c04.evo, 1);
app.state.mon.battle.hp = 0; app.state.mon.battle.exHp = 10; // 裏ボス撃破で1週ぶん育つ
now = at(1, 3); r = add("腹筋");
assert.ok(r.battle.ex && r.battle.win);
assert.equal(bt().exN, 1); assert.equal(bt().exHp, 320);
assert.equal(app.monWeeks(app.state.mon.owned.c19), w19 + 2);

// ---- あと3回：足した日は+30。同じ種目で3日できると攻撃が+10になり、3→5→8回と増えて止まる ----
now = at(2, 0);
begin({ records: [], mon: mon({}) });
assert.equal(bt().max, 240); // カードがなくても週3日で倒せる
const step0 = app.state.menus.push.step;
const plusDay = reps => {
  r = add("腕立て", { trial: true });
  assert.equal(r.rec.trial, 1); assert.equal(r.rec.plus, reps);
  if (r.battle) { assert.equal(r.battle.list[1].d, 30); assert.equal(r.battle.list[1].n, reps); }
  assert.equal(add("腕立て", { trial: true }).rec.trial, undefined); // 2セット目では数えない
  now = app.addDays(now, 1);
};
for (let i = 0; i < 3; i++) plusDay(3);
assert.deepEqual(plain(r.step), { k: "push", from: 80, reps: 3, to: 90, next: 5 });
assert.equal(app.myPower("push"), 90); assert.equal(app.myPower("abs"), 80);
assert.equal(app.plusReps("push"), 5); assert.equal(app.plusReps("abs"), 3);
assert.equal(app.state.menus.push.step, step0); // 動画の説明は書き換えない
app.initState();
assert.equal(app.state.menus.push.lv, 2);
for (let i = 0; i < 3; i++) plusDay(5);
assert.equal(app.plusReps("push"), 8);
for (let i = 0; i < 4; i++) { plusDay(8); assert.equal(r.step, undefined); } // 8回で止まり、そのあとも足せる
assert.equal(app.state.menus.push.lv, 3); assert.equal(app.state.menus.push.ok, 0);
app.state.menus.push.lv = 4; assert.equal(app.plusReps("push"), 8); assert.equal(app.myPower("push"), 110); // 上がった攻撃は残す
assert.equal(add("腕立て").rec.trial, undefined); // 足さない日は今までどおり
assert.equal(add("散歩", { date: app.addDays(now, -1) }).rec.exercise, "散歩");

// ---- バックアップを戻しても、ボス戦と挑戦の記録が残る。古いバックアップでも始められる ----
const saved = plain(bt()), backup = JSON.stringify(app.exportData()), trials = app.state.records.filter(x => x.trial).length;
begin();
app.applyImport(app.importData(backup).d);
assert.deepEqual(plain(bt()), saved);
assert.equal(app.state.records.filter(x => x.trial).length, trials);
assert.equal(app.state.records.filter(x => x.plus).length, trials);
app.applyImport({ records: oldRecs });
assert.equal(app.state.records.length, oldRecs.length);
assert.ok(bt().hp >= 0);

// ---- 壊れた値でも起動し、記録は消えない ----
for (const bad of [null, [], "x", 3, {}, { ws: 3, party: "x", hp: "a", w: null }, { ws: app.weekStart(now), party: ["zz", null, "c01"], hp: -5, max: 300, exHp: 1e9, exN: "9", hit: { x: 1 }, w: { reishia: -1, amaterasu: "3" } }]) {
  begin({ records: oldRecs, mon: mon({ c01: { exp: 0, evo: 0 } }, { battle: bad }) });
  assert.equal(app.state.records.length, oldRecs.length);
  app.viewHome(); app.viewBox();
  add("腕立て");
  assert.equal(app.state.records.length, oldRecs.length + 1);
  assert.ok(Number.isSafeInteger(bt().hp) && Number.isSafeInteger(bt().exHp) && Number.isSafeInteger(bt().w.reishia));
}
console.log("Boss battle, party growth, challenge and migration passed");
