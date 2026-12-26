"use strict";
// 仲間・英雄・Rankの見本。boot・save・記録処理は呼ばず、開いている間だけ変数に持つ。
(function () {
const XP_DAY = 45, SILVER = 5, FIRST_CALL = 8, CALL_EVERY = 3;
// ガルド・ミレイユ・ノクスと、全員の物語・シルバーの肩書きは見本用の仮の案。
const HEROES = {
  rei: { n: "レイシア", tales: ["旅立ちの朝、レイシアは村の灯をひとつだけ剣に移した。", "雨の峠で灯が消えかけた。彼女は剣を抱いて、朝まで歩いた。", "「強いから進むのではないの。進んだ日が、私を強くした」", "帰る村の灯は、今も剣の中で燃えている。"] },
  silver: { n: "シルバー", t: "古き鍛錬場の舞い手", star: 4, img: "chara/card-silver.webp", tales: ["誰も来なくなった鍛錬場で、彼女は毎朝、窓を開けていた。", "リボンの色は、ここを巣立った者の数だけ増えていく。", "「あなたの分も、もう結んであるわ」"] },
  gald: { n: "ガルド", t: "竜と体を分け合う老騎士", star: 4, img: "chara/heroes/gald.webp", tales: ["彼をかばって飛べなくなった老竜ヴェルグは、左の前脚を彼に譲った。", "竜がよろけると、騎士が肩を貸す。二人で一体ぶんの体だ。", "「急ぐな、相棒。夜の果ては逃げやせん」"] },
  mire: { n: "ミレイユ", t: "落ちた星を釣る船長", star: 4, img: "chara/heroes/mire.webp", tales: ["夜が長すぎて、星が海に落ちはじめた。星が沈むと、船乗りの帰り道も消える。", "船と片脚を失った夜、彼女の手には錨だけが残った。", "「ひとつ釣れば、誰かが家に帰れる。安いもんさ！」"] },
  nox: { n: "ノクス", t: "影を盗む仕立て屋", star: 4, img: "chara/heroes/nox.webp", tales: ["影を持たずに生まれた彼は、誰の目にも留まらなかった。", "明けない夜に影が暴れだすと、彼はそれを盗み、外套に縫い込んだ。", "名札は、朝が来たら持ち主へ返すため。一枚も書き間違えていない。"] }
};
const POOL = ["gald", "mire", "nox"];
const ORDER = ["rei", "silver"].concat(POOL);
let g, queue = [];

function fresh() {
  queue = [];
  g = { xp: 0, days: 0, week: 1, wd: 0, heroes: {}, form: 0, chosen: 0, calls: 0 };
  state = { settings: { sound: false }, records: [], mon: { owned: {}, trainerExp: 0 } };
}
const rank = () => levelInfo(g.xp).lv;
const isCall = r => r >= FIRST_CALL && (r - FIRST_CALL) % CALL_EVERY === 0;
const left = () => POOL.filter(id => !g.heroes[id]);
const canChoose = () => !!g.heroes.rei && g.days >= 10 && g.days < 20 && !g.chosen;
function nextGoal() { // 次に英雄が来るRank。召喚待ちの人数は先に数え、もう来ないなら0
  let r = rank() + 1;
  if (r <= SILVER) return SILVER;
  if (left().length <= g.calls) return 0;
  while (!isCall(r)) r++;
  return r;
}
function join(id) { g.heroes[id] = { tales: 0 }; }
function openTale() { // 開いた話が少ない英雄から順に1話
  const id = ORDER.filter(i => g.heroes[i] && g.heroes[i].tales < HEROES[i].tales.length)
    .sort((a, b) => g.heroes[a].tales - g.heroes[b].tales)[0];
  return id ? { type: "tale", id, no: ++g.heroes[id].tales } : { type: "rank" };
}
function rankEvents(from, to) {
  const out = [];
  for (let r = from + 1; r <= to; r++) {
    let e;
    if (r === SILVER) { join("silver"); e = { type: "hero", id: "silver", why: "Rank 5到達" }; }
    else if (isCall(r) && left().length > g.calls) { g.calls++; e = { type: "call" }; }
    else e = openTale();
    e.rank = r;
    out.push(e);
  }
  return out;
}
function record() {
  if (g.wd === 5) { g.week++; g.wd = 0; }
  const out = [], own = state.mon.owned, before = rank();
  g.wd++; g.days++; g.xp += XP_DAY; state.mon.trainerExp += 20;
  if (g.wd === 3) {
    state.mon.trainerExp += 100;
    const id = pickNewBuddy();
    if (id) { own[id] = { exp: 0, evo: 0 }; out.push({ type: "meet", id }); }
  }
  if (g.wd === 5) {
    const can = Object.keys(own).filter(id => !own[id].evo);
    if (can.length) {
      const id = can[Math.floor(Math.random() * can.length)];
      own[id].evo = 1; out.push({ type: "evo", id });
    } else state.mon.trainerExp += 200;
  }
  if (g.days === 3) { join("rei"); out.push({ type: "hero", id: "rei", why: "累計3日" }); }
  if (g.days === 10) out.push({ type: "form" });
  return out.concat(rankEvents(before, rank()));
}

// ---------- 表示 ----------
const back = '<span class="hart back"></span>';
const heroTitle = id => id === "rei" ? REISHIA[g.form].title : HEROES[id].t;
const heroStar = id => id === "rei" ? REISHIA[g.form].star : HEROES[id].star;
function reiForm(i) {
  return '<span class="hart"><img src="chara/reishia/' + REISHIA[i].img + '" alt="' + REISHIA[i].title + '"></span>';
}
// 進化後の絵は見本だけで使う（本番の monArt は前の版のSVGのまま）
function petArt(id, evo) {
  return evo ? '<img class="art mimg" src="chara/buddies/evo/' + id + '.webp" alt="' + monName(id, 1) + '" decoding="async">' : monArt(id);
}
function heroArt(id) {
  const h = HEROES[id];
  if (id === "rei") return reiForm(g.form);
  return '<span class="hart"><img src="' + h.img + '" alt="' + h.n + '"></span>';
}
function heroTile(id) {
  const h = HEROES[id], o = g.heroes[id];
  if (!o) return '<div>' + back + '<b>' + (POOL.includes(id) ? 'まだ見ぬ英雄' : h.n) + '</b><small>' +
    (id === "rei" ? '累計3日で仲間になる' : id === "silver" ? 'Rank 5で仲間になる' : '召喚で出会える') + '</small></div>';
  return '<button data-go="hero" data-id="' + id + '">' + heroArt(id) + '<b>' + h.n + '</b><small>★' + heroStar(id) + '　' + heroTitle(id) + '</small><small>' +
    (id === "rei" && canChoose() ? '進化先を選べます' : '物語 ' + o.tales + ' / ' + h.tales.length + '話') + '</small></button>';
}
function render() {
  const l = levelInfo(g.xp), goal = nextGoal(), own = state.mon.owned;
  const base = goal === SILVER ? 1 : goal === FIRST_CALL ? SILVER : goal - CALL_EVERY;
  const steps = goal ? Array.from({ length: goal - base }, (_, i) => '<i class="' + (base + i < l.lv ? 'on' : '') + '"></i>').join("") : "";
  $("top").innerHTML = '<div><b>Rank ' + l.lv + '</b><small>次のRankまで ' + (l.need - l.cur) + ' XP</small></div>' +
    '<div class="gauge"><i style="width:' + l.cur / l.need * 100 + '%"></i></div><div class="goal">' +
    (goal ? 'Rank ' + goal + 'で' + (goal === SILVER ? 'シルバーが仲間に' : '英雄を召喚') + '<span class="steps" aria-hidden="true">' + steps + '</span>'
      : g.calls ? '英雄が召喚を待っています' : '英雄が全員そろいました') + '</div>';
  $("weekTitle").textContent = g.week + "週目　累計" + g.days + "日";
  $("week").innerHTML = [1, 2, 3, 4, 5].map(n => '<li class="' + (n === 3 || n === 5 ? "gift " : "") + (n <= g.wd ? "on" : "") + '">' + n +
    '日<small>' + ({ 3: "出会い", 5: "進化" }[n] || "") + '</small></li>').join("");
  $("jump").disabled = !goal;
  $("jump").textContent = goal === SILVER ? "Rank 5の手前へ" : "次の召喚の手前へ";
  $("team").innerHTML = dawnTeam();
  $("heroBox").innerHTML = '<h2>英雄　' + Object.keys(g.heroes).length + ' / ' + ORDER.length + '人</h2>' +
    '<p class="role">通算の積み重ねで出会う人物。Rankが上がると物語も開きます。</p>' +
    (g.calls ? '<button class="btn gold block call" data-go="call">英雄を召喚する（あと' + g.calls + '回）</button>' : '') +
    '<div class="heroes">' + ORDER.map(heroTile).join("") + '</div>';
  const ids = MONSTERS.filter(m => own[m.id]), evo = ids.filter(m => own[m.id].evo).length;
  $("monBox").innerHTML = '<h2>仲間モンスター　' + ids.length + ' / ' + MONSTERS.length + '　進化 ' + evo + '</h2>' +
    '<p class="role">毎週のおみやげ。週3日目に出会い、週5日目に1体が進化します。</p>' +
    (ids.length ? '<div class="bgrid characterCards">' + ids.map(m => '<div class="mt r' + m.r + '"><span class="lv">' + RAR_NAME[m.r] + '</span><div class="pic">' +
      petArt(m.id, own[m.id].evo) + '</div><span>' + monName(m.id, own[m.id].evo) + '</span>' + (own[m.id].evo ? '<span class="up">進化</span>' : '') + '</div>').join("") + '</div>'
      : '<p class="role">最初の仲間は、週3日目にやってきます。</p>');
}

// ---------- できごと ----------
function show(html, cls) {
  const d = $("ev");
  d.className = cls || ""; d.innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const btn = (t, go, sub) => '<button class="btn block' + (sub ? ' sec2' : '') + '" data-go="' + go + '">' + t + '</button>';
const SCENE = {
  meet: e => '<div class="tag">週3日目　新しい仲間</div><div class="pic1">' + monArt(e.id) + '</div><h2>' + monName(e.id) + '</h2><p>' +
    RAR_NAME[monById(e.id).r] + '<br>' + monById(e.id).t + '</p>' + btn("よろしく！", "next"),
  evo: e => '<div class="tag">週5日目　仲間が進化</div><div class="pair"><div>' + monArt(e.id) + '</div>→<div>' + petArt(e.id, 1) + '</div></div><h2>' +
    monName(e.id, 1) + '</h2><p>' + monName(e.id) + 'が、ひと回りたくましくなった！</p>' + btn("やったね！", "next"),
  hero: e => '<div class="tag">' + e.why + '　英雄が仲間に</div>' + heroArt(e.id) + '<h2>' + HEROES[e.id].n + '</h2><p>★' + heroStar(e.id) + '　' + heroTitle(e.id) + '</p>' + btn("迎える", "next"),
  tale: e => '<h2>' + HEROES[e.id].n + 'の物語　第' + e.no + '話</h2>' + heroArt(e.id) + '<p>' + HEROES[e.id].tales[e.no - 1] + '</p>' + btn("閉じる", "next"),
  call: () => '<h2>英雄を召喚できます</h2>' + back + '<p>まだ出会っていない英雄が、必ず1人来ます。</p>' + btn("召喚する", "call") + btn("あとで", "next", 1),
  rank: () => '<p>' + (Object.keys(g.heroes).length ? 'いまある物語は、すべて開いています。' : '英雄と出会うと、物語が開きはじめます。') + '</p>' + btn("閉じる", "next"),
  form: () => '<div class="tag">累計10日</div><h2>レイシアの進化先を選ぶ</h2><p>もう一方の姿は、累計20日で手に入ります。</p><div class="two">' +
    [1, 2].map(i => '<button data-go="form" data-i="' + i + '">' + reiForm(i) + REISHIA[i].title + '</button>').join("") + '</div>' + btn("あとで選ぶ", "next", 1)
};
function next() {
  const e = queue.shift();
  render();
  if (!e) { if ($("ev").open) $("ev").close(); return; }
  show((e.rank ? '<div class="tag">Rank ' + e.rank + ' UP!</div>' : '') + SCENE[e.type](e), e.type === "meet" || e.type === "evo" ? "pop" : "");
}
function call() {
  const pool = left();
  if (!g.calls || !pool.length) return;
  const id = pool[Math.floor(Math.random() * pool.length)];
  g.calls--; join(id); render();
  show('<div class="gate"><i></i><i></i>' + back + heroArt(id).replace('class="hart', 'class="face hart') + '</div><div class="words"><h2>' +
    HEROES[id].n + '</h2><p>★' + heroStar(id) + '　' + heroTitle(id) + '</p></div>' + btn("迎える", "next"), "calling");
}
function showHero(id) {
  if (id === "rei" && canChoose()) return show(SCENE.form());
  const h = HEROES[id], o = g.heroes[id];
  const forms = id === "rei" ? [0, 1, 2].filter(i => i !== g.form && (!i || i === g.chosen || g.days >= 20)) : [];
  show(heroArt(id) + '<h2>' + h.n + '</h2><p>★' + heroStar(id) + '　' + heroTitle(id) + '</p>' +
    forms.map(i => '<button class="btn sec2 block" data-go="look" data-i="' + i + '">' + REISHIA[i].title + 'を見る</button>').join("") +
    '<ul class="tales">' + h.tales.map((t, i) => '<li' + (i < o.tales ? '' : ' class="shut"') + '><small>第' + (i + 1) + '話</small>' +
      (i < o.tales ? t : 'Rankが上がると開きます') + '</li>').join("") + '</ul>' + btn("閉じる", "next"));
}

document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"), b = e.target.closest("[data-go]");
  if (a) {
    if (a.dataset.act === "trainerDetail") trainerDetail(a.dataset.v);
    else if (a.dataset.act === "closeLayer") $("layer").replaceChildren();
  }
  if (!b) return;
  const go = b.dataset.go, i = Number(b.dataset.i);
  if (go === "next") next();
  else if (go === "call") call();
  else if (go === "hero") showHero(b.dataset.id);
  else if (go === "form") { g.chosen = g.form = i; render(); showHero("rei"); }
  else if (go === "look") { g.form = i; render(); showHero("rei"); }
});
$("ev").addEventListener("cancel", e => { e.preventDefault(); next(); });
$("rec").onclick = () => { queue = record(); if (queue.length) next(); else render(); };
$("skip").onclick = () => { if (g.wd) { g.week++; g.wd = 0; } render(); };
$("jump").onclick = () => { // 目標Rankの1日手前まで、週3日のペースで早送り。途中の出来事は受け取り済みにする
  const goal = nextGoal();
  while (goal && g.xp + XP_DAY < lvStart(goal)) {
    if (g.wd >= 3) { g.week++; g.wd = 0; }
    record();
  }
  render();
};
$("past").onclick = () => { // すでにRankが上がっている人が、新しい仕組みに切り替えた日
  fresh();
  Object.assign(g, { xp: lvStart(11), days: 62, week: 21, calls: 2 });
  join("rei"); join("silver");
  for (let r = 3; r < 11; r++) if (r !== SILVER && !isCall(r)) openTale(); // 通り過ぎたRankの物語も開く
  ["c01", "c04", "c12"].forEach(id => { state.mon.owned[id] = { exp: 0, evo: 0 }; });
  state.mon.trainerExp = 300;
  render();
  $("heroBox").scrollIntoView({ block: "start" });
};
$("reset").onclick = () => { fresh(); render(); };
fresh(); render();
window.boxMock = { get g() { return g; }, get queue() { return queue; } };
})();
