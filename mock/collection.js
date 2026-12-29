"use strict";
// コレクションの見本。boot・save・記録処理は呼ばず、開いている間だけ変数に持つ。
// ルール：頑張ると手に入り（週3日目・週5日目・節目）、週3日できた週を重ねると進化する。
(function () {
const XP_DAY = 45;
const RAR = ["コモン", "レア", "超レア", "レジェンド"];
const NEED = [[1], [2], [3], [2, 6]]; // 出会ってから進化までの「週3日できた週」の累計（仮）
const AMA = "chara/heroes/amaterasu/";
const LEGENDS = [
  { id: "rei", n: "レイシア", r: 3, how: "累計3日", met: () => g.days >= 3, branch: true,
    forms: REISHIA.map((f, i) => ({ n: f.title, img: "chara/reishia/" + f.img, t: REI_STORY[i] })) },
  { id: "ama", n: "アマテラス", r: 3, how: "累計6日", met: () => g.days >= 6,
    forms: AMATERASU.map(f => ({ n: f.title, img: AMA + f.art + ".webp", t: f.story })) },
  { id: "silver", n: "シルバー", r: 3, how: "Rank 5", met: () => rank() >= 5,
    forms: [{ n: "シルバー", img: "chara/card-silver.webp", t: "リボンをなびかせ、鍛錬場に舞う。" }] }
];
const CARDSET = LEGENDS.concat(MONSTERS.map(m => ({
  id: m.id, n: m.n, r: m.r, how: m.r === 2 ? "週5日目" : "週3日目",
  forms: [{ n: m.n, t: m.t }, { n: monName(m.id, 1), t: m.t }]
})));
const card = id => CARDSET.find(c => c.id === id);
let g, queue = [], tab = "box", fil = "all";

function fresh() {
  queue = [];
  g = { xp: 0, days: 0, week: 1, wd: 0, good: 0, own: {} };
  state = { settings: { sound: false }, records: [], mon: { owned: {}, trainerExp: 0 } };
}
const rank = () => levelInfo(g.xp).lv;
// 所持カード o = { w: 出会ってからの達成週, open: 開いた姿の番号, look: 見せる姿 }
const maxStage = c => c.forms.length - 1;
const stage = c => g.own[c.id].open.length - 1;
const ready = c => { // 進化できるのに、まだ開いていない段階があるか
  const s = stage(c);
  return s < maxStage(c) && g.own[c.id].w >= NEED[c.r][s];
};
const left = c => NEED[c.r][stage(c)] - g.own[c.id].w;
function join(c, why) {
  g.own[c.id] = { w: 0, open: [0], look: 0 };
  return { type: "meet", id: c.id, why };
}
function openForm(c, i) {
  const o = g.own[c.id], from = o.look;
  o.open.push(i); o.look = i;
  return { type: "evo", id: c.id, from, to: i };
}
function evolve(c) {
  if (!ready(c)) return null;
  if (c.branch && stage(c) === 0) return { type: "pick", id: c.id }; // 分岐は本人が選ぶ
  return openForm(c, c.forms.findIndex((f, i) => !g.own[c.id].open.includes(i)));
}
function draw(rars, why) { // まだ持っていないカードが必ず1枚。全部そろっていればトレーナーEXP
  const pool = CARDSET.filter(c => rars.includes(c.r) && !g.own[c.id]);
  if (!pool.length) { state.mon.trainerExp += 200; return []; }
  // レア度が低いほど来やすい
  const bag = pool.flatMap(c => c.r ? [c] : [c, c, c]);
  return [join(bag[Math.floor(Math.random() * bag.length)], why)];
}
function record() {
  if (g.wd === 5) nextWeek();
  g.wd++; g.days++; g.xp += XP_DAY; state.mon.trainerExp += 20;
  let out = [];
  if (g.wd === 3) {
    g.good++; state.mon.trainerExp += 100;
    for (const c of CARDSET) if (g.own[c.id]) { g.own[c.id].w++; const e = evolve(c); if (e) out.push(e); }
    out = draw([0, 1], "週3日目").concat(out);
  }
  if (g.wd === 5) out = out.concat(draw([2], "週5日目"));
  for (const c of LEGENDS) if (!g.own[c.id] && c.met()) out.push(join(c, c.how + "達成"));
  return out;
}
function nextWeek() { g.week++; g.wd = 0; }

// ---------- 表示 ----------
function face(c, i, cls) { // カード1枚。i が無ければ未所持
  const off = i === undefined, k = "k" + c.r + (cls ? " " + cls : "");
  const tag = '<i class="rar">' + RAR[c.r] + '</i>';
  if (c.r === 3) return off ? '<span class="cd back off ' + k + '">' + tag + '</span>' :
    '<span class="cd ' + k + '"><img src="' + c.forms[i].img + '" alt="' + c.forms[i].n + '" loading="lazy">' + tag + '</span>';
  return '<span class="cd ' + k + (off ? ' off' : '') + '">' +
    (i ? '<img src="chara/buddies/evo/' + c.id + '.webp" alt="' + c.forms[1].n + '" loading="lazy">' : monArt(c.id)) + tag + '</span>';
}
function status(c) {
  if (stage(c) >= maxStage(c)) return maxStage(c) ? "進化ずみ" : "";
  return ready(c) ? "進化先を選べます" : "進化まで あと" + left(c) + "週";
}
function tile(c) {
  const o = g.own[c.id];
  if (!o) return '<button class="shut" data-go="card" data-id="' + c.id + '" aria-label="未所持・' + RAR[c.r] + '・' + c.how + 'で出会える">' + face(c) + '<b>？？？</b><small>' + c.how + 'で出会える</small></button>';
  return '<button data-go="card" data-id="' + c.id + '">' + face(c, o.look) + '<b>' + (c.r === 3 ? c.n : c.forms[o.look].n) + '</b><small>' + status(c) + '</small></button>';
}
function viewCollection() {
  const list = CARDSET.filter(c => fil === "all" || c.r === Number(fil)).sort((a, b) => b.r - a.r);
  const have = list.filter(c => g.own[c.id]), none = list.filter(c => !g.own[c.id]);
  return '<div class="head"><h2>コレクション</h2><b>' + Object.keys(g.own).length + ' / ' + CARDSET.length + '枚</b></div>' +
    '<div class="rules"><div><b>頑張ると手に入る</b>週3日目に1枚。週5日目は超レア</div><div><b>続けると進化する</b>週3日できた週を重ねる</div></div>' +
    '<div class="fil" role="group" aria-label="レア度で絞り込む">' + [["all", "すべて"], [3, "レジェンド"], [2, "超レア"], [1, "レア"], [0, "コモン"]].map(x =>
      '<button class="chip sm" data-fil="' + x[0] + '" aria-pressed="' + (String(x[0]) === fil) + '">' + x[1] + '</button>').join("") + '</div>' +
    (have.length ? '<div class="cards">' + have.map(tile).join("") + '</div>' : '<p class="note">まだカードがありません。最初の1枚は、3日目にやってきます。</p>') +
    (none.length ? '<div class="sub">まだ出会っていないカード　' + none.length + '枚</div><div class="cards">' + none.map(tile).join("") + '</div>' : '');
}
function viewGrow() {
  return '<p class="note">トレーナーは最初からいて、筋トレに伴走する3人。集めるカードとは分け、BOXからこの成長タブへ移します（ホームの今日の番は今のまま）。</p>' + dawnTeam();
}
function render(keep) {
  const l = levelInfo(g.xp), y = $("page").scrollTop;
  $("top").innerHTML = '<div><b>' + g.week + '週目　累計' + g.days + '日</b><small>Rank ' + l.lv + '　週3日できた週 ' + g.good + '</small></div><ol class="week">' +
    [1, 2, 3, 4, 5].map(n => '<li class="' + (n === 3 || n === 5 ? "gift " : "") + (n <= g.wd ? "on" : "") + '">' + ({ 3: "3 カード", 5: "5 超レア" }[n] || n) + '</li>').join("") + '</ol>';
  $("page").innerHTML = '<p class="note">保存なしの見本です。本物の記録やカードは変わりません。</p>' + (tab === "box" ? viewCollection() : viewGrow());
  $("page").scrollTop = keep ? y : 0;
  document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === tab));
}

