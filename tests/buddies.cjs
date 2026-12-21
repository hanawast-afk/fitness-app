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
const m = app.state.mon;
m.owned.c04 = {exp:0,evo:0};
m.owned.c01 = {exp:0,evo:0};
const gift = app.mailAdd("test",{gift:{exp:50}},t);
assert.equal(app.mailReceive(gift.id),null);
assert.equal(app.mailReceiveAll().length,0);
assert.equal(gift.got,false);
assert.equal(app.setLeader("c04"),true);
app.recordWorkout({date:t,exercise:"腕立て"});
assert.equal(m.owned.c04.exp,20);
app.recordWorkout({date:t,exercise:"腹筋"});
assert.equal(m.owned.c04.exp,30);
assert.equal(m.owned.c01.exp,0);
app.mailReceive(gift.id);
assert.equal(m.owned.c04.exp,80);
assert.equal(app.mailReceive(gift.id),null);
app.setLeader("trainer");
app.recordWorkout({date:t,exercise:"腕立て"});
app.initState();
assert.equal(app.state.mon.owned.c04.exp,80);
assert.equal(app.state.mon.leader,"trainer");
console.log("Buddy tests passed");
