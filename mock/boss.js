"use strict";
// 週のボス戦の見本。core.js / ui.js を読み込まず、保存もしない（開いている間だけ変数に持つ）。
// ルール：3枚を連れて行く → 筋トレで一緒に攻撃 → 週3日目に、連れて行った3枚だけ進化へ進む。
(function () {
const $ = id => document.getElementById(id);
const R = { base: 80, up: 10, challenge: 30, second: 20, bossHp: 300, exHp: 260, exUp: 60, clear: 3 };
const RAR = ["コモン", "レア", "超レア", "レジェンド"], DAY = "月火水木金土日";
const POW = [[7, 14], [8, 16], [9, 18], [10, 15, 22]], NEED = [[1], [2], [3], [2, 6]];
const EX = [
  { n: "腕立て", el: "fire", c: "var(--c-fire)", steps: ["膝つきの区間で、最初の3回だけ膝を浮かせる", "最初の3回だけ、3秒かけて下ろす", "最初の3回だけ、下で1秒止める"] },
  { n: "腹筋", el: "water", c: "var(--c-water)", steps: ["最初の5回だけ、反動を使わない", "最初の5回だけ、3秒かけて下ろす", "最初の5回だけ、足を床につけない"] },
  { n: "お尻", el: "wood", c: "var(--c-wood)", steps: ["最初の5回だけ、上で2秒止める", "動画のあとに、ヒップリフトを5回足す", "動画のあとに、片足ヒップリフトを左右3回足す"] }
];
const SKILL = {
  fire: ["紅蓮の一撃", "腕立ての日は攻撃2倍", x => x.el === "fire"],
  water: ["蒼海の一撃", "腹筋の日は攻撃2倍", x => x.el === "water"],
  wood: ["翠緑の一撃", "お尻の日は攻撃2倍", x => x.el === "wood"],
  light: ["天光の一撃", "挑戦した日は攻撃2倍", x => x.challenge],
  dark: ["常闇の追撃", "2セット目でもう一度攻撃", () => false]
};
const AMA = [["アマテラス", "thread"], ["朝焼けの天衣・アマテラス", "weave"], ["日輪の織機・アマテラス", "sun"]];
const CARDS = MONSTERS.concat([{ id: "ama", r: 3, el: "light", n: "アマテラス" }]);
const card = id => CARDS.find(c => c.id === id);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const wait = ms => new Promise(r => setTimeout(r, calm ? ms / 3 : ms));
const WEEKLY = ENEMIES.filter(e => ["b0", "b1", "b2"].includes(e.id)), EXTRA = ENEMIES.find(e => e.id === "b3");
let g, queue = [], busy = false, run = 0, sel = [];

function fresh() {
  g = { week: 1, dow: 0, done: 0, turn: 0, phase: "ready", challenge: false, tried: undefined, twice: false,
    own: {}, party: ["c01", "c02", "ama"], hp: R.bossHp, exHp: R.exHp, exN: 0, lad: EX.map(() => ({ lv: 0, ok: 0 })), last: "" };
  ["c01", "c02", "c03", "c12", "c19", "ama"].forEach(id => { g.own[id] = { w: 0, s: 0 }; });
  queue = []; busy = false; run++;
  if ($("ev").open) $("ev").close();
}
const name = (id, s = g.own[id].s) => id === "ama" ? AMA[s][0] : monName(id, s);
const art = (id, s = g.own[id].s) => id === "ama" ? '<img src="chara/heroes/amaterasu/' + AMA[s][1] + '-small.webp" alt="">' : monArt(id, { evo: s });
const pow = (id, s = g.own[id].s) => POW[card(id).r][s];
const skill = (id, s = g.own[id].s) => !s ? null : id === "ama" && s === 2 ? ["日輪の織機", "いつでも攻撃2倍", () => true] : SKILL[card(id).el];
const left = id => { const o = g.own[id], n = NEED[card(id).r][o.s]; return n ? "進化まで あと" + (n - o.w) + "週" : "進化ずみ"; };
const extra = () => g.hp <= 0;
const exMax = () => R.exHp + R.exUp * g.exN;
const mine = i => R.base + g.lad[i].lv * R.up;
const step = i => EX[i].steps[g.lad[i].lv];

// ---------- 攻撃 ----------
function blows(second) {
  if (second) return [{ who: "2セット目", d: R.second }].concat(g.party.filter(id => g.own[id].s && card(id).el === "dark").map(id => ({ id, who: SKILL.dark[0] + "！", d: pow(id), sp: true })));
  const x = { el: EX[g.turn].el, challenge: g.challenge }, out = [{ who: "あなたの" + EX[g.turn].n, d: mine(g.turn) }];
  if (g.challenge) out.push({ who: "挑戦ボーナス", d: R.challenge });
  return out.concat(g.party.map(id => {
    const k = skill(id), on = !!k && k[2](x);
    return { id, who: on ? k[0] + "！" : name(id), d: pow(id) * (on ? 2 : 1), sp: on };
  }));
}
// 途中でボスを倒しても、残りの攻撃が裏ボスに流れないよう、相手は最初に決める
function damage(d, ex) { if (ex) g.exHp = Math.max(0, g.exHp - d); else g.hp = Math.max(0, g.hp - d); }
async function attack(second, quiet) {
  const list = blows(second), sum = list.reduce((a, b) => a + b.d, 0), ex = extra(), my = run;
  if (quiet) damage(sum, ex);
  else {
    busy = true; render(); $("page").scrollTop = 0;
    for (const b of list) {
      damage(b.d, ex); hpDraw(ex); flash(b);
      await wait(b.sp ? 850 : 600);
      if (my !== run) return;
    }
    busy = false;
  }
  g.last = "合計 " + sum + " ダメージ";
  if (ex && g.exHp <= 0) {
    g.exN++; g.exHp = exMax();
    queue.push({ t: "win", ex, up: grow() });
  } else if (!ex && g.hp <= 0) queue.push({ t: "win", n: WEEKLY[(g.week - 1) % 3].n, up: [] });
}
// 連れて行った3枚だけに1週ぶん入る。進化した子と、進化後の段階を返す
function grow() {
  return g.party.filter(id => {
    const o = g.own[id], n = NEED[card(id).r][o.s];
    if (!n || ++o.w < n) return false;
    o.s++; return true;
  }).map(id => ({ id, s: g.own[id].s }));
}
function meet(rs, why) {
  const pool = CARDS.filter(c => rs.includes(c.r) && !g.own[c.id]);
  if (!pool.length) return;
  const c = pool[Math.floor(Math.random() * pool.length)];
  g.own[c.id] = { w: 0, s: 0 }; queue.push({ t: "meet", id: c.id, why });
}
async function record(quiet) {
  const my = run;
  await attack(false, quiet);
  if (my !== run) return;
  g.done++; g.phase = "done"; g.twice = false;
  if (g.done === 3) { queue.push({ t: "week", up: grow() }); meet([0, 1], "週3日目"); }
  if (g.done === 5) meet([2], "週5日目");
}
function nextDay() {
  if (g.phase === "done") g.turn = (g.turn + 1) % 3; // 休んだ日は、同じ種目が次に回る
  g.phase = "ready"; g.challenge = false; g.last = "";
  if (++g.dow === 7) { g.dow = 0; g.done = 0; g.week++; g.hp = R.bossHp; }
}

// ---------- 表示 ----------
function tile(id, s, attr, more) {
  const c = card(id), tag = attr ? "button" : "div";
  return '<' + tag + ' class="bc k' + c.r + '" ' + (attr || "") + '>' + art(id, s) + '<b>' + name(id, s) + '</b><small>攻撃 ' + pow(id, s) + '</small>' + (more || "") + '</' + tag + '>';
}
function foe() {
  return extra() ? { e: EXTRA, hp: g.exHp, max: exMax(), tag: "裏ボス（倒さなくてもOK）" } : { e: WEEKLY[(g.week - 1) % 3], hp: g.hp, max: R.bossHp, tag: "今週のボス" };
}
function hpDraw(ex) {
  const max = ex ? exMax() : R.bossHp, hp = ex ? g.exHp : g.hp;
  document.querySelector(".hp i").style.width = hp / max * 100 + "%";
  $("hpn").textContent = hp + " / " + max;
}
function flash(b) {
  const f = document.querySelector(".foe"), h = document.createElement("div");
  f.querySelectorAll(".hit").forEach(x => x.remove());
  h.className = "hit"; h.innerHTML = "<small>" + b.who + "</small>" + b.d; f.append(h);
  f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
  document.querySelectorAll(".arena .bc").forEach(p => p.classList.toggle("act", p.dataset.id === b.id));
}
const B = (t, a, sub) => '<button class="btn block' + (sub ? " sec2" : "") + '" data-do="' + a + '">' + t + '</button>';
function today() {
  const x = EX[g.turn], s = step(g.turn), l = g.lad[g.turn], head = '<section class="today" style="--c:' + x.c + '">';
  if (busy) return head + '<h2>攻撃中…</h2></section>';
  if (g.phase === "ready") return head + '<h2>今日の番　' + x.n + '</h2><p>あなたの攻撃 ' + mine(g.turn) + '</p>' + B("いつもの3分", "normal") +
    (s ? B("小さな挑戦　+" + R.challenge + "<small>" + s + "（できた " + l.ok + "/" + R.clear + "）</small>", "challenge", 1) : "") + '</section>';
  if (g.phase === "rate") {
    if (g.challenge && g.tried === undefined) return head + '<h2>おつかれさま！</h2><p>挑戦「' + s + '」はどうだった？<br>攻撃力はどちらでも同じです。</p>' + B("できた", "ok") + B("まだむずかしい", "ng", 1) + '</section>';
    return head + '<h2>おつかれさま！</h2><p>きつさは？（見本なので動画は飛ばしています）</p><div class="faces">' + [["😄", "楽勝"], ["🙂", "余裕"], ["😐", "ふつう"], ["😣", "きつい"], ["🥵", "限界"]].map(f => '<button data-do="rate">' + f[0] + '<small>' + f[1] + '</small></button>').join("") + '</div></section>';
  }
  return head + '<h2>' + g.last + '</h2><p>今週 ' + g.done + '日目。' + (g.done < 3 ? 'あと' + (3 - g.done) + '日で、連れている3枚が進化に近づきます。' : '今週の目標は達成ずみです。') + '</p>' +
    B("次の日へ", "next") + (g.twice ? "" : B("もう1セット　+" + R.second, "second", 1)) + '</section>';
}
function render() {
  const f = foe();
  $("top").innerHTML = '<b>' + g.week + '週目　' + DAY[g.dow] + '曜日</b><small>今週 ' + g.done + '日（目標3日）</small>';
  $("page").innerHTML = '<p class="note">保存なしの見本です。本物の記録やカードは変わりません。</p><section class="arena"><small>' + f.tag + '</small><div class="boss"><span>' + f.e.n + '</span><small id="hpn">' + f.hp + ' / ' + f.max + '</small></div><div class="hp"><i style="width:' + f.hp / f.max * 100 + '%"></i></div>' +
    '<div class="foe">' + enemyArt(f.e) + '</div><div class="row"><b>連れて行く3枚</b>' + (g.done || busy ? '<span>入れ替えは来週</span>' : '<button class="btn sec2 sm" data-do="party">入れ替える</button>') + '</div><div class="party">' +
    g.party.map(id => tile(id, undefined, 'data-do="info" data-id="' + id + '"', '<small>' + left(id) + '</small>')).join("") + '</div></section>' + today();
}

// ---------- できごと ----------
function show(h) { const d = $("ev"); d.innerHTML = h; if (!d.open) d.showModal(); d.scrollTop = 0; }
function next() {
  const e = queue.shift();
  render();
  if (!e) { if ($("ev").open) $("ev").close(); return; }
  if (e.t === "evo") {
    const s = e.s, k = skill(e.id, s);
    return show('<div class="tag">進化！</div><div class="pair">' + tile(e.id, s - 1) + '→<div class="new">' + tile(e.id, s) + '</div></div><h2>' + name(e.id, s) + '</h2><div class="gain">攻撃 ' + pow(e.id, s - 1) + ' → ' + pow(e.id, s) + '<br>' + (s > 1 ? "新しい技" : "技を覚えた") + '「' + k[0] + '」<br>' + k[1] + '</div>' + B("次の筋トレで使う", "close"));
  }
  if (e.t === "meet") return show('<div class="tag">' + e.why + '　' + RAR[card(e.id).r] + 'カード</div><div class="one new">' + tile(e.id) + '</div><h2>' + name(e.id) + '</h2><p>来週から連れて行けます。</p>' + B("仲間にする", "close"));
  if (e.t === "step") return show('<div class="tag">挑戦を' + R.clear + '回クリア</div><h2>あなた自身が強くなった</h2><div class="gain">' + EX[e.i].n + 'の攻撃 ' + (mine(e.i) - R.up) + ' → ' + mine(e.i) + '</div><p>' + (step(e.i) ? "次の挑戦：" + step(e.i) : "見本の挑戦はここまでです。") + '</p>' + B("やった！", "close"));
  queue = e.up.map(u => ({ t: "evo", id: u.id, s: u.s })).concat(queue);
  if (e.t === "win") return show('<div class="tag">' + (e.ex ? "裏ボス撃破！" : "今週のボスを撃破！") + '</div><h2>' + (e.ex ? EXTRA.n : e.n) + 'を倒した</h2><p>' + (e.ex ? "ごほうびに、連れて行った3枚の進化が1週ぶん進みます。" : "ここからは裏ボスに挑めます。倒しきれなくても、残りHPは来週に持ち越します。") + '</p>' + B("つづける", "close"));
  show('<div class="tag">週3日を達成！</div><h2>連れて行った3枚が育った</h2><div class="party">' + g.party.map(id => {
    const u = e.up.find(v => v.id === id);
    return tile(id, u ? u.s - 1 : undefined, "", '<small>' + (u ? "進化する！" : left(id)) + '</small>');
  }).join("") + '</div>' + B("つづける", "close"));
}
function pick() {
  show('<h2>連れて行く3枚</h2><p>進化するのは、連れて行った3枚だけです。</p><div class="pick">' + Object.keys(g.own).map(id => {
    const k = skill(id) || skill(id, 1);
    return tile(id, undefined, 'data-do="sel" data-id="' + id + '" aria-pressed="' + sel.includes(id) + '"', '<small>' + left(id) + '</small><i>' + (g.own[id].s ? "" : "進化後：") + k[1] + '</i>');
  }).join("") + '</div><button class="btn block" data-do="set"' + (sel.length === 3 ? "" : " disabled") + '>' + (sel.length === 3 ? "この3枚で行く" : "あと" + (3 - sel.length) + "枚えらぶ") + '</button>');
}
function info(id) {
  const o = g.own[id], k = skill(id), nx = NEED[card(id).r][o.s] ? skill(id, o.s + 1) : null;
  show('<div class="one">' + tile(id) + '</div><p>' + left(id) + '</p><div class="gain">' + (k ? '今の技「' + k[0] + '」' + k[1] : '技はまだありません') + (nx ? '<br>次の進化で 攻撃 ' + pow(id, o.s + 1) + '、' + nx[1] : '') + '</div>' + B("閉じる", "close"));
}
const DO = {
  normal() { g.challenge = false; g.phase = "rate"; render(); },
  challenge() { g.challenge = true; g.tried = undefined; g.phase = "rate"; render(); },
  ok() { g.tried = true; render(); },
  ng() { g.tried = false; render(); },
  async rate() {
    const my = run;
    await record();
    if (my !== run) return;
    const l = g.lad[g.turn];
    if (g.challenge && g.tried && ++l.ok === R.clear) { l.ok = 0; l.lv++; queue.push({ t: "step", i: g.turn }); }
    next();
  },
  async second() { const my = run; g.twice = true; await attack(true); if (my === run) next(); },
  next() { nextDay(); render(); $("page").scrollTop = 0; },
  rest() { nextDay(); render(); },
  async fast() { // 週3日になるまでいつも通りにやり、残りは休んだことにする
    const w = g.week;
    while (g.week === w) {
      if (g.phase !== "done" && g.done < 3) { g.challenge = false; await record(true); }
      nextDay();
    }
    next();
  },
  party() { sel = g.party.slice(); pick(); },
  sel(b) {
    const id = b.dataset.id, y = $("ev").scrollTop;
    if (sel.includes(id)) sel = sel.filter(x => x !== id); else if (sel.length < 3) sel.push(id);
    pick(); $("ev").scrollTop = y;
  },
  set() { g.party = sel.slice(); next(); },
  info(b) { info(b.dataset.id); },
  close: next,
  reset() { fresh(); render(); }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled || (busy && b.dataset.do !== "reset")) return;
  DO[b.dataset.do](b);
});
$("ev").addEventListener("cancel", e => { e.preventDefault(); next(); });
fresh(); render();
window.bossMock = { get g() { return g; }, R };
})();
