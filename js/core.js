"use strict";
// ===== BURN UP! コア：データ・移行・ゲームロジック（DOMに触らない） =====
// 保存キー・records の形式は v1 から変えない。mon / settings / cards / rewards は後付けの任意項目で、
// 無い古いデータは normState() が読み込み時に補う（記録は消さない）。

var KEY = "fitness-app-v1", UIKEY = "fitness-app-ui-v1", CARDS_KEY = "fitness-app-cards-v1";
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

// ---------- state ----------
var state = null;
function validRec(r) {
  return r && typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && typeof r.exercise === "string" && r.exercise;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) {} }
function initState() {
  var raw = null, d = null;
  try { raw = localStorage.getItem(KEY) } catch (e) {}
  if (raw) { try { d = JSON.parse(raw); if (!(d && Array.isArray(d.records))) d = null } catch (e) { d = null } }
  state = d || { records: [] };
  normState();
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
  normMail(m);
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
  { id: "collector", icon: "🐾", name: "バディ収集", unit: "体", th: [3, 8, 14, 20], v: function () { return Object.keys(state.mon.owned).filter(monById).length } },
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
function setLeader(id) {
  if (id !== "trainer" && !state.mon.owned[id]) return false;
  state.mon.leader = id; save(); return true;
}
function leaderMon() { var id = state.mon.leader; return (id !== "trainer" && state.mon.owned[id]) ? monById(id) : null }
// リーダー効果：記録時のXP倍率に足す率（0.15 = +15%）。進化済みはさらに+5%
function leaderBonus(attr, feeling, isBack) {
  var m = leaderMon(); if (!m) return 0;
  var evo = state.mon.owned[m.id].evo ? .05 : 0, b = 0;
  if (m.el === "light") { if (isBack) b = .3; else if (attr === "light") b = .1 }
  else if (m.el === "dark") { if ((feeling || 0) >= 8) b = .25 }
  else if (m.el === attr) b = .15;
  return b ? b + evo : 0;
}
function leaderLabel(m, evo) {
  var e = evo ? "（進化で+5%）" : "";
  if (m.el === "light") return "光：復帰時（3日以上あいたあと）のXP +30%・光属性種目 +10%" + e;
  if (m.el === "dark") return "闇：きつさ8以上の記録のXP +25%" + e;
  return ATTR_INFO[m.el].icon + ATTR_INFO[m.el].n + "属性種目のXP +15%" + e;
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

// input: {date, exercise, minutes, feeling, mode, sets}
function recordWorkout(input) {
  var d = state, m = d.mon, date = input.date || today();
  var before = tiersNow(ctx()), lvBefore = levelInfo(computeXP(d.records)).lv, maxBefore = maxWeekDays(d.records);
  var wasMission = weekDays(d.records, weekStart(date)) >= 3;
  var firstToday = !d.records.some(function (x) { return x.date === date });
  var lb = (firstToday && date === today()) ? lastBefore(d.records, date) : null, isBack = !!lb && lb.gap >= 3;
  var prevBest = 0, hadPrev = false;
  d.records.forEach(function (x) { if (x.exercise === input.exercise && x.minutes > 0) { hadPrev = true; prevBest = Math.max(prevBest, x.minutes) } });
  var rec = { id: "r" + Date.now() + Math.floor(Math.random() * 1000), date: date, exercise: input.exercise, minutes: input.minutes || null, feeling: input.feeling || null, note: "" };
  if (input.mode === "sets" && Array.isArray(input.sets) && input.sets.length) {
    rec.mode = "sets";
    rec.sets = input.sets.map(function (s) { return { kg: +s.kg || 0, reps: +s.reps || 0 } });
  }
  var attr = attrOfRec(rec);
  var wedMul = isWed(date) ? 1.5 : 1, lb2 = leaderBonus(attr, rec.feeling, isBack);
  var mul = Math.round(wedMul * (1 + lb2) * 100) / 100;
  if (mul !== 1) rec.xpMul = mul;
  d.records.push(rec);

  var res = { rec: rec, attr: attr, firstToday: firstToday, isBack: isBack, lines: [], eggs: [], stones: 0, mulWed: isWed(date), leaderBonus: lb2, mul: mul };
  res.gain = recXP(rec, firstToday);
  res.lvAfter = levelInfo(computeXP(d.records)).lv; res.levelUp = res.lvAfter > lvBefore;
  var dg = dungeon(weekStart(date) === weekStart(today()) ? today() : date);
  res.floorsCleared = Math.min(3, weekDays(d.records, weekStart(date)));
  res.newFloor = firstToday ? res.floorsCleared : 0;
  var ws = weekStart(date);
  res.dungeon = { ws: ws, boss: bossFor(ws), floors: [ENEMIES[0], ENEMIES[1], bossFor(ws)] };

  // 卵・バーンストーン（その日の最初の記録のみ）
  if (firstToday && !m.eggDays[date]) {
    m.eggDays[date] = 1; m.stones += 1; res.stones += 1;
    var kind = "star";
    if (res.mulWed && Math.random() < .3) kind = "gold"; // 水曜はレア卵率UP
    m.eggs[kind]++; res.eggs.push(kind);
  }
  // ボス撃破（その週の3日目）
  var nowMission = weekDays(d.records, ws) >= 3;
  if (nowMission && !m.bossWeeks[ws]) {
    m.bossWeeks[ws] = 1; m.eggs.gold++; res.eggs.push("gold"); m.stones += 3; res.stones += 3; res.bossDefeated = true;
  }
  res.mission = nowMission && !wasMission;

  // モンスターEXP（同属性の所持バディ全員＋リーダー）
  var g = 8 + Math.min(rec.minutes || 0, 10) * 2 + (rec.feeling || 0);
  res.monGains = [];
  Object.keys(m.owned).forEach(function (id) {
    var mon = monById(id); if (!mon) return;
    var add = (mon.el === attr) ? g : (id === m.leader ? Math.round(g / 2) : 0);
    if (!add) return;
    var o = m.owned[id], lv0 = monLv(o.exp); o.exp += add;
    res.monGains.push({ id: id, add: add, lvUp: monLv(o.exp) > lv0, lv: monLv(o.exp) });
  });

  // バッジのランクアップ
  var cx = ctx(), after = tiersNow(cx); res.tierUps = [];
  BADGES.forEach(function (b) {
    var was = Math.max(before[b.id] || 0, m.badgeTier[b.id] || 0), now = after[b.id];
    if (now > was) {
      for (var t = was + 1; t <= now; t++) {
        res.tierUps.push({ b: b, tier: t });
        m.stones += 1; res.stones += 1;
        if (t >= 3) { m.eggs.diamond++; res.eggs.push("diamond") }
      }
    }
    if (now > (m.badgeTier[b.id] || 0)) m.badgeTier[b.id] = now;
  });

  // v1 から続く「手応え」メッセージ
  var tot = totals(d.records), stNow = computeStreak(d.records, date);
  var wk = weekStart(date), mo = date.slice(0, 7);
  var nWeek = d.records.filter(function (x) { return weekStart(x.date) === wk }).length;
  var nMonth = d.records.filter(function (x) { return x.date.slice(0, 7) === mo }).length;
  res.lines.push({ t: "今週 " + nWeek + " 回目・今月 " + nMonth + " 回目" });
  if (isBack) {
    var bm = "👋 おかえり！記録は消えていません。累計 " + tot.days + "日・" + tot.minutes + "分";
    res.lines.unshift({ t: bm, hi: 1 });
    if (stNow.current === 1) res.lines.splice(1, 0, { t: "🌱 新しい連続のスタート。これまでの自己最長 " + stNow.best + "日", hi: 1 });
  }
  if (rec.minutes && hadPrev && rec.minutes > prevBest) res.lines.push({ t: "🏆 自己ベスト更新！（" + rec.exercise + " " + rec.minutes + "分）", hi: 1 });
  var mw = maxWeekDays(d.records);
  if (mw > maxBefore && maxBefore > 0) res.lines.push({ t: "📈 週の最多記録！（" + mw + "日）", hi: 1 });
  res.mails = mailSync(today());
  if (res.mails.length) res.lines.push({ t: "📮 プレゼントBOXにお祝いが届いたよ", hi: 1 });
  res.big = firstToday || isBack || res.levelUp || res.tierUps.length || res.mission || res.bossDefeated;
  res.praise = PRAISES[Math.floor(Math.random() * PRAISES.length)];
  save();
  return res;
}
function updateRecord(id, input) {
  var r = state.records.filter(function (x) { return x.id === id })[0]; if (!r) return false;
  r.exercise = input.exercise; r.minutes = input.minutes || null; r.feeling = input.feeling || null; r.date = input.date || r.date;
  if (input.mode === "sets" && Array.isArray(input.sets) && input.sets.length) { r.mode = "sets"; r.sets = input.sets.map(function (s) { return { kg: +s.kg || 0, reps: +s.reps || 0 } }) }
  else { delete r.mode; delete r.sets }
  state.mon.eggDays[r.date] = state.mon.eggDays[r.date] || 1; // 日付を動かしても卵は二重に出さない
  save(); return true;
}
function deleteRecord(id) { state.records = state.records.filter(function (q) { return q.id !== id }); save() }

// ---------- ごほうび（自分で決める。v1.1 から継続） ----------
var RW_TYPES = [
  { v: "days", label: "実施した日が", unit: "日" }, { v: "streak", label: "連続日数が", unit: "日" },
  { v: "lv", label: "ランクが", unit: "" }, { v: "weeks", label: "ミッション達成が", unit: "週" },
  { v: "cards", label: "集めたバディが", unit: "体" }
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
function giftLabel(g) { return !g ? "" : g.egg ? EGG_NAME[g.egg] + " ×1" : "バーンストーン ×" + g.stones }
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
    var wd = weekDays(state.records, lw), mins = 0;
    state.records.forEach(function (r) { if (weekStart(r.date) === lw) mins += r.minutes || 0 });
    if (wd > 0) {
      o = mailAdd(key, { from: m.leader, title: "先週のふりかえり（" + md(lw) + "〜）", body: "先週は " + wd + "日・合計 " + mins + "分 やったね。" + (wd >= 3 ? bossFor(lw).n + " も倒せた！" : "1日でも動けたのがえらい！") + " 今週も1分からでOKだよ。", gift: { stones: wd >= 3 ? 2 : 1 } }, t);
      if (o) added.push(o);
    } else m.mailSent[key] = 1;
  }
  // やった日の節目
  var days = Object.keys(daysSet(state.records)).length;
  MAIL_MS.forEach(function (n) {
    if (days < n) return;
    var g = n >= 100 ? "diamond" : n >= 30 ? "gold" : "star";
    o = mailAdd("ms:" + n, { from: "trainer", title: n === 1 ? "はじめての記録、おめでとう！" : "やった日 " + n + "日 達成！", body: n === 1 ? "最初の1回がいちばんえらい。ここから全部はじまるよ。お祝いの卵を受け取ってね。" : "やった日が " + n + "日 になったよ！ 積み重ねてきた自分をほめよう。お祝いの" + EGG_NAME[g] + "を受け取ってね。", gift: { egg: g } }, t);
    if (o) added.push(o);
  });
  // プレゼントBOX開設のお知らせ（一度だけ）
  o = mailAdd("welcome", { from: "trainer", title: "プレゼントBOXができたよ！", body: "ここには、やった日の節目のお祝いや、毎週のふりかえりが届くよ。開けると卵やバーンストーンがもらえる。まずは開設記念の星卵をどうぞ！", gift: { egg: "star" } }, t);
  if (o) added.push(o);
  if (added.length) save();
  return added;
}
function mailCount() { return state.mon.mail.filter(function (x) { return !x.got }).length }
function mailById(id) { var a = state.mon.mail; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null }
function applyGift(g) {
  if (!g) return;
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
  return { app: "fitness-app", version: 2, exportedAt: new Date().toISOString(), records: state.records, mon: state.mon, cards: state.cards, rewards: state.rewards, settings: state.settings };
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
    if (r.mode === "sets" && Array.isArray(r.sets)) { o.mode = "sets"; o.sets = r.sets.map(function (s) { return { kg: +s.kg || 0, reps: +s.reps || 0 } }) }
    return o;
  });
  if (d.mon && typeof d.mon === "object") state.mon = d.mon;
  else if (d.cards && typeof d.cards === "object") { state.cards = d.cards; state.mon = {} } // v1 のカード付きバックアップ → 再移行
  if (Array.isArray(d.rewards)) state.rewards = d.rewards.filter(function (w) { return w && w.name && w.target > 0 }).map(function (w) { return { id: String(w.id || "w" + Date.now()), name: String(w.name).slice(0, 30), type: rwType(w.type).v, target: +w.target, claimed: !!w.claimed } });
  if (d.settings && typeof d.settings === "object") state.settings = d.settings;
  normState();
  // 取り込んだ記録ぶんの卵・ボスを後から二重に出さない
  state.records.forEach(function (r) { state.mon.eggDays[r.date] = state.mon.eggDays[r.date] || 1 });
  weeksDoneList(state.records).forEach(function (w) { state.mon.bossWeeks[w] = state.mon.bossWeeks[w] || 1 });
  var cx = ctx(); BADGES.forEach(function (b) { state.mon.badgeTier[b.id] = Math.max(state.mon.badgeTier[b.id] || 0, tierOf(b, cx)) });
  save();
}
