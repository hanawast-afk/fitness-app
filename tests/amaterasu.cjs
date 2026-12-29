// node tests/amaterasu.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map();
const app = vm.createContext({
  localStorage:{getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)},
  window:{visualViewport:{scale:1}}
});
for (const file of ["monsters","core","ama-fx","ui"]) {
  vm.runInContext(fs.readFileSync(__dirname+"/../js/"+file+".js","utf8"),app);
}
// 今日は金曜。記録は月・水・金で、n は新しい順の番号
const t = "2026-12-25";
app.today = () => t;
const rec = n => ({id:"d"+n,date:app.addDays(t,-7*Math.floor(n/3)-2*(n%3)),exercise:"腕立て"});
const days = (count,from=0) => Array.from({length:count},(_,i)=>rec(i+from));
function load(records, mon) {
  data.clear();
  data.set(app.KEY,JSON.stringify({records,...(mon ? {mon} : {})}));
  app.initState();
}
const plain = v => JSON.parse(JSON.stringify(v));
const progress = () => app.amaProgress(t);

// ---- 達成条件：累計6日で降臨、その後は週3日できた週が2週・6週で進化 ----
for (const [n,stage,left] of [[0,0,6],[5,0,1],[6,1,2],[12,2,4],[24,3,0],[40,3,0]]) {
  load(days(n));
  assert.equal(progress().stage,stage,n+"日");
  assert.equal(progress().left,left,n+"日のあと");
  assert.deepEqual(plain(app.amaUnseen()),[0,1,2].slice(0,stage)); // 過去の記録で届いていた人もさかのぼって見られる
}
load([...days(5),rec(0),rec(0),{...rec(0),date:app.addDays(t,1)},{id:"x",date:"2026-02-31",exercise:"腹筋"}]);
assert.equal(progress().total,5);
for (const [n,stage] of [[11,1],[23,2]]) { // 今週の3日目の直前
  load(days(n,1));
  assert.equal(progress().stage,stage);
  assert.equal(progress().left,1);
  assert.equal(progress().unit,"週");
}
load(days(24));
assert.equal(progress().saved.day6,rec(18).date);
assert.equal(progress().saved.day24,t);

// ---- 記録した瞬間だけ res.ama が付き、同じ日の2セット目や見終えた後は出ない ----
for (const [n,i] of [[6,0],[12,1],[24,2]]) {
  load(days(n-1,1));
  for (let j=0;j<i;j++) app.amaMarkSeen(j);
  assert.equal(app.amaNext(),"");
  const res = app.recordWorkout({exercise:"腕立て",date:t});
  assert.deepEqual(plain(res.ama),[i]);
  assert.equal(app.recordWorkout({exercise:"腹筋",date:t}).ama,undefined);
  assert.match(app.amaNext(),/amaNew/); // 途中で閉じても、ホームから見られる
  app.initState();
  assert.deepEqual(plain(app.amaUnseen()),[i]);
  app.amaMarkSeen(i);
  app.initState();
  assert.equal(app.amaNext(),"");
}
load(days(11,1)); // 降臨を見るまでは連れて行けないので、育たない
assert.equal(app.recordWorkout({exercise:"腕立て",date:t}).ama,undefined);
assert.deepEqual(plain(app.amaUnseen()),[0]);
app.amaMarkSeen(2); // 届いていない姿は既読にできない
assert.equal(progress().seen,0);

// ---- 削除・編集・再記録・復元でも獲得を失わず、二重に祝わない ----
load(days(6));
app.amaMarkSeen(0);
app.deleteRecord("d0"); app.deleteRecord("d1");
app.initState();
assert.equal(progress().stage,1);
assert.equal(app.recordWorkout({exercise:"腕立て",date:t}).ama,undefined);
load([...days(5),{...rec(0),id:"dup"}]);
assert.equal(progress().stage,0);
app.updateRecord("dup",{exercise:"腕立て",date:app.addDays(t,-8)});
assert.equal(progress().stage,1);
assert.match(app.amaNext(),/降臨/);
app.amaMarkSeen(0);
const backup = JSON.stringify(app.exportData());
load([]);
app.applyImport(app.importData(backup).d);
assert.equal(progress().stage,1);
assert.equal(app.amaNext(),"");
const old = JSON.parse(backup); // アマテラスの項目が無い以前のバックアップ
delete old.mon.ama;
app.applyImport(app.importData(JSON.stringify(old)).d);
assert.deepEqual(plain(app.amaUnseen()),[0]);
for (const bad of [null,7,"x",[],{seen:9,day6:3},{seen:-1},{seen:"2",day12:"昨日"}]) {
  load(days(6),{ama:bad});
  assert.equal(progress().stage,1);
  assert.ok(progress().seen<=1);
}

// ---- ほかの報酬は、演出の有無で変わらない ----
load(days(5,1));
const twin = plain(app.state);
const got = app.recordWorkout({exercise:"腕立て",date:t});
assert.equal(got.trainerGain-(got.mid?100:0)-(got.boss&&!got.newBuddy?200:0),20);
const rewards = JSON.stringify([app.state.mon.trainerExp,app.state.mon.owned,app.state.mon.mid3,app.state.mon.boss5]);
app.amaMarkSeen(0);
assert.equal(JSON.stringify([app.state.mon.trainerExp,app.state.mon.owned,app.state.mon.mid3,app.state.mon.boss5]),rewards);
assert.ok(twin.mon.trainerExp<app.state.mon.trainerExp);

