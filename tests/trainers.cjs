const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const data = new Map();
const app = vm.createContext({localStorage:{
  getItem: k => data.get(k), setItem: (k,v) => data.set(k,v)
}});
for (const file of ["monsters","core"]) {
  vm.runInContext(fs.readFileSync(__dirname+"/../js/"+file+".js","utf8"),app);
}
const t = app.today();
app.initState();
const old = app.exportData();
old.mon.owned = {c04:{exp:80,evo:0}, c01:{exp:10,evo:1}};
old.mon.leader = "c04";
delete old.mon.trainerExp;
app.applyImport(old);
app.initState();
assert.equal(app.state.mon.trainerExp,90);
const gift = app.mailAdd("test",{gift:{exp:50}},t);
app.mailReceive(gift.id);
assert.equal(app.mailReceive(gift.id),null);
app.recordWorkout({date:t,exercise:"腕立て"});
app.recordWorkout({date:t,exercise:"腹筋"});
assert.equal(app.state.mon.trainerExp,170);
const backup = JSON.stringify(app.exportData());
app.applyImport(app.importData(backup).d);
assert.equal(app.state.mon.trainerExp,170);
assert.equal(app.state.mon.owned.c04.exp,80);
assert.equal(app.state.mon.owned.c01.evo,1);
assert.equal(app.ownedCount(),2);
console.log("Trainer and card migration passed");

// 表示用の進捗は記録ごとのスナップショット。週の報酬が重なる場合も含む。
const monday = app.weekStart(t);
function workout(day) {
  return app.recordWorkout({ date:app.addDays(monday, day), exercise:"腕立て" });
}
function checkProgress(o, from, to) {
  assert.deepEqual([o.trainerBefore.lv,o.trainerBefore.cur],[1+Math.floor(from/100),from%100]);
  assert.deepEqual([o.trainerAfter.lv,o.trainerAfter.cur],[1+Math.floor(to/100),to%100]);
  assert.equal(o.trainerGain,to-from);
  assert.equal(o.trainerUp,o.trainerAfter.lv > o.trainerBefore.lv);
}
function startWeek() {
  data.clear();
  app.initState();
  app.state.mon.trainerExp = 290;
}
startWeek();
const first = workout(0);
checkProgress(first,290,310);
checkProgress(workout(0),310,320);
checkProgress(first,290,310);
app.state.mon.trainerExp = 380;
checkProgress(workout(1),380,400);
app.state.mon.trainerExp = 490;
checkProgress(workout(2),490,610);
checkProgress(workout(2),610,620);
workout(3);
const boss = workout(4);
assert.ok(boss.newBuddy);
checkProgress(boss,640,660);
startWeek();
for(let i=0;i<4;i++) workout(i);
for(const m of app.MONSTERS) app.state.mon.owned[m.id] = {exp:0,evo:0};
app.state.mon.trainerExp = 690;
checkProgress(workout(4),690,910);
app.initState();
assert.equal(app.state.mon.trainerExp,910);
console.log("Workout EXP snapshots passed");

// 本番で表示するのは「旅立ち」。体験用の絵・物語を組み立てても保存状態は変えない。
vm.runInContext(fs.readFileSync(__dirname + "/../js/ui.js", "utf8"), app);
const saved = [...data], snapshot = JSON.stringify(app.state);
// ホームは枠の絵（chara/home/）。進化後の絵は出さない。
assert.match(app.viewHome(), /chara\/home\/push\.webp/);
assert.doesNotMatch(app.viewHome(), /chara\/dawn\/(middle|final)\.webp/);
for (const html of [app.viewGrowth(),app.viewBox(),app.mailAvatar(),app.resultBanner(boss)]) {
  assert.match(html, /chara\/dawn\/start\.webp/);
  assert.doesNotMatch(html, /chara\/dawn\/(middle|final)\.webp/);
}
assert.match(app.viewBox(), /href="mock\/dawn\.html\?v=\d+&amp;sound=0"/);
app.state.settings.sound = true;
assert.match(app.viewBox(), /href="mock\/dawn\.html\?v=\d+&amp;sound=1"/);
assert.match(app.dawnTrialUrl("abs"), /&amp;sound=1&amp;trainer=abs$/);
app.state.settings.sound = false;
for (const k of app.EXORDER) {
  // 進化の前後に台詞がひとつずつあり、物語と使い回さない。
  const t = app.trOf(k);
  assert.ok(fs.existsSync(__dirname + "/../mock/sfx/" + app.EXK[k].el + ".mp3"));
  assert.equal(t.evolution.length, app.DAWN_FORMS.length-1);
  for (const pair of t.evolution) {
    assert.equal(pair.length,2);
    assert.notEqual(pair[0],pair[1]);
    for (const line of pair) assert.ok(line.trim() && !t.scenes.includes(line));
  }
  for (let i=0; i<3; i++) {
    const html = app.dawnProfile(k,i);
    assert.ok(html.includes(app.trOf(k).titles[i]) && html.includes(app.trOf(k).scenes[i]));
    assert.ok(html.includes(app.dawnSrc(i)) && fs.existsSync(__dirname + "/../" + app.dawnSrc(i)));
  }
}
assert.equal(JSON.stringify(app.state),snapshot);
assert.deepEqual([...data],saved);
console.log("Dawn trainer profiles passed");
