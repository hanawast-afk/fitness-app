// node tests/chapter-core.cjs　章の進み具合と保存（画面なし）
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map();
const app = vm.createContext({ localStorage:{ getItem:k => data.get(k), setItem:(k, v) => data.set(k, v) } });
for (const file of ["monsters", "core"]) vm.runInContext(fs.readFileSync(__dirname + "/../js/" + file + ".js", "utf8"), app);
let day = "2026-12-29";
app.today = () => day;
const KEY = vm.runInContext("KEY", app);
const add = (exercise, date = day) => app.recordWorkout({ exercise, date });
const next = n => { day = app.addDays(day, n); };

// 前からの記録があるデータ。記録は1件も変わらず、過去の記録では進まない
const old = Array.from({ length:12 }, (_, i) => ({ id:"r" + i, date:app.addDays(day, -i - 1), exercise:"腕立て", minutes:null, feeling:4, note:"" }));
data.set(KEY, JSON.stringify({ records:old }));
app.initState();
assert.deepEqual(JSON.parse(data.get(KEY)).records, old);
assert.equal(app.chapterProgress().n, 0);
assert.equal(app.evolveChapter(), false);

// 1日1夜。2セット目と、章より前の日の記録では進まない
assert.deepEqual({ ...add("腕立て").chap }, { ch:"push", k:"push", n:1, from:0, to:1 });
assert.equal(add("腹筋").chap, undefined);
assert.equal(add("腹筋", "2026-12-01").chap, undefined);
// 休んでも減らず、「その他」の種目では進まない
next(9);
assert.equal(app.chapterProgress().n, 1);
assert.equal(add("散歩").chap, undefined);
assert.deepEqual({ ...add("腹筋").chap }, { ch:"push", k:"abs", n:1, from:1, to:2 });
// 記録を消すと1夜戻り、入れ直すとまた進む
app.deleteRecord(app.state.records.at(-1).id);
assert.equal(app.chapterProgress().n, 1);
add("腹筋");
for (const x of ["お尻のピラティス", "腕立て", "腹筋"]) { next(1); add(x); }
assert.equal(app.chapterProgress().ready, false);
next(1);
assert.equal(add("お尻のピラティス").chap.to, 6);
assert.deepEqual({ ...app.chapterProgress().count }, { push:2, abs:2, glute:2 });

// 届いた嵐の夜は、見送っても、記録を消しても残る
app.deleteRecord(app.state.records.at(-1).id);
app.initState();
assert.equal(app.chapterProgress().ready, true);
assert.equal(app.trainerStage("push"), 0);
assert.equal(app.evolveChapter(), true);
assert.equal(app.evolveChapter(), false);
// 進化は、開き直しても、バックアップから戻しても残る
app.initState();
assert.equal(app.trainerStage("push"), 1);
assert.equal(app.trainerStage("abs"), 0);
const backup = JSON.stringify(app.exportData());
data.clear();
app.initState();
assert.equal(app.trainerStage("push"), 0);
app.applyImport(app.importData(backup).d);
assert.equal(app.trainerStage("push"), 1);
next(1);
assert.equal(add("腕立て").chap, undefined);

// 次の章：選ぶまでは進まず、選んだ1人だけが始まる
assert.equal(app.chapterNow(), "");
assert.equal(app.startChapter("push"), false);
assert.equal(app.startChapter("x"), false);
assert.equal(app.evolveChapter("abs"), false);
const homura = JSON.stringify(app.state.mon.chapter);
assert.equal(app.startChapter("abs"), true); // 今日はもう記録ずみ → 次の日から数える
assert.equal(app.startChapter("glute"), false); // 途中で乗り換えない
assert.equal(app.chapterNow(), "abs");
assert.equal(app.chapterProgress("abs").wait, true);
assert.equal(add("腹筋").chap, undefined);
next(1);
assert.deepEqual({ ...add("腹筋").chap }, { ch:"abs", k:"abs", n:1, from:0, to:1 });
next(20);
for (let i = 0; i < 4; i++) { add("腕立て"); next(1); }
assert.equal(app.evolveChapter("abs"), false);
assert.equal(add("腕立て").chap.to, 6);
app.deleteRecord(app.state.records.at(-1).id); // 届いた夜は残る
app.initState();
assert.equal(app.chapterProgress("abs").ready, true);
assert.equal(app.evolveChapter("glute"), false);
assert.equal(app.evolveChapter("abs"), true);
assert.equal(app.chapterLast(), "abs");
assert.deepEqual(["push", "abs", "glute"].map(app.trainerStage), [1, 1, 0]);
next(1);
assert.equal(app.startChapter("abs"), false);
assert.equal(app.startChapter("glute"), true);
for (let i = 0; i < 6; i++) { assert.equal(add("お尻のピラティス").chap.ch, "glute"); next(1); }
assert.equal(app.evolveChapter("glute"), true);
assert.equal(app.chapterNow(), "");
assert.equal(app.startChapter("glute"), false);
assert.equal(add("腹筋").chap, undefined);
// 3人の進化は、バックアップから戻しても残る。ホムラの章の保存は変わらない
const all = JSON.stringify(app.exportData());
data.clear();
app.initState();
app.applyImport(app.importData(all).d);
app.initState();
assert.deepEqual(["push", "abs", "glute"].map(app.trainerStage), [1, 1, 1]);
assert.equal(JSON.stringify(app.state.mon.chapter), homura);
// 壊れた値でも起動し、選び直せる
for (const bad of [null, [], "x", { abs:3, glute:{ since:"?" } }]) {
  app.state.mon.chapters = bad;
  app.save();
  app.initState();
  assert.equal(app.chapterNow(), "");
  assert.equal(app.startChapter("abs"), true);
}

// 使い始めた日にもう記録があれば、次の日から数える
data.clear();
data.set(KEY, JSON.stringify({ records:[{ id:"x", date:day, exercise:"腹筋" }] }));
app.initState();
assert.equal(app.chapterProgress().n, 0);
next(1);
assert.equal(add("腹筋").chap.to, 1);
// 壊れた値でも起動する
for (const bad of [null, [], "x", { since:3, ready:"?", evolved:true }]) {
  app.state.mon.chapter = bad;
  app.save();
  app.initState();
  assert.equal(app.trainerStage("push"), 0);
  app.chapterProgress();
}
console.log("Chapter progress passed");