// ---- BOX：影、解放できる、解放済み ----
const stages = ["thread","weave","sun"];
load(days(1));
let html = app.viewBox();
assert.match(html,/id="amaterasu" data-act="cardLocked"/);
assert.doesNotMatch(html,/heroes\/amaterasu|日輪の弓|_draft/); // 出会う前は絵を見せない
assert.doesNotMatch(app.viewHome(), /アマテラス/);
load(days(6));
html = app.viewBox();
assert.match(html,/id="amaterasu" data-act="amaNew"/);
assert.match(html,/降臨できます/);
assert.doesNotMatch(html,/heroes\/amaterasu/);
load(days(12));
app.amaMarkSeen(0);
html = app.viewBox();
assert.match(html,/thread-small/);
assert.match(html,/id="amaterasu" data-act="amaNew"/);
assert.match(app.viewHome(),/アマテラスが進化できるよ/);
app.amaMarkSeen(1);
assert.match(app.viewBox(),/weave-small.*アマテラス<\/b><small>進化まで あと4週/);
load(days(24));
[0,1,2].forEach(app.amaMarkSeen);
html = app.viewBox();
assert.match(html,/id="amaterasu" data-act="amaOpen" data-v="2"/);
assert.match(html,/sun-small.*アマテラス<\/b><small>進化ずみ/);
const before = JSON.stringify(app.state), saved = [...data];

// ---- 鑑賞画面：切り替えは記録も既読も変えない ----
const buttons = stages.map(()=>({setAttribute(k,v){ this[k]=v }, focus(){}}));
const nodes = {img:{parentNode:{setAttribute(){}}},small:{},p:{},".amaPlay":{setAttribute(k,v){ this[k]=v }}};
let sealed;
const page = {
  querySelector:k=>nodes[k],querySelectorAll:()=>buttons,
  classList:{contains:()=>false,toggle:(k,v)=>{ if(k==="amaSealed") sealed=v }}
};
let active = null;
app.$ = id=>{assert.equal(id,"layer");return {querySelector:()=>active}};
app.layer = ()=>({firstChild:active=page});
function check(i) {
  assert.equal(nodes.img.src,"chara/heroes/amaterasu/"+stages[i]+".webp");
  assert.ok(nodes.small.textContent.startsWith(app.AMATERASU[i].title));
  assert.ok(nodes.p.textContent);
  assert.equal(nodes[".amaPlay"]["data-act"],"amaReplay");
  assert.equal(sealed,false);
  assert.deepEqual(buttons.map(b=>b["aria-pressed"]),stages.map((_,j)=>i===j));
}
for(const [i,name] of stages.entries()){
  for(const suffix of ["-small",""]){
    const art=fs.readFileSync(__dirname+"/../chara/heroes/amaterasu/"+name+suffix+".webp");
    assert.equal(art.toString("ascii",8,12),"WEBP");
  }
  app.ACT.amaOpen({dataset:{v:String(i)}});
  check(i);
}
assert.equal((page.innerHTML.match(/data-act="amaOpen"/g)||[]).length,3);
function swipe(x,y) {
  page.ontouchstart({touches:[{clientX:150,clientY:150}]});
  page.ontouchend({touches:[],changedTouches:[{clientX:150+x,clientY:150+y}]});
}
swipe(-100,5); check(0);
swipe(100,150); check(0);
app.window.visualViewport.scale=2;
swipe(-100,0); check(0);
app.window.visualViewport.scale=1;
page.onkeydown({key:"ArrowRight",preventDefault(){}}); check(1);
swipe(100,0); check(0);
assert.equal(JSON.stringify(app.state),before);
assert.deepEqual([...data],saved);
load(days(6)); // まだ届いていない姿は影だけ。大きな絵を読み込まない
app.showAmaterasu(2);
assert.equal(sealed,true);
assert.match(nodes.img.src,/sun-small/);
assert.equal(nodes[".amaPlay"].hidden,true);
assert.match(nodes.p.textContent,/あと6週で最終進化/);
app.showAmaterasu(0);
assert.equal(nodes[".amaPlay"]["data-act"],"amaNew");

// ---- 体験版は本番と同じ演出を使い、保存と記録の処理を呼ばない ----
const trial = fs.readFileSync(__dirname+"/../mock/amaterasu.html","utf8");
assert.match(trial,/js\/ama-fx\.js/);
assert.match(trial,/showAmaFx\(/);
assert.doesNotMatch(trial,/initState\(|boot\(\);|recordWorkout\(|localStorage|amaMarkSeen|[^.]save\(/);
assert.doesNotMatch(fs.readFileSync(__dirname+"/../js/ama-fx.js","utf8"),/localStorage|[^.]save\(|state\.mon|state\.records/);
console.log("Amaterasu milestones, reveal queue, persistence, gallery and trial passed");
