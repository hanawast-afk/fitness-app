"use strict";
// ===== BURN UP! UI：固定ヘッダー＋ボトムタブ4つ（ホーム／記録／BOX／分析） =====

function $(id) { return document.getElementById(id) }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] }) }
function reduced() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) }
function buzz(n) { try { if (navigator.vibrate) navigator.vibrate(n || 30) } catch (e) {} }

var ui = { tab: "home", rec: null, boxFilter: "all", metric: "min", listAll: false, rwOpen: false, queue: [], timer: { preset: 60, total: 60, left: 60, run: false, endAt: 0, iv: null } };
var chara = { mode: "idle", say: "", t: null };

// ---------- 効果音（任意ON/OFF。Web Audio。外部ファイルなし） ----------
var _ac = null;
function tone(seq) {
  if (!state.settings.sound) return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    var t = _ac.currentTime;
    seq.forEach(function (n) {
      var o = _ac.createOscillator(), g = _ac.createGain();
      o.type = n[2] || "sine"; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t + n[3]); g.gain.exponentialRampToValueAtTime(0.18, t + n[3] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + n[3] + n[1]);
      o.connect(g); g.connect(_ac.destination); o.start(t + n[3]); o.stop(t + n[3] + n[1] + 0.05);
    });
  } catch (e) {}
}
var SFX = {
  tap: [[660, .06, "sine", 0]],
  ok: [[523, .1, "triangle", 0], [784, .16, "triangle", .09]],
  hit: [[180, .14, "sawtooth", 0], [120, .18, "square", .08]],
  win: [[523, .12, "triangle", 0], [659, .12, "triangle", .1], [784, .12, "triangle", .2], [1047, .3, "triangle", .3]],
  egg: [[392, .1, "sine", 0], [523, .1, "sine", .12], [659, .1, "sine", .24], [988, .3, "sine", .36]],
  done: [[880, .14, "sine", 0], [880, .14, "sine", .2], [1175, .26, "sine", .4]]
};
function sfx(k) { tone(SFX[k]) }

// ---------- 小物 ----------
function confetti(n, gold) {
  if (reduced()) return;
  var pc = $("pc"), cols = gold ? ["#fbbf24", "#f59e0b", "#fde68a", "#f5c542", "#fff3b0"] : ["#ffcb47", "#2ee59d", "#4aa8ff", "#ff6b81", "#c084fc"];
  var h = ""; for (var i = 0; i < (n || 60); i++) h += '<i style="left:' + (Math.random() * 100) + '%;background:' + cols[i % 5] + ';animation-delay:' + (Math.random() * .6) + 's"></i>';
  pc.innerHTML = h; setTimeout(function () { pc.innerHTML = "" }, 3500);
}
var _snT = null;
function snack(t) {
  var s = $("snack"); s.textContent = t; s.classList.add("show");
  clearTimeout(_snT); _snT = setTimeout(function () { s.classList.remove("show") }, 2600);
}
function countUp(el, to, dur, prefix) {
  if (!el) return; prefix = prefix || "";
  if (reduced()) { el.textContent = prefix + to; return }
  var t0 = null;
  function step(ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur); el.textContent = prefix + Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step) }
  requestAnimationFrame(step);
}
function charaTier(lv) { return lv >= 15 ? 4 : lv >= 10 ? 3 : lv >= 5 ? 2 : 1 }
function charaEvent(mode, say) {
  chara.mode = mode; chara.say = say || ""; renderHeader(); if (ui.tab === "home") renderView();
  clearTimeout(chara.t);
  chara.t = setTimeout(function () { chara.mode = "idle"; chara.say = ""; renderHeader(); if (ui.tab === "home") renderView() }, mode === "levelup" ? 5000 : 3500);
}
function firstOpenToday() {
  var t = today(), prev = null;
  try { prev = localStorage.getItem(UIKEY); localStorage.setItem(UIKEY, t) } catch (e) {}
  return prev !== t;
}

// ---------- ヘッダー（Rank / 週ミッション / 石・連続） ----------
function trainerSrc(c) {
  var tier = charaTier(c.lv.lv), f = { welcome: "welcome", joy: "joy", levelup: "levelup" }[chara.mode] || (tier >= 4 ? "max" : "home");
  return "../chara/" + f + ".webp";
}
function leaderFace(c, size) {
  var lm = leaderMon();
  if (lm) return monArt(lm.id, { evo: state.mon.owned[lm.id].evo, mood: moodNow(c) });
  return '<img src="' + trainerSrc(c) + '" alt="トレーナー" width="' + size + '" height="' + size + '" decoding="async">';
}
function renderHeader() {
  var c = ctx(), dg = dungeon(today()), seg = "";
  for (var i = 0; i < 3; i++) seg += '<circle cx="21" cy="21" r="17" fill="none" stroke-width="4.5" stroke-linecap="round" stroke="' + (i < dg.cleared ? "var(--pri)" : "var(--h0)") + '" stroke-dasharray="30 76.8" stroke-dashoffset="' + (-i * 35.6) + '"/>';
  var left = c.lv.need - c.lv.cur, m = state.mon, nm = mailCount(), pct = Math.round(c.lv.cur / c.lv.need * 100);
  // 前回から変わった数字だけ「ぴょこっ」と跳ねさせる（初回は動かさない）
  var now = { lv: c.lv.lv, pct: pct, ring: dg.cleared, stones: m.stones, streak: c.st.current, mail: nm }, p = ui._hdr;
  function bump(k) { return p && p[k] !== now[k] ? " bump" : "" }
  var pct0 = p && p.lv === now.lv && p.pct !== pct ? p.pct : pct;
  $("hdr").innerHTML =
    '<div class="hl"><button class="leader" data-act="tab" data-v="box" aria-label="リーダー（BOXを開く）">' + leaderFace(c, 44) + '</button>' +
    '<div class="rk"><b class="num' + bump("lv") + '">Rank ' + c.lv.lv + '</b><div class="gauge" role="progressbar" aria-label="次のRankまで" aria-valuemin="0" aria-valuemax="' + c.lv.need + '" aria-valuenow="' + c.lv.cur + '"><i id="xpbar" style="width:' + pct0 + '%"></i></div><small>次まで ' + left + ' XP</small></div></div>' +
    '<div class="hc"><div class="ring" role="img" aria-label="今週のミッション ' + dg.cleared + '/3日"><svg viewBox="0 0 42 42"><g transform="rotate(-90 21 21)">' + seg + '</g></svg><span class="num' + bump("ring") + '">' + dg.cleared + '/3</span></div>' +
    '<div class="tk">🎫 ×' + (c.st.ticketUsedThisWeek ? 0 : 1) + '</div></div>' +
    '<div class="hr"><div title="バーンストーン">' + stoneSVG(16) + '<span class="num' + bump("stones") + '">' + m.stones + '</span></div><div class="st" title="連続日数">🔥 <span class="num' + bump("streak") + '">' + c.st.current + '</span></div></div>' +
    '<button class="mailbtn' + (nm ? " has" : "") + bump("mail") + '" data-act="mail" aria-label="プレゼントBOX' + (nm ? "（未受取 " + nm + "）" : "") + '"><span aria-hidden="true">📮</span>' + (nm ? '<i class="dot">' + nm + '</i>' : '') + '</button>';
  ui._hdr = now;
  if (pct0 !== pct) requestAnimationFrame(function () { requestAnimationFrame(function () { var b = $("xpbar"); if (b) b.style.width = pct + "%" }) });
}
var TABS = ["home", "record", "box", "stats"];
function renderTabs() {
  var T = $("tabs"), eggs = eggTotal() + (state.mon.stones >= 5 ? 1 : 0);
  if (!T.firstChild) buildTabs();
  T.style.setProperty("--t", TABS.indexOf(ui.tab));
  TABS.forEach(function (k) {
    var b = $("tab-" + k); if (!b) return;
    b.setAttribute("aria-selected", String(ui.tab === k));
    if (k === "box") {
      var d = b.querySelector(".dot"), was = d.hidden ? 0 : +d.textContent;
      d.hidden = !eggs; d.textContent = eggs; d.setAttribute("aria-label", "卵 " + eggs);
      if (eggs > was && ui._tabsBuilt) { d.classList.remove("bump"); void d.offsetWidth; d.classList.add("bump") }
    }
  });
  ui._tabsBuilt = true;
}
function buildTabs() {
  var ic = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    record: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3C8 3 5 9 5 14a7 7 0 0 0 14 0c0-5-3-11-7-11z"/><path d="M8 13l2 2 2-2 2 2 2-2"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'
  };
  var names = { home: "ホーム", record: "記録", box: "BOX・図鑑", stats: "分析" }, h = "";
  TABS.forEach(function (k) {
    h += '<button role="tab" id="tab-' + k + '" data-act="tab" data-v="' + k + '" aria-selected="false" aria-label="' + names[k] + '">' + ic[k] + '<span>' + names[k] + '</span>' + (k === "box" ? '<i class="dot" hidden></i>' : '') + '</button>';
  });
  $("tabs").innerHTML = h;
}
function render() { renderHeader(); renderTabs(); renderView(); }
function renderView() {
  var v = $("view"), st = v.scrollTop;
  v.classList.remove("enter-l", "enter-r"); // 入場演出は go() の直後の1回だけ（チップを押すたびに再生しない）
  v.innerHTML = { home: viewHome, record: viewRecord, box: viewBox, stats: viewStats }[ui.tab]();
  v.scrollTop = st;
  document.title = "BURN UP!";
}
// タブ切り替え：いまの画面が横にすべって消える → 一瞬の間 → 新しい画面のカードが時間差ですべり込む
function go(tab, top) {
  var v = $("view"), from = TABS.indexOf(ui.tab), to = TABS.indexOf(tab);
  clearTimeout(ui._goT); clearTimeout(ui._enT);
  v.classList.remove("leave-l", "leave-r", "enter-l", "enter-r");
  if (tab === ui.tab || reduced()) { ui.tab = tab; render(); if (top !== false) v.scrollTop = 0; return }
  var dir = to > from ? "r" : "l";
  ui.tab = tab; renderTabs();
  v.classList.add("leave-" + dir);
  ui._goT = setTimeout(function () {
    v.classList.remove("leave-l", "leave-r");
    renderHeader(); renderView(); if (top !== false) v.scrollTop = 0;
    enterAnim(dir);
  }, 130);
}
function enterAnim(dir) {
  var v = $("view");
  if (reduced()) return;
  Array.prototype.forEach.call(v.children, function (c, i) { c.style.setProperty("--i", Math.min(i, 8)) });
  Array.prototype.forEach.call(v.querySelectorAll(".bgrid,.tiers,.egrow,.floors"), function (g) {
    Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty("--j", Math.min(i, 24)) });
  });
  v.classList.remove("enter-l", "enter-r"); void v.offsetWidth; v.classList.add("enter-" + (dir || "r"));
  clearTimeout(ui._enT); ui._enT = setTimeout(function () { v.classList.remove("enter-l", "enter-r") }, 1500);
}
// 押したボタンを「ぷにっ」と弾ませる（描き直しで要素が入れ替わっても、同じボタンを探して弾ませる）
var POP_SEL = ".chip,.mt,.egbtn,.quick,.seg button,.ok,.floor,.mail,.mailbtn";
function popTapped(el, act, v, i) {
  if (reduced()) return;
  var t = el;
  if (!document.contains(el)) {
    var q = '[data-act="' + act + '"]' + (v != null ? '[data-v="' + (window.CSS && CSS.escape ? CSS.escape(v) : v) + '"]' : '') + (i != null ? '[data-i="' + i + '"]' : '');
    try { t = document.querySelector(q) } catch (e) { t = null }
  }
  if (!t || !t.matches(POP_SEL)) return;
  t.classList.remove("pop"); void t.offsetWidth; t.classList.add("pop");
}

