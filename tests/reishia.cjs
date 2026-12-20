// node tests/reishia.cjs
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
const rec = n => ({id:String(n),date:app.addDays(t,n),exercise:"腕立て"});
function load(days) {
  data.set(app.KEY,JSON.stringify({records:days.map(rec)}));
  app.initState();
}
const progress = () => app.reiProgress(t);
load([]);
assert.equal(progress().eligible,false);
load([0,0,1]);
assert.equal(progress().total,1);
assert.equal(progress().eligible,true);
assert.equal(app.reiProgress(app.addDays(t,2)).eligible,false);
assert.equal(app.chooseReishia(1),false);
load([-1,-4,-6]);
assert.ok(progress().owned[0]);
assert.equal(progress().recent,3);
assert.equal(app.reiProgress(app.addDays(t,1)).eligible,false);
load([-1,-4,-7]);
assert.equal(progress().eligible,false);
for (const id of [1,2]) {
  load(Array.from({length:9},(_,i)=>-i-1));
  assert.equal(progress().choose,false);
  app.recordWorkout(rec(0));
  assert.equal(progress().choose,true);
  assert.equal(app.chooseReishia(id),true);
  assert.equal(app.chooseReishia(3-id),false);
  app.initState();
  assert.ok(progress().owned[id]);
  assert.equal(progress().owned[3-id],null);
  app.deleteRecord("-1");
  const backup = JSON.stringify(app.exportData());
  load([]);
  app.applyImport(app.importData(backup).d);
  assert.ok(progress().owned[id]);
  assert.equal(progress().total,9);
  for(let i=10;i<=20;i++) app.recordWorkout(rec(-i));
  assert.ok(progress().owned.every(Boolean));
}
load(Array.from({length:20},(_,i)=>-i-10));
assert.ok(progress().owned.every(Boolean));
assert.equal(progress().eligible,false);
assert.equal(progress().choose,false);
assert.equal(app.awakenReishia(1),false);
load(Array.from({length:10},(_,i)=>-i));
assert.equal(app.awakenReishia(1),false);
app.chooseReishia(1);
assert.equal(progress().active,0);
assert.equal(app.awakenReishia(2),false);
assert.equal(app.awakenReishia(1),true);
app.recordWorkout(rec(0));
assert.equal(progress().active,1);
load(Array.from({length:20},(_,i)=>-i-1));
assert.equal(app.awakenReishia(1),true);
assert.equal(app.awakenReishia(2),true);
app.initState();
assert.equal(progress().active,2);
assert.equal(app.reiProgress(app.addDays(t,1)).active,0);
assert.equal(app.reiProgress(app.addDays(t,1)).eligible,true);
console.log("Reishia tests passed");
