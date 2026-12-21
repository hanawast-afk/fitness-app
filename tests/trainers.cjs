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
