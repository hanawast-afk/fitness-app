// node tests/collection.cjs
// 頑張ると手に入り（週3日目・週5日目・節目）、連れて行くと進化する（ボス戦の3枚に、週3日できた週が入る）。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map();
const app = vm.createContext({localStorage:{getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)}});
for (const file of ["monsters","core","ama-fx","ui"]) {
  vm.runInContext(fs.readFileSync(__dirname+"/../js/"+file+".js","utf8"),app);
}
const plain = v => JSON.parse(JSON.stringify(v));
const START = "2027-01-04"; // 月曜
let now = START;
app.today = () => now;
const at = (week,day) => app.addDays(START,week*7+day);
function begin(state) {
  data.clear();
  now = START;
  if (state) data.set(app.KEY,JSON.stringify(state));
  app.initState();
}
function workout(week,day) {
  now = at(week,day);
  // 週の始めに、まだ育つカードを優先して選び直す
  const cards = app.btCards().sort((a,b)=>(b.left>0)-(a.left>0) || b.r-a.r);
  app.setParty(cards.slice(0,3).map(c=>c.id));
  const res = app.recordWorkout({exercise:"腕立て",date:now});
  for (const i of res.ama || []) app.amaMarkSeen(i);
  if (app.reiProgress(now).choose) app.chooseReishia(1);
  return res;
}
const owned = () => app.state.mon.owned;
const rarity = r => Object.keys(owned()).filter(id=>app.monById(id).r===r).length;

// ---- 週3日で8週：毎週1枚。超レアは来ない。レジェンドの節目は見本と同じ日 ----
begin();
const log = {};
let days = 0;
for (let w=0;w<8;w++) for (const d of [0,2,4]) {
  const before = Object.keys(owned()).length, res = workout(w,d);
  days++;
  assert.equal(Object.keys(owned()).length-before,d===4 ? 1 : 0);
  assert.equal(!!res.newBuddy,d===4);
  const r = app.reiProgress(now), a = app.amaProgress(now);
  for (const [key,on] of [["rei",r.owned[0]],["rei2",r.saved.day10],["rei3",r.saved.day20],["ama1",a.stage>0],["ama2",a.stage>1],["ama3",a.stage>2]]) {
    if (on && !log[key]) log[key] = days;
  }
}
assert.deepEqual(log,{rei:3,ama1:6,rei2:9,ama2:12,rei3:21,ama3:24});
assert.equal(rarity(2),0);
for (const [id,o] of Object.entries(owned())) { // 進化は連れて行った週数どおり
  const need = app.EVO_WEEKS[app.monById(id).r];
  assert.equal(!!o.evo,app.monWeeks(o)>=need,id);
}

// ---- 休んでも減らず、週2日では進まない ----
const kept = JSON.stringify(owned());
workout(12,0); workout(12,1);
assert.equal(JSON.stringify(owned()),kept);

// ---- 週5日：5日目は必ず超レア。20週で全部そろい、3枚ずつでも全部進化する ----
begin();
for (let w=0;w<20;w++) for (let d=0;d<5;d++) {
  const res = workout(w,d);
  if (d===4 && w<5) assert.equal(app.monById(res.newBuddy).r,2);
  if (d===2 && w<15) assert.ok(app.monById(res.newBuddy).r<2);
  if ((d===4 && w>=5) || (d===2 && w>=15)) {
    assert.equal(res.newBuddy,undefined);
    assert.equal(res.trainerGain,d===4 ? 220 : 320);
    app.TS = {vsel:{}};
    app.rememberResult(res);
    assert.ok(app.todayResult());
  }
}
assert.equal(Object.keys(owned()).length,20);
assert.ok(Object.values(owned()).every(o=>o.evo));
assert.match(app.viewBox(),/22 \/ 24枚/); // 腕立てだけなので、記念カード2枚はまだ
assert.match(app.viewBox(),/全部そろいました/);

