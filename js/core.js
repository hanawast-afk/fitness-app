"use strict";
// ===== BURN UP! コア：データ・移行・ゲームロジック（DOMに触らない） =====
// 保存キー・records の形式は v1 から変えない。mon / settings / cards / rewards は後付けの任意項目で、
// 無い古いデータは normState() が読み込み時に補う（記録は消さない）。

var KEY = "fitness-app-v1", UIKEY = "fitness-app-ui-v1";
var SCHEMA = 2, START = "2026-11-01";
var EXERCISES = ["腕立て", "腹筋", "お尻のピラティス", "スクワット"];
var MINS = [1, 2, 3, 5, 10];
var JP = ["日", "月", "火", "水", "木", "金", "土"];
var PRAISES = ["えらい！今日もやった自分を褒めよう 👏", "1回でも立派な一歩！", "続けてる自分、かっこいい 🔥", "短くてもOK。やったことが大事！", "体が喜んでるよ 💚", "ナイス！積み重ねが力になる", "今日もクリア！おつかれさま ✨", "やった日が増えていくの、最高！"];
var TIER_NAME = ["", "ブロンズ", "シルバー", "ゴールド", "プラチナ"];

// ---------- date helpers (local time) ----------
function pad(n) { return n < 10 ? "0" + n : "" + n }
function fmt(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) }
function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]) }
function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return fmt(d) }
function today() { return fmt(new Date()) }
function weekStart(s) { var d = parse(s); var w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return fmt(d) }
function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / 86400000) }
function fmtJP(s) { var d = parse(s); return d.getFullYear() + "/" + pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + "（" + JP[d.getDay()] + "）" }
function md(s) { var d = parse(s); return (d.getMonth() + 1) + "/" + d.getDate() }
function isWed(s) { return parse(s).getDay() === 3 }

// ---------- 3種目（今日の番） ----------
// 記録の exercise 名は今までと同じ（腕立て／腹筋／お尻のピラティス）。画面の名前だけ短くする。
var EXK = {
  push:  { n: "腕立て", rec: "腕立て", em: "🔥", el: "fire",  test: ["ふつうの腕立て（止まるまで）", "回"] },
  abs:   { n: "腹筋",   rec: "腹筋",   em: "💧", el: "water", test: ["プランク", "秒"] },
  glute: { n: "お尻",   rec: "お尻のピラティス", em: "🌱", el: "wood", test: ["片足ヒップリフト（左右の少ないほう）", "回"] }
};
var EXORDER = ["push", "abs", "glute"];
function exKeyOf(name) {
  if (/腕立て|プッシュ/.test(name)) return "push";
  if (/腹筋|プランク|クランチ/.test(name)) return "abs";
  if (/お尻|ピラティス|ヒップ/.test(name)) return "glute";
  return null;
}
var VIDS0 = {
  push: [
    { id: "sfNwsNq4ycM", t: "たった2分・キツすぎる大胸筋", s: "キツすぎる", ch: "まめたまの筋トレ日記", min: 2, step: "動画どおり。止まってもOK" },
    { id: "F11ExFESfck", t: "大胸筋 3分間の最強腕立て伏せ【地獄編】", s: "地獄編", ch: "クライムライフ", min: 3 }
  ],
  abs: [
    { id: "7E-JAyzbj7o", t: "4分で限界突破腹筋", s: "限界突破", ch: "まめたまの筋トレ日記", min: 4 },
    { id: "Cqk-tF55ct0", t: "1日3分 最強に効く腹筋【地獄編】", s: "地獄編", ch: "クライムライフ", min: 3 }
  ],
  glute: [
    { id: "ZBZw0stRF1k", t: "3分集中！お尻ピラダンス", s: "ピラダンス", ch: "", min: 3 },
    { id: "kBLCmz8pODg", t: "1日5分 魔法の美尻トレーニング", s: "美尻", ch: "B-Flow", min: 5 }
  ]
};
// 2026-12-14 の初版で配った既定の動画。これより後に VIDS0 へ足した動画は、
// すでに使っている人の一覧にも一度だけ足す（自分で消した動画は戻さない）。
var VIDS_FIRST = ["sfNwsNq4ycM", "F11ExFESfck", "7E-JAyzbj7o", "Cqk-tF55ct0", "ZBZw0stRF1k"];
var STEP0 = { push: "動画どおり。止まってもOK", abs: "動画どおり。止まってもOK", glute: "動画どおり（アンクルウェイトつき）" };
function cleanVid(v) {
  if (!v || typeof v.id !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(v.id)) return null;
  return { id: v.id, t: String(v.t || "動画").slice(0, 80), s: String(v.s || v.t || "動画").slice(0, 12), ch: String(v.ch || "").slice(0, 40), min: Math.max(0, Math.min(60, Math.floor(+v.min || 0))) };
}
function normMenus(d) {
  if (!d.menus || typeof d.menus !== "object") d.menus = {};
  EXORDER.forEach(function (k) {
    var o = d.menus[k];
    if (!o || typeof o !== "object") o = d.menus[k] = {};
    o.videos = Array.isArray(o.videos) ? o.videos.map(cleanVid).filter(Boolean) : [];
    if (!o.videos.length) { o.videos = VIDS0[k].map(cleanVid); o.vdef = VIDS0[k].map(function (v) { return v.id }) }
    // vdef = 既定の動画のうち、もう一覧に配ったもの
    if (!Array.isArray(o.vdef)) o.vdef = VIDS_FIRST.slice();
    o.vdef = o.vdef.filter(function (x) { return typeof x === "string" }).slice(0, 100);
    VIDS0[k].forEach(function (v) {
      if (o.vdef.indexOf(v.id) >= 0) return;
      o.vdef.push(v.id);
      if (!o.videos.some(function (x) { return x.id === v.id })) o.videos.push(cleanVid(v));
    });
    o.lv = Math.max(1, Math.floor(+o.lv || 1));
    o.ok = o.ok > 0 && o.ok < BT.clear ? Math.floor(o.ok) : 0; // いまの「あと○回」ができた日数
    o.step = typeof o.step === "string" && o.step ? o.step.slice(0, 60) : STEP0[k];
    if (k === "glute" && typeof o.weight !== "string") o.weight = "アンクルウェイト 片足 約10kg（あとで確かめる）";
  });
}
function ytId(u) {
  var m = String(u || "").trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}