// ---------- ホーム ----------
function moodNow(c) {
  var done = state.records.some(function (r) { return r.date === today() });
  if (showWelcomeHint(state.records, today())) return "sleep";
  if (done || c.st.current >= 3) return "happy";
  return "normal";
}
function leaderLine(c) {
  var t = today(), done = state.records.some(function (r) { return r.date === t }), y = addDays(t, -1);
  if (!state.records.length) return ["はじめまして！最初の1回、1分だけやってみよう。", "迷ったら「記録」タブの腕立て1分でOK"];
  if (chara.mode === "levelup") return [chara.say, "その調子！"];
  if (chara.mode === "joy" && chara.say) return [chara.say, ""];
  if (showWelcomeHint(state.records, t)) return ["おかえり！記録はそのまま残ってるよ。", "1分だけでもOK。復帰ボーナスも出るよ ✨"];
  if (c.st.restDays[y] && !done) return ["きのうはおやすみチケットで連続キープ！", "休むのも作戦だよ 🍵"];
  if (isWed(t)) return done ? ["水曜ブーストで稼げたね！えらい！", "XP1.5倍の日を使い切った 🔥"] : ["水曜日は踏ん張りどころ！今日はXP1.5倍だよ 💪", "レア卵も出やすい日。1分でOK"];
  if (done) return c.st.current >= 7 ? ["連続" + c.st.current + "日！伝説級だね！", "今日もクリア 🎉"] : ["今日もやったね、えらい！", "続けてる自分、かっこいい"];
  if (c.st.current >= 3) return ["連続" + c.st.current + "日中 🔥 今日は1分でもOK！", "つなげよう"];
  return ["今日はどの種目にする？1分からでOK。", "前回のメニューならワンタップ ↓"];
}
function viewHome() {
  var c = ctx(), t = today(), tier = charaTier(c.lv.lv), lm = leaderMon(), ln = leaderLine(c), dg = dungeon(t), h = "";
  var fig = lm ? '<div class="fig' + (chara.mode === "levelup" ? " lvup" : "") + '">' + monArt(lm.id, { evo: state.mon.owned[lm.id].evo, mood: chara.mode === "joy" ? "happy" : moodNow(c) }) + '</div>'
    : '<div class="fig t' + tier + (chara.mode === "levelup" ? " lvup" : "") + '"><img src="' + trainerSrc(c) + '" alt="トレーナー" width="132" height="132" decoding="async"></div>';
  var say = ui._say !== ln[0]; ui._say = ln[0]; // セリフが変わったときだけ吹き出しがポンと出る
  h += '<div class="hero">' + fig + '<div class="bubble' + (say ? " say" : "") + '" role="status">' + esc(ln[0]) + (ln[1] ? '<small>' + esc(ln[1]) + '</small>' : '') + '</div></div>';

  // 曜日イベント
  if (isWed(t)) h += '<div class="banner wed">🌊 水曜ブースト開催中！ 獲得XP ×1.5・レア卵が出やすい</div>';
  else { var dw = daysToWed(t); h += '<div class="banner">📅 次の水曜ブーストまで あと' + dw + '日（XP×1.5・レア卵UP）</div>' }

  // 前回メニュー1タップ
  var lr = lastRecord();
  if (lr) {
    var sum = lr.mode === "sets" ? setsSummary(lr.sets) : recMinStr(lr);
    h += '<button class="quick" data-act="quickLog"><span class="ic">⚡</span><span><b>前回のメニューを1タップで記録</b><span>' + esc(lr.exercise) + '・' + esc(sum) + '・きつさ' + (lr.feeling || "—") + ' を今日の記録に</span></span></button>';
  } else h += '<button class="quick" data-act="tab" data-v="record"><span class="ic">✏️</span><span><b>最初の1回を記録しよう</b><span>1分でもOK。記録タブへ</span></span></button>';

  // プレゼントBOX
  var nm = mailCount();
  if (nm) h += '<button class="quick mailq" data-act="mail"><span class="ic">📮</span><span><b>プレゼントが届いています（' + nm + '）</b><span>タップして開けよう</span></span></button>';

  // 今週のダンジョン
  h += '<div class="card"><h2>今週のダンジョン（週3日・1分でもOK）</h2><div class="floors">';
  dg.floors.forEach(function (e, i) {
    var cleared = i < dg.cleared, next = i === dg.cleared;
    h += '<div class="floor' + (cleared ? " cleared" : "") + (next ? " next" : "") + (e.boss ? " boss" : "") + '"><div class="en">' + enemyArt(e, { mood: cleared ? "sleep" : "normal" }) + '</div><small>' + (i + 1) + '日目' + (e.boss ? ' BOSS' : '') + '</small><div class="hp" role="img" aria-label="' + esc(e.n) + ' HP ' + (cleared ? 0 : 100) + '%"><i style="width:' + (cleared ? 0 : 100) + '%"></i></div></div>';
  });
  h += '</div><div class="small" style="margin-top:8px">';
  if (dg.done) h += '🏁 ' + esc(dg.boss.n) + ' を撃破！今週のミッション達成（' + dg.days + '日）。続けてボーナス周回も歓迎';
  else h += '次は ' + esc(dg.floors[dg.cleared].n) + (dg.cleared === 2 ? '（ボス）' : '') + '。あと' + (3 - dg.cleared) + '日で ' + esc(dg.boss.n) + ' を倒せる';
  var ws3 = weekStreak(state.records, t);
  h += '</div><div class="small" style="margin-top:4px">🗓 週連続 ' + ws3.current + '週（自己最長 ' + ws3.best + '週）</div></div>';

  // 卵・ストーン
  var e = state.mon.eggs;
  if (eggTotal() || state.mon.stones >= 5) {
    h += '<button class="quick eggq" style="border-color:var(--acc)" data-act="tab" data-v="box"><span class="ic" style="background:var(--acc);color:var(--acc-fg)">🥚</span><span><b>卵が届いています</b><span>★' + e.star + ' 金' + e.gold + ' ダイヤ' + e.diamond + '　💎' + state.mon.stones + '（5個でレアガチャ）→ BOXで開ける</span></span></button>';
  }
  var recent = state.records.filter(function (r) { return r.feeling }).sort(function (a, b) { return a.date < b.date ? -1 : 1 }).slice(-3);
  if (recent.length === 3 && recent.every(function (r) { return r.feeling >= 8 })) h += '<div class="banner">きつさが高い日が続いています。軽めの日もOKです 🍃</div>';
  return h;
}
function quickLog() {
  var lr = lastRecord(); if (!lr) return;
  var res = recordWorkout({ date: today(), exercise: lr.exercise, minutes: lr.minutes, feeling: lr.feeling, mode: lr.mode, sets: lr.sets });
  afterRecord(res);
}