// ---- 同じ週の報酬は、消して入れ直しても2回もらえない ----
begin();
for (const d of [0,1,2]) workout(0,d);
for (const d of [0,1]) workout(1,d);
const third = workout(1,2), snapshot = JSON.stringify(owned());
app.deleteRecord(third.rec.id);
const again = workout(1,2);
assert.equal(again.mid,undefined);
assert.equal(again.newBuddy,undefined);
assert.equal(JSON.stringify(owned()),snapshot);

// ---- 更新時の引き継ぎ：日数で届いていた姿・進化済み・所持カードを失わない ----
const recs = n => Array.from({length:n},(_,i)=>({id:"o"+i,date:app.addDays(START,i-n),exercise:"腹筋"}));
const cards = {c01:{exp:80,evo:1}, c14:{exp:0,evo:0}, c04:{exp:5,evo:0,w:"x"}};
begin({records:recs(12),mon:{migrated:true,owned:cards,trainerExp:340,reishia:{first:2}}});
assert.equal(app.amaProgress(now).stage,2);
assert.ok(app.reiProgress(now).owned[2]);
assert.equal(app.reiProgress(now).owned[1],null);
assert.deepEqual(plain(owned()),cards);
assert.equal(app.state.mon.trainerExp,340);
const migrated = JSON.stringify(app.state);
app.initState();
assert.equal(JSON.stringify(app.state),migrated); // 2回目の起動では変わらない
begin({records:recs(24),mon:{migrated:true}});
assert.equal(app.amaProgress(now).stage,3);
assert.ok(app.reiProgress(now).owned.every(Boolean));
begin(); // 切り替え後に始めた人は、日数だけでは進化しない（週2日×6週＝12日）
for (let w=0;w<6;w++) for (const d of [0,1]) workout(w,d);
app.initState();
assert.equal(app.amaProgress(now).stage,1);
assert.equal(app.reiProgress(now).choose,false);
begin({records:recs(3),mon:{migrated:true,reishia:7,ama:"x"}}); // 壊れた値でも起動する
assert.ok(app.reiProgress(now).owned[0]);

// ---- シルバーは2026-12-29に外した。前に出会った日付はデータに残し、新しくは付けない ----
begin({records:recs(40),mon:{migrated:true,silver:"2026-12-20"}});
assert.equal(app.state.mon.silver,"2026-12-20");
const backup = JSON.stringify(app.exportData());
assert.doesNotMatch(app.viewBox(),/シルバー|card-silver/);
begin();
app.applyImport(app.importData(backup).d);
assert.equal(app.state.mon.silver,"2026-12-20");
assert.equal(app.amaProgress(now).stage,3);
begin({records:recs(40),mon:{migrated:true}});
assert.equal(app.state.mon.silver,undefined);

// ---- 一覧：1キャラ1枚の22枚と記念カード2枚。区分の欄はなく、トレーナーは成長タブ ----
begin();
let html = app.viewBox();
assert.match(html,/0 \/ 24枚/);
assert.equal((html.match(/class="shut"/g)||[]).length,24);
assert.doesNotMatch(html,/英雄|仲間モンスター|★|夜明けを運ぶ三人|chara\/dawn/);
assert.match(app.viewGrowth(),/夜明けを運ぶ三人/);
app.ui.boxFilter = "3";
assert.equal((app.viewBox().match(/class="shut"/g)||[]).length,4);
app.ui.boxFilter = "all";
for (const d of [0,2,4]) workout(0,d);
html = app.viewBox();
assert.match(html,/2 \/ 24枚/);
assert.match(html,/レイシア<\/b><small>進化まで あと2週/);
const saved = JSON.stringify(app.state);
app.viewBox(); app.viewGrowth(); app.viewHome();
assert.equal(JSON.stringify(app.state),saved);
for (const m of app.MONSTERS) assert.ok(fs.existsSync(__dirname+"/../chara/buddies/evo/"+m.id+".webp"));
console.log("Collection rewards, evolution weeks, migration and list passed");