function ytUrl(id) { return "https://www.youtube.com/watch?v=" + id }
function exLast(k) { var l = ""; state.records.forEach(function (r) { if (exKeyOf(r.exercise) === k && r.date > l) l = r.date }); return l }
function turnEx() { // 3種目のうち、いちばん前にやったもの
  var best = EXORDER[0], bd = "9999";
  EXORDER.forEach(function (k) { var l = exLast(k) || "0000"; if (l < bd) { bd = l; best = k } });
  return best;
}
function recsOn(d) { return state.records.filter(function (r) { return r.date === d }) }
function roundsOn(d, k) { return recsOn(d).filter(function (r) { return exKeyOf(r.exercise) === k }).length }
function defaultVid(k) { // いちばん前に使った動画（飽きないように、前回と違うほう）
  var vs = state.menus[k].videos, best = 0, bd = "9999";
  vs.forEach(function (v, i) { var l = "0000"; state.records.forEach(function (r) { if (r.v === v.id && r.date > l) l = r.date }); if (l < bd) { bd = l; best = i } });
  return best;
}
function moonDays(t) { var ds = daysSet(state.records), n = 0; for (var i = 0; i < 15; i++) if (ds[addDays(t, -i)]) n++; return n }
function moonIcon(n) { return n >= 15 ? "🌕" : n >= 11 ? "🌔" : n >= 7 ? "🌓" : n >= 3 ? "🌒" : "🌑" }
function weekFloors(t) { // 今週やった日（その日の最初の記録の種目）
  var ws = weekStart(t), out = [];
  for (var i = 0; i < 7; i++) { var d = addDays(ws, i); if (d > t) break; var rs = recsOn(d); if (rs.length) out.push(exKeyOf(rs[0].exercise) || "other") }
  return out;
}
// 3人共通。旧データは読み込み時に一度だけ合算する。
function trainerProgress() {
  var exp = state.mon.trainerExp;
  return { lv:1 + Math.floor(exp/100), cur:exp%100 };
}
function addTrainerExp(n) {
  var before = trainerProgress().lv;
  state.mon.trainerExp += n;
  return trainerProgress().lv > before;
}
function pickNewBuddy(rars) { // まだ持っていないカードから（コモンが来やすい）。rars = 引けるレア度
  var pool = [];
  MONSTERS.forEach(function (m) {
    if (!state.mon.owned[m.id] && (!rars || rars.indexOf(m.r) >= 0)) for (var i = 0; i < (m.r ? 1 : 3); i++) pool.push(m.id);
  });
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}
// 進化は「出会ってから、週3日できた週」の累計。連続でなくてよく、休んでも減らない。
var EVO_WEEKS = [1, 2, 3], LEGEND_WEEKS = [2, 6]; // モンスターはレア度別、レジェンドは進化・最終進化
function weekHits(dates, after) { // after より後に、その週の3日目を達成した日
  var n = {};
  return dates.filter(function (d) { var w = weekStart(d); n[w] = (n[w] || 0) + 1; return n[w] === 3 && d > after });
}
// レジェンドの週数ぶんの達成日。ボス戦が始まってからは、連れて行って週3日できた週だけを mon.battle.w で数える
function legendHits(id, dates, met, t) {
  var b = state.mon.battle, n = b && b.w && b.w[id];
  if (!Number.isSafeInteger(n) || n < 0) return weekHits(dates, met);
  for (var out = []; out.length < n;) out.push(t);
  return out;
}
function monWeeks(o) { return Number.isSafeInteger(o.w) && o.w > 0 ? o.w : 0 }
// ---------- 週のボス戦（2026-12-29） ----------
// 3枚を連れて行き、筋トレのたびに一緒に攻撃する。週数が入る（育つ）のは、連れて行った3枚だけ。
// mon.battle = { ws:いまの週, party:[id], max, hp:週のボス, exHp, exN:裏ボスを倒した数, hit:{日付:1=1セット目/2=2セット目まで攻撃ずみ},
//   lock:入れ替えを締め切った週, w:{reishia, amaterasu}=レジェンドの週数 }。モンスターの週数は今までどおり owned[id].w
var BT = { base: 80, up: 10, trial: 30, second: 20, hp: 300, few: 240, ex: 260, exUp: 60, clear: 3 };
var BT_POW = [[7, 14], [8, 16], [9, 18], [10, 15, 22]];
var LEGEND_IDS = ["reishia", "amaterasu"];
// 「あと3回」：動画が終わったあとに、同じ種目を少しだけ足す（trial）。どの動画でも同じようにできる。
// 同じ種目で3日できると menus の lv が1つ上がり、攻撃が+10、足す回数が 3→5→8 と増える。8回で止まり、そのあとも足せる
var PLUS = [3, 5, 8];
function plusReps(k) { return PLUS[Math.min(state.menus[k].lv, PLUS.length) - 1] }
function plusLeft(k) { return state.menus[k].lv < PLUS.length ? BT.clear - state.menus[k].ok : 0 } // 次の回数まであと何日。0＝もう増えない
function myPower(k) { return BT.base + (k ? (state.menus[k].lv - 1) * BT.up : 0) }
// 技：fire/water/wood＝その種目の日に2倍、trial＝「あと○回」を足した日に2倍、second＝2セット目でもう一度、always＝いつでも2倍
function btSkill(id, s) {
  var m = monById(id);
  if (!s) return "";
  if (m) return { light: "trial", dark: "second" }[m.el] || m.el;
  if (s > 1) return "always";
  return id === "amaterasu" ? "trial" : reiProgress(today()).saved.first === 1 ? "water" : "fire";
}
function btCard(id) { // 連れて行けるカード。持っていなければ null。s＝進化の段階、left＝進化までの週数
  var m = monById(id), o, p, c;
  if (m) {
    o = state.mon.owned[id];
    c = o && { s: o.evo ? 1 : 0, left: o.evo ? 0 : Math.max(1, EVO_WEEKS[m.r] - monWeeks(o)) };
  } else if (id === "reishia") {
    p = reiProgress(today());
    c = p.owned[0] && { s: p.saved.day20 ? 2 : p.owned[1] || p.owned[2] ? 1 : 0, choose: p.choose,
      left: p.saved.day20 ? 0 : Math.max(1, LEGEND_WEEKS[p.saved.day10 ? 1 : 0] - p.weeks) };
  } else if (id === "amaterasu") { // 演出を見終えた姿で戦う
    p = amaProgress(today());
    c = p.seen && { s: p.seen - 1, left: p.need ? p.left : 0 };
  }
  if (!c) return null;
  c.id = id; c.r = m ? m.r : 3; c.pow = BT_POW[c.r][c.s]; c.skill = btSkill(id, c.s);
  return c;
}
function btCards() { return LEGEND_IDS.concat(MONSTERS.map(function (m) { return m.id })).map(btCard).filter(Boolean) }
function count0(n) { return Number.isSafeInteger(n) && n > 0 ? n : 0 }
function weekBoss(ws) { var i = Math.floor(daysBetween(START, ws) / 7); return ENEMIES[2 + (Math.max(0, i) % 3)] }
function exMax(b) { return BT.ex + BT.exUp * b.exN }
// 今のボス戦を返す。週が変わっていれば新しい週の形にする。保存データには触れない（書き込みは saveBattle と記録のとき）
function battleNow(t) {
  var old = state.mon.battle, ws = weekStart(t), b, days;
  if (!old || typeof old !== "object" || Array.isArray(old)) old = null;
  var w = (old && old.w) || {}, rp = reiProgress(t), ap = amaProgress(t);
  b = { ws: old ? old.ws : "", party: old && Array.isArray(old.party) ? old.party.filter(function (id, i, a) { return a.indexOf(id) === i && btCard(id) }).slice(0, 3) : [],
    max: 0, hp: 0, exHp: 0, exN: old ? count0(old.exN) : 0, hit: {}, lock: old && isDay(old.lock) ? old.lock : "",
    w: { reishia: Number.isSafeInteger(w.reishia) ? count0(w.reishia) : rp.weeks, amaterasu: Number.isSafeInteger(w.amaterasu) ? count0(w.amaterasu) : ap.stage ? ap.total : 0 } };
  b.exHp = old && count0(old.exHp) ? Math.min(old.exHp, exMax(b)) : exMax(b);
  if (b.party.length < 3) { // 空きには、これから育つカードをレア度の高い順に入れる
    btCards().filter(function (c) { return b.party.indexOf(c.id) < 0 }).sort(function (x, y) { return (y.left > 0) - (x.left > 0) || y.r - x.r })
      .slice(0, 3 - b.party.length).forEach(function (c) { b.party.push(c.id) });
  }
  if (b.ws === ws && count0(old.max) && Number.isSafeInteger(old.hp)) {
    b.max = old.max; b.hp = Math.max(0, Math.min(old.hp, old.max));
    Object.keys(old.hit || {}).forEach(function (d) { if (isDay(d) && weekStart(d) === ws) b.hit[d] = old.hit[d] > 1 ? 2 : 1 });
  } else {
    b.max = b.party.length < 3 ? BT.few : BT.hp; b.hp = b.max; b.ws = ws; // カードが3枚そろうまでは、自分だけでも週3日で倒せる
    if (!old) { // 週の途中で始まったときは、もうやった日のぶんを先に減らしておく
      days = Object.keys(daysSet(state.records.filter(validRec))).filter(function (d) { return weekStart(d) === ws && d <= t });
      days.forEach(function (d) { b.hit[d] = 1 });
      b.hp = Math.max(0, b.max - b.max / 3 * days.length);
    }
  }
  return b;
}
function syncBattle() { state.mon.battle = battleNow(today()) }
function setParty(ids) { // 週の最初の攻撃までに選ぶ
  var b = battleNow(today()), n = Math.min(3, btCards().length);
  ids = ids.filter(function (id, i) { return ids.indexOf(id) === i && btCard(id) });
  if (b.lock === b.ws || ids.length !== n) return false;
  b.party = ids; state.mon.battle = b; save();
  return true;
}
function growParty(b) { // 連れて行った3枚に1週ぶん。進化したモンスターの id を返す（レジェンドは週数から判定）
  var out = [];
  b.party.forEach(function (id) {
    var o = state.mon.owned[id], m = monById(id);
    if (!m) { b.w[id]++; return }
    if (!o || o.evo) return;
    o.w = monWeeks(o) + 1;
    if (o.w >= EVO_WEEKS[m.r]) { o.evo = 1; out.push(id) }
  });
  return out;
}
// 1件の記録ぶんの攻撃。1日に1セット目と2セット目の1回ずつ。記録を消して入れ直しても、もう一度は攻撃しない
function battleAttack(b, rec, k, first) {
  var d = rec.date, seen = b.hit[d] || 0, list, el = k && EXK[k].el;
  if (d > today() || weekStart(d) !== b.ws || seen !== (first ? 0 : 1)) return null;
  b.hit[d] = first ? 1 : 2; b.lock = b.ws;
  var cards = b.party.map(btCard).filter(Boolean);
  if (first) {
    list = [{ who: "you", d: myPower(k) }];
    if (rec.trial) list.push({ who: "trial", d: BT.trial, n: rec.plus });
    cards.forEach(function (c) {
      var on = c.skill === "always" || (c.skill && c.skill === el) || (c.skill === "trial" && !!rec.trial);
      list.push({ who: c.id, s: c.s, d: c.pow * (on ? 2 : 1), sp: on ? c.skill : "" });
    });
  } else {
    list = [{ who: "second", d: BT.second }];
    cards.forEach(function (c) { if (c.skill === "second") list.push({ who: c.id, s: c.s, d: c.pow, sp: c.skill }) });
  }
  var ex = b.hp <= 0, sum = list.reduce(function (a, x) { return a + x.d }, 0), from = ex ? b.exHp : b.hp, to = Math.max(0, from - sum);
  var out = { k: k, list: list, sum: sum, party: b.party.slice(), ex: ex, boss: ex ? ENEMIES[5].id : weekBoss(b.ws).id, from: from, to: to, max: ex ? exMax(b) : b.max, win: to === 0 };
  if (ex) b.exHp = to; else b.hp = to;
  if (ex && !to) { b.exN++; b.exHp = exMax(b) }
  return out;
}
function addTest(k, v, date) {
  state.tests.push({ date: date || today(), ex: k, v: +v }); save();
}