// ---------- できごと ----------
function show(html, cls) {
  const d = $("ev");
  d.className = cls || ""; d.innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const btn = (t, go, sub) => '<button class="btn block' + (sub ? ' sec2' : '') + '" data-go="' + go + '">' + t + '</button>';
const title = (c, i) => c.r === 3 && c.forms[i].n !== c.n ? c.forms[i].n + "・" + c.n : c.forms[i].n;
const SCENE = {
  meet: c => face(c, 0) + '<h2>' + title(c, 0) + '</h2><p>' + c.forms[0].t + '</p>' + btn("コレクションに加える", "next"),
  evo: (c, e) => '<div class="pair">' + face(c, e.from) + '→' + face(c, e.to) + '</div><h2>' + title(c, e.to) + '</h2><p>' + c.forms[e.to].t + '</p>' + btn("やったね！", "next"),
  pick: c => '<h2>' + c.n + 'の進化先を選ぶ</h2><p>' + (g.own[c.id].w >= NEED[3][1] ? 'もう一方の姿も、続けて開きます。' : 'もう一方の姿も、あと' + (NEED[3][1] - g.own[c.id].w) + '週で開きます。') + '</p><div class="forms pick">' +
    [1, 2].map(i => '<button data-go="pick" data-id="' + c.id + '" data-i="' + i + '">' + face(c, i) + c.forms[i].n + '</button>').join("") + '</div>' + btn("あとで選ぶ", "next", 1)
};
function next() {
  const e = queue.shift();
  render(true);
  if (!e) { if ($("ev").open) $("ev").close(); return; }
  const c = card(e.id);
  if (e.type === "pick" && !ready(c)) return next();
  show('<div class="tag">' + (e.type === "meet" ? e.why + '　' + RAR[c.r] + 'カード！' : '出会ってから' + g.own[c.id].w + '週つづいた　進化！') + '</div>' + SCENE[e.type](c, e), e.type === "pick" ? "" : "pop");
}
function showCard(id, look) {
  const c = card(id), o = g.own[id];
  if (!o) {
    return show(face(c) + '<h2>？？？</h2><p>' + RAR[c.r] + '　' + ({ 0: "週3日目の筋トレで、まだ持っていない1枚が届きます。", 1: "週3日目の筋トレで、まだ持っていない1枚が届きます。", 2: "1週間に5日できると、超レアが1枚届きます。" }[c.r] || c.how + "で必ず出会えます。") + '</p>' + btn("閉じる", "next"));
  }
  if (look !== undefined) { o.look = look; render(true); }
  const i = o.look, wait = c.forms.map((f, j) => j).filter(j => !o.open.includes(j));
  show(face(c, i) + '<h2>' + title(c, i) + '</h2><p>' + c.forms[i].t + '</p>' +
    (status(c) ? '<div class="tag">' + status(c) + '</div>' : '') +
    (c.forms.length > 1 ? '<div class="forms">' + c.forms.map((f, j) => o.open.includes(j) ?
      '<button data-go="look" data-id="' + id + '" data-i="' + j + '" aria-pressed="' + (j === i) + '" aria-label="' + f.n + 'を見る">' + face(c, j) + '<small>' + (j ? '進化' : '最初') + 'の姿</small></button>' :
      '<button disabled>' + face(c) + '<small>' + (ready(c) ? '選べます' : 'あと' + (NEED[c.r][stage(c) + wait.indexOf(j) - (c.branch && stage(c) === 0 ? wait.indexOf(j) : 0)] - o.w) + '週') + '</small></button>').join("") + '</div>' : '') +
    (ready(c) ? '<button class="btn gold block" data-go="choose" data-id="' + id + '">進化先を選ぶ</button>' : '') + btn("閉じる", "next", 1));
}
function month() { // 週3日のペースで4週。途中の出来事はまとめて見せ、分岐の選択は後で選べる
  const got = [];
  if (g.wd >= 3) nextWeek();
  for (let w = 0; w < 4; w++) {
    while (g.wd < 3) got.push(...record());
    if (w < 3) nextWeek();
  }
  render();
  const meet = got.filter(e => e.type === "meet"), evo = got.filter(e => e.type === "evo"), pick = got.find(e => e.type === "pick");
  const row = (list, f, t) => list.length ? '<div class="tag">' + t + '　' + list.length + '枚</div><div class="got">' + list.map(e => '<span>' + face(card(e.id), f(e)) + '</span>').join("") + '</div>' : '';
  if (pick) queue = [pick];
  show('<h2>週3日で4週続けました</h2>' + row(meet, () => 0, "新しいカード") + row(evo, e => e.to, "進化") + btn(pick ? "次へ" : "コレクションを見る", "next"));
}

document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"), b = e.target.closest("[data-go]"), t = e.target.closest("[data-tab]"), f = e.target.closest("[data-fil]");
  if (a) {
    if (a.dataset.act === "trainerDetail") trainerDetail(a.dataset.v);
    else if (a.dataset.act === "closeLayer") $("layer").replaceChildren();
  }
  if (t) { tab = t.dataset.tab; render(); }
  if (f) { fil = f.dataset.fil; render(true); }
  if (!b || b.disabled) return;
  const go = b.dataset.go, id = b.dataset.id, i = Number(b.dataset.i);
  if (go === "next") next();
  else if (go === "card") showCard(id);
  else if (go === "look") showCard(id, i);
  else if (go === "choose") show(SCENE.pick(card(id)));
  else if (go === "pick" && ready(card(id))) {
    const c = card(id), out = [openForm(c, i)];
    if (ready(c)) out.push(evolve(c)); // 選ばずに週が進んでいたら、もう一方も続けて開く
    queue.unshift(...out); next();
  }
});
$("ev").addEventListener("cancel", e => { e.preventDefault(); next(); });
$("rec").onclick = () => { queue = record(); if (queue.length) next(); else render(true); };
$("skip").onclick = () => { if (g.wd) nextWeek(); render(true); };
$("month").onclick = month;
$("reset").onclick = () => { fresh(); render(); };
fresh(); render();
window.collectionMock = { get g() { return g; }, record, nextWeek, fresh, card, openForm, stage, ready, CARDSET };
})();