// ---------- 記録 ----------
function newRec() { return { mode: state.settings.mode, ex: null, exFree: "", min: null, minFree: false, minVal: "", feel: null, date: today(), sets: [{ kg: "", reps: "", done: false }], editId: null, err: {} } }
function recEx() { var r = ui.rec; return r.ex === "その他" ? r.exFree.trim() : r.ex }
function recMinNow() { var r = ui.rec; return r.minFree ? parseInt(r.minVal, 10) : r.min }
function validateRec() {
  var r = ui.rec, e = {}, ex = recEx(), min = null, sets = null;
  if (!ex) e.ex = "種目を選んでね";
  if (r.mode === "quick") { min = recMinNow(); if (!(min > 0)) e.min = "時間を選んでね"; else min = Math.min(600, min) }
  else { sets = r.sets.filter(function (s) { return +s.reps > 0 }); if (!sets.length) e.sets = "回数を入れたセットを1つ以上つくってね"; else min = Math.max(1, sets.length) }
  if (!r.feel) e.feel = "きつさを選んでね";
  return { ex: ex, min: min, sets: sets, err: e };
}
function fieldCls(k) { return "field" + (ui.rec.err[k] ? " invalid" : "") }
function viewRecord() {
  var r = ui.rec, v = validateRec(), miss = Object.keys(v.err).length, h = "", ex = recEx(), prev = ex ? lastOf(ex, r.editId) : null;
  h += '<div class="seg" role="group" aria-label="記録モード"><button data-act="mode" data-v="quick" aria-pressed="' + (r.mode === "quick") + '">⏱ クイック（時間）</button><button data-act="mode" data-v="sets" aria-pressed="' + (r.mode === "sets") + '">🏋️ セット×回数×kg</button></div>';
  if (r.editId) h += '<div class="banner hello">記録を編集中。<button class="ghost" data-act="cancelEdit" style="margin-left:8px">やめる</button></div>';

  // 種目
  h += '<div class="' + fieldCls("ex") + '" id="f-ex"><div class="sec">種目</div><div class="chips">';
  EXERCISES.concat(["その他"]).forEach(function (n) {
    var a = n === "その他" ? "" : ATTR_INFO[attrOfName(n)].icon + " ";
    h += '<button class="chip" data-act="pickEx" data-v="' + esc(n) + '" aria-pressed="' + (r.ex === n) + '">' + a + esc(n) + '</button>';
  });
  h += '</div>' + (r.ex === "その他" ? '<input type="text" data-in="exFree" placeholder="種目名を入力（例：ラットプルダウン）" maxlength="30" value="' + esc(r.exFree) + '" aria-label="種目名">' : '') + '<div class="err" role="alert">⚠ ' + esc(r.err.ex || "") + '</div></div>';

  if (r.mode === "quick") {
    h += '<div class="' + fieldCls("min") + '" id="f-min"><div class="sec">時間（分）</div><div class="chips">';
    MINS.forEach(function (m) { h += '<button class="chip" data-act="pickMin" data-v="' + m + '" aria-pressed="' + (!r.minFree && r.min === m) + '">' + m + '分</button>' });
    h += '<button class="chip" data-act="pickMinFree" aria-pressed="' + r.minFree + '">その他</button></div>' + (r.minFree ? '<input type="number" data-in="minVal" inputmode="numeric" min="1" max="600" placeholder="分を入力" value="' + esc(r.minVal) + '" aria-label="分">' : '');
    if (prev && prev.mode !== "sets" && prev.minutes) h += '<div class="hint">前回：' + esc(prev.exercise) + ' ' + prev.minutes + '分・きつさ' + (prev.feeling || "—") + '<button class="ghost" data-act="copyPrev">コピー</button></div>';
    h += '<div class="err" role="alert">⚠ ' + esc(r.err.min || "") + '</div></div>';
  } else {
    h += '<div class="' + fieldCls("sets") + '" id="f-sets"><div class="sec">セット</div>';
    if (prev && prev.mode === "sets" && prev.sets) h += '<div class="hint">前回：' + esc(setsSummary(prev.sets)) + '<button class="ghost" data-act="copyPrev">コピー</button></div>';
    else if (prev) h += '<div class="hint">前回：' + esc(recMinStr(prev)) + '・きつさ' + (prev.feeling || "—") + '（セット記録なし）</div>';
    h += '<div class="setlabels"><span>#</span><span>重量(kg)</span><span>回数</span><span>完了</span><span></span></div>';
    r.sets.forEach(function (s, i) {
      h += '<div class="setrow"><span class="n">' + (i + 1) + '</span><input type="number" inputmode="decimal" min="0" step="0.5" data-in="kg" data-i="' + i + '" value="' + esc(s.kg) + '" placeholder="自重" aria-label="' + (i + 1) + 'セット目の重量"><input type="number" inputmode="numeric" min="0" data-in="reps" data-i="' + i + '" value="' + esc(s.reps) + '" placeholder="回" aria-label="' + (i + 1) + 'セット目の回数">' +
        '<button class="ok" data-act="doneSet" data-i="' + i + '" aria-pressed="' + s.done + '" aria-label="' + (i + 1) + 'セット目を完了">✓</button><button class="rm" data-act="rmSet" data-i="' + i + '" aria-label="' + (i + 1) + 'セット目を削除"' + (r.sets.length < 2 ? " disabled" : "") + '>×</button></div>';
    });
    h += '<button class="chip sm" style="margin-top:10px;width:100%" data-act="addSet">＋ セットを追加</button><div class="err" role="alert">⚠ ' + esc(r.err.sets || "") + '</div></div>';
    h += timerCard();
  }

  // きつさ
  h += '<div class="' + fieldCls("feel") + '" id="f-feel"><div class="sec">きつさ（1〜10）<span class="small">' + (r.feel ? feelWord(r.feel) : "") + '</span></div><div class="feel">';
  for (var i = 1; i <= 10; i++) h += '<button class="chip" data-act="pickFeel" data-v="' + i + '" aria-pressed="' + (r.feel === i) + '">' + i + '</button>';
  h += '</div><div class="err" role="alert">⚠ ' + esc(r.err.feel || "") + '</div></div>';

  // 日付（日本語表記＋ネイティブのカレンダー）
  h += '<div class="field"><div class="sec">日付</div><label class="datebtn"><span>📅 ' + fmtJP(r.date) + '</span><span class="small">変更</span><input type="date" data-in="date" value="' + r.date + '" aria-label="日付を選ぶ"></label>' +
    '<div class="row" style="margin-top:8px"><button class="chip sm" data-act="setDate" data-v="0" aria-pressed="' + (r.date === today()) + '">今日</button><button class="chip sm" data-act="setDate" data-v="-1" aria-pressed="' + (r.date === addDays(today(), -1)) + '">昨日</button><button class="chip sm" data-act="setDate" data-v="-2" aria-pressed="' + (r.date === addDays(today(), -2)) + '">一昨日</button></div></div>';

  // 送信
  var label = r.editId ? "更新する" : "記録する 🔥";
  if (miss) label = "あと" + miss + "つ選んでね";
  h += '<button class="btn block' + (miss ? " pending" : "") + '" data-act="save" id="saveBtn" style="min-height:56px;font-size:17px">' + label + '</button>';
  if (miss && Object.keys(r.err).length) h += '<div class="small" style="text-align:center;margin-top:6px">赤くなった項目を選ぶと記録できます</div>';
  return h;
}
function feelWord(n) { return n <= 3 ? "かるめ" : n <= 6 ? "ちょうどいい" : n <= 8 ? "しっかりきつい" : "限界ちかい" }
function timerCard() {
  var tm = ui.timer, C = 251.33, off = C * (1 - (tm.total ? tm.left / tm.total : 0));
  return '<div class="card"><h2>レストタイマー（セット完了で自動スタート）</h2><div class="timer' + (!tm.run && tm.left === 0 ? " done" : "") + '"><div class="tr"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="40" fill="none" stroke-width="9"/><circle class="fg" id="tmFg" cx="50" cy="50" r="40" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="251.33" stroke-dashoffset="' + off + '"/></svg><b id="tmText" role="timer">' + tmFmt(tm.left) + '</b></div>' +
    '<div class="ctl"><div class="row">' + [30, 60, 90].map(function (s) { return '<button class="chip sm" data-act="tmPreset" data-v="' + s + '" aria-pressed="' + (tm.preset === s) + '">' + s + '秒</button>' }).join("") + '</div><div class="row"><button class="btn" style="min-height:40px;font-size:14px;flex:1" data-act="tmToggle">' + (tm.run ? "止める" : "スタート") + '</button><button class="ghost" data-act="tmReset">リセット</button></div></div></div></div>';
}
function tmFmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + pad(s % 60) }
function tmTick() {
  var tm = ui.timer, left = Math.max(0, (tm.endAt - Date.now()) / 1000); tm.left = left;
  var fg = $("tmFg"), tx = $("tmText");
  if (fg) fg.setAttribute("stroke-dashoffset", 251.33 * (1 - (tm.total ? left / tm.total : 0)));
  if (tx) tx.textContent = tmFmt(left);
  if (left <= 0) { tmStop(); tm.left = 0; sfx("done"); buzz([120, 80, 120]); snack("休憩おわり！次のセット行こう 💪"); if (ui.tab === "record") renderView() }
}
function tmStart(sec) {
  var tm = ui.timer; tmStop(); tm.total = sec; tm.left = sec; tm.endAt = Date.now() + sec * 1000; tm.run = true;
  tm.iv = setInterval(tmTick, 200);
}
function tmStop() { var tm = ui.timer; tm.run = false; if (tm.iv) { clearInterval(tm.iv); tm.iv = null } }

function saveRec() {
  var v = validateRec(), r = ui.rec, n = Object.keys(v.err).length;
  if (n) {
    r.err = v.err; renderView(); buzz([40, 40, 40]);
    var first = document.querySelector("#view .field.invalid"); if (first) first.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    snack("あと" + n + "つ選んでね");
    return;
  }
  var input = { date: r.date || today(), exercise: v.ex, minutes: v.min, feeling: r.feel, mode: r.mode, sets: v.sets };
  if (r.editId) {
    updateRecord(r.editId, input); ui.rec = newRec(); render(); snack("✓ 記録を更新しました"); sfx("ok"); return;
  }
  var res = recordWorkout(input);
  ui.rec = newRec(); afterRecord(res);
}