// ---------- state ----------
var state = null;
function validRec(r) {
  return r && typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && typeof r.exercise === "string" && r.exercise;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) {} }
function isDay(s) { return typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) }
// レイシアの獲得履歴とその日の選択を mon に保存。覚醒は端末の今日を基準に毎回判定する。
function reiProgress(t) {
  var days = daysSet(state.records.filter(validRec));
  var dates = Object.keys(days).filter(function (d) { return d <= t && fmt(parse(d)) === d }).sort();
  var recent = countWeek(days, addDays(t, -6));
  var saved = state.mon.reishia || {};
  var first = saved.first === 1 || saved.first === 2 ? saved.first : 0;
  // day3＝出会い、day10＝進化先を選べる、day20＝両方の姿。名前は日数で進化していた頃のまま（保存データの互換）
  var next = { first: first }, met = isDay(saved.day3) ? saved.day3 : dates[2], hits = met ? legendHits("reishia", dates, met, t) : [];
  [["day3", met], ["day10", hits[LEGEND_WEEKS[0] - 1]], ["day20", hits[LEGEND_WEEKS[1] - 1]]].forEach(function (x) {
    var day = isDay(saved[x[0]]) ? saved[x[0]] : x[1];
    if (day) next[x[0]] = day;
  });
  var owned = [next.day3, null, null];
  if (first && next.day10) owned[first] = next.day10;
  if (next.day20) {
    owned[1] = owned[1] || next.day20;
    owned[2] = owned[2] || next.day20;
  }
  var eligible = recent >= 3 || !!days[t];
  if (eligible && saved.activeDay === t && (saved.active === 1 || saved.active === 2) && owned[saved.active]) {
    next.activeDay = t;
    next.active = saved.active;
  }
  return { active:next.active || 0, saved:next, owned:owned, total:dates.length, weeks:hits.length, recent:recent, dates:dates,
    choose:!!(next.day10 && !next.day20 && !first), eligible:eligible };
}
function syncReishia() {
  var progress = reiProgress(today());
  state.mon.reishia = progress.saved;
  return progress;
}
// 日数で進化していた頃（2026-12-29まで）に届いていた姿を、一度だけ獲得済みとして残す。
function keepDayForms() {
  var m = state.mon;
  if (m.evoWeeks) return;
  var dates = reiProgress(today()).dates;
  [["reishia", { day10: 10, day20: 20 }], ["ama", { day12: 12, day24: 24 }]].forEach(function (x) {
    var o = m[x[0]];
    if (!o || typeof o !== "object" || Array.isArray(o)) o = m[x[0]] = {};
    Object.keys(x[1]).forEach(function (key) { var d = dates[x[1][key] - 1]; if (!isDay(o[key]) && d) o[key] = d });
  });
  m.evoWeeks = 1;
}
function syncLegends() { keepDayForms(); syncReishia(); syncAma(); syncMemory() }
// 記念カード（2026-12-30）。担当の種目をやった日数の累計で必ず出会う。過去の記録も数え、一度出会ったら記録を消しても残る。
// 進化せず、ボス戦にも連れて行けない（LEGEND_IDS に入れない）。mon.memory = { id: { day:出会った日, seen:見た } }
var MEMORY = [
  { id: "memDuo", n: "炎と雫", who: "ホムラ＆シズク", need: { push: 5, abs: 5 }, how: "腕立てと腹筋を各5日", art: "fire-water",
    t: "旅の途中、石の稽古場ではじめて二人で稽古した日。「いくよ！」と飛び出すホムラの手を、シズクがつかむ。「あと一拍」。二人の足がそろって床を離れたとき、炎と水がひとつの渦になった。" },
  { id: "memWood", n: "芽吹き", who: "フタバ", need: { glute: 10 }, how: "お尻を10日", art: "wood",
    t: "同じ稽古場に、フタバが加わった日。背負ってきた荷物を下ろし、三つ編みをほどいて、片脚ですっと立つ。石の床のすき間から芽が伸びた。「見た？　今の、あたしの根っこ！」" }
];
function memProgress(t) {
  var old = state.mon.memory, days = { push: {}, abs: {}, glute: {} };
  if (!old || typeof old !== "object" || Array.isArray(old)) old = {};
  state.records.forEach(function (r) {
    var k = validRec(r) && exKeyOf(r.exercise);
    if (k && r.date <= t && fmt(parse(r.date)) === r.date) days[k][r.date] = 1;
  });
  return MEMORY.map(function (c) {
    var o = old[c.id] || {}, ks = Object.keys(c.need), hit = ks.map(function (k) { return Object.keys(days[k]).sort()[c.need[k] - 1] });
    var day = isDay(o.day) ? o.day : hit.every(Boolean) ? hit.sort().pop() : "";
    return { id: c.id, card: c, day: day, seen: !!(day && o.seen),
      count: ks.map(function (k) { return { k: k, n: Math.min(c.need[k], Object.keys(days[k]).length), need: c.need[k] } }) };
  });
}
function syncMemory() {
  var list = memProgress(today()), saved = {};
  list.forEach(function (p) { if (p.day) saved[p.id] = { day: p.day, seen: p.seen ? 1 : 0 } });
  state.mon.memory = saved;
  return list;
}
function memMarkSeen(id) {
  syncMemory();
  var o = state.mon.memory[id];
  if (o && !o.seen) { o.seen = 1; save() }
}
// アマテラスは累計6日で降臨、その後は週3日できた週で進化。達成日と、演出を見終えた段階を mon.ama に残す。
// 一度届いた姿は、記録を消したり日付を直したりしても失わない。
var AMA_DAYS = [6, 12, 24]; // 保存データの名前（day6 など）。12 と 24 は週3日で続けたときの目安
var AMA_HOW = ["累計6日", "週3日を" + LEGEND_WEEKS[0] + "週", "週3日を" + LEGEND_WEEKS[1] + "週"];
function amaProgress(t) {
  var dates = reiProgress(t).dates, old = state.mon.ama, saved = {}, stage = 0, later = "";
  if (!old || typeof old !== "object") old = {};
  var met = isDay(old.day6) ? old.day6 : dates[5], hits = met ? legendHits("amaterasu", dates, met, t) : [];
  var reach = [met, hits[LEGEND_WEEKS[0] - 1], hits[LEGEND_WEEKS[1] - 1]];
  for (var i = AMA_DAYS.length - 1; i >= 0; i--) {
    var n = AMA_DAYS[i], key = "day" + n, day = old[key];
    if (!isDay(day)) day = reach[i] || later;
    if (!day) continue;
    saved[key] = later = day;
    stage = Math.max(stage, i + 1);
  }
  saved.seen = Math.min(stage, Number.isSafeInteger(old.seen) && old.seen > 0 ? old.seen : 0);
  // 降臨までは日数、その後は週数で数える
  var need = [AMA_DAYS[0]].concat(LEGEND_WEEKS)[stage] || 0, total = stage ? hits.length : dates.length;
  return { stage: stage, seen: saved.seen, saved: saved, total: total, need: need, unit: stage ? "週" : "日", left: need ? Math.max(1, need - total) : 0 };
}
function syncAma() {
  var p = amaProgress(today());
  state.mon.ama = p.saved;
  return p;
}
function amaUnseen() { // まだ演出を見ていない姿。古い順
  var p = amaProgress(today()), list = [];
  for (var i = p.seen; i < p.stage; i++) list.push(i);
  return list;
}
function amaMarkSeen(i) {
  var p = syncAma();
  if (i >= p.stage || i < p.seen) return;
  p.saved.seen = i + 1;
  save();
}
// トレーナーの進化の「章」（2026-12-29）。ホムラの章のあとは、次に助ける相手を自分で選ぶ（2027-01-01）。
// 筋トレした日を1日と数える。種目は問わず、その日の最初の記録の担当が助ける。休んでも減らない。
// mon.chapter = ホムラの章。{ since:数え始めた日, ready:最後の夜に届いた日, evolved:進化させた日, read:始まりを読んだ }
// mon.chapters = { abs:シズク, glute:フタバ }。形は同じで、選んで始めるまでは無い
var CHAPTER_DAYS = 6;
function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x) }
function chapterSince() { return recsOn(today()).length ? addDays(today(), 1) : today() } // 今日の記録がもうあれば、次の日から数える（一言を見ないまま1日進まないように）
function normChapter(m) {
  if (!isObj(m.chapter)) m.chapter = {};
  if (!isDay(m.chapter.since)) m.chapter.since = chapterSince();
  if (!isObj(m.chapters)) m.chapters = {};
}
function chapterOf(k) {
  var m = state && state.mon || {}, c = k === "push" ? m.chapter : isObj(m.chapters) && m.chapters[k];
  return isObj(c) ? c : {};
}
function chapterNow() { // いま進んでいる章。次を選ぶ前と、全員が終わったあとは ""
  if (!trainerStage("push")) return "push";
  return chapterRest(true)[0] || "";
}
function chapterRest(started) { // まだ終わっていない人。started なら始めた人、なければ選べる人
  return ["abs", "glute"].filter(function (k) { return !trainerStage(k) && isDay(chapterOf(k).since) === !!started });
}
function startChapter(k) {
  if (chapterNow() || chapterRest().indexOf(k) < 0) return false;
  state.mon.chapters[k] = { since: chapterSince() };
  save();
  return true;
}
function chapterProgress(k) {
  var c = chapterOf(k || "push"), t = today(), first = {}, count = { push: 0, abs: 0, glute: 0 };
  if (isDay(c.since)) state.records.forEach(function (r) {
    var x = validRec(r) && exKeyOf(r.exercise);
    if (x && r.date >= c.since && r.date <= t && !first[r.date]) first[r.date] = x;
  });
  var dates = Object.keys(first).sort().slice(0, CHAPTER_DAYS);
  dates.forEach(function (d) { count[first[d]]++ });
  var ready = isDay(c.ready) || dates.length >= CHAPTER_DAYS;
  return { n: ready ? CHAPTER_DAYS : dates.length, count: count, ready: ready, done: isDay(c.evolved), read: !!c.read, wait: isDay(c.since) && c.since > t };
}
function syncChapter(k) { // 一度届いた最後の夜は、記録を消しても残る
  var p = chapterProgress(k), c = chapterOf(k);
  if (p.ready && !isDay(c.ready)) c.ready = today();
  return p;
}
function evolveChapter(k) { // 本人が選んだときだけ。元の姿には戻さない
  k = k || "push";
  var p = chapterProgress(k);
  if (!p.ready || p.done || chapterNow() !== k) return false;
  chapterOf(k).evolved = today();
  save();
  return true;
}
function chapterLast() { // いちばん最近終わった章
  return ["push", "abs", "glute"].filter(trainerStage).reduce(function (a, k) { return a && chapterOf(a).evolved > chapterOf(k).evolved ? a : k }, "");
}
function trainerStage(k) { return isDay(chapterOf(k).evolved) ? 1 : 0 }
function awakenReishia(i) {
  var p = reiProgress(today());
  if (!p.eligible || (i !== 1 && i !== 2) || !p.owned[i]) return false;
  p.saved.activeDay = today();
  p.saved.active = i;
  state.mon.reishia = p.saved;
  save();
  return true;
}
function chooseReishia(i) {
  if ((i !== 1 && i !== 2) || !syncReishia().choose) return false;
  state.mon.reishia.first = i;
  save();
  return true;
}

