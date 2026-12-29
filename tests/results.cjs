// node tests/results.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map();
const app = vm.createContext({localStorage:{
  getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)
}});
for (const file of ["monsters","core","ui"]) {
  vm.runInContext(fs.readFileSync(__dirname+"/../js/"+file+".js","utf8"),app);
}
const date = "2026-12-25";
app.today = () => date;
const monday = app.weekStart(date);
function seed(n) {
  data.clear();
  app.initState();
  app.state.mon.v2since = monday;
  app.TS = {vsel:{}};
  for(let i=1;i<n;i++) app.state.records.push({id:"old"+i,date:app.addDays(date,-i),exercise:"腹筋"});
  app.syncReishia();
  app.state.mon.trainerExp = 290;
}
function byDays() { // 日数で進化していた頃の姿を引き継いだ状態にする
  delete app.state.mon.evoWeeks;
  app.syncLegends();
}
function record(day=date) {
  const result = app.recordWorkout({exercise:"腕立て",date:day});
  app.rememberResult(result);
  return result;
}
function checkReview() {
  const before = [...data];
  app.tload();
  const o = app.todayResult();
  assert.ok(o);
  assert.match(app.resultReview(o),/reviewResult/);
  app.resultBanner(o);
  app.resultStats(o);
  app.resultReview(o);
  assert.deepEqual([...data],before);
  return o;
}
seed(1);
assert.equal(app.todayResult(),null);
record();
assert.equal(checkReview().trainerAfter.cur,10);
app.initState();
assert.equal(checkReview().trainerUp,true);
record();
assert.equal(checkReview().trainerGain,10);
record(app.addDays(date,-7));
assert.equal(checkReview().trainerGain,10);
app.today = () => "2026-12-26";
assert.equal(app.todayResult(),null);
app.today = () => date;
app.TS.result.trainerAfter.cur = 99;
assert.equal(app.todayResult(),null);
app.tload();
app.deleteRecord(app.TS.result.id);
assert.equal(app.todayResult(),null);
seed(3);
record();
assert.equal(checkReview().trainerGain,120);
assert.match(app.reishiaNext(date),/聖剣の少女/);
seed(5);
record();
assert.ok(checkReview().newBuddy);
seed(5);
for (const m of app.MONSTERS) app.state.mon.owned[m.id]={exp:0,evo:0};
record();
assert.equal(checkReview().trainerGain,220);
app.forgetResult();
app.tload();
assert.equal(app.todayResult(),null);
for (const days of [10,20]) {
  seed(days);
  record();
  byDays();
  if (days===10) {
    assert.match(app.reishiaNext(date),/進化先を選ぶ/);
    assert.equal(app.reiProgress(date).saved.first,0);
    assert.ok(app.chooseReishia(2));
  }
  assert.match(app.reishiaNext(date),/reiNext/);
  assert.equal(app.reiProgress(date).active,0);
  assert.ok(app.awakenReishia(2));
  assert.equal(app.reishiaNext(date),"");
}
console.log("Result replay and Reishia links passed");
seed(1);
const locked = app.viewBox();
assert.match(locked,/id="reishia" data-act="cardLocked"/);
assert.doesNotMatch(locked,/Azure\.jpg|Regal\.jpg|base\.webp/);
seed(10);
record();
byDays();
const choices = app.viewBox();
assert.match(choices,/進化先を選べます/);
assert.doesNotMatch(choices,/Azure\.jpg|Regal\.jpg/);
assert.ok(app.chooseReishia(2));
assert.match(app.viewBox(),/Regal\.jpg/);
assert.doesNotMatch(app.viewBox(),/Azure\.jpg/);
console.log("Locked card artwork passed");