// ---------- 記録後：バトル風リザルト（不透過シート） ----------
function afterRecord(res) {
  buzz(40);
  render();
  if (res.levelUp) charaEvent("levelup", "ランクアップ！ Rank " + res.lvAfter); else charaEvent("joy", ["ナイス！", "いいね、その調子！", "1歩ずつ、ちゃんと前進！", "記録できたね！"][Math.floor(Math.random() * 4)]);
  showResult(res);
}
function layer(html, cls) {
  if (ui._closing) { clearTimeout(ui._closeT); ui._closing = false }
  var L = $("layer"); L.innerHTML = '<div class="scrim ' + (cls || "") + '" id="scrim">' + html + '</div>'; return L.firstChild;
}
// 閉じるときも、すっと下がって消える（いきなり消さない）
function closeLayer() {
  var L = $("layer"), s = L.firstChild;
  clearTimeout(ui._eggT); clearTimeout(ui._eggT2);
  if (ui._closing) return;
  if (!s || reduced()) { L.innerHTML = ""; nextOverlay(); return }
  ui._closing = true; s.classList.add("closing");
  ui._closeT = setTimeout(function () { ui._closing = false; L.innerHTML = ""; nextOverlay() }, 190);
}
function queueOverlay(fn) { ui.queue.push(fn) }
function nextOverlay() { var f = ui.queue.shift(); if (f) setTimeout(f, 220); else cardsCheck() }
function showResult(res) {
  var r = res.rec, ai = ATTR_INFO[res.attr], dgn = res.dungeon, idx = res.newFloor ? res.newFloor - 1 : 0, en = dgn.floors[idx];
  var ko = !!res.newFloor, n = 0, rows = "";
  function row(ic, label, val, id) { rows += '<div class="rw" style="animation-delay:' + (0.5 + (n++) * 0.18) + 's"><span class="ic">' + ic + '</span>' + label + '<span class="v"' + (id ? ' id="' + id + '"' : '') + '>' + val + '</span></div>' }
  var xpNote = []; if (res.firstToday) xpNote.push("今日の最初 +30"); if (loadBonus(r)) xpNote.push("負荷ボーナス +" + loadBonus(r)); if (res.mulWed) xpNote.push("水曜ブースト ×1.5"); if (res.leaderBonus) xpNote.push("リーダー効果 +" + Math.round(res.leaderBonus * 100) + "%");
  row("✨", "XP" + (xpNote.length ? '<span class="small">（' + xpNote.join("・") + '）</span>' : ''), "+0", "cuXP");
  if (res.stones) row('<span>' + stoneSVG(20) + '</span>', "バーンストーン", "+" + res.stones);
  res.eggs.forEach(function (k) { row('<span style="display:inline-block;width:20px;height:22px">' + eggArt(k) + '</span>', { star: "星卵", gold: "金卵", diamond: "ダイヤ卵" }[k] + "ゲット", "×1") });
  if (res.levelUp) row("⬆️", "ランクアップ", "Rank " + res.lvAfter);
  var ups = res.monGains.filter(function (g) { return g.lvUp });
  ups.slice(0, 3).forEach(function (g) { row("🐾", esc(monName(g.id, state.mon.owned[g.id].evo)) + " レベルアップ", "Lv." + g.lv) });
  if (res.monGains.length && !ups.length) row("🐾", res.monGains.length + "体のバディが成長（" + ai.icon + ai.n + "属性）", "+EXP");
  var hp0 = ko ? 100 : 100, hpEnd = ko ? 0 : 65;
  var h = '<div class="sheet" role="dialog" aria-modal="true" aria-label="記録結果"><div class="grab"></div><h3>✓ ' + esc(r.exercise) + ' ' + esc(r.mode === "sets" ? setsSummary(r.sets) : recMinStr(r)) + ' きつさ' + (r.feeling || "—") + '</h3>' +
    '<div class="small" style="margin-bottom:8px">' + fmtJP(r.date) + ' に記録しました</div>' +
    '<div class="stage" id="stage"><span class="name">' + (ko ? (idx + 1) + '日目：' : '追加トレーニング：') + esc(en.n) + '</span><div class="enemy">' + enemyArt(en, { mood: "normal" }) + '</div><div class="fx fx-' + res.attr + '"></div><div class="atk">' + monArtLeader() + '</div><div class="dmg">' + ai.icon + ' -' + (res.gain * 3) + '</div></div>' +
    '<div class="hp" style="margin:8px 0 0;height:10px"><i id="hpbar" style="width:' + hp0 + '%"></i></div><div class="small" style="text-align:center;margin-top:4px" id="kotxt">' + (ko ? '' : '今日はクリア済み。追加の特訓でボーナスEXP') + '</div>' +
    '<div class="rewards">' + rows + '</div>' +
    (res.bossDefeated ? '<div class="banner wed" style="text-align:center">🏆 ' + esc(dgn.boss.n) + ' を撃破！ 今週のミッション達成</div>' : '') +
    '<div class="lines">' + res.lines.map(function (l) { return '<div' + (l.hi ? ' class="hi"' : '') + '>' + esc(l.t) + '</div>' }).join("") + '</div>' +
    '<div class="small" style="margin-bottom:10px">' + esc(res.praise) + '</div>' +
    '<div class="row">' + (eggTotal() ? '<button class="btn gold grow" data-act="resultEggs">🥚 卵を開ける（' + eggTotal() + '）</button>' : '') + '<button class="btn sec2 grow" data-act="closeLayer" id="closeRes">とじる</button></div></div>';
  layer(h);
  sfx("hit");
  setTimeout(function () {
    var st = $("stage"); if (!st) return;
    st.classList.add("hit"); if (ko) st.classList.add("ko");
    var hb = $("hpbar"); if (hb) hb.style.width = hpEnd + "%";
    if (ko) { var kt = $("kotxt"); if (kt) kt.textContent = "撃破！"; sfx("win") }
    countUp($("cuXP"), res.gain, 900, "+");
    if (res.big) confetti(res.bossDefeated || res.levelUp ? 120 : 60, res.levelUp);
  }, 160);
  res.tierUps.forEach(function (t) { queueOverlay(function () { showTrophy(t) }) });
  var rd = rwReadyIds(); if (rd.length) { var names = state.rewards.filter(function (w) { return rd.indexOf(w.id) >= 0 && !w._n }).map(function (w) { return w.name }); }
}
function monArtLeader() { var lm = leaderMon(); return lm ? monArt(lm.id, { evo: state.mon.owned[lm.id].evo, mood: "happy" }) : '<img src="../chara/joy.webp" alt="" width="64" height="64" style="width:100%;height:100%;object-fit:cover;border-radius:50%" decoding="async">' }
function showTrophy(t) {
  var b = t.b, rew = "+💎1" + (t.tier >= 3 ? "　＋ ダイヤ卵 ×1" : "");
  sfx("win"); confetti(t.tier >= 3 ? 90 : 40, t.tier >= 3);
  layer('<div class="trophy tier' + t.tier + '" role="alertdialog" aria-label="バッジ獲得"><div class="t-lab">🏆 TROPHY UNLOCKED　' + TIER_NAME[t.tier] + '</div><div class="t-ic">' + b.icon + '</div><h3 style="margin:6px 0">' + esc(b.name) + ' ' + TIER_NAME[t.tier] + '</h3><div class="small">達成：' + b.th[t.tier - 1] + b.unit + '</div><div style="margin:10px 0;font-weight:800;color:var(--acc-t)">' + rew + '</div><button class="btn block" data-act="closeLayer">OK</button></div>', "center");
}

// ---------- 卵・ガチャ ----------
function playEgg(r) {
  var kind = r.kind, left = state.mon.eggs[kind];
  layer('<div style="text-align:center;color:#fff"><div class="egg-stage wob" id="egst">' + eggArt(kind) + '<div class="flash"></div></div><div id="eglab" style="font-weight:800;margin-top:6px;color:var(--fg)">' + ({ star: "星卵", gold: "金卵", diamond: "ダイヤ卵" }[kind]) + (r.viaStone ? "（バーンストーンガチャ）" : "") + '…</div></div>', "center");
  sfx("egg");
  var slow = reduced() ? 50 : 1100;
  ui._eggT = setTimeout(function () { var s = $("egst"); if (s) { s.classList.remove("wob"); s.classList.add("crack") } }, slow);
  ui._eggT2 = setTimeout(function () {
    var s = $("egst"); if (s) s.classList.add("burst");
    ui._eggT2 = setTimeout(function () { revealMon(r, left) }, reduced() ? 20 : 450);
  }, slow + (reduced() ? 50 : 700));
}
function revealMon(r, left) {
  var m = monById(r.id), o = state.mon.owned[r.id], sub = r.isNew ? "" : "ダブり：EXP +80（Lv." + monLv(o.exp) + "）";
  var h = '<div class="mcard r' + m.r + '" role="dialog" aria-label="モンスター獲得"><div class="stars">' + RAR_STAR[m.r] + '　' + RAR_NAME[m.r] + '</div><div class="pic">' + monArt(m.id, { evo: o.evo, mood: "happy" }) + '</div><div class="nm">' + esc(monName(m.id, o.evo)) + '</div>' +
    '<div class="small">' + ATTR_INFO[m.el].icon + ATTR_INFO[m.el].n + '属性</div><div class="small" style="margin:6px 0">' + esc(m.t) + '</div>' + (r.isNew ? '<span class="nw">NEW！</span>' : '<span class="small">' + sub + '</span>') + '</div>' +
    '<div class="row" style="margin-top:14px;justify-content:center">' + (left > 0 ? '<button class="btn gold" data-act="openEgg" data-v="' + r.kind + '">もう1個（残り' + left + '）</button>' : '') + (r.viaStone && state.mon.stones >= 5 ? '<button class="btn gold" data-act="stoneGacha">もう1回（💎' + state.mon.stones + '）</button>' : '') + '<button class="btn sec2" data-act="closeLayer">とじる</button></div>';
  layer(h, "center"); sfx("win"); confetti(m.r ? 70 : 25, m.r === 2); buzz(60);
  render();
}
function doEgg(kind) { var r = openEgg(kind); if (!r) { snack("その卵はありません"); return } render(); playEgg(r) }
function doStone() { var r = stoneGacha(); if (!r) { snack("バーンストーンが5個たまると回せます"); return } render(); playEgg(r) }