function initState() {
  var raw = null, d = null;
  try { raw = localStorage.getItem(KEY) } catch (e) {}
  if (raw) { try { d = JSON.parse(raw); if (!(d && Array.isArray(d.records))) d = null } catch (e) { d = null } }
  if (raw && d && d.records.length) { // 新しい画面にした日、念のため元のデータを別のキーに1回だけ写しておく
    try { if (!localStorage.getItem(KEY + "-before-v2")) localStorage.setItem(KEY + "-before-v2", raw) } catch (e) {}
  }
  if (raw && d && d.records.length && !(d.mon && d.mon.battle)) { // ボス戦が始まる前のデータも1回だけ写しておく
    try { if (!localStorage.getItem(KEY + "-before-battle")) localStorage.setItem(KEY + "-before-battle", raw) } catch (e) {}
  }
  state = d || { records: [] };
  normState();
  syncLegends();
  syncBattle();
  save();
  return state;
}
function normState() {
  var d = state;
  if (!d.cards || typeof d.cards !== "object") d.cards = {};
  if (!d.cards.owned || typeof d.cards.owned !== "object") d.cards.owned = {};
  d.cards.openedN = +d.cards.openedN || 0; d.cards.openedR = +d.cards.openedR || 0;
  if (!Array.isArray(d.rewards)) d.rewards = [];
  var m = d.mon;
  if (!m || typeof m !== "object") m = d.mon = {};
  if (!m.owned || typeof m.owned !== "object") m.owned = {};
  if (!m.eggs || typeof m.eggs !== "object") m.eggs = {};
  ["star", "gold", "diamond"].forEach(function (k) { m.eggs[k] = Math.max(0, +m.eggs[k] || 0) });
  m.stones = Math.max(0, +m.stones || 0);
  if (!m.eggDays || typeof m.eggDays !== "object") m.eggDays = {};
  if (!m.bossWeeks || typeof m.bossWeeks !== "object") m.bossWeeks = {};
  if (!m.badgeTier || typeof m.badgeTier !== "object") m.badgeTier = {};
  if (typeof m.leader !== "string") m.leader = "trainer";
  var st = d.settings;
  if (!st || typeof st !== "object") st = d.settings = {};
  if (typeof st.sound !== "boolean") st.sound = false;
  if (["auto", "dark", "light"].indexOf(st.theme) < 0) st.theme = "auto";
  if ([30, 60, 90].indexOf(+st.timerSec) < 0) st.timerSec = 60;
  if (st.mode !== "quick" && st.mode !== "sets") st.mode = "quick";
  if (!m.migrated) migrate();
  if (!Number.isSafeInteger(m.trainerExp) || m.trainerExp < 0) {
    m.trainerExp = MONSTERS.reduce(function (sum, card) {
      var o = m.owned[card.id];
      return sum + (o && Number.isSafeInteger(o.exp) && o.exp > 0 ? o.exp : 0);
    }, 0);
  }
  if (!m.mid3 || typeof m.mid3 !== "object") m.mid3 = {};
  if (!m.boss5 || typeof m.boss5 !== "object") m.boss5 = {};
  if (!m.v2since) m.v2since = today(); // v2 画面（5フロア・仲間はボスで）を使い始めた日。過去の週にさかのぼってごほうびは出さない
  normMenus(d);
  if (!Array.isArray(d.tests)) d.tests = [];
  d.tests = d.tests.filter(function (t) { return t && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && EXK[t.ex] && +t.v > 0 });
  normMail(m);
  normChapter(m);
  d.schema = SCHEMA;
}
// 一度だけ走る移行：v1（旧カード・旧パック）→ v2（モンスター・卵）
function migrate() {
  var d = state, m = d.mon, c = ctx0();
  var days = Object.keys(daysSet(d.records)).length, wk = weeksDone(d.records);
  var usedPacks = d.cards.openedN > 0 || d.cards.openedR > 0 || Object.keys(d.cards.owned).length > 0;
  if (usedPacks) { // パックを遊んでいた人：未開封ぶんをそのまま卵に換える
    m.eggs.star += Math.max(0, days - d.cards.openedN);
    m.eggs.gold += Math.max(0, wk + legacyBadgeCount(c) - d.cards.openedR);
  } else { // 初めて：アップデート記念の卵（上限つき）
    m.eggs.star += Math.min(days, 5); m.eggs.gold += Math.min(wk, 2);
  }
  Object.keys(d.cards.owned).forEach(function (id) {
    var o = d.cards.owned[id];
    if (!monById(id) || !o || m.owned[id]) return;
    m.owned[id] = { exp: Math.max(0, ((+o.n || 1) - 1)) * 80, evo: o.k ? 1 : 0 };
  });
  d.records.forEach(function (r) { if (validRec(r)) m.eggDays[r.date] = 1 });
  weeksDoneList(d.records).forEach(function (w) { m.bossWeeks[w] = 1 });
  var cx = ctx();
  BADGES.forEach(function (b) { m.badgeTier[b.id] = tierOf(b, cx) });
  m.migrated = true;
}
function ctx0() { return { records: state.records, st: computeStreak(state.records, today()), lv: levelInfo(computeXP(state.records)) } }
function legacyBadgeCount(c) {
  var r = c.records, n = 0;
  if (r.length >= 1) n++;
  if (c.st.best >= 3) n++; if (c.st.best >= 7) n++; if (c.st.best >= 14) n++;
  if (maxWeekDays(r) >= 3) n++;
  if (EXERCISES.every(function (e) { return r.some(function (x) { return x.exercise === e }) })) n++;
  if (r.length >= 10) n++;
  if (Object.keys(daysSet(r)).length >= 10) n++;
  if (r.some(function (x) { return x.minutes && x.minutes <= 3 })) n++;
  if (Object.keys(c.st.restDays).length >= 1) n++;
  if (c.lv.lv >= 5) n++;
  return n;
}

