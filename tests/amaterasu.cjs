// node tests/amaterasu.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map();
const app = vm.createContext({
  localStorage:{getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)},
  window:{visualViewport:{scale:1}}
});
for (const file of ["monsters","core","ui"]) {
  vm.runInContext(fs.readFileSync(__dirname+"/../js/"+file+".js","utf8"),app);
}
app.initState();
app.recordWorkout({exercise:"腕立て",date:app.today()});
const before = JSON.stringify(app.state), saved = [...data];
const stages = ["thread","weave","sun"];
const html = app.viewBox();
const heroes = (app.reiProgress(app.today()).owned[0] ? 1 : 0)+app.CARDS.filter(app.cardOwned).length;
assert.ok(html.includes("英雄　"+heroes+" / "+(1+app.CARDS.length)+"人"));
assert.ok(html.includes("仲間モンスター　"+app.ownedCount()+" / "+app.MONSTERS.length+"体"));
assert.doesNotMatch(html, /スペシャルカード|キャラカード|カード図鑑/);
assert.deepEqual([...html.matchAll(/amaterasu\/(\w+)-small\.webp/g)].map(m=>m[1]),stages);
assert.doesNotMatch(html, /日輪の弓|_draft/);
assert.doesNotMatch(app.viewHome(), /amaterasu/);

const buttons = stages.map(()=>({setAttribute(k,v){ this[k]=v }, focus(){}}));
const nodes = {img:{parentNode:{setAttribute(){}}},small:{},p:{}};
const page = {
  querySelector:k=>nodes[k],querySelectorAll:()=>buttons,
  classList:{contains:()=>false}
};
let active = null;
app.$ = id=>{assert.equal(id,"layer");return {querySelector:()=>active}};
app.layer = ()=>({firstChild:active=page});
function check(i) {
  assert.equal(nodes.img.src,"chara/heroes/amaterasu/"+stages[i]+".webp");
  assert.equal(nodes.small.textContent,app.AMATERASU[i].title);
  assert.ok(nodes.p.textContent);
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
console.log("Amaterasu stages, navigation, collection counts and saved state passed");