// ---------- BOX・図鑑 ----------
var CARDS = [{ id: "silver", name: "シルバー", rarity: "SR", img: "../chara/card-silver.webp", t: "ランク5に到達", need: function (lv) { return lv >= 5 } }];
function cardOwned(cd) { return cd.need(levelInfo(computeXP(state.records)).lv) }
function cardsSeen() { try { var o = JSON.parse(localStorage.getItem(CARDS_KEY)); return o && o.seen instanceof Array ? o.seen : [] } catch (e) { return [] } }
function cardsMarkSeen(id) { var a = cardsSeen(); if (a.indexOf(id) < 0) a.push(id); try { localStorage.setItem(CARDS_KEY, JSON.stringify({ seen: a })) } catch (e) {} }
function showSRCard(cd, fresh) {
  layer('<div class="cov-img"><img src="' + cd.img + '" alt="' + esc(cd.name) + '"></div><div style="margin-top:12px;text-align:center"><div style="font-size:26px;font-weight:900;letter-spacing:.1em">' + cd.rarity + '</div><div style="font-weight:800;margin:4px 0 12px">' + (fresh ? "カードゲット！ " : "") + esc(cd.name) + '</div><button class="btn sec2" data-act="closeLayer">とじる</button></div>', "center");
  if (fresh) { cardsMarkSeen(cd.id); sfx("win"); confetti(80, true) }
}
function cardsCheck() {
  if ($("layer").firstChild) return;
  var seen = cardsSeen();
  for (var i = 0; i < CARDS.length; i++) if (cardOwned(CARDS[i]) && seen.indexOf(CARDS[i].id) < 0) { showSRCard(CARDS[i], true); return }
}
function viewBox() {
  var h = "", e = state.mon.eggs, own = ownedCount(), lead = state.mon.leader;
  h += '<div class="card"><h2>🥚 卵・ガチャ</h2><div class="egrow">';
  [["star", "星卵"], ["gold", "金卵"], ["diamond", "ダイヤ卵"]].forEach(function (k) {
    h += '<button class="egbtn" data-act="openEgg" data-v="' + k[0] + '"' + (e[k[0]] ? "" : " disabled") + '>' + eggArt(k[0]) + '<span>' + k[1] + ' ×' + e[k[0]] + '</span><span class="small">' + ({ star: "コモン中心", gold: "レア以上確定", diamond: "超レア確定" }[k[0]]) + '</span></button>';
  });
  h += '</div><button class="btn gold block" style="margin-top:10px" data-act="stoneGacha"' + (state.mon.stones >= 5 ? "" : " disabled") + '>' + stoneSVG(18) + ' バーンストーン 5個でレアガチャ（いま ' + state.mon.stones + '個）</button>' +
    '<div class="small" style="margin-top:8px">卵：その日の最初の記録で星卵、週のボス撃破で金卵、バッジがゴールド以上でダイヤ卵。石：記録日+1、ボス+3、バッジのランクアップ+1。水曜は金卵が出やすい。</div></div>';

  h += '<div class="card"><h2>モンスターBOX・図鑑（' + own + ' / ' + MONSTERS.length + '）</h2><div class="row" style="margin-bottom:10px"><button class="chip sm" data-act="filter" data-v="all" aria-pressed="' + (ui.boxFilter === "all") + '">すべて</button>' +
    ATTRS.map(function (a) { return '<button class="chip sm" data-act="filter" data-v="' + a + '" aria-pressed="' + (ui.boxFilter === a) + '" aria-label="' + ATTR_INFO[a].n + '属性">' + ATTR_INFO[a].icon + '</button>' }).join("") + '</div><div class="bgrid">';
  if (ui.boxFilter === "all") {
    var lv = levelInfo(computeXP(state.records)).lv;
    h += '<button class="mt' + (lead === "trainer" ? " leader" : "") + '" data-act="trainerDetail" style="padding:0"><img src="../chara/home.webp" alt="トレーナー" style="width:100%;height:100%;object-fit:cover" loading="lazy"><span class="lv" style="bottom:2px;top:auto">トレーナー</span></button>';
    CARDS.forEach(function (cd) {
      var got = cardOwned(cd);
      h += got ? '<button class="mt sr" data-act="srCard"><img src="' + cd.img + '" alt="' + esc(cd.name) + '" loading="lazy"><span class="rr">' + cd.rarity + '</span></button>'
        : '<div class="mt lock sr" role="img" aria-label="未所持 ランク5で入手"><span style="margin:auto;font-size:22px">？</span><span class="small" style="position:absolute;bottom:4px">Rank5</span></div>';
    });
  }
  MONSTERS.forEach(function (m) {
    if (ui.boxFilter !== "all" && m.el !== ui.boxFilter) return;
    var o = state.mon.owned[m.id];
    if (o) h += '<button class="mt r' + m.r + (lead === m.id ? " leader" : "") + '" data-act="monDetail" data-v="' + m.id + '"><span class="lv">Lv.' + monLv(o.exp) + (o.evo ? "★" : "") + '</span><div class="pic">' + monArt(m.id, { evo: o.evo }) + '</div><span>' + esc(monName(m.id, o.evo)) + '</span><span class="el">' + ATTR_INFO[m.el].icon + '</span></button>';
    else h += '<div class="mt lock r' + m.r + '" role="img" aria-label="未所持 ' + RAR_NAME[m.r] + '"><div class="pic">' + monArt(m.id, {}) + '</div><span>？？？</span><span class="el">' + ATTR_INFO[m.el].icon + '</span></div>';
  });
  h += '</div></div>';

  // 5属性の説明
  h += '<div class="card"><h2>5属性と種目</h2>' + ATTRS.map(function (a) { return '<div class="pb"><b>' + ATTR_INFO[a].icon + ' ' + ATTR_INFO[a].n + '</b><span>' + ATTR_INFO[a].parts + '</span></div>' }).join("") + '<div class="small" style="margin-top:6px">記録した種目の属性と同じバディに経験値が入ります（リーダーは他属性でも少し成長）。</div></div>';

  // バッジ
  var c = ctx();
  h += '<div class="card"><h2>実績バッジ（ブロンズ→シルバー→ゴールド→プラチナ）</h2><div class="tiers">';
  BADGES.forEach(function (b) {
    var v = b.v(c), t = tierOf(b, c), nxt = b.th[Math.min(t, 3)], prev = t ? b.th[t - 1] : 0, pct = t >= 4 ? 100 : Math.round(Math.max(0, (v - prev)) / (nxt - prev) * 100);
    h += '<div class="bd t' + t + '"><span class="tn">' + (t ? TIER_NAME[t] : "未獲得") + '</span><em>' + b.icon + '</em><b>' + esc(b.name) + '</b><div class="tr"><i style="width:' + pct + '%"></i></div><span class="small">' + v + b.unit + (t < 4 ? ' / 次 ' + nxt + b.unit : ' 達成！') + '</span></div>';
  });
  h += '</div></div>';

  // ごほうび
  h += '<div class="card"><h2>🎁 ごほうび（自分で決める）</h2>';
  if (!state.rewards.length) h += '<div class="small">まだありません。例：10日やったらサウナ。</div>';
  var cx = c;
  state.rewards.forEach(function (w) {
    var t = rwType(w.type), val = rwValue(w.type, cx), ok = val >= w.target;
    h += '<div class="item"><div><b>' + (ok && !w.claimed ? "🎁 " : "") + esc(w.name) + '</b><div class="small">' + t.label + ' ' + w.target + t.unit + 'になったら（いま ' + Math.min(val, 999) + t.unit + '）' + (w.claimed ? ' ✅' : '') + '</div></div><div class="row">' + (!w.claimed && ok ? '<button class="ghost" data-act="rwClaim" data-v="' + w.id + '">もらった！</button>' : '') + '<button class="ghost del" data-act="rwDel" data-v="' + w.id + '">削除</button></div></div>';
  });
  h += '<input type="text" data-in="rwName" id="rwName" placeholder="ごほうび（例：サウナに行く）" maxlength="30" aria-label="ごほうびの名前"><select id="rwType" aria-label="条件">' + RW_TYPES.map(function (t) { return '<option value="' + t.v + '">' + t.label + '</option>' }).join("") + '</select><input type="number" id="rwNum" inputmode="numeric" min="1" max="999" placeholder="数" aria-label="目標の数"><button class="btn sec2 block" style="margin-top:8px" data-act="rwAdd">ごほうびを追加</button></div>';
  return h;
}
function monDetail(id) {
  var m = monById(id), o = state.mon.owned[id]; if (!m || !o) return;
  var p = monProgress(o), ce = canEvolve(id), isL = state.mon.leader === id;
  var h = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(m.n) + '"><div class="grab"></div><div class="row" style="align-items:center;flex-wrap:nowrap"><div style="width:130px;height:130px;flex:none">' + monArt(id, { evo: o.evo, mood: "happy" }) + '</div><div><div class="small">' + RAR_STAR[m.r] + ' ' + RAR_NAME[m.r] + '</div><h3>' + esc(monName(id, o.evo)) + '</h3><span class="badge2">' + ATTR_INFO[m.el].icon + ATTR_INFO[m.el].n + '属性</span>' + (o.evo ? ' <span class="badge2">進化済み</span>' : '') + '</div></div>' +
    '<p class="small" style="margin:10px 0">' + esc(m.t) + '</p><div class="small">Lv.' + p.lv + (p.max ? "（MAX）" : "　次まであと " + (p.need - p.cur) + " EXP") + '</div><div class="gauge"><i style="width:' + (p.max ? 100 : Math.round(p.cur / p.need * 100)) + '%"></i></div>' +
    '<div class="small" style="margin:8px 0">リーダー効果：' + esc(leaderLabel(m, o.evo)) + '</div>' +
    (o.evo ? '' : '<div class="small" style="margin:8px 0">' + (ce.ok ? "進化の条件をそろえました！" : esc(ce.why)) + '</div>') +
    '<div class="row"><button class="btn grow' + (isL ? " sec2" : "") + '" data-act="setLeader" data-v="' + id + '"' + (isL ? " disabled" : "") + '>' + (isL ? "👑 リーダー中" : "👑 リーダーにする") + '</button>' + (o.evo ? '' : '<button class="btn gold grow" data-act="evolve" data-v="' + id + '"' + (ce.ok ? "" : " disabled") + '>✨ 進化させる</button>') + '</div><button class="btn sec2 block" style="margin-top:8px" data-act="closeLayer">とじる</button></div>';
  layer(h);
}
function trainerDetail() {
  var c = ctx(), isL = state.mon.leader === "trainer";
  layer('<div class="sheet" role="dialog" aria-modal="true" aria-label="トレーナー"><div class="grab"></div><div class="row" style="flex-wrap:nowrap;align-items:center"><img src="' + trainerSrc(c) + '" alt="" width="110" height="110" style="width:110px;height:110px;border-radius:20px;object-fit:cover;flex:none"><div><h3>トレーナー</h3><div class="small">いつもそばで応援してくれる相棒。ランクに合わせてオーラが変わります。</div></div></div>' +
    '<div class="row" style="margin-top:12px"><button class="btn grow' + (isL ? " sec2" : "") + '" data-act="setLeader" data-v="trainer"' + (isL ? " disabled" : "") + '>' + (isL ? "👑 リーダー中" : "👑 リーダーにする") + '</button></div><button class="btn sec2 block" style="margin-top:8px" data-act="closeLayer">とじる</button></div>');
}
function evoShow(id) {
  var m = monById(id), o = state.mon.owned[id];
  layer('<div class="mcard evo r' + m.r + '"><div class="stars">✨ 進化！ ✨</div><div class="pic">' + monArt(id, { evo: 1, mood: "happy" }) + '</div><div class="nm">' + esc(monName(id, 1)) + '</div><div class="small" style="margin-top:6px">リーダーにするとXPボーナス +5%</div></div><div class="row" style="margin-top:14px;justify-content:center"><button class="btn sec2" data-act="closeLayer">とじる</button></div>', "center");
  sfx("win"); confetti(100, true); buzz(80);
}