// ---------- XP / level / streak（v1 の式をそのまま維持） ----------
function loadBonus(r) {
  var m = r.minutes || 0, f = r.feeling || 0;
  return (m > 0 && f > 0) ? Math.min(30, Math.floor(m * f / 5)) : 0;
}
// xpMul は v2 で記録時に保存する倍率（水曜ブースト・リーダー効果）。古い記録には無いので 1 倍＝XPは変わらない
function recXP(r, first) {
  return Math.round((10 + (first ? 30 : 0) + Math.min(r.minutes || 0, 10) + loadBonus(r)) * (r.xpMul || 1));
}
function computeXP(records) {
  var seen = {}, xp = 0, sorted = records.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0 });
  sorted.forEach(function (r) { var f = !seen[r.date]; seen[r.date] = 1; xp += recXP(r, f) });
  return xp;
}
function lvStart(l) { return 50 * (l - 1) * l / 2 }
function levelInfo(xp) {
  var lv = 1; while (xp >= lvStart(lv + 1)) lv++;
  var a = lvStart(lv), b = lvStart(lv + 1);
  return { lv: lv, cur: xp - a, need: b - a };
}
function daysSet(records) { var s = {}; records.forEach(function (r) { s[r.date] = (s[r.date] || 0) + 1 }); return s }
function computeStreak(records, todayStr) {
  var ds = daysSet(records), dates = Object.keys(ds).sort();
  var res = { current: 0, best: 0, restDays: {}, ticketUsedThisWeek: false };
  if (!dates.length) return res;
  var used = {}, cur = 0, best = 0, d = dates[0];
  while (d < todayStr) {
    if (ds[d]) { cur++ }
    else {
      var w = weekStart(d);
      if (cur > 0 && !used[w]) { used[w] = 1; res.restDays[d] = 1 }
      else cur = 0;
    }
    if (cur > best) best = cur;
    d = addDays(d, 1);
  }
  if (ds[todayStr]) cur++;
  if (cur > best) best = cur;
  res.current = cur; res.best = best;
  res.ticketUsedThisWeek = !!used[weekStart(todayStr)];
  return res;
}
function weekDays(records, ws) {
  var ds = daysSet(records), n = 0;
  for (var i = 0; i < 7; i++) if (ds[addDays(ws, i)]) n++;
  return n;
}
function maxWeekDays(records) {
  var ws = {}; records.forEach(function (r) { ws[weekStart(r.date)] = 1 });
  var m = 0; Object.keys(ws).forEach(function (w) { m = Math.max(m, weekDays(records, w)) }); return m;
}
function weeksDoneList(records) {
  var ws = {}; records.forEach(function (r) { ws[weekStart(r.date)] = 1 });
  return Object.keys(ws).filter(function (w) { return weekDays(records, w) >= 3 });
}
function weeksDone(records) { return weeksDoneList(records).length }
function countWeek(ds, ws) { var n = 0; for (var i = 0; i < 7; i++) if (ds[addDays(ws, i)]) n++; return n }
function weekStreak(records, todayStr) {
  var ds = daysSet(records), dates = Object.keys(ds).sort(), cw = weekStart(todayStr);
  var res = { current: 0, best: 0, thisDays: countWeek(ds, cw), thisHit: false, need: 0 };
  res.thisHit = res.thisDays >= 3; res.need = Math.max(0, 3 - res.thisDays);
  if (!dates.length) return res;
  var w = weekStart(dates[0]), run = 0, best = 0;
  while (w < cw) {
    if (countWeek(ds, w) >= 3) { run++; if (run > best) best = run } else run = 0;
    w = addDays(w, 7);
  }
  if (res.thisHit) { run++; if (run > best) best = run }
  res.current = run; res.best = best;
  return res;
}
function totals(records) {
  var m = 0; records.forEach(function (r) { m += r.minutes > 0 ? r.minutes : 0 });
  return { days: Object.keys(daysSet(records)).length, minutes: m };
}
function lastBefore(records, dateStr) {
  var p = null; records.forEach(function (r) { if (r.date < dateStr && (!p || r.date > p)) p = r.date });
  return p ? { prev: p, gap: daysBetween(p, dateStr) } : null;
}
function showWelcomeHint(records, todayStr) {
  if (records.some(function (r) { return r.date === todayStr })) return false;
  var lb = lastBefore(records, todayStr);
  return !!lb && lb.gap >= 3;
}
function weeklyTotals(records, todayStr, n) {
  var cw = weekStart(todayStr), map = {}, out = [];
  records.forEach(function (r) {
    var w = weekStart(r.date), o = map[w] || (map[w] = { d: {}, m: 0, fs: 0, fn: 0, vol: 0 });
    o.d[r.date] = 1; o.m += r.minutes > 0 ? r.minutes : 0; o.vol += recVolume(r);
    if (r.feeling > 0) { o.fs += r.feeling; o.fn++ }
  });
  for (var i = n - 1; i >= 0; i--) {
    var ws = addDays(cw, -7 * i), o = map[ws];
    out.push({ ws: ws, days: o ? Object.keys(o.d).length : 0, minutes: o ? o.m : 0, volume: o ? o.vol : 0, feel: o && o.fn ? o.fs / o.fn : null });
  }
  return out;
}
function personalBests(records) {
  var sorted = records.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0 }), map = {}, order = [];
  sorted.forEach(function (r) {
    if (!(r.minutes > 0)) return;
    if (!map[r.exercise]) { map[r.exercise] = { exercise: r.exercise, minutes: r.minutes, date: r.date }; order.push(r.exercise) }
    else if (r.minutes > map[r.exercise].minutes) { map[r.exercise].minutes = r.minutes; map[r.exercise].date = r.date }
  });
  var names = EXERCISES.filter(function (e) { return map[e] }).concat(order.filter(function (e) { return EXERCISES.indexOf(e) < 0 }));
  return names.map(function (e) { return map[e] });
}
function highEffortWeeks(wt) {
  var n = wt.length; function hi(i) { return wt[i].feel !== null && wt[i].feel >= 7 }
  return n >= 3 && ((hi(n - 1) && hi(n - 2)) || (hi(n - 2) && hi(n - 3)));
}