// ---------- プレゼントBOX（届く → 開く → 受け取る） ----------
// パズドラのメールBOXの「型」：開いた窓がすべって消える → 一瞬の間 → 一覧が上から時間差ですべり込む。
function mailOwner(from) { var o = state.mon.owned[from]; return from !== "trainer" && monById(from) && o ? o : null }
function mailAvatar(from) { var o = mailOwner(from); return o ? monArt(from, { evo: o.evo, mood: "happy" }) : '<img src="../chara/home.webp" alt="" width="44" height="44" decoding="async">' }
function mailFrom(from) { var o = mailOwner(from); return o ? monName(from, o.evo) : "トレーナー" }
function giftIcon(g, sz) {
  if (!g) return '<span class="gi" style="font-size:' + Math.round(sz * .8) + 'px">💌</span>';
  if (g.egg) return '<span class="gi" style="width:' + sz + 'px;height:' + Math.round(sz * 1.1) + 'px">' + eggArt(g.egg) + '</span>';
  return '<span class="gi">' + stoneSVG(sz) + '</span>';
}
function swapLayer(html, cls) {
  var p = document.querySelector("#layer .panel");
  if (!p || reduced()) { layer(html, cls); return }
  p.classList.add("out"); clearTimeout(ui._swT);
  ui._swT = setTimeout(function () { layer(html, cls) }, 150);
}
function openMail(fresh) {
  var a = state.mon.mail, n = mailCount(), rows = "";
  a.forEach(function (x, i) {
    rows += '<button class="mail' + (x.got ? " got" : " new") + '" style="--i:' + Math.min(i, 10) + '" data-act="mailOpen" data-v="' + esc(x.id) + '"><span class="av">' + mailAvatar(x.from) + '</span><span class="tx"><b>' + esc(x.title) + '</b><small>' + esc(mailFrom(x.from)) + 'より・' + md(x.at) + '</small></span><span class="gf">' + giftIcon(x.gift, 26) + '<em>' + (x.got ? (x.gift ? "受取済" : "既読") : (x.gift ? "未受取" : "未読")) + '</em></span></button>';
  });
  if (!rows) rows = '<div class="small" style="text-align:center;padding:30px 0">まだ何も届いていません。<br>やった日の節目や、毎週のふりかえりが届きます。</div>';
  var canAll = a.some(function (x) { return !x.got && x.gift });
  var h = '<div class="panel ' + (fresh ? "anim" : "back") + '" role="dialog" aria-modal="true" aria-label="プレゼントBOX"><div class="ph"><span>📮 プレゼントBOX</span><span class="pn">未受取 ' + n + '</span></div><div class="pl">' + rows + '</div>' +
    '<div class="pf"><button class="btn gold grow" data-act="mailAll"' + (canAll ? "" : " disabled") + '>一括受取</button><button class="btn sec2 grow" data-act="closeLayer">とじる</button></div></div>';
  if (fresh) { layer(h, "center"); sfx("tap") } else swapLayer(h, "center still");
}
function mailRead(id) {
  var x = mailById(id); if (!x) return;
  if (!x.gift && !x.got) { x.got = true; save(); renderHeader() }
  var h = '<div class="panel letter" role="dialog" aria-modal="true" aria-label="' + esc(x.title) + '"><div class="ph"><span>' + esc(mailFrom(x.from)) + 'より</span><span class="pn">' + md(x.at) + '</span></div>' +
    '<div class="lb"><div class="lav">' + mailAvatar(x.from) + '</div><h3>' + esc(x.title) + '</h3><p>' + esc(x.body) + '</p>' +
    (x.gift ? '<div class="giftbox' + (x.got ? " done" : "") + '">' + giftIcon(x.gift, 38) + '<div><b>' + giftLabel(x.gift) + '</b><span>' + (x.got ? "受け取り済み" : "が届いています") + '</span></div></div>' : '') + '</div>' +
    '<div class="pf">' + (x.gift && !x.got ? '<button class="btn gold grow" data-act="mailGet" data-v="' + esc(x.id) + '">🎁 受け取る</button>' : '') + '<button class="btn sec2 grow" data-act="mailBack">もどる</button></div></div>';
  swapLayer(h, "center still"); sfx("tap");
}
function showGet(list) {
  var eggs = list.some(function (x) { return x.gift && x.gift.egg }), main = list[0].gift;
  var rows = list.map(function (x, i) { return '<div class="gt" style="--i:' + Math.min(i, 8) + '">' + giftIcon(x.gift, 26) + '<b>' + giftLabel(x.gift) + '</b></div>' }).join("");
  layer('<div class="getfx" role="alertdialog" aria-label="プレゼントを受け取りました"><div class="rays" aria-hidden="true"></div><div class="big">' + giftIcon(main, 92) + '</div><div class="getlab">GET!</div><div class="gts">' + rows + '</div>' +
    '<div class="row" style="justify-content:center;margin-top:16px;position:relative">' + (eggs ? '<button class="btn gold" data-act="getToBox">🥚 BOXで開ける</button>' : '') + '<button class="btn sec2" data-act="mailBack">OK</button></div></div>', "center still");
  sfx("egg"); buzz([30, 40, 60]); confetti(list.length > 1 ? 90 : 50, true);
}

// ---------- 分析 ----------
function svgBodies(bh) {
  function p(part, shape, attrs) { return '<' + shape + ' class="bp l' + bh.lv[part] + '" ' + attrs + '><title>' + PART_LABEL[part] + '</title></' + shape + '>' }
  function fig(back) {
    var s = '<circle class="bp" cx="90" cy="24" r="15"/><rect class="bp" x="84" y="38" width="12" height="10" rx="3"/>';
    s += p("shoulders", "ellipse", 'cx="60" cy="62" rx="15" ry="11"') + p("shoulders", "ellipse", 'cx="120" cy="62" rx="15" ry="11"');
    s += back ? p("back", "rect", 'x="68" y="52" width="44" height="64" rx="14"') : p("chest", "rect", 'x="68" y="52" width="44" height="34" rx="12"') + p("core", "rect", 'x="72" y="88" width="36" height="52" rx="12"');
    s += p("arms", "ellipse", 'cx="43" cy="104" rx="9" ry="28"') + p("arms", "ellipse", 'cx="137" cy="104" rx="9" ry="28"');
    if (back) s += p("glutes", "ellipse", 'cx="78" cy="136" rx="17" ry="15"') + p("glutes", "ellipse", 'cx="102" cy="136" rx="17" ry="15"');
    s += p("legs", "ellipse", 'cx="77" cy="196" rx="16" ry="44"') + p("legs", "ellipse", 'cx="103" cy="196" rx="16" ry="44"');
    return s;
  }
  return '<svg viewBox="0 0 180 250" role="img" aria-label="前から見た部位ヒートマップ"><g>' + fig(false) + '</g><text class="bp-lab" x="90" y="246">前</text></svg><svg viewBox="0 0 180 250" role="img" aria-label="後ろから見た部位ヒートマップ"><g>' + fig(true) + '</g><text class="bp-lab" x="90" y="246">後ろ</text></svg>';
}
function viewStats() {
  var h = "", t = today(), bh = bodyHeat(state.records, t, 7), wt = weeklyTotals(state.records, t, 8);
  // 部位ヒートマップ
  h += '<div class="card"><h2>直近7日の鍛えた部位</h2><div class="bodymap">' + svgBodies(bh) + '</div><div class="legend">';
  var ord = PARTS.slice().sort(function (a, b) { return bh.raw[b] - bh.raw[a] });
  ord.forEach(function (pn) { h += ''; });
  h += ord.map(function (pn) { return '<span><i class="l' + bh.lv[pn] + '"></i>' + PART_LABEL[pn] + '</span>' }).join("") + '</div>' + (bh.max ? '' : '<div class="small" style="margin-top:6px">記録するとここが色づきます。</div>') + '</div>';

  // 8週グラフ
  var key = ui.metric === "min" ? "minutes" : ui.metric === "days" ? "days" : "volume", unit = ui.metric === "min" ? "分" : ui.metric === "days" ? "日" : "kg";
  var max = 1; wt.forEach(function (w) { if (w[key] > max) max = w[key] });
  var svg = '<svg class="ch" viewBox="0 0 320 140" role="img" aria-label="直近8週の' + ({ min: "合計分", days: "実施日数", vol: "総ボリューム" }[ui.metric]) + '：' + wt.map(function (w) { return md(w.ws) + "の週 " + w[key] + unit }).join("、") + '">';
  wt.forEach(function (w, i) {
    var x = i * 40 + 6, hh = Math.round(w[key] / max * 72), y = 104 - hh, cur = i === wt.length - 1;
    svg += '<rect style="--k:' + i + '" class="' + (w[key] ? (cur ? "cur" : "b") : "z") + '" x="' + x + '" y="' + (w[key] ? y : 102) + '" width="28" height="' + (w[key] ? hh : 2) + '" rx="4"/><text class="v" x="' + (x + 14) + '" y="' + ((w[key] ? y : 102) - 4) + '">' + (key === "volume" && w[key] >= 1000 ? Math.round(w[key] / 100) / 10 + "k" : w[key]) + '</text><text x="' + (x + 14) + '" y="118">' + md(w.ws) + '</text><text x="' + (x + 14) + '" y="132">' + (key === "days" ? w.minutes + "分" : w.days + "日") + '</text>';
  });
  svg += '</svg>';
  h += '<div class="card"><h2>8週間の推移</h2><div class="row">' + [["min", "合計分"], ["days", "実施日数"], ["vol", "総ボリューム"]].map(function (o) { return '<button class="chip sm" data-act="metric" data-v="' + o[0] + '" aria-pressed="' + (ui.metric === o[0]) + '">' + o[1] + '</button>' }).join("") + '</div>' + svg +
    '<div class="small">週は月〜日。黄色＝今週。' + (key === "volume" ? "ボリューム＝重量×回数の合計（セット記録のみ）" : "") + '</div>' + weekCompare(wt) + '</div>';

  // 自己ベスト・きつさ
  var pbs = personalBests(state.records), names = ["3週前", "2週前", "先週", "今週"];
  h += '<div class="card"><h2>種目ごとの自己ベスト（1回の最長）</h2>' + (pbs.length ? pbs.map(function (p) { return '<div class="pb"><b>' + esc(p.exercise) + '</b><span>最長 ' + p.minutes + '分（' + md(p.date) + '）</span></div>' }).join("") : '<div class="small">分数つきの記録がたまると、ここに自己ベストが出ます。</div>') +
    '<h2 style="margin-top:14px">きつさの週平均</h2><div class="small">' + wt.slice(4).map(function (w, i) { return names[i] + " " + (w.feel === null ? "—" : w.feel.toFixed(1)) }).join(" → ") + '</div>' + (highEffortWeeks(wt) ? '<div class="small" style="margin-top:4px">きつさが高めの週が続いています。軽めの日もOKです 🍃</div>' : '') + '</div>';

  // カレンダー（月境界つき）
  h += '<div class="card"><h2>カレンダー（直近12週）</h2><div class="cal" aria-hidden="true">' + ["月", "火", "水", "木", "金", "土", "日"].map(function (x) { return '<div>' + x + '</div>' }).join("") + '<div>週</div></div><div class="cal">' + calHTML() + '</div><div class="small" style="margin-top:8px">緑の枠＝月の1日 / 点線＝おやすみチケットで継続 / 右端＝週の実施日数</div></div>';

  // 記録一覧
  var rs = state.records.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1) }), shown = ui.listAll ? rs : rs.slice(0, 20);
  h += '<div class="card"><h2>記録一覧（' + rs.length + '件）</h2>' + (rs.length ? "" : '<div class="small">まだ記録がありません</div>');
  shown.forEach(function (r) {
    var d = parse(r.date), ai = ATTR_INFO[attrOfRec(r)];
    h += '<div class="item"><div><b>' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + JP[d.getDay()] + '）' + esc(r.exercise) + '</b><span class="badge2">' + ai.icon + '</span><div class="small">' + (r.mode === "sets" ? esc(setsSummary(r.sets)) : (r.minutes ? r.minutes + "分" : "時間 不明")) + ' ・ きつさ ' + (r.feeling || "不明") + '</div></div><div class="row"><button class="ghost" data-act="editRec" data-v="' + esc(r.id) + '">編集</button><button class="ghost del" data-act="delRec" data-v="' + esc(r.id) + '">削除</button></div></div>';
  });
  if (rs.length > 20) h += '<button class="chip sm" style="width:100%;margin-top:8px" data-act="listAll">' + (ui.listAll ? "たたむ" : "すべて見る") + '</button>';
  h += '</div>';

  // 設定・バックアップ
  h += '<div class="card"><h2>設定</h2><div class="row"><button class="chip" data-act="sound" aria-pressed="' + state.settings.sound + '">🔊 効果音 ' + (state.settings.sound ? "ON" : "OFF") + '</button></div><div class="sec" style="margin-top:12px">テーマ</div><div class="row">' + [["auto", "自動"], ["dark", "ダーク"], ["light", "ライト"]].map(function (o) { return '<button class="chip sm" data-act="theme" data-v="' + o[0] + '" aria-pressed="' + (state.settings.theme === o[0]) + '">' + o[1] + '</button>' }).join("") + '</div></div>';
  h += '<div class="card"><h2>バックアップ</h2><div class="row"><button class="btn sec2 grow" data-act="export">書き出し(JSON)</button><button class="btn sec2 grow" data-act="import">読み込み</button></div><input type="file" id="file" accept="application/json,.json" hidden><div class="small" style="margin-top:8px">データはこの端末のブラウザ内だけに保存されます。バックアップには記録・バディ・卵・ごほうび・設定が入ります。古い形式のバックアップも読み込めます。</div></div>';
  return h;
}
function weekCompare(wt) {
  var tw = wt[7], lw = wt[6], diff = tw.minutes - lw.minutes, t;
  if (!state.records.length) t = "記録するとここに今週の分数が出ます。";
  else if (tw.minutes === 0 && tw.days === 0) t = "今週はこれから。先週は " + lw.minutes + "分（" + lw.days + "日）。1分だけでもOK。";
  else if (lw.minutes === 0 && lw.days === 0) t = "今週 " + tw.minutes + "分（" + tw.days + "日）。先週は記録なし。";
  else if (diff > 0) t = "今週 " + tw.minutes + "分（" + tw.days + "日）。先週より +" + diff + "分";
  else if (diff === 0) t = "今週 " + tw.minutes + "分（" + tw.days + "日）。先週と同じ分数";
  else t = "今週 " + tw.minutes + "分（" + tw.days + "日）。先週は先週、今週は今週。自分のペースでOK 🌱";
  return '<div style="margin-top:6px;font-weight:700">' + esc(t) + '</div>';
}
function calHTML() {
  var c = ctx(), ds = daysSet(state.records), t = today(), cw = weekStart(t), ws = addDays(cw, -77), min = weekStart(START);
  if (ws < min) ws = min;
  var out = "", lastMonth = "";
  while (ws <= cw) {
    // この週に「月の1日」が含まれる、または最初の行なら月ラベルを出す
    var label = "";
    for (var i = 0; i < 7; i++) { var dd = parse(addDays(ws, i)); if (dd.getDate() === 1) label = dd.getFullYear() + "年" + (dd.getMonth() + 1) + "月" }
    if (!out) { var d0 = parse(ws < START ? START : ws); var lm = d0.getFullYear() + "年" + (d0.getMonth() + 1) + "月"; out += '<div class="mh">' + lm + '</div>'; lastMonth = lm }
    else if (label && label !== lastMonth) { out += '<div class="mh">' + label + '</div>'; lastMonth = label }
    for (var j = 0; j < 7; j++) {
      var d = addDays(ws, j), n = ds[d] || 0, dt = parse(d), cls = "cell";
      if (d < START || d > t) cls += " none";
      else {
        if (n) cls += n >= 3 ? " l3" : n === 2 ? " l2" : " l1";
        if (c.st.restDays[d]) cls += " rest"; if (d === t) cls += " today"; if (dt.getDate() === 1) cls += " first";
      }
      out += '<div class="' + cls + '"' + (d >= START && d <= t ? ' title="' + fmtJP(d) + '"' : '') + '>' + ((d < START || d > t) ? "" : (dt.getDate() === 1 ? (dt.getMonth() + 1) + "/1" : dt.getDate())) + '</div>';
    }
    out += '<div>' + weekDays(state.records, ws) + '日</div>';
    ws = addDays(ws, 7);
  }
  return out;
}