// ---------- 属性・部位・ボリューム ----------
var NAME_ATTR = [
  [/腕立て|ベンチ|プッシュ|胸|ディップ|ダンベルプレス/, "fire"],
  [/腹|プランク|体幹|クランチ|レッグレイズ/, "water"],
  [/スクワット|ランジ|お尻|ヒップ|脚|レッグ|デッド|ピラティス|ブリッジ/, "wood"],
  [/背中|懸垂|ラット|ロウ|ローイング|プル|チンニング/, "dark"]
];
function attrOfName(name) {
  for (var i = 0; i < NAME_ATTR.length; i++) if (NAME_ATTR[i][0].test(name)) return NAME_ATTR[i][1];
  return "light";
}
function attrOfRec(r) { return (r.feeling >= 8) ? "dark" : attrOfName(r.exercise) }
var PART_LABEL = { chest: "胸", shoulders: "肩", arms: "腕", core: "腹", back: "背中", glutes: "お尻", legs: "脚" };
var PARTS = ["chest", "shoulders", "arms", "core", "back", "glutes", "legs"];
function partsOf(name) {
  if (/腕立て|プッシュ|ベンチ|ディップ/.test(name)) return { chest: 1, shoulders: .5, arms: .7 };
  if (/腹|プランク|体幹|クランチ|レッグレイズ/.test(name)) return { core: 1 };
  if (/お尻|ヒップ|ブリッジ|ピラティス/.test(name)) return { glutes: 1, core: .3 };
  if (/スクワット|ランジ|脚|レッグ/.test(name)) return { legs: 1, glutes: .6 };
  if (/デッド/.test(name)) return { back: .8, glutes: .7, legs: .6 };
  if (/背中|懸垂|ラット|ロウ|ローイング|プル|チンニング/.test(name)) return { back: 1, arms: .5 };
  var o = {}; PARTS.forEach(function (p) { o[p] = .4 }); return o;
}
function recVolume(r) {
  if (!Array.isArray(r.sets)) return 0;
  var v = 0; r.sets.forEach(function (s) { v += (+s.kg || 0) * (+s.reps || 0) });
  return Math.round(v);
}
function bodyHeat(records, todayStr, nDays) {
  var from = addDays(todayStr, -(nDays - 1)), h = {}, max = 0;
  PARTS.forEach(function (p) { h[p] = 0 });
  records.forEach(function (r) {
    if (r.date < from || r.date > todayStr) return;
    var pw = partsOf(r.exercise), w = (r.minutes > 0 ? r.minutes : 2) * (1 + (r.feeling || 5) / 20);
    Object.keys(pw).forEach(function (p) { h[p] += pw[p] * w });
  });
  PARTS.forEach(function (p) { if (h[p] > max) max = h[p] });
  var lv = {}; PARTS.forEach(function (p) { lv[p] = max ? (h[p] <= 0 ? 0 : Math.max(1, Math.ceil(h[p] / max * 4))) : 0 });
  return { raw: h, lv: lv, max: max };
}

// ---------- バッジ（4段階：ブロンズ→プラチナ） ----------
var BADGES = [
  { id: "rec", icon: "🌱", name: "記録マスター", unit: "件", th: [1, 10, 30, 100], v: function (c) { return c.records.length } },
  { id: "streak", icon: "🔥", name: "連続王", unit: "日", th: [3, 7, 14, 30], v: function (c) { return c.st.best } },
  { id: "mission", icon: "📅", name: "週ミッション", unit: "週", th: [1, 4, 8, 12], v: function (c) { return weeksDone(c.records) } },
  { id: "all", icon: "🎯", name: "全種目制覇", unit: "種目", th: [1, 2, 3, 4], v: function (c) { return EXERCISES.filter(function (e) { return c.records.some(function (r) { return r.exercise === e }) }).length } },
  { id: "days", icon: "🗓️", name: "やった日", unit: "日", th: [3, 10, 30, 60], v: function (c) { return Object.keys(daysSet(c.records)).length } },
  { id: "short", icon: "⚡", name: "ちょい運動", unit: "回", th: [1, 5, 15, 40], v: function (c) { return c.records.filter(function (r) { return r.minutes && r.minutes <= 3 }).length } },
  { id: "rest", icon: "🛌", name: "休養上手", unit: "回", th: [1, 3, 6, 12], v: function (c) { return Object.keys(c.st.restDays).length } },
  { id: "rank", icon: "⭐", name: "ランクアップ", unit: "Rank", th: [3, 5, 10, 15], v: function (c) { return c.lv.lv } },
  { id: "volume", icon: "🏋️", name: "ボリューム", unit: "kg", th: [1000, 5000, 20000, 50000], v: function (c) { var t = 0; c.records.forEach(function (r) { t += recVolume(r) }); return t } },
  { id: "collector", icon: "🐾", name: "仲間モンスター集め", unit: "体", th: [3, 8, 14, 20], v: function () { return Object.keys(state.mon.owned).filter(monById).length } },
  { id: "attrs", icon: "🌈", name: "属性マスター", unit: "属性", th: [1, 2, 4, 5], v: function (c) { var s = {}; c.records.forEach(function (r) { s[attrOfRec(r)] = 1 }); return Object.keys(s).length } }
];
function badgeById(id) { for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) return BADGES[i]; return null }
function ctx() {
  var st = computeStreak(state.records, today()), xp = computeXP(state.records);
  return { records: state.records, st: st, xp: xp, lv: levelInfo(xp) };
}
function tierOf(b, c) { var v = b.v(c), t = 0; for (var i = 0; i < b.th.length; i++) if (v >= b.th[i]) t = i + 1; return t }
function tiersNow(c) { var o = {}; BADGES.forEach(function (b) { o[b.id] = tierOf(b, c) }); return o }

// ---------- モンスター ----------
function monLv(exp) { return Math.min(10, 1 + Math.floor(Math.sqrt(Math.max(0, exp) / 12))) }
function monNeed(lv) { return 12 * lv * lv } // この累計EXPで lv+1
function monProgress(o) {
  var lv = monLv(o.exp);
  if (lv >= 10) return { lv: lv, cur: 1, need: 1, max: true };
  var a = monNeed(lv - 1 < 0 ? 0 : lv - 1), b = monNeed(lv);
  if (lv === 1) a = 0;
  return { lv: lv, cur: o.exp - a, need: b - a, max: false };
}
function ownedCount() { return Object.keys(state.mon.owned).filter(monById).length }
function evoReq(m) {
  var bid = EVO_BADGE[m.el], b = badgeById(bid);
  return { badge: b, tier: tierOf(b, ctx()), need: 2 };
}
function canEvolve(id) {
  var o = state.mon.owned[id], m = monById(id);
  if (!o || !m || o.evo) return { ok: false, why: o && o.evo ? "進化済み" : "" };
  var lv = monLv(o.exp), rq = evoReq(m);
  if (lv < 10) return { ok: false, why: "Lv.MAXで進化できます（いまLv." + lv + "）", rq: rq };
  if (rq.tier < rq.need) return { ok: false, why: "進化素材：" + rq.badge.icon + rq.badge.name + " " + TIER_NAME[rq.need] + "以上（いま" + (rq.tier ? TIER_NAME[rq.tier] : "未獲得") + "）", rq: rq };
  return { ok: true, rq: rq };
}
function evolve(id) {
  var r = canEvolve(id); if (!r.ok) return false;
  state.mon.owned[id].evo = 1; save(); return true;
}
function addMon(id) {
  var o = state.mon.owned[id];
  if (o) { o.exp += 80; return { id: id, isNew: false } }
  state.mon.owned[id] = { exp: 0, evo: 0 };
  return { id: id, isNew: true };
}
function rollRarity(kind) {
  var x = Math.random();
  if (kind === "diamond") return 2;
  if (kind === "gold") return x < .8 ? 1 : 2;
  return x < .7 ? 0 : (x < .95 ? 1 : 2);
}
function pullMon(kind) {
  var rar = rollRarity(kind), pool = MONSTERS.filter(function (m) { return m.r === rar });
  return addMon(pool[Math.floor(Math.random() * pool.length)].id);
}
function openEgg(kind) {
  if (!(state.mon.eggs[kind] > 0)) return null;
  state.mon.eggs[kind]--;
  var r = pullMon(kind); r.kind = kind; save(); return r;
}
function stoneGacha() {
  if (state.mon.stones < 5) return null;
  state.mon.stones -= 5;
  var r = pullMon("gold"); r.kind = "gold"; r.viaStone = true; save(); return r;
}
function eggTotal() { var e = state.mon.eggs; return e.star + e.gold + e.diamond }