// ---------- アクション ----------
function dl() {
  var blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "fitness-backup-" + today() + ".json";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href) }, 1000);
}
function applyTheme() { var t = state.settings.theme; if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t) }
var ACT = {
  tab: function (el) { sfx("tap"); go(el.dataset.v) },
  quickLog: function () { quickLog() },
  mode: function (el) { ui.rec.mode = el.dataset.v; ui.rec.err = {}; state.settings.mode = ui.rec.mode; save(); renderView() },
  pickEx: function (el) { var r = ui.rec; r.ex = el.dataset.v; delete r.err.ex; sfx("tap"); renderView(); if (r.ex === "その他") { var i = document.querySelector('[data-in=exFree]'); if (i) i.focus() } },
  pickMin: function (el) { var r = ui.rec, m = +el.dataset.v; r.min = (r.min === m && !r.minFree) ? null : m; r.minFree = false; delete r.err.min; sfx("tap"); renderView() },
  pickMinFree: function () { ui.rec.minFree = true; ui.rec.min = null; delete ui.rec.err.min; renderView(); var i = document.querySelector('[data-in=minVal]'); if (i) i.focus() },
  pickFeel: function (el) { var r = ui.rec, n = +el.dataset.v; r.feel = r.feel === n ? null : n; delete r.err.feel; sfx("tap"); renderView() },
  setDate: function (el) { ui.rec.date = addDays(today(), +el.dataset.v); renderView() },
  copyPrev: function () {
    var r = ui.rec, p = lastOf(recEx(), r.editId); if (!p) return;
    if (r.mode === "sets" && p.mode === "sets") { r.sets = p.sets.map(function (s) { return { kg: s.kg || "", reps: s.reps || "", done: false } }); delete r.err.sets }
    else if (r.mode === "quick" && p.minutes) { if (MINS.indexOf(p.minutes) >= 0) { r.min = p.minutes; r.minFree = false } else { r.minFree = true; r.minVal = String(p.minutes); r.min = null } delete r.err.min }
    if (p.feeling) { r.feel = p.feeling; delete r.err.feel }
    snack("前回の内容をコピーしました"); renderView();
  },
  addSet: function () { var s = ui.rec.sets, l = s[s.length - 1] || {}; s.push({ kg: l.kg || "", reps: l.reps || "", done: false }); renderView() },
  rmSet: function (el) { if (ui.rec.sets.length > 1) { ui.rec.sets.splice(+el.dataset.i, 1); renderView() } },
  doneSet: function (el) {
    var s = ui.rec.sets[+el.dataset.i]; if (!s) return;
    if (!(+s.reps > 0)) { snack("回数を入れてから完了にしてね"); return }
    s.done = !s.done; delete ui.rec.err.sets;
    if (s.done) { sfx("ok"); buzz(25); tmStart(ui.timer.preset) }
    renderView();
  },
  tmPreset: function (el) { var s = +el.dataset.v; ui.timer.preset = s; state.settings.timerSec = s; save(); if (!ui.timer.run) { ui.timer.total = s; ui.timer.left = s } renderView() },
  tmToggle: function () { var tm = ui.timer; if (tm.run) { tmStop(); renderView() } else { tmStart(tm.left > 0 && tm.left < tm.total ? tm.left : tm.preset); renderView() } },
  tmReset: function () { var tm = ui.timer; tmStop(); tm.total = tm.preset; tm.left = tm.preset; renderView() },
  save: function () { saveRec() },
  cancelEdit: function () { ui.rec = newRec(); renderView() },
  editRec: function (el) {
    var r = state.records.filter(function (x) { return x.id === el.dataset.v })[0]; if (!r) return;
    var n = newRec(); n.editId = r.id; n.date = r.date; n.feel = r.feeling;
    if (EXERCISES.indexOf(r.exercise) >= 0) n.ex = r.exercise; else { n.ex = "その他"; n.exFree = r.exercise }
    if (r.mode === "sets" && r.sets) { n.mode = "sets"; n.sets = r.sets.map(function (s) { return { kg: s.kg || "", reps: s.reps || "", done: false } }) }
    else { n.mode = "quick"; if (r.minutes) { if (MINS.indexOf(r.minutes) >= 0) n.min = r.minutes; else { n.minFree = true; n.minVal = String(r.minutes) } } }
    ui.rec = n; go("record");
  },
  delRec: function (el) { if (confirm("この記録を削除しますか？")) { deleteRecord(el.dataset.v); if (ui.rec.editId === el.dataset.v) ui.rec = newRec(); render(); snack("削除しました") } },
  listAll: function () { ui.listAll = !ui.listAll; renderView() },
  closeLayer: function () { closeLayer() },
  resultEggs: function () { var k = state.mon.eggs.diamond ? "diamond" : state.mon.eggs.gold ? "gold" : "star"; doEgg(k) },
  openEgg: function (el) { doEgg(el.dataset.v) },
  stoneGacha: function () { doStone() },
  filter: function (el) { ui.boxFilter = el.dataset.v; renderView() },
  monDetail: function (el) { monDetail(el.dataset.v) },
  trainerDetail: function () { trainerDetail() },
  srCard: function () { showSRCard(CARDS[0], false) },
  setLeader: function (el) { if (setLeader(el.dataset.v)) { snack("👑 リーダーを変更しました"); render(); closeLayer() } },
  mail: function () { openMail(true) },
  mailOpen: function (el) { mailRead(el.dataset.v) },
  mailBack: function () { openMail(false) },
  mailGet: function (el) { var x = mailReceive(el.dataset.v); if (!x) return; render(); showGet([x]) },
  mailAll: function () { var a = mailReceiveAll(); if (!a.length) { snack("受け取れるプレゼントはありません"); return } render(); showGet(a) },
  getToBox: function () { closeLayer(); go("box") },
  evolve: function (el) { var id = el.dataset.v; if (evolve(id)) { render(); evoShow(id) } },
  metric: function (el) { ui.metric = el.dataset.v; renderView() },
  sound: function () { state.settings.sound = !state.settings.sound; save(); renderView(); sfx("ok") },
  theme: function (el) { state.settings.theme = el.dataset.v; save(); applyTheme(); renderView() },
  "export": function () { dl(); snack("バックアップを書き出しました") },
  "import": function () { var f = $("file"); if (f) f.click() },
  rwAdd: function () {
    var name = ($("rwName").value || "").trim(), n = parseInt($("rwNum").value, 10), type = $("rwType").value;
    if (!name) { snack("ごほうびの名前を入れてね"); return } if (!(n > 0)) { snack("数を入れてね"); return }
    state.rewards.push({ id: "w" + Date.now() + Math.floor(Math.random() * 1000), name: name.slice(0, 30), type: type, target: n, claimed: false });
    save(); renderView(); snack("ごほうびを追加しました");
  },
  rwClaim: function (el) { var w = state.rewards.filter(function (x) { return x.id === el.dataset.v })[0]; if (w) { w.claimed = true; save(); renderView(); confetti(60, true); snack("🎁 もらおう：" + w.name) } },
  rwDel: function (el) { if (confirm("このごほうびを削除しますか？")) { state.rewards = state.rewards.filter(function (x) { return x.id !== el.dataset.v }); save(); renderView() } }
};
function onInput(el) {
  var k = el.dataset["in"], r = ui.rec;
  if (k === "exFree") { r.exFree = el.value; delete r.err.ex }
  else if (k === "minVal") { r.minVal = el.value; delete r.err.min }
  else if (k === "kg") r.sets[+el.dataset.i].kg = el.value;
  else if (k === "reps") { r.sets[+el.dataset.i].reps = el.value; delete r.err.sets }
  else if (k === "date") { if (el.value) { r.date = el.value; renderView() } }
  var b = $("saveBtn"); if (b && k !== "date") { var m = Object.keys(validateRec().err).length; b.textContent = m ? "あと" + m + "つ選んでね" : (r.editId ? "更新する" : "記録する 🔥"); b.classList.toggle("pending", !!m) }
}

// ---------- init ----------
function boot() {
  initState(); applyTheme(); ui.rec = newRec(); ui.timer.preset = state.settings.timerSec; ui.timer.total = ui.timer.left = ui.timer.preset;
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    var f = ACT[el.dataset.act], a = el.dataset.act, v = el.dataset.v, i = el.dataset.i;
    if (f) { f(el, e); popTapped(el, a, v, i) }
  });
  document.addEventListener("input", function (e) { var el = e.target.closest("[data-in]"); if (el) onInput(el) });
  document.addEventListener("change", function (e) {
    if (e.target.id === "file") {
      var f = e.target.files[0]; if (!f) return;
      var fr = new FileReader(); fr.onload = function () {
        var r = importData(fr.result); if (!r.ok) { snack(r.msg); return }
        if (!confirm(r.n + "件の記録で現在のデータを置き換えます。よろしいですか？")) return;
        applyImport(r.d); ui.rec = newRec(); applyTheme(); render(); snack(r.n + "件を読み込みました");
      }; fr.readAsText(f); e.target.value = "";
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("layer").firstChild) closeLayer() });

  $("layer").addEventListener("click", function (e) { if (e.target.id === "scrim" && !e.target.querySelector(".stage")) closeLayer() });
  var hint = showWelcomeHint(state.records, today());
  if (firstOpenToday() || hint) chara.mode = "welcome";
  var arrived = mailSync(today());
  render(); enterAnim("r");
  if (arrived.length) setTimeout(function () { snack("📮 プレゼントが " + arrived.length + "件 届いています") }, 1300);
  if (chara.mode === "welcome") setTimeout(function () { if (chara.mode === "welcome") { chara.mode = "idle"; renderHeader(); if (ui.tab === "home") renderView() } }, 5000);
  setTimeout(cardsCheck, state.records.length ? 900 : 0);
}