// ---------- 今週のダンジョン ----------
function bossFor(ws) {
  var i = Math.floor(daysBetween(START, ws) / 7); if (i < 0) i = 0;
  return ENEMIES[2 + (i % 4)];
}
function dungeon(todayStr) {
  var ws = weekStart(todayStr), wd = weekDays(state.records, ws), boss = bossFor(ws);
  var floors = [ENEMIES[0], ENEMIES[1], boss];
  return { ws: ws, cleared: Math.min(3, wd), days: wd, floors: floors, boss: boss, done: wd >= 3 };
}
function daysToWed(todayStr) { var w = parse(todayStr).getDay(); return (3 - w + 7) % 7 }

// ---------- 記録する ----------
function lastOf(ex, excludeId) {
  var best = null;
  state.records.forEach(function (r) {
    if (r.exercise !== ex || r.id === excludeId) return;
    if (!best || r.date > best.date || (r.date === best.date && r.id > best.id)) best = r;
  });
  return best;
}
function lastRecord() {
  var best = null;
  state.records.forEach(function (r) { if (!best || r.date > best.date || (r.date === best.date && r.id > best.id)) best = r });
  return best;
}
function setsSummary(sets) {
  if (!Array.isArray(sets) || !sets.length) return "";
  var g = [], key = {};
  sets.forEach(function (s) {
    var k = (+s.kg || 0) + "x" + (+s.reps || 0);
    if (key[k] === undefined) { key[k] = g.length; g.push({ kg: +s.kg || 0, reps: +s.reps || 0, n: 0 }) }
    g[key[k]].n++;
  });
  return g.map(function (x) { return (x.kg ? x.kg + "kg×" : "") + x.reps + "回×" + x.n + "セット" }).join(" / ");
}
function recMinStr(r) { return r.minutes ? r.minutes + "分" : "時間不明" }

// input: {date, exercise, minutes, feeling, mode, sets, round, v, trial（動画のあとに「あと○回」を足した）}
// 個人のRank用XPとトレーナー3人共通のEXPは別に計算。
function recordWorkout(input) {
  var d = state, m = d.mon, date = input.date || today();
  var lvBefore = levelInfo(computeXP(d.records)).lv;
  var firstToday = !d.records.some(function (x) { return x.date === date });
  var lb = (firstToday && date === today()) ? lastBefore(d.records, date) : null, isBack = !!lb && lb.gap >= 3;
  var rec = { id: "r" + Date.now() + Math.floor(Math.random() * 1000), date: date, exercise: input.exercise, minutes: input.minutes || null, feeling: input.feeling || null, note: "" };
  if (input.mode === "sets" && Array.isArray(input.sets) && input.sets.length) {
    rec.mode = "sets";
    rec.sets = input.sets.map(function (s) { return { kg: +s.kg || 0, reps: +s.reps || 0 } });
  }
  if (input.round > 0) rec.round = Math.floor(input.round);
  if (typeof input.v === "string" && input.v) rec.v = input.v;
  var k = exKeyOf(rec.exercise);
  if (k) rec.lv = d.menus[k].lv;
  if (input.trial && firstToday && k) { rec.trial = 1; rec.done = 1; rec.plus = plusReps(k) }
  var before = d.mon.reishia || {}, amaBefore = amaProgress(today()).stage, chNow = chapterNow(), chBefore = chapterProgress(chNow);
  var memBefore = memProgress(today()).filter(function (p) { return p.day }).map(function (p) { return p.id });
  var bt = m.battle = battleNow(today());
  d.records.push(rec);

  var res = { rec: rec, k: k, attr: attrOfName(rec.exercise), firstToday: firstToday, isBack: isBack };
  var ws = weekStart(date), n = weekDays(d.records, ws), lg = firstToday ? 20 : 10;
  res.n = n; res.evolved = [];
  res.battle = battleAttack(bt, rec, k, firstToday);
  if (res.battle && res.battle.ex && res.battle.win) res.evolved = growParty(bt); // 裏ボスのごほうび
  if (firstToday && ws >= weekStart(m.v2since)) {
    // 週3日目：連れて行った3枚が育ち、コモンかレアが1枚。週5日目：超レアが1枚。引くカードがなければEXP
    if (n === 3 && !m.mid3[ws]) { m.mid3[ws] = 1; res.mid = true; lg += 100; res.evolved = res.evolved.concat(growParty(bt)); drawCard([0, 1]) }
    if (n === 5 && !m.boss5[ws]) { m.boss5[ws] = 1; res.boss = true; drawCard([2]) }
  }
  if (rec.trial && plusLeft(k) && ++d.menus[k].ok >= BT.clear) { // 同じ回数を3日足せた。次の回数へ
    res.step = { k: k, from: myPower(k), reps: rec.plus };
    d.menus[k].ok = 0; d.menus[k].lv++;
    res.step.to = myPower(k); res.step.next = plusReps(k);
  }
  var rp = syncReishia(), amaNow = syncAma(), ch = chNow && syncChapter(chNow);
  if (!before.day20 && rp.saved.day20) res.rei = "レイシアの全形態がそろった！";
  else if (!before.day10 && rp.choose) res.rei = "コレクションでレイシアの進化先を選ぼう";
  else if (!before.day3 && rp.saved.day3) res.rei = "聖剣の少女を獲得！ コレクションで会おう";
  else if (firstToday && date === today() && (rp.owned[1] || rp.owned[2])) res.rei = "コレクションでレイシアを覚醒させよう";
  if (amaNow.stage > amaBefore) res.ama = amaUnseen(); // 今回の記録で新しい姿に届いた
  res.mem = syncMemory().filter(function (p) { return p.day && memBefore.indexOf(p.id) < 0 }).map(function (p) { return p.id }); // 今回の記録で出会った記念カード
  if (k && ch && ch.n > chBefore.n) res.chap = { ch: chNow, k: k, n: ch.count[k], from: chBefore.n, to: ch.n }; // 今回の記録で1日進んだ
  res.gain = recXP(rec, firstToday);
  res.lvAfter = levelInfo(computeXP(d.records)).lv; res.levelUp = res.lvAfter > lvBefore;
  function drawCard(rars) {
    var nb = pickNewBuddy(rars);
    if (nb) { m.owned[nb] = { exp: 0, evo: 0 }; m.newBuddy = nb; res.newBuddy = nb }
    else lg += 200;
  }
  // 結果画面は記録時点の前後を使う。演出の再生やスキップでEXPを変更しない。
  res.trainerBefore = trainerProgress();
  res.trainerUp = addTrainerExp(lg); res.trainerGain = lg;
  res.trainerAfter = trainerProgress();
  res.mails = mailSync(today());
  save();
  return res;
}
function updateRecord(id, input) {
  var r = state.records.filter(function (x) { return x.id === id })[0]; if (!r) return false;
  r.exercise = input.exercise; r.minutes = input.minutes || null; r.feeling = input.feeling || null; r.date = input.date || r.date;
  if (input.mode === "sets" && Array.isArray(input.sets) && input.sets.length) { r.mode = "sets"; r.sets = input.sets.map(function (s) { return { kg: +s.kg || 0, reps: +s.reps || 0 } }) }
  else { delete r.mode; delete r.sets }
  state.mon.eggDays[r.date] = state.mon.eggDays[r.date] || 1; // 日付を動かしても卵は二重に出さない
  syncLegends();
  save(); return true;
}
function deleteRecord(id) { state.records = state.records.filter(function (q) { return q.id !== id }); syncLegends(); save() }

// ---------- ごほうび（自分で決める。v1.1 から継続） ----------
var RW_TYPES = [
  { v: "days", label: "実施した日が", unit: "日" }, { v: "streak", label: "連続日数が", unit: "日" },
  { v: "lv", label: "ランクが", unit: "" }, { v: "weeks", label: "ミッション達成が", unit: "週" },
  { v: "cards", label: "出会った仲間モンスターが", unit: "体" }
];
function rwType(v) { for (var i = 0; i < RW_TYPES.length; i++) if (RW_TYPES[i].v === v) return RW_TYPES[i]; return RW_TYPES[0] }
function rwValue(type, c) {
  if (type === "days") return Object.keys(daysSet(state.records)).length;
  if (type === "streak") return c.st.best;
  if (type === "lv") return c.lv.lv;
  if (type === "weeks") return weeksDone(state.records);
  if (type === "cards") return ownedCount();
  return 0;
}
function rwReadyIds() { var c = ctx(); return state.rewards.filter(function (w) { return !w.claimed && rwValue(w.type, c) >= w.target }).map(function (w) { return w.id }) }

// ---------- プレゼントBOX（届いたメッセージを開けると特典がもらえる） ----------
// mon.mail = [{ id, from, title, body, gift:{stones:n}|{egg:"star"|"gold"|"diamond"}|null, at, got }]
// mon.mailSent = { "welcome":1, "ms:7":1, "wk:2026-11-23":1, init:1 } … 同じお知らせを二度出さないための印。
var MAIL_MS = [1, 3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 300, 365];
var EGG_NAME = { star: "星卵", gold: "金卵", diamond: "ダイヤ卵" };
function cleanGift(g) {
  if (!g || typeof g !== "object") return null;
  if (+g.exp > 0) return { exp: Math.min(Math.floor(+g.exp), 500) };
  if (EGG_NAME[g.egg]) return { egg: g.egg };
  var n = Math.floor(+g.stones || 0);
  return n > 0 ? { stones: Math.min(n, 10) } : null;
}
function normMail(m) {
  if (!Array.isArray(m.mail)) m.mail = [];
  m.mail = m.mail.filter(function (x) { return x && typeof x.id === "string" && typeof x.title === "string" }).map(function (x) {
    return { id: x.id, from: typeof x.from === "string" ? x.from : "trainer", title: x.title.slice(0, 40), body: String(x.body || "").slice(0, 300), gift: cleanGift(x.gift), at: typeof x.at === "string" ? x.at : today(), got: !!x.got };
  });
  if (!m.mailSent || typeof m.mailSent !== "object") m.mailSent = {};
  if (!m.mailSent.init) { // 初回：すでに達成していた節目のお祝いはまとめて出さない
    var days = Object.keys(daysSet(state.records)).length;
    MAIL_MS.forEach(function (n) { if (days >= n) m.mailSent["ms:" + n] = 1 });
    m.mailSent.init = 1;
  }
}
function giftLabel(g) { return !g ? "" : g.exp ? "トレーナーEXP +" + g.exp : g.egg ? EGG_NAME[g.egg] + " ×1" : "バーンストーン ×" + g.stones }
function mailAdd(key, o, t) {
  var m = state.mon;
  if (m.mailSent[key]) return null;
  m.mailSent[key] = 1;
  o.id = "m" + Date.now() + Math.floor(Math.random() * 1000) + m.mail.length;
  o.at = t; o.got = false; o.gift = cleanGift(o.gift);
  m.mail.unshift(o);
  while (m.mail.length > 40) { var i = -1; for (var j = m.mail.length - 1; j >= 0; j--) if (m.mail[j].got) { i = j; break } if (i < 0) break; m.mail.splice(i, 1) }
  return o;
}
function mailSync(t) {
  var m = state.mon, added = [], o;
  // 先週のふりかえり（やった日があった週だけ。休んだ週には何も送らない）
  var lw = addDays(weekStart(t), -7), key = "wk:" + lw;
  if (!m.mailSent[key]) {
    var wd = weekDays(state.records, lw), sets = 0;
    state.records.forEach(function (r) { if (weekStart(r.date) === lw) sets++ });
    if (wd > 0) {
      o = mailAdd(key, { from: "trainer", title: "先週のふりかえり（" + md(lw) + "〜）", body: "先週は " + wd + "日・" + sets + "セット。" + (wd >= 5 ? "5日やりきったね！" : wd >= 3 ? "週3日を達成。目標クリア！" : "やった日があった。それで十分。") + " 今週もこの調子で。", gift: { exp: 50 } }, t);
      if (o) added.push(o);
    } else m.mailSent[key] = 1;
  }
  // やった日の節目
  var days = Object.keys(daysSet(state.records)).length;
  MAIL_MS.forEach(function (n) {
    if (days < n) return;
    o = mailAdd("ms:" + n, { from: "trainer", title: n === 1 ? "はじめての記録、おめでとう！" : "やった日 " + n + "日 達成！", body: n === 1 ? "最初の1回がいちばんえらい。ここから全部はじまるよ。" : "やった日が " + n + "日 になったよ！ 積み重ねてきた自分をほめよう。", gift: { exp: 50 } }, t);
    if (o) added.push(o);
  });
  // プレゼントBOX開設のお知らせ（一度だけ）
  o = mailAdd("welcome", { from: "trainer", title: "プレゼントBOXができたよ！", body: "ここには、やった日の節目のお祝いや、毎週のふりかえりが届くよ。3人共通のトレーナーEXPを受け取ってね。", gift: { exp: 50 } }, t);
  if (o) added.push(o);
  if (added.length) save();
  return added;
}
function mailCount() { return state.mon.mail.filter(function (x) { return !x.got }).length }
function mailById(id) { var a = state.mon.mail; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null }
function applyGift(g) {
  if (!g) return;
  if (g.exp) { addTrainerExp(g.exp); return }
  if (g.egg) state.mon.eggs[g.egg]++;
  else if (g.stones) state.mon.stones += g.stones;
}
function mailReceive(id) {
  var x = mailById(id); if (!x || x.got) return null;
  x.got = true; applyGift(x.gift); save();
  return x;
}
function mailReceiveAll() {
  var got = [];
  state.mon.mail.forEach(function (x) { if (!x.got && x.gift) { x.got = true; applyGift(x.gift); got.push(x) } });
  if (got.length) save();
  return got;
}

// ---------- バックアップ（v1 互換。version:2 だが records の形式は同じ） ----------
function exportData() {
  return { app: "fitness-app", version: 2, exportedAt: new Date().toISOString(), records: state.records, mon: state.mon, cards: state.cards, rewards: state.rewards, settings: state.settings, menus: state.menus, tests: state.tests };
}
function importData(text) {
  var d; try { d = JSON.parse(text) } catch (e) { return { ok: false, msg: "読み込めませんでした（JSONではありません）" } }
  var rs = d && d.records;
  if (!Array.isArray(rs) || !rs.every(validRec)) return { ok: false, msg: "形式が違うため読み込みませんでした" };
  return { ok: true, d: d, n: rs.length };
}
function applyImport(d) {
  state.records = d.records.map(function (r, i) {
    var o = { id: String(r.id || "i" + Date.now() + i), date: r.date, exercise: String(r.exercise).slice(0, 30), minutes: r.minutes > 0 ? +r.minutes : null, feeling: r.feeling >= 1 && r.feeling <= 10 ? +r.feeling : null, note: String(r.note || "") };
    if (r.xpMul > 0) o.xpMul = +r.xpMul;
    if (r.round > 0) o.round = Math.floor(+r.round);
    if (typeof r.v === "string" && /^[A-Za-z0-9_-]{11}$/.test(r.v)) o.v = r.v;
    if (r.lv > 0) o.lv = Math.floor(+r.lv);
    if (r.trial) { o.trial = 1; o.done = r.done ? 1 : 0; if (r.plus > 0) o.plus = Math.min(99, Math.floor(+r.plus)) }
    if (r.mode === "sets" && Array.isArray(r.sets)) { o.mode = "sets"; o.sets = r.sets.map(function (s) { return { kg: +s.kg || 0, reps: +s.reps || 0 } }) }
    return o;
  });
  if (d.mon && typeof d.mon === "object") state.mon = d.mon;
  else if (d.cards && typeof d.cards === "object") { state.cards = d.cards; state.mon = {} } // v1 のカード付きバックアップ → 再移行
  if (Array.isArray(d.rewards)) state.rewards = d.rewards.filter(function (w) { return w && w.name && w.target > 0 }).map(function (w) { return { id: String(w.id || "w" + Date.now()), name: String(w.name).slice(0, 30), type: rwType(w.type).v, target: +w.target, claimed: !!w.claimed } });
  if (d.settings && typeof d.settings === "object") state.settings = d.settings;
  if (d.menus && typeof d.menus === "object") state.menus = d.menus;
  if (Array.isArray(d.tests)) state.tests = d.tests;
  normState();
  syncLegends();
  syncBattle();
  // 取り込んだ記録ぶんの卵・ボスを後から二重に出さない
  state.records.forEach(function (r) { state.mon.eggDays[r.date] = state.mon.eggDays[r.date] || 1 });
  weeksDoneList(state.records).forEach(function (w) { state.mon.bossWeeks[w] = state.mon.bossWeeks[w] || 1 });
  var cx = ctx(); BADGES.forEach(function (b) { state.mon.badgeTier[b.id] = Math.max(state.mon.badgeTier[b.id] || 0, tierOf(b, cx)) });
  save();
}
