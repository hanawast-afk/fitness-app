"use strict";
// ===== BURN UP! UI v2：ヘッダー（Rank）＋ボトムタブ4つ（ホーム／成長／コレクション／設定） =====
// 設計は design.md の7章。前の版の画面は v1/ に残している。

function $(id) { return document.getElementById(id) }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] }) }
function reduced() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) }
function buzz(n) { try { if (navigator.vibrate) navigator.vibrate(n || 30) } catch (e) {} }

var ui = { tab: "home", rec: null, boxFilter: "all", metric: "min", listAll: false, rwOpen: false, queue: [], timer: { preset: 60, total: 60, left: 60, run: false, endAt: 0, iv: null } };
var chara = { mode: "idle", say: "", t: null };

// ---------- 効果音（任意ON/OFF。Web Audio。外部ファイルなし） ----------
var _ac = null;
// iPhoneでは、タップの処理の中で音を起こさないと鳴らない。動画から戻ったあとの中断からも復帰させる。
function wakeAudio() {
  if (!state.settings.sound) return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    if (_ac.state === "interrupted" || _ac.state === "closed") _ac = new (window.AudioContext || window.webkitAudioContext)(); // 通話や動画で止められたままのとき
    if (_ac.state !== "running") { var p = _ac.resume(); if (p && p.catch) p.catch(function () {}) }
  } catch (e) {}
}
function tone(seq) {
  if (!state.settings.sound) return;
  wakeAudio();
  try {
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
    forgetResult(r.editId);
    updateRecord(r.editId, input); ui.rec = newRec(); render(); snack("✓ 記録を更新しました"); sfx("ok"); return;
  }
  var res = recordWorkout(input);
  ui.rec = newRec(); afterRecord(res);
}

function layer(html, cls) {
  if (ui._closing) { clearTimeout(ui._closeT); ui._closing = false }
  var L = $("layer"); L.innerHTML = '<div class="scrim ' + (cls || "") + '" id="scrim">' + html + '</div>'; return L.firstChild;
}
// 閉じるときも、すっと下がって消える（いきなり消さない）
function closeLayer() {
  var L = $("layer"), s = L.firstChild;
  if (s && s.classList.contains("res-l")) { s.click(); return }
  if (s && s.classList.contains("ama-l")) { s.querySelector(".amaExit").click(); return } // 再生中はスキップ、終わっていれば閉じる
  clearTimeout(ui._eggT); clearTimeout(ui._eggT2);
  if (ui._closing) return;
  if (!s || reduced()) { L.innerHTML = ""; nextOverlay(); return }
  ui._closing = true; s.classList.add("closing");
  ui._closeT = setTimeout(function () { ui._closing = false; L.innerHTML = ""; nextOverlay() }, 190);
}
function queueOverlay(fn) { ui.queue.push(fn) }
function nextOverlay() { var f = ui.queue.shift(); if (f) setTimeout(f, 220) }

// ---------- プレゼントBOX（届く → 開く → 受け取る） ----------
// パズドラのメールBOXの「型」：開いた窓がすべって消える → 一瞬の間 → 一覧が上から時間差ですべり込む。
function mailAvatar() { var k = trKey(); return trainerArt(k, trainerStage(k), true) }
function mailFrom() { return trOf(trKey()).n }
function giftIcon(g, sz) {
  if (!g) return '<span class="gi" style="font-size:' + Math.round(sz * .8) + 'px">💌</span>';
  if (g.exp) return '<span class="gi" style="font-size:' + Math.round(sz * .8) + 'px">⬆️</span>';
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
    '<div class="lb"><div class="lav">' + mailAvatar(x.from) + '</div><h3>' + esc(x.title) + '</h3><p>' + esc(x.title === "プレゼントBOXができたよ！" && x.gift && x.gift.exp ? "筋トレの節目に、3人共通のトレーナーEXPが届きます。" : x.body) + '</p>' +
    (x.gift ? '<div class="giftbox' + (x.got ? " done" : "") + '">' + giftIcon(x.gift, 38) + '<div><b>' + (x.got && x.gift.exp ? "経験値 +" + x.gift.exp : giftLabel(x.gift)) + '</b><span>' + (x.got ? "受け取り済み" : "が届いています") + '</span></div></div>' : '') + '</div>' +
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

function dl() {
  var blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "fitness-backup-" + today() + ".json";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href) }, 1000);
}
function applyTheme() { var t = state.settings.theme; if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t) }

function onInput(el) {
  var k = el.dataset["in"], r = ui.rec;
  if (k === "exFree") { r.exFree = el.value; delete r.err.ex }
  else if (k === "minVal") { r.minVal = el.value; delete r.err.min }
  else if (k === "kg") r.sets[+el.dataset.i].kg = el.value;
  else if (k === "reps") { r.sets[+el.dataset.i].reps = el.value; delete r.err.sets }
  else if (k === "date") { if (el.value) { r.date = el.value; renderView() } }
  var b = $("saveBtn"); if (b && k !== "date") { var m = Object.keys(validateRec().err).length; b.textContent = m ? "あと" + m + "つ選んでね" : (r.editId ? "更新する" : "記録する 🔥"); b.classList.toggle("pending", !!m) }
}

// 前の版の「記録」タブの操作（詳しく記録で使う）
var OLDACT = {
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
};

// ====================== v2 画面：ホーム／成長／コレクション／設定 ======================
var TKEY = "fitness-app-today-v1"; // 今日の番の途中状態・直近の演出用の値。記録本体は KEY に入る
var FACES = [["😊", "ラク", 2], ["🙂", "ふつう", 4], ["😐", "きつい", 6], ["😣", "かなり", 8], ["🥵", "限界", 10]];
var EM = { fire: ["🔥", "炎", "腕立て"], water: ["💧", "雫", "腹筋"], wood: ["🌱", "双葉", "お尻"], light: ["⭐", "星", "レベルアップ"], dark: ["🌙", "月", "満月"] };
var ELC = { fire: "#ff7a59", water: "#4aa8ff", wood: "#3ecf84", other: "#8d99ae" };
var TS = { opened: null, vsel: {}, pick: null, result: null, trial: null };
function tload() { try { var o = JSON.parse(localStorage.getItem(TKEY)); if (o && typeof o === "object") TS = { opened: o.opened || null, vsel: o.vsel || {}, pick: o.pick || null, result: o.result || null, trial: o.trial || null } } catch (e) {} }
function tsave() { try { localStorage.setItem(TKEY, JSON.stringify(TS)) } catch (e) {} }
function faceOf(v) { var f = FACES.filter(function (x) { return x[2] === v })[0]; if (f) return f[0]; return v ? (v <= 3 ? "😊" : v <= 5 ? "🙂" : v <= 7 ? "😐" : v <= 9 ? "😣" : "🥵") : "・" }
function label(s) { var d = parse(s); return (d.getMonth() + 1) + "月" + d.getDate() + "日（" + JP[d.getDay()] + "）" }
function curEx() { var t = today(); return (TS.opened && TS.opened.date === t && TS.opened.k) || (TS.pick && TS.pick.d === t && TS.pick.k) || turnEx() }
// 動画のあとに「あと○回」を足した印。その日の1セット目だけ。plus の無いものは、前の「小さな挑戦」の選びかけなので使わない
function canPlus() { return !(TS.opened && TS.opened.round > 1) && !recsOn(today()).length }
function curTrial(k) { var x = TS.trial; return x && x.plus && x.d === today() && x.k === k && canPlus() ? x : null }
function vIndex(k) { var c = TS.vsel[k], vs = state.menus[k].videos; if (c && c.d === today() && c.i < vs.length) return c.i; return defaultVid(k) }
function vName(k, id) { var v = k && state.menus[k].videos.filter(function (x) { return x.id === id })[0]; return v ? (v.s || v.t) : "" }
// トレーナー3人（2026-12-20〜）。今日の番の種目の担当が出る。今の子（home/joy.webp）は画像を残して使わない。
// 夜明けを運ぶ三人。ホームと成長タブの担当。進化の物語と画像は保存なしの体験版と共有。
var DAWN_FORMS = ["旅立ち", "進化", "最終進化"];
var DAWN_SHEETS = ["start", "middle", "final"];
var TRAINERS = {
  push: { n:"ホムラ", move:"天門開き", titles:["火守り見習い", "狐火の巫女", "暁の巫女"],
    scenes:[
      "朝が来なくなって七日目。ホムラが稽古の鐘を鳴らすと、音が消えるより先に、小さな太陽が掌に落ちた。",
      "風が回るたび、三本の尾をずらした。里一番の炎を操るホムラが、初めて一晩守り抜いたのは、豆粒ほどの火だった。",
      "夜明けの門が開き、太陽が空に帰る。ホムラの耳がぴんと立った。遠い里で、誰かが稽古の鐘を鳴らしている。"
    ], evolution:[
      ["風はこっちからか。", "朝まで、あたしが守る。"],
      ["この火は、離さない。", "夜明けの門は、片手で開ける！"]
    ] },
  abs: { n:"シズク", move:"海縫い", titles:["入江の歌姫", "潮騒の奏者", "凪の射手"],
    scenes:[
      "港には、船の数だけ帰りの歌がある。嵐の夜、最後の一隻が戻らない。灯台のシズクはもう一度、歌い出した。",
      "あの夜、息継ぎの一拍だけ波が止まった。貝殻に弦を張って、シズクはたったひとつの休符を何度も練習した。",
      "水の矢が波を空に縫い止めた。海の底に現れた石畳に、三人の足音だけが響く。歌の続きは、向こう岸で。"
    ], evolution:[
      ["もう一度、あの一拍を。", "ほら、雫が落ちない。"],
      ["最後の一本は、弾かない。", "渡って。海は止めておくから。"]
    ] },
  glute: { n:"フタバ", move:"森渡り", titles:["森の案内人", "若葉の精霊使い", "樹海の女王"],
    scenes:[
      "橋の落ちた谷で、脚を痛めた子鹿を背負った。耳もとで寝息が聞こえ始めると、フタバは少し歩幅を狭めた。",
      "「神鹿が歩けば、森がついてくる」祖母の昔話を思い出した。子鹿の蹄の跡に、ひとつ残らず双葉が開いている。",
      "木の根が谷を渡り、橋になる。初めて背を預けたフタバの寝息を聞いて、今度は神鹿が少し歩幅を狭めた。"
    ], evolution:[
      ["おい、まだ無理するなよ。", "ははっ、あたしより速い！"],
      ["あたしを乗せる気かい？", "いい眺めだねえ、相棒。"]
    ] }
};
function trKey() { var rs = recsOn(today()); return (rs.length && exKeyOf(rs[0].exercise)) || curEx() || "push" }
function trOf(k) { return TRAINERS[k] || TRAINERS.push }
function dawnSrc(i) { return "chara/dawn/" + DAWN_SHEETS[i] + ".webp" }
// 1枚に横3人。全身と小さな顔枠に同じ絵を使う。
function trainerArt(k, i, face) {
  return '<span class="dawnArt ' + k + ' form' + i + (face ? ' dawnFace' : '') + '" aria-hidden="true"><img src="' + dawnSrc(i) + '" alt=""></span>';
}
function renderHeader() {
  var c = levelInfo(computeXP(state.records)), pct = Math.round(c.cur / c.need * 100), p = ui._hdr, pct0 = (p && p.lv === c.lv && p.pct !== pct) ? p.pct : pct;
  $("mh").innerHTML = '<div class="rk"><b>Rank <span class="num">' + c.lv + '</span></b><div class="gauge" role="progressbar" aria-label="次のRankまで" aria-valuemin="0" aria-valuemax="' + c.need + '" aria-valuenow="' + c.cur + '"><i id="xpbar" style="width:' + pct0 + '%"></i></div><small>あと ' + (c.need - c.cur) + ' XP で Rank ' + (c.lv + 1) + '</small></div>';
  ui._hdr = { lv: c.lv, pct: pct };
  if (pct0 !== pct) requestAnimationFrame(function () { requestAnimationFrame(function () { var b = $("xpbar"); if (b) b.style.width = pct + "%" }) });
}
var TICON = { // 線のアイコン（絵文字はやめる。端末で見た目が変わるため）
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19z"/>',
  growth: '<path d="M4 20.5h16M6.5 20.5v-6M12 20.5V9M17.5 20.5V4.5"/>',
  box: '<circle cx="6.5" cy="10" r="1.9"/><circle cx="10" cy="5.8" r="1.9"/><circle cx="14" cy="5.8" r="1.9"/><circle cx="17.5" cy="10" r="1.9"/><path d="M12 11.5c-3.2 0-5.5 3.3-5.5 5.6 0 1.7 1.3 2.6 2.9 2.6 1.2 0 1.7-.6 2.6-.6s1.4.6 2.6.6c1.6 0 2.9-.9 2.9-2.6 0-2.3-2.3-5.6-5.5-5.6z"/>',
  set: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>'
};
var TABS = [["home", "home", "ホーム"], ["growth", "growth", "成長"], ["box", "box", "コレクション"], ["set", "set", "設定"]];
function renderTabs() {
  var idx = 0, cur = ui.tab === "record" ? "home" : ui.tab;
  $("tabs").innerHTML = TABS.map(function (t, i) { if (t[0] === cur) idx = i; return '<button role="tab" aria-selected="' + (t[0] === cur) + '" data-act="tab" data-v="' + t[0] + '"><svg class="ti" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TICON[t[1]] + '</svg>' + t[2] + '</button>' }).join("");
  $("tabs").style.setProperty("--t", idx);
}
function render() { renderHeader(); renderTabs(); renderView() }
function renderView() {
  var v = $("view"), st = v.scrollTop;
  v.innerHTML = { home: viewHome, record: viewDetail, growth: viewGrowth, box: viewBox, set: viewSet }[ui.tab]();
  v.scrollTop = st;
  if (ui.tab === "home" || ui.tab === "growth") animateCrests(v);
  if ((ui.tab === "home" && TS.opened && TS.opened.date === today()) || (ui.tab === "record" && !ui.rec.editId)) { prepareResultArt(); prepareAmaArt() }
}

// ホームと成長タブはフレームごとに直接描画。画面を離れたら終了する。
function animateCrests(view) {
  var icons = view.querySelectorAll(".gqc > span");
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function frame(ms) {
    if (!icons.length || !icons[0].isConnected) return;
    icons.forEach(function (icon) {
      var card = icon.closest(".today, .gq"), t = ms / 1000;
      if (reduce.matches) icon.style.transform = "";
      else if (card.classList.contains("fire")) {
        icon.style.transform = "translateY(" + 3 * Math.sin(t * 7) + "px) rotate(" + 8 * Math.sin(t * 5) + "deg) scaleY(" + (1 + .09 * Math.cos(t * 7)) + ")";
      } else if (card.classList.contains("water")) {
        var bounce = Math.max(0, Math.sin(t * 3));
        icon.style.transform = "translateY(" + (1 - 8 * bounce) + "px) scaleY(" + (.96 + .1 * bounce) + ")";
      } else icon.style.transform = "rotate(" + 15 * Math.sin(t * 2.4) + "deg)";
    });
    if (!reduce.matches) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function go(tab) { ui.tab = tab; render(); $("view").scrollTop = 0 }

// ---------- ホーム ----------
var TRLINES = {
  push:  { step: function (e) { return "今日は" + e + "の番！ 燃やしてこ！" }, gap: function (e) { return "おかえり！ 火は守ってたよ。今日は" + e + "！" }, back: "おかえり！ どうだった？ アツかった？", done1: "アツい！ 今日はクリア！ また明日ね！", doneN: function (n) { return n + "セットも！？ 燃えてるね！" }, grown: function (e) { return "火なら、ずっと見てたよ。さ、今日は" + e + "！" } },
  abs:   { step: function (e) { return "今日は" + e + "の日。ゆっくりでいいよ" }, gap: function (e) { return "おかえり。ひと呼吸おいて、" + e + "からいこう" }, back: "おかえり。どうだった？", done1: "ちゃんと続いてる。それが一番えらい", doneN: function (n) { return n + "セット。ぶれてない、いい感じ" }, grown: function (e) { return "昨夜はよく眠れました。今日は" + e + "、静かに始めましょう" } },
  glute: { step: function (e) { return "今日は" + e + "の日！ 根っこから育てよっ" }, gap: function (e) { return "おかえり！ また並んで進もう。今日は" + e + "ね" }, back: "おかえり！ どうだった〜？", done1: "今日もちゃんと芽が出たね！ また明日！", doneN: function (n) { return n + "セットも！ ぐんぐん伸びてる！" }, grown: function (e) { return "あの子はもう先に行ったよ。さあ、今日は" + e + "だ！" } }
};
function sayText(k, st) {
  var tk = st === "done" ? trKey() : k, L = TRLINES[tk] || TRLINES.push;
  if (st === "done") { var n = roundsOn(today(), tk); return n >= 2 ? L.doneN(n) : L.done1 }
  if (st === "back") return L.back;
  var lb = lastBefore(state.records, today()), name = EXK[k].em + EXK[k].n;
  if (lb && lb.gap >= 3) return L.gap(name);
  return trainerStage(tk) ? L.grown(name) : L.step(name);
}
// ホームの枠：札（何の場所か）＋絵の帯＋情報の板。絵は chara/home/、見た目は css/home.css
var TRIAL = { fire: "炎の試練", water: "雫の試練", wood: "双葉の試練" };
function homeArt(n) { return '<img class="hart" src="chara/home/' + n + '.webp" alt="">' }
// 担当のいる絵。進化したら、その章の場所を背に新しい姿を重ねる
var CHAP_ART = { push: "camp", abs: "cove", glute: "valley" };
function trialArt(k, stage) {
  return stage ? homeArt(CHAP_ART[k]).replace('"hart"', '"hart back"') + trainerArt(k, stage).replace('"dawnArt', '"grown dawnArt') : homeArt(k);
}
function todayFrame(k, plate, said, body, cls) {
  var e = EXK[k], T = trOf(k);
  return '<section class="today hq ec ' + e.el + (cls || "") + '"><span class="hqtab">今日の番<i></i>' + TRIAL[e.el] + '</span>' +
    '<button class="hqb" data-act="trainerDetail" data-v="' + k + '">' + trialArt(k, trainerStage(k)) +
    '<span class="hqh"><span class="gqc" aria-hidden="true"><span>' + e.em + '</span></span><b class="hqn">' + e.n + '</b></span>' +
    '<span class="hqsay' + (said !== ui._say ? " anim" : "") + '"><small>' + T.n + '</small>' + esc(said) + '</span>' +
    '<span class="gqlv">' + plate + '</span></button><div class="hqd">' + body + '</div></section>';
}
// 1行の枠。kind で素材（闘技場・手紙・日誌・知らせ）が変わる
function homeRow(kind, art, tab, title, detail, attr) {
  return '<button class="hr2 ' + kind + '" ' + attr + '>' + art + '<span class="hqtab">' + tab + '</span>' +
    '<span class="hrt"><b>' + title + '</b><small>' + detail + '</small></span><i class="chev"></i></button>';
}
// ほかのタブの枠：上＝場所の絵と見出し、下＝中身。kind で枠の色、art は chara/home/ の名前
function placePanel(kind, art, tab, title, note, body, attr) {
  return '<section class="pq ' + kind + '"' + (attr ? " " + attr : "") + '><span class="hqtab">' + tab + '</span>' +
    '<div class="pqh">' + homeArt(art) + '<h2>' + title + '</h2>' + (note ? '<small>' + note + '</small>' : '') + '</div><div class="pqd">' + body + '</div></section>';
}
function todayCard(k, st, said) {
  var t = today(), e = EXK[k], mn = state.menus[k];
  if (st === "done") {
    var rs = recsOn(t), mk = exKeyOf(rs[0].exercise) || k, me = EXK[mk], mine = rs.filter(function (r) { return exKeyOf(r.exercise) === mk }), mv = state.menus[mk].videos[vIndex(mk)];
    return todayFrame(mk, "クリア", said,
      '<div class="big">今日はクリア！' + (mine.length > 1 ? ' <span class="setn">' + mine.length + 'セット</span>' : '') + '</div>' +
      '<div class="got">' + mine.map(function (r, i) { return (mine.length > 1 ? (i + 1) + "セット目 " : "") + faceOf(r.feeling) }).join("　→　") + '</div>' +
      resultReview(todayResult()) +
      '<div class="again"><div class="small" style="margin-bottom:var(--sp-2)">今日はここまででもOK</div>' +
      '<a class="btn sec2" data-act="again" data-v="' + mk + '" href="' + ytUrl(mv.id) + '" target="_blank" rel="noopener">▶ もう1セット（' + (mine.length + 1) + 'セット目）</a>' +
      '<button class="linkb" data-act="againnv" data-v="' + mk + '">動画なしで記録</button></div>', " done");
  }
  if (st === "back") {
    var r2 = TS.opened.round || 1;
    return todayFrame(k, r2 > 1 ? r2 + "セット目" : "Lv." + mn.lv, said,
      plusToggle(k) + '<h3>' + (r2 > 1 ? r2 + "セット目 " : "") + 'おつかれ！ きつさは？</h3>' +
      '<div class="faces">' + FACES.map(function (f) { return '<button class="f' + f[2] + '" data-act="feel" data-v="' + f[2] + '" aria-label="' + f[1] + '"><i>' + f[0] + '</i><span>' + f[1] + '</span></button>' }).join("") + '</div>' +
      '<button class="linkb back" data-act="undo">まだやってない（戻る）</button>');
  }
  var vs = mn.videos, vi = vIndex(k), v = vs[vi];
  var vline = vs.length > 1
    ? '<span class="vids" role="group" aria-label="動画を選ぶ">' + vs.map(function (x, i) { return '<button data-act="vsel" data-i="' + i + '" aria-pressed="' + (i === vi) + '">' + esc(x.s || x.t) + (x.min ? '<small>' + x.min + '分</small>' : '') + '</button>' }).join("") + '</span>'
    : '<small>' + esc(v.t) + (v.min ? '（' + v.min + '分）' : '') + '</small>';
  return todayFrame(k, "Lv." + mn.lv, said, '<div class="hqv">' + vline + '</div>' +
    '<div class="step">' + esc(mn.step) + '</div>' + plusNote(k) +
    '<a class="btn play" data-act="open" href="' + ytUrl(v.id) + '" target="_blank" rel="noopener"><span class="tri">▶</span>動画を開く</a>' +
    '<div class="sub"><button class="tbtn" data-act="novideo">動画なしで記録</button>' +
    '<span class="others"><span class="ol">ほかの種目</span>' + EXORDER.filter(function (x) { return x !== k }).map(function (x) { return '<button class="ec ' + EXK[x].el + '" data-act="pick" data-v="' + x + '" aria-label="' + EXK[x].n + 'に変える"><i></i>' + EXK[x].n + '</button>' }).join("") + '</span></div>');
}
function plusNote(k) { // 動画を開く前は、知らせるだけ
  return canPlus() ? '<p class="plusn"><b>動画のあとに、あと' + plusReps(k) + '回</b>余力があれば同じ動きを足す。攻撃 +' + BT.trial + '</p>' : "";
}
function plusToggle(k) { // 動画から戻ったあと、顔を選ぶ前に押す
  if (!canPlus()) return "";
  var left = plusLeft(k);
  return '<button class="trialb" data-act="trial" aria-pressed="' + !!curTrial(k) + '"><i aria-hidden="true"></i><span><b>＋' + plusReps(k) + '回やった　攻撃 +' + BT.trial + '</b>' +
    '<small>足した日だけ押す' + (left ? '。あと' + left + '日で' + PLUS[state.menus[k].lv] + '回に' : '') + '</small></span></button>';
}
var MIDICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4c0 5 2 7 5 8v3l4 5 4-5v-3c3-1 5-3 5-8-2 3-4 4-6 4H9C7 8 5 7 3 4zm6 7 2 1.6-2 .9zm6 0v2.500l-2-.9z" fill-rule="evenodd"/></svg>';
var BOSSICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 7l4.500 4L12 4l4.500 7L21 7l-2 10H5zM5 18.500h14V21H5z"/></svg>';
// 物語の画面（js/chapter.js）が読めなくても、ホームと記録は使えるようにしておく
var CHAP_NIGHTS = ["宵の口", "夜ふけ", "真夜中", "丑三つ時", "一番鶏", "東の風が吹くころ", "朝の鐘の直前"];
function chapPlace(n) { return (n + .35) / (CHAPTER_DAYS + 1) }
function chapNightBar(n, done) {
  return '<div class="night" style="--p:' + (done ? 1 : chapPlace(n)) + '"><div class="now">' +
    (done ? '火は<strong>朝の鐘</strong>まで灯っている' : 'ホムラの番で火がもった時間<br><strong>' + CHAP_NIGHTS[n] + 'まで</strong>') +
    '</div><div class="bar" aria-hidden="true"><i></i><b class="sun"></b></div><div class="ends"><span>日暮れ</span><span>朝の鐘</span></div></div>';
}
// 進化の章：6日目の夜までの進み具合 → その夜 → 次に助ける相手を選ぶ
function chapterHome() {
  var k = chapterNow(), p = chapterProgress(k), left = CHAPTER_DAYS - p.n;
  if (k === "push") return placePanel("chapter " + (p.ready ? "storm" : "camp"), "camp", "ホムラの章", "火を一晩、守る", p.ready ? "嵐の夜が来た" : "嵐の夜まで あと" + left + "日", chapNightBar(p.n) +
    (p.ready ? '<p>風が強くなってきた。今夜の火の番は、ホムラ。</p><button class="btn gold block" data-act="chapStorm">嵐の夜へ</button>'
      : p.read ? '<button class="tbtn" data-act="chapRead">始まりを読む</button>'
      : '<button class="btn sec2 block" data-act="chapRead">物語を始める</button>'));
  if (typeof CHAPTERS === "undefined") return "";
  if (!k) return chapterChoose();
  var c = CHAPTERS[k];
  return placePanel("chapter " + (p.ready ? "storm" : EXK[k].el), !p.ready && c.before || c.art, trOf(k).n + "の章", c.title, p.ready ? c.ready : c.until + " あと" + left + "日", chapWay(k, p.n) +
    (p.ready ? '<p>' + c.call + '</p><button class="btn gold block" data-act="chapStorm">' + c.go + '</button>'
      : (p.wait ? '<p class="hint">今日の筋トレは記録ずみ。次に筋トレした日から進みます。</p>' : '') + '<button class="tbtn" data-act="chapRead">始まりを読む</button>'));
}
function chapterChoose() {
  var rest = chapterRest(), both = rest.length > 1, sel = both ? ui.chapPick : rest[0];
  if (!rest.length) return "";
  return placePanel("star", "week", "次の章", both ? "次は、誰を助ける？" : "次は、" + trOf(rest[0]).n + "の番", "", '<div class="next">' + rest.map(function (k) {
    return '<button class="ec ' + EXK[k].el + '" data-act="chapPick" data-v="' + k + '" aria-pressed="' + (sel === k) + '">' + trainerArt(k, 0, true) +
      '<span><b>' + trOf(k).n + '「' + CHAPTERS[k].title + '」</b><small>' + CHAPTERS[k].wall + '</small></span></button>';
  }).join("") + '</div>' + (sel ? '<button class="btn gold block" data-act="chapStart" data-v="' + sel + '">' + trOf(sel).n + 'を助ける</button>' : '') +
    '<p class="hint">' + (both ? "選ばなかった人は、その次の章で助けられます。" : "") + '章は、始めてから筋トレした日で進みます。</p>');
}
// 終わった章。次の章が進んでいる間は出さない（トレーナーの画面からは、いつでも見られる）
function chapterPast() {
  var k = chapterLast(), c = k && k !== "push" && typeof CHAPTERS !== "undefined" && CHAPTERS[k];
  if (!k || chapterNow() || k !== "push" && !c) return "";
  return homeRow(EXK[k].el, homeArt(CHAP_ART[k]), "旅の思い出", c ? c.doneName : "消えない火", "進化をもう一度見る" + (chapterRest().length ? "" : "・次の章は準備中"), 'data-act="chapReplay" data-v="' + k + '"');
}
function chapShow(k) { // 進化の演出と、そのあとの場面
  if (k === "push") chapEvolve(state.settings.sound);
  else chapEvolve(state.settings.sound, k, CHAPTERS[k].bell, chapScenes(CHAPTERS[k].dawn));
}
// ---------- 週のボス戦（計算は core.js の battleNow、攻撃の演出は battle.js） ----------
var BT_SKILL = {
  fire: ["紅蓮の一撃", "腕立ての日は攻撃2倍"], water: ["蒼海の一撃", "腹筋の日は攻撃2倍"], wood: ["翠緑の一撃", "お尻の日は攻撃2倍"],
  trial: ["天光の一撃", "「あと3回」を足した日は攻撃2倍"], second: ["常闇の追撃", "2セット目でもう一度攻撃"], always: ["覚醒の一撃", "いつでも攻撃2倍"]
};
function btName(id, s) { return id === "reishia" ? "レイシア" : id === "amaterasu" ? "アマテラス" : monName(id, s) }
function btArt(id, s) {
  if (id === "reishia") return '<img src="chara/reishia/' + REISHIA[s ? reiFace(reiProgress(today())) : 0].img + '" alt="">';
  return id === "amaterasu" ? '<img src="' + amaSrc(s, true) + '" alt="">' : monArt(id, { evo: s });
}
function btLeft(c) { return c.choose ? "進化先を選べます" : c.left ? evoLeft(c.left) : "進化ずみ" }
function btTile(c, attr, more) {
  return '<button class="btc k' + c.r + '" ' + attr + '>' + btArt(c.id, c.s) + '<b>' + esc(btName(c.id, c.s)) + '</b><small>攻撃 ' + c.pow + '</small>' + (more || '') + '</button>';
}
function battlePanel() {
  var b = battleNow(today()), ex = b.hp <= 0, e = ex ? ENEMIES[5] : weekBoss(b.ws), hp = ex ? b.exHp : b.hp, max = ex ? exMax(b) : b.max;
  var all = btCards(), cs = b.party.map(btCard), locked = b.lock === b.ws, can = !locked && all.length > 3;
  return '<div class="hd"><h2>' + e.n + '</h2><span class="wsum">' + (ex ? '裏ボス　' : '') + 'HP ' + hp + ' / ' + max + '</span></div><div class="bthp"><i style="width:' + hp / max * 100 + '%"></i></div>' +
    '<div class="btfoe">' + enemyArt(e) + '</div>' + (ex ? '<p class="btnote">今週のボスは撃破！ 裏ボスは、倒さなくてもだいじょうぶ。</p>' : '') +
    (cs.length ? '<div class="btrow"><b>連れて行く' + cs.length + '枚</b>' + (can ? '<button class="chip sm" data-act="party">入れ替える</button>' : '<small>' + (locked ? '入れ替えは来週' : '') + '</small>') + '</div>' +
      '<div class="btparty">' + cs.map(function (c) { return btTile(c, 'data-act="btInfo" data-v="' + c.id + '"', '<small>' + btLeft(c) + '</small>') }).join("") + '</div>' +
      (can && cs.every(function (c) { return !c.left }) && all.some(function (c) { return c.left }) ? '<p class="btnote">3枚とも進化ずみ。入れ替えると、次の子が育ちます。</p>' : '')
      : '<p class="btnote">最初のカードは、筋トレ3日目に届きます。</p>');
}
function partySheet() {
  var b = battleNow(today()), n = Math.min(3, btCards().length), sel = ui.party;
  if (b.lock === b.ws) { snack("入れ替えは来週からできます"); return }
  cardSheet('<h2>連れて行く' + n + '枚</h2><p>育つのは、連れて行ったカードだけです。</p><div class="btparty pick">' + btCards().sort(function (x, y) { return (y.left > 0) - (x.left > 0) || y.r - x.r }).map(function (c) {
    return btTile(c, 'data-act="partySel" data-v="' + c.id + '" aria-pressed="' + (sel.indexOf(c.id) >= 0) + '"',
      '<small>' + btLeft(c) + '</small><em>' + (c.skill ? '' : '進化後：') + BT_SKILL[c.skill || btSkill(c.id, 1)][1] + '</em>');
  }).join("") + '</div><button class="btn block partyGo" data-act="partySet"' + (sel.length === n ? '' : ' disabled') + '>' + (sel.length === n ? 'この' + n + '枚で行く' : 'あと' + (n - sel.length) + '枚えらぶ') + '</button>');
}
function btInfo(id) {
  var c = btCard(id); if (!c) return;
  var nx = c.left ? btSkill(id, c.s + 1) : "";
  cardSheet('<div class="btparty one"><div class="btc k' + c.r + '">' + btArt(id, c.s) + '</div></div><h2>' + esc(btName(id, c.s)) + '</h2><p>攻撃 ' + c.pow + (c.skill ? '<br>「' + BT_SKILL[c.skill][0] + '」' + BT_SKILL[c.skill][1] : '') + '</p>' +
    (nx ? '<p class="btnext"><b>' + btLeft(c) + '</b><br>攻撃 ' + BT_POW[c.r][c.s + 1] + '、' + BT_SKILL[nx][1] + 'になる<br><small>連れて行って週3日できると、1週ぶん育ちます</small></p>' : '<p>進化ずみ</p>'));
}
function evoGain(id, s) { // 進化で増えた力の一言
  var m = monById(id), pow = BT_POW[m ? m.r : 3];
  return '攻撃 ' + pow[s - 1] + ' → ' + pow[s] + '、' + BT_SKILL[btSkill(id, s)][1];
}
// 初めて開いた人への案内。最初の記録をしたら消える
function firstGuide() {
  var ua = navigator.userAgent, app = navigator.standalone || matchMedia("(display-mode: standalone)").matches, put = "";
  var ios = /iPhone|iPad/.test(ua), android = /Android/.test(ua);
  if (!app && /Line\/|FBAN|FBAV|Instagram/.test(ua)) put = "<b>先に、ブラウザで開き直す</b>いまはLINEなどのアプリの中で開いています。メニューから「ブラウザで開く」を選んでください。";
  else if (!app && (ios || android)) put = "<b>先に、ホーム画面に追加する</b>" + (ios ? "Safariの共有ボタン（見当たらなければ「…」の中）から「ホーム画面に追加」。" : "Chromeの右上のメニューから「ホーム画面に追加」。") + "次からは、追加したアイコンで開いてください。";
  return placePanel("camp firstg", "camp", "旅のはじまり", "はじめての方へ", "1日1種目、2〜5分から", (put ? '<p class="put">' + put + '<small>記録は開いた場所ごとに別々に残るので、始める前がおすすめです。</small></p>' : '') +
    '<ol><li>「動画を開く」で、YouTubeを見ながら筋トレ</li><li>戻ってきて、きつさの顔を1つ選ぶ。これで記録は完了</li><li>やった日だけ物語が進み、カードが届く。休んでも減りません</li></ol>' +
    '<p class="small">動画は設定タブで、自分に合うものに変えられます。痛みがある日は休んでください。記録はこの端末の中だけに残り、だれにも送られません。</p>');
}
function viewHome() {
  var t = today(), k = curEx(), tr = recsOn(t);
  var st = TS.opened && TS.opened.date === t ? "back" : (tr.length ? "done" : "step1");
  var said = sayText(k, st), wk = weekFloors(t), n = wk.length, mn = moonDays(t), ws = weekStart(t), wsets = 0;
  state.records.forEach(function (r) { if (r.date >= ws && r.date <= t) wsets++ });
  var wtxt = n >= 5 ? "週5日を達成！" : n >= 3 ? "週3日を達成！ あと" + (5 - n) + "日で超レア" : "あと" + (3 - n) + "日で3枚が育つ", fl = "";
  for (var i = 0; i < 5; i++) {
    var on = i < n, mk = "", ek = on ? EXK[wk[i]] : null, cap = i === 2 ? "育つ" : i === 4 ? "超レア" : (i + 1) + "日目";
    fl += '<div class="flw' + (i === 2 || i === 4 ? " boss" : "") + '"><div class="fl' + (on ? " on " + (ek ? ek.el : "") : "") + (!on && i === n && !tr.length ? " next" : "") + (ui._newFloor && i === n - 1 ? " newly" : "") + '"' + (on && !ek ? ' style="background:' + ELC.other + '"' : '') + '>' +
      (on ? "✓" : i === 4 ? BOSSICON : i === 2 ? MIDICON : "") + '</div><small>' + cap + '</small></div>';
  }
  ui._newFloor = false;
  var news = [], nm = mailCount();
  if (nm) news.push(homeRow("mail", homeArt("mail"), "手紙", "手紙が" + nm + "通 届いています", "開いて読む", 'data-act="mail"'));
  if (state.mon.newBuddy) news.push(homeRow("info", homeArt("den"), "カード", "新しいカード", "だれが来たか見に行く", 'data-act="newb"'));
  var mems = memUnseen();
  if (mems.length) news.push(homeRow("info", homeArt("den"), "カード", "新しい記念カード", mems.length > 1 ? mems.length + "枚が届いています" : "だれの思い出か見に行く", 'data-act="memNew"'));
  var cm = parse(t).getMonth() + 1, testDone = state.tests.some(function (x) { return x.date.slice(0, 7) === t.slice(0, 7) });
  var card = todayCard(k, st, said);
  card += '<section class="wkq bt">' + homeArt("week") + '<span class="hqtab">週のボス戦</span>' + battlePanel() +
    '<div class="hd"><h3>' + wtxt + '</h3><span class="wsum">' + n + '日・' + wsets + 'セット</span></div><div class="week" style="--n:' + Math.max(0, n - 1) + '">' + fl + '</div>' +
    '<div class="moon"><span class="mi">' + moonIcon(mn) + '</span><span>直近15日で' + mn + '日 <small>15日ぜんぶで満月</small></span></div></section>';
  // 章の最後の夜と、次の章を選ぶところは、その日の筋トレが済んでいれば一番上に出す。まだなら今日の番を先に
  var cn = chapterNow(), chapTop = st === "done" && (!cn || chapterProgress(cn).ready);
  var h = (!state.records.length && st === "step1" ? firstGuide() : "") + (chapTop ? chapterHome() + card : card + chapterHome()) + chapterPast() +
    reishiaNext(t) + amaNext() + news.join("") +
    (testDone ? "" : homeRow("test", homeArt("test"), "力だめし", "先月の自分に挑戦", cm + "月はまだ。成長タブで数字を入れる", 'data-act="tab" data-v="growth"')) +
    homeRow("log", homeArt("log"), "日誌", "詳しく記録", "時間・セット×回数×kg・別の日", 'data-act="detail"');
  ui._say = said;
  return h;
}

// ---------- 記録 → 結果 ----------
function recordFace(feel) {
  var t = today(), k = curEx(), round = roundsOn(t, k) + 1, vi = vIndex(k), v = state.menus[k].videos[vi], nv = TS.opened && TS.opened.nv;
  var res = recordWorkout({ date: t, exercise: EXK[k].rec, feeling: feel, round: round, v: nv ? "" : v.id, trial: !!curTrial(k) });
  TS.vsel[k] = { d: t, i: vi }; TS.opened = null; TS.pick = null; TS.trial = null;
  afterRecord(res);
}
// 今日の直近の演出だけを、記録本体と別に保持。再生から記録・報酬の処理は呼ばない。
function rememberResult(o) {
  if (o.rec.date !== today()) return;
  TS.result = {
    id:o.rec.id, n:o.n, firstToday:o.firstToday, mid:!!o.mid, boss:!!o.boss, newBuddy:o.newBuddy, evolved:o.evolved, battle:o.battle, step:o.step,
    gain:o.gain, levelUp:o.levelUp, lvAfter:o.lvAfter,
    trainerBefore:o.trainerBefore, trainerAfter:o.trainerAfter, trainerGain:o.trainerGain
  };
  tsave();
}
function forgetResult(id) {
  if (TS.result && (!id || TS.result.id === id)) { TS.result = null; tsave() }
}
function todayResult() {
  var s = TS.result;
  if (!s || !s.trainerBefore || !s.trainerAfter) return null;
  var rs = recsOn(today()), rec = rs[rs.length - 1];
  if (!rec || rec.id !== s.id) return null;
  var a = s.trainerBefore, b = s.trainerAfter;
  if (![s.n,s.gain,s.lvAfter,s.trainerGain,a.lv,a.cur,b.lv,b.cur].every(Number.isSafeInteger) ||
      s.n < 1 || s.n > 7 || a.lv < 1 || a.cur < 0 || a.cur >= 100 || b.cur < 0 || b.cur >= 100 ||
      ![10,20,120,220,320].includes(s.trainerGain) || (b.lv-a.lv)*100 + b.cur-a.cur !== s.trainerGain) return null;
  return {rec:rec, k:exKeyOf(rec.exercise), n:s.n, firstToday:s.firstToday, mid:s.mid, boss:s.boss, newBuddy:s.newBuddy, evolved:s.evolved, battle:s.battle && Array.isArray(s.battle.list) ? s.battle : null, step:s.step,
    gain:s.gain, levelUp:s.levelUp, lvAfter:s.lvAfter, trainerGain:s.trainerGain, trainerBefore:a, trainerAfter:b, trainerUp:b.lv > a.lv};
}
function resultReview(o) {
  if (!o) return "";
  var a = o.trainerBefore, b = o.trainerAfter;
  return '<button class="resultReview" data-act="reviewResult">' +
    '<span>トレーナー <b>Lv.' + (o.trainerUp ? a.lv + ' → ' : '') + b.lv +
    '</b><small>今回 <strong>+' + o.trainerGain + ' EXP</strong></small></span>' +
    '<span class="reviewAction"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></svg>演出を再生</span></button>';
}
function replayResult(o, button) {
  if ($("layer").firstChild || !o) return;
  battleThen(o, function () { showResult(o, function () { button.focus({preventScroll:true}) }) });
}
// 攻撃の演出 → 結果。battle.js が読めないときは、そのまま結果へ進む
function battleThen(o, next) { if (o.battle && typeof playBattle === "function") playBattle(o.battle, next); else next() }
function afterRecord(res) {
  rememberResult(res);
  buzz(40);
  if (res.firstToday && res.rec.date === today()) ui._newFloor = true;
  battleThen(res, function () {
    showResult(res, function () {
      render();
      if (res.chap && typeof chapNight === "function") chapNight(res.chap, more);
      else more();
    });
  });
  function more() {
    if (res.ama && res.ama.length) playAma(res.ama, { box: true }, function (toBox) {
      if (toBox) openAmaBox(res.ama[res.ama.length - 1]);
      else {
        render(); news();
        var last = res.ama[res.ama.length - 1];
        if (last) snack("アマテラス　" + evoGain("amaterasu", last));
      }
    });
    else news();
  }
  function news() {
    if (res.mem && res.mem.length) { showMemory(res.mem[0], true); return }
    if (res.rei && (res.rec.date !== today() || !$("view").querySelector("[data-act=reiNext]"))) snack(res.rei);
    else if (!res.rei && res.mails && res.mails.length) setTimeout(function () {
      if (!$("layer").firstChild) snack("📮 手紙が届いたよ");
    }, 400);
  }
  renderHeader();
}
var RESULT_LOGO = "chara/trainer-level-up.webp";
var resultArt = [];
function prepareResultArt() {
  if (resultArt.length || (navigator.connection && navigator.connection.saveData)) return;
  resultArt = [dawnSrc(0), RESULT_LOGO].concat(EXORDER.some(trainerStage) ? dawnSrc(1) : []).map(function (src) {
    var img = new Image(); img.src = src; return img;
  });
}
function resultBanner(o) {
  var e = EXK[o.k] || EXK.push, n = Math.min(o.n, 5), special = o.mid || o.boss;
  var enemy = special ? ENEMIES[o.boss ? 3 : 2] : ENEMIES[(n + 1) % 2];
  var round = Number.isSafeInteger(o.rec.round) ? o.rec.round : recsOn(o.rec.date).length;
  var title = o.mid ? "週3日を達成！" : o.boss ? "週5日を達成！" : o.firstToday ? "今日もクリア！" : round + "セット目クリア！";
  var battle = o.firstToday && !o.battle ? '<div class="stage hit ko"><span class="name">' + n + 'F ' + enemy.n + '</span>' +
    '<div class="fx fx-' + e.el + '"></div><div class="enemy">' + enemyArt(enemy) + '</div><div class="dmg">' + e.em + '</div>' +
    '<div class="stamp">' + 'クリア！' + '</div></div>' : '';
  return '<div class="resultBanner" aria-hidden="true">' + battle +
    '<div class="resultTeam">' + EXORDER.map(function (k) {
      return '<span class="portrait ec ' + EXK[k].el + '">' + trOf(k).n + trainerArt(k, trainerStage(k), true) + '</span>';
    }).join("") + '</div>' +
    (o.trainerUp ? '<strong class="levelText">LEVEL UP!</strong><img class="levelLogo" src="' + RESULT_LOGO + '" alt="">' :
      '<strong class="clearTitle">' + title + '</strong>') + '</div>';
}
function resultStats(o) {
  var a = o.trainerBefore, b = o.trainerAfter;
  var desc = 'トレーナー3人共通、' + o.trainerGain + ' EXP獲得。' +
    (o.trainerUp ? 'レベル' + a.lv + 'から' : '') + 'レベル' + b.lv + '、' + b.cur + ' / 100 EXP';
  return '<div class="resultStats" role="img" aria-label="' + desc + '">' +
    '<div class="resultGain"><span><i class="dawnSun" aria-hidden="true"></i>トレーナー3人共通</span><strong>+' + o.trainerGain + ' <small>EXP</small></strong></div>' +
    '<div class="resultProgress"><span class="oldLevel">Lv.' + a.lv + ' → </span><b class="nowLevel">Lv.' + a.lv + '</b>' +
    '<span class="resultCount"><b>' + a.cur + '</b> / 100</span></div>' +
    '<div class="resultBar"><i></i></div></div>' +
    '<div class="resultRank">' + (o.levelUp ? 'Rank ' + o.lvAfter + ' UP!' : 'Rank') + ' <b>+' + o.gain + ' XP</b></div>';
}

// 100でいったん光らせてから次のLvへ。週ボーナスで複数Lvをまたぐときも順に見せる。
function animateResult(panel, o, finished) {
  var a = o.trainerBefore, b = o.trainerAfter, lv = a.lv, from = a.cur;
  var number = panel.querySelector(".resultCount b"), bar = panel.querySelector(".resultBar i");
  var level = panel.querySelector(".nowLevel"), special = o.mid || o.boss;
  var revealAt = performance.now() + (o.battle ? 0 : special ? 1650 : o.firstToday ? 1100 : 0);
  var fillAt = revealAt + 290, revealed = false;
  function paint(value) {
    bar.hidden = !value;
    var count = String(Math.floor(value));
    if (number.textContent !== count) number.textContent = count;
    bar.style.width = value + "%";
  }
  function frame(now) {
    if (!panel.isConnected || panel.parentNode.classList.contains("closing")) return;
    if (reduced()) {
      panel.classList.add("revealed");
      panel.classList.remove("full");
      panel.classList.toggle("leveled", o.trainerUp);
      level.textContent = "Lv." + b.lv;
      paint(b.cur);
      finished();
      return;
    }
    if (now >= revealAt && !revealed) {
      revealed = true;
      panel.classList.add("revealed");
      if (special) { confetti(60, o.boss); sfx("win") }
    }
    if (now >= fillAt) {
      var crossing = lv < b.lv, end = crossing ? 100 : b.cur;
      var duration = end === from ? 0 : (special ? 360 : 480);
      var p = duration ? Math.min(1, (now - fillAt) / duration) : 1;
      paint(from + (end - from) * (1 - Math.pow(1 - p, 2)));
      if (p === 1) {
        if (!crossing) { finished(); return }
        if (lv === a.lv && !panel.classList.contains("full") && !special) sfx("win");
        panel.classList.add("full");
        if (now >= fillAt + duration + 160) {
          panel.classList.remove("full");
          panel.classList.add("leveled");
          level.textContent = "Lv." + (++lv);
          from = 0;
          paint(0);
          fillAt = now;
        }
      }
    }
    requestAnimationFrame(frame);
  }
  paint(a.cur);
  frame(performance.now());
}

function showResult(o, done) {
  var special = o.mid || o.boss, nb = o.newBuddy && monById(o.newBuddy), evo = Array.isArray(o.evolved) ? o.evolved.filter(monById) : [];
  var bonus = o.mid ? "連れて行ったカードが1週ぶん育った！ +" + (nb ? 100 : 300) + " EXP 込み" :
    o.boss ? (nb ? "今週5日間の筋トレを達成！" : "週5日目の +200 EXP 込み") : "";
  var hold = special || evo.length || o.step; // 読むものがあるときは、自動で閉じない
  var scrim = layer('<div class="res' + (special ? ' big' : '') + '" role="dialog" aria-modal="true" aria-label="筋トレの記録完了">' +
    resultBanner(o) + resultStats(o) +
    (bonus ? '<div class="resultBonus">' + bonus + '</div>' : '') +
    (o.step ? '<div class="join evos"><b>' + EXK[o.step.k].n + 'の「あと' + (o.step.reps || 3) + '回」が' + BT.clear + '日できた！</b><small>あなたの攻撃 ' + o.step.from + ' → ' + o.step.to + (o.step.next ? '<br>次からは、あと' + o.step.next + '回' : '') + '</small></div>' : '') +
    (nb ? '<div class="join"><div class="jp">' + monArt(nb.id, { mood: "happy" }) + '</div><div>' + esc(nb.n) +
      '<br>新しいカード！<small>' + EM[nb.el][0] + EM[nb.el][1] + '・' + RAR_NAME[nb.r] + '</small></div></div>' : '') +
    (evo.length ? '<div class="join evos"><b>' + evo.length + '枚が進化！</b><div>' + evo.map(function (id) { return monArt(id, { evo: 1 }) }).join("") + '</div>' +
      evo.map(function (id) { return '<small>' + esc(monName(id, 1)) + '<br>' + evoGain(id, 1) + '</small>' }).join("") + '</div>' : '') +
    (hold ? '<button class="btn gold">やったね！</button>' : '<button class="tap">タップで閉じる</button>') +
    '</div>', "center res-l");
  var panel = scrim.firstChild, timer;
  // 通信を待たずに演出を開始。未読込・読込失敗の画像の場所には名前と文字を残す。
  panel.querySelectorAll(".resultBanner img").forEach(function (img) {
    function ready() { if (img.naturalWidth) img.parentNode.classList.add("loaded") }
    if (img.complete) ready();
    else img.addEventListener("load", ready, {once:true});
  });
  function close() {
    if (scrim.classList.contains("closing")) return;
    clearTimeout(timer);
    scrim.classList.add("closing");
    setTimeout(function () { scrim.remove(); done() }, reduced() ? 0 : 180);
  }
  scrim.addEventListener("click", function (ev) { ev.stopPropagation(); close() });
  panel.querySelector("button").focus({ preventScroll:true });
  panel.scrollTop = 0;
  if (reduced()) sfx(special || o.trainerUp ? "win" : "ok");
  else sfx(o.firstToday ? "hit" : "ok");
  animateResult(panel, o, function () {
    if (!hold) timer = setTimeout(close, reduced() ? 2000 : o.trainerUp ? 1350 : 1100);
  });
}

// ---------- 詳しく記録（前の記録タブ） ----------
function viewDetail() {
  return '<div class="backbar"><button class="btn sec2" style="min-height:40px;font-size:14px" data-act="tab" data-v="home">← ホームへ</button><span class="small">時間・セット×回数×kg・別の日の記録</span></div>' + viewRecord();
}

// ---------- 成長 ----------
function weekSets(k) {
  var t = today(), m0 = weekStart(t), out = [];
  for (var w = 7; w >= 0; w--) {
    var a = addDays(m0, -7 * w), b = addDays(a, 6), c = 0;
    state.records.forEach(function (r) { if (exKeyOf(r.exercise) === k && r.date >= a && r.date <= b) c++ });
    out.push({ v: c, a: a });
  }
  return out;
}
function bars(k) {
  var ws = weekSets(k), mx = 1, last = ws.length - 1;
  ws.forEach(function (w) { if (w.v > mx) mx = w.v });
  return '<div class="bars" role="img" aria-label="週のセット数（8週前から今週まで）：' + ws.map(function (w) { return w.v }).join("、") + '">' +
    ws.map(function (w, i) {
      var h = Math.round(w.v / mx * 100), lab = i === last ? "今週（途中）" : label(w.a).replace(/（.）/, "") + "の週";
      return '<button class="bar' + (i === last ? " now" : "") + '" data-act="bar" data-v="' + lab + '：' + w.v + 'セット" aria-label="' + lab + ' ' + w.v + 'セット"><i style="height:' + h + '%"></i>' +
        (i === last || w.v === mx ? '<em style="bottom:calc(' + h + '% + 1px)">' + w.v + '</em>' : '') + '</button>';
    }).join("") + '</div><div class="bx"><span>8週前</span><span>今週</span></div>';
}
// 成長タブの種目カード（2026-12-20）：ゲームのバナーの型。上＝種目の色の帯（紋章・名前・担当トレーナー・Lv の札）、下＝暗い情報の板（力だめし・週のセット）
var GQTAB = { fire: "炎・上半身", water: "雫・体幹", wood: "双葉・下半身" };
function pips(k) {
  var ws = weekSets(k), last = ws.length - 1, CAP = 6;
  return '<div class="pips" role="img" aria-label="週のセット数（8週前から今週まで）：' + ws.map(function (w) { return w.v }).join("、") + '">' +
    ws.map(function (w, i) {
      var lab = i === last ? "今週（途中）" : label(w.a).replace(/（.）/, "") + "の週", n = Math.min(w.v, CAP), b = "";
      for (var j = 0; j < CAP; j++) b = '<i' + (j < n ? ' class="on"' : '') + '></i>' + b;
      return '<button class="pcol' + (i === last ? " now" : "") + '" data-act="bar" data-v="' + lab + '：' + w.v + 'セット" aria-label="' + lab + ' ' + w.v + 'セット"><em>' + (w.v || "") + '</em>' + b + '</button>';
    }).join("") + '</div><div class="pipx"><span>8週前</span><span>今週</span></div>';
}
function growthCard(k) {
  var e = EXK[k], t = today(), ts = state.tests.filter(function (x) { return x.ex === k }).sort(function (a, b) { return a.date < b.date ? -1 : 1 });
  var last = ts[ts.length - 1], prev = ts[ts.length - 2], cm = parse(t).getMonth() + 1, doneM = last && last.date.slice(0, 7) === t.slice(0, 7);
  var tb = '<div class="gp"><div class="gpl"><span class="plq">力だめし</span><span class="gps">' + e.test[0] + '</span></div>';
  if (last) {
    var diff = prev ? last.v - prev.v : null;
    tb += '<div class="gv"><b>' + last.v + '</b><span class="u">' + e.test[1] + '</span>' +
      (diff != null ? '<span class="dp' + (diff > 0 ? "" : " flat") + '">' + (diff > 0 ? "+" + diff + e.test[1] : diff === 0 ? "±0" : diff + e.test[1]) + '</span>' : '') + '</div>' +
      '<div class="gh2">' + ts.slice(-3).map(function (x) { return (parse(x.date).getMonth() + 1) + "月 " + x.v }).join(" → ") + '</div>';
  } else tb += '<div class="gh2">まだ挑戦していません。最初の数字が「来月の自分への挑戦状」になります。</div>';
  if (!doneM) tb += '<button class="gbtn" data-act="test" data-v="' + k + '">' + cm + '月の力だめしに挑戦</button>';
  tb += '</div>';
  var from = addDays(weekStart(t), -49), cnt = {};
  state.records.forEach(function (r) { if (exKeyOf(r.exercise) === k && r.date >= from && r.v) { var nm = vName(k, r.v) || "消した動画"; cnt[nm] = (cnt[nm] || 0) + 1 } });
  var vl = Object.keys(cnt).map(function (x) { return esc(x) + " " + cnt[x] + "回" }).join("・");
  var T = trOf(k);
  return '<section class="gq ec ' + e.el + '"><span class="gqtab">' + GQTAB[e.el] + '</span>' +
    '<div class="gqb">' + trialArt(k, trainerStage(k)) + '<span class="gqc" aria-hidden="true"><span>' + e.em + '</span></span>' +
    '<div class="gqt"><h3>' + e.n + '</h3><small>担当 ' + T.n + '</small></div><span class="gqlv">Lv.' + state.menus[k].lv + '</span></div>' +
    '<div class="gqd">' + tb +
    '<div class="gp"><div class="gpl"><span class="plq">週のセット</span><span class="gps">1マス＝1セット</span></div>' + pips(k) + '</div>' +
    (vl ? '<div class="gvl">この8週の動画：' + vl + '</div>' : '') + '</div></section>';
}
function calendar() {
  var t = today(), start = addDays(weekStart(t), -35), end = addDays(weekStart(t), 6);
  var h = '<div class="mcal">' + ["月", "火", "水", "木", "金", "土", "日"].map(function (w) { return '<span class="wd">' + w + '</span>' }).join("");
  for (var ds = start; ds <= end; ds = addDays(ds, 1)) {
    var p = parse(ds), d = p.getDate(), rs = ds <= t ? recsOn(ds) : [], k = rs.length ? exKeyOf(rs[0].exercise) : null, el = rs.length ? (k ? EXK[k].el : "other") : "";
    h += '<span class="d' + (rs.length ? " on " + el : "") + (ds === t ? " today" : "") + (ds > t ? " fut" : "") + '"' + (el === "other" ? ' style="background:' + ELC.other + '"' : '') + (rs.length ? ' aria-label="' + label(ds) + ' ' + rs.length + 'セット"' : '') + '>' +
      (d === 1 ? '<i class="mn">' + (p.getMonth() + 1) + '月</i>' : '') + d + (rs.length > 1 ? '<i class="s2">' + rs.length + '</i>' : '') + '</span>';
  }
  return h + '</div><div class="lg">' + EXORDER.map(function (x) { return '<span><i style="background:' + ELC[EXK[x].el] + '"></i>' + EXK[x].n + '</span>' }).join("") + '<span><i style="background:var(--acc)"></i>数字＝セット数</span></div>';
}
function recInfo(r) {
  var k = exKeyOf(r.exercise), vn = k && r.v ? vName(k, r.v) : "";
  return { k: k, el: k ? EXK[k].el : "other", nm: k ? EXK[k].n : r.exercise, vn: vn,
    sub: [r.round > 1 ? r.round + "セット目" : "", r.minutes ? r.minutes + "分" : "", r.mode === "sets" ? setsSummary(r.sets) : "", r.plus ? "＋" + r.plus + "回" : "", vn].filter(Boolean).join("・") };
}
function recRow(r, same) {
  var p = parse(r.date), I = recInfo(r);
  return '<button class="rrow ec ' + I.el + (same ? " same" : "") + '" data-act="recSheet" data-v="' + esc(r.id) + '" aria-label="' + label(r.date) + ' ' + esc(I.nm) + 'の記録を開く">' +
    '<span class="dd">' + (same ? "" : '<b>' + p.getDate() + '</b><small>' + JP[p.getDay()] + '</small>') + '</span>' +
    '<i class="rb"></i><span class="tx"><b>' + esc(I.nm) + '</b>' + (I.sub ? '<small>' + esc(I.sub) + '</small>' : '') + '</span>' +
    '<span class="fc" aria-hidden="true">' + faceOf(r.feeling) + '</span><i class="chev"></i></button>';
}
function recSheet(id, ask) {
  var r = state.records.filter(function (x) { return x.id === id })[0]; if (!r) return;
  var I = recInfo(r), f = FACES.filter(function (x) { return x[2] === r.feeling })[0];
  var rows = [["日付", label(r.date)], ["きつさ", f ? f[0] + " " + f[1] : faceOf(r.feeling)], r.round > 1 ? ["セット", r.round + "セット目"] : null, r.minutes ? ["時間", r.minutes + "分"] : null,
    r.mode === "sets" ? ["内容", setsSummary(r.sets)] : null, I.vn ? ["動画", I.vn] : null].filter(Boolean);
  layer('<div class="sheet recs ec ' + I.el + '" role="dialog" aria-modal="true" aria-label="記録"><div class="rh"><i class="rb"></i><h3>' + esc(I.nm) + '</h3></div>' +
    '<dl>' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>' }).join("") + '</dl>' +
    (ask
      ? '<div class="ask"><p>この記録を消します。元には戻せません。</p><div class="row"><button class="btn sec2 grow" data-act="recSheet" data-v="' + esc(id) + '">やめる</button><button class="btn danger grow" data-act="delRec" data-v="' + esc(id) + '">消す</button></div></div>'
      : '<button class="btn block" data-act="editRec" data-v="' + esc(id) + '">編集する</button>' +
        '<button class="tbtn del block" data-act="delAsk" data-v="' + esc(id) + '">この記録を消す</button>') +
    '</div>');
}
function viewGrowth() {
  var rs = state.records.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1) }), shown = ui.listAll ? rs : rs.slice(0, 15);
  var st = computeStreak(state.records, today());
  // 記録一覧：行をタップすると詳しい画面（そこで編集・削除）。一覧には編集・削除のボタンを並べない（2026-12-20）
  var list = "", pm = "", pd = "";
  shown.forEach(function (r) {
    var p = parse(r.date), m = p.getFullYear() + "-" + p.getMonth();
    if (m !== pm) { list += '<div class="rmon">' + (p.getMonth() + 1) + '月</div>'; pm = m; pd = "" }
    var same = r.date === pd; pd = r.date;
    list += recRow(r, same);
  });
  return dawnTeam() + EXORDER.map(growthCard).join("") +
    placePanel("star", "star", "星見の塔", "カレンダー", "直近6週・最長 " + st.best + "日連続", calendar()) +
    placePanel("log rlist", "log", "冒険日誌", "記録", "ぜんぶで" + rs.length + "件", (list || '<div class="small">まだ記録がありません</div>') +
    (rs.length > 15 ? '<button class="tbtn block more" data-act="listAll">' + (ui.listAll ? "たたむ" : "すべて見る（" + rs.length + "件）") + '</button>' : ''));
}
function testSheet(k) {
  var e = EXK[k];
  layer('<div class="sheet" role="dialog" aria-modal="true"><h3>' + e.em + ' ' + e.n + 'の力だめし</h3><div class="small" style="margin-bottom:8px">' + e.test[0] + '。毎月同じ形で測ると、先月の自分と比べられます。</div>' +
    '<div class="tnum"><input type="number" id="in-test" inputmode="numeric" min="1" max="999" placeholder="0"><b>' + e.test[1] + '</b></div>' +
    '<button class="btn block" style="margin-top:12px" data-act="saveTest" data-v="' + k + '">記録する</button><button class="btn sec2 block" style="margin-top:8px" data-act="closeLayer">やめる</button></div>');
  setTimeout(function () { var i = $("in-test"); if (i) i.focus() }, 300);
}

// ---------- コレクション：レジェンド3人とモンスター20体を1つの一覧に ----------
var REISHIA = [
  { title:"聖剣の少女", attr:"光", star:4, img:"base.webp" },
  { title:"蒼翼の戦乙女", attr:"水・光", star:6, img:"Azure.jpg", movie:"Azure.mp4" },
  { title:"黒焔の堕天姫", attr:"闇・火", star:6, img:"Regal.jpg", movie:"Regal.mp4" }
];
var REI_STORY = [
  "故郷の灯を守るため、星の紋章を胸に旅立った騎士。",
  "祈りに応えた水の精霊が、聖剣を蒼い槍と翼に変えた。",
  "呪いをその身に封じ、夜を切り開く黒焔の剣を手にした。"
];
function reishiaBack(i) {
  return '<span class="reiBack back' + i + '" role="img" aria-label="未獲得のカード・' + REISHIA[i].title + '"></span>';
}
function reiStatus(p,i) {
  return p.active === i ? "覚醒中" : p.eligible ? "覚醒できる" : "通常";
}
function reiGoal(p,i) {
  return LEGEND_WEEKS[p.saved.first && p.saved.first !== i ? 1 : 0];
}
// 条件を満たしたら選択先を案内する。タップしても進化・覚醒は確定しない。
function reishiaNext(t) {
  var p = reiProgress(t), title, detail, target = "";
  if (p.choose) {
    title = "レイシアの進化先を選ぶ";
    detail = "もう一方の姿も、続けると獲得できます";
  } else if (p.eligible && !p.active && (p.owned[1] || p.owned[2])) {
    if (!p.owned[1] || !p.owned[2]) target = p.owned[1] ? 1 : 2;
    title = target ? "レイシアの覚醒ができるよ" : "今日のレイシアを選ぶ";
    detail = target ? REISHIA[target].title + "のカードを見る" : "どちらも覚醒できます。切り替えも自由";
  } else if (p.owned[0] === t && !p.saved.day10) {
    title = "聖剣の少女・レイシアを獲得！";
    detail = "カードを見る";
    target = 0;
  } else return "";
  return homeRow("info", '<img class="hart rei" src="chara/reishia/base.webp" alt="">', "カード", title, detail, 'data-act="reiNext" data-v="' + target + '"');
}
function reiFace(p) { // 一覧に出す姿：今日の覚醒 → 先に選んだ姿 → 進化前
  return p.active || (p.owned[p.saved.first] ? p.saved.first : p.owned[1] ? 1 : 0);
}
function showReishia(i) {
  var p = reiProgress(today()), r = REISHIA[i], path = "chara/reishia/";
  if (!r) return;
  var have = p.owned[i], canPlay = have && r.movie && p.active === i, pick = i && p.choose;
  var art = !have ? reishiaBack(i) : canPlay ? '<video playsinline muted loop '+(reduced()?'preload="none"':'autoplay')+' poster="'+path+r.img+'" src="'+path+r.movie+'" aria-label="'+r.title+'"></video>' :
    '<img class="'+(i ? "" : "reiBase")+'" src="'+path+r.img+'" alt="'+r.title+'">';
  var note = !have ? (pick ? "進化前の姿も残ります。もう一方の姿も、あと"+Math.max(1,LEGEND_WEEKS[1]-p.weeks)+"週で獲得できます。" :
    !p.owned[0] ? "累計3日で出会えます。あと"+(3-p.total)+"日" :
    "連れて行って週3日できた週が、あと"+Math.max(1,reiGoal(p,i)-p.weeks)+"週で"+(p.saved.first ? "獲得できます" : "進化先を選べます")) :
    REI_STORY[i] + (i && !p.eligible ? " 今日の筋トレで覚醒できるようになります。" : "");
  var page = $("layer").querySelector(".reiSheet");
  if (!page) page = layer('<div class="reiSheet artSheet" role="dialog" aria-modal="true" aria-label="レイシアの分岐進化"></div>').firstChild;
  page.dataset.index = i;
  page.classList.remove("immersive");
  page.innerHTML = '<header><div><h2>'+r.title+'・レイシア</h2><small>'+RAR_NAME[3]+'　'+r.attr+'　'+(have ? (i ? reiStatus(p,i) : "獲得済み") : "未獲得")+'</small></div><button class="chip sm" data-act="closeLayer">閉じる</button></header>'+
    '<button class="reiArt '+(!have?"sealed":"")+'" data-act="reiFocus" aria-label="表示を切り替える">'+art+'</button>'+
    '<footer>'+(pick ? '<strong class="reiHint">'+(i===1 ? '蒼い翼を広げ、光の槍を構える姿' : '火の粉の中で黒焔の剣を構える姿')+'</strong>' : '')+'<p aria-live="polite">'+note+'</p>'+
    (have ? '<small>獲得 '+have.replace(/-/g,"/")+'　獲得後の筋トレ '+p.dates.filter(function(d){return d>=have}).length+'日</small>' : "")+
    (pick ? '<button class="btn block" data-act="reiChoose" data-v="'+i+'">この姿を先に獲得する</button>' : "")+
    (have && i && p.eligible ? '<button class="reiInvoke '+(canPlay ? 'chip sm' : 'btn block')+'" data-act="reiAwaken" data-v="'+i+'">'+(canPlay ? "演出をもう一度" : "今日はこの姿で覚醒する")+'</button>' : "")+
    (canPlay ? '<button class="chip sm reiPlay" data-act="reiPlay">再生</button>' : "")+
    '<div class="reiList">'+REISHIA.map(function (a,j) {return '<button class="chip sm" data-act="reiOpen" data-v="'+j+'" aria-pressed="'+(i===j)+'">'+a.title+'</button>'}).join("")+'</div></footer>';
  page.scrollTop = 0;
  var video = page.querySelector("video");
  if (video) {
    var play = page.querySelector(".reiPlay");
    video.onplay = function () { play.textContent = "一時停止" };
    video.onpause = function () { play.textContent = "再生" };
  }
  bindArtSwipe(page, function (step) { showReishia((i+step+REISHIA.length)%REISHIA.length) });
}
function bindArtSwipe(page, move) {
  var start;
  page.ontouchstart = function(e) { start = e.touches.length === 1 ? e.touches[0] : null };
  page.ontouchend = function(e) {
    if (!start || e.touches.length || (window.visualViewport && window.visualViewport.scale > 1)) return;
    var dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)*1.5) move(dx < 0 ? 1 : -1);
  };
}
// 演出は鑑賞画面の子要素だけで完結。閉じる・切り替えると一緒に破棄される。
function reiReveal(i) {
  var art = $("layer").querySelector(".reiArt");
  if (!art) return;
  sfx("win");
  var fx = document.createElement("span");
  fx.className = "reiReveal " + (i === 1 ? "azure" : "regal");
  fx.innerHTML = '<b>'+REISHIA[i].title+'　覚醒</b>';
  art.appendChild(fx);
  if (reduced() || !fx.animate) {
    setTimeout(function () { fx.remove() }, 900);
    return;
  }
  var title = fx.firstChild;
  title.animate([{opacity:0,transform:"translateY(10px)"},{opacity:1,transform:"none"}],
    {duration:360,delay:800,fill:"backwards"});
  var ring = document.createElement("i");
  fx.appendChild(ring);
  ring.animate([{transform:"scale(1.4) rotate(-60deg)",opacity:0},
    {transform:"scale(.38) rotate(0deg)",opacity:1,offset:.64},
    {transform:"scale(2.3) rotate(35deg)",opacity:0}],{duration:1320,fill:"forwards"});
  for (var j=0; j<34; j++) {
    var spark = document.createElement("i"), angle = j*2.4;
    fx.appendChild(spark);
    var x = Math.cos(angle), y = Math.sin(angle);
    var end = i === 1 ? [x*240,y*240] : [x*165,-75-205*Math.abs(y)];
    spark.animate([
      {transform:"translate("+x*210+"px,"+y*210+"px)",opacity:0},
      {opacity:1,offset:.22},
      {transform:"translate(0,0) scale(.6)",offset:.52,opacity:1},
      {transform:"translate("+end[0]+"px,"+end[1]+"px) scale(1.3)",opacity:0}
    ],{duration:1500,delay:j*4,fill:"both"});
  }
  fx.animate([{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.75},{opacity:0}],2100)
    .onfinish = function () { fx.remove() };
}
function watchReishiaDate() {
  var day = today(), timer;
  function check() {
    if (day !== today()) {
      day = today();
      if (ui.tab === "home" && !$("layer").firstChild) renderView();
      if (ui.tab === "box") {
        var page = $("layer").querySelector(".reiSheet");
        renderView();
        if (page && !ui._closing) showReishia(Number(page.dataset.index));
      }
    }
    clearTimeout(timer);
    timer = setTimeout(check, Math.max(1000, parse(addDays(day,1)).getTime()-Date.now()+50));
  }
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  check();
}
// 和の神の物語。累計6日で降臨、その後は週3日できた週で進化する。報酬・トレーナーLvとは独立。
var AMATERASU = [
  { stage:"進化前", title:"最初の一糸", art:"thread", alt:"掌の小さな太陽から金の糸を引く姿",
    story:"三人が守ってきた小さな太陽。アマテラスがそっと指を添えると、光が一本の糸になった。" },
  { stage:"中間", title:"朝焼けの天衣", art:"weave", alt:"糸巻きを掲げ、朝焼けの天衣をなびかせて舞う姿",
    story:"糸巻きを高く掲げて、アマテラスが舞い上がる。夜の色を映した天衣に、ひと筋の朱が走った。" },
  { stage:"進化後", title:"日輪の織機", art:"sun", alt:"髪をほどき、日輪の織機で朝焼けを織る姿",
    story:"ホムラが天の門を押し開く。アマテラスが最後の糸を通すと、山の向こうまで朝焼けが広がった。" }
];
var AMA_GOAL = ["降臨", "進化", "最終進化"];
function amaSrc(i, small) { return "chara/heroes/amaterasu/" + AMATERASU[i].art + (small ? "-small" : "") + ".webp" }
// 次の筋トレで新しい姿に届くときだけ、演出の絵を先に読む。
function prepareAmaArt() {
  var p = amaProgress(today());
  if (!p.need || p.left > 1 || (navigator.connection && navigator.connection.saveData)) return;
  [p.stage - 1, p.stage].forEach(function (i) { if (i >= 0) new Image().src = amaSrc(i) });
}
// 演出を見終えた（スキップも含む）ところで既読にする。途中でアプリを閉じたら、ホームとコレクションから見られる。
function playAma(list, opt, done) {
  showAmaFx(list, { box: opt.box, seen: amaMarkSeen }, done);
}
function openAmaBox(i) {
  ui.boxFilter = "all";
  go("box");
  $("amaterasu").scrollIntoView({ block: "center", behavior: "instant" });
  showAmaterasu(i);
}
function amaNext() {
  var list = amaUnseen();
  if (!list.length) return "";
  return homeRow("info", homeArt("loom"), "カード", list[0] ? "アマテラスが" + AMA_GOAL[list[0]] + "できるよ" : "アマテラスが降臨するよ", "タップで演出を見る", 'data-act="amaNew"');
}
function amaSoundLabel() { return "効果音 " + (state.settings.sound ? "オン" : "オフ") } // 初期値はオフ。無音の理由がこの画面で分かるようにする
// 動くカード（js/ama-live.js）。解放済みの「朝焼けの天衣」だけ。動きを減らす設定・通信量の節約中は、押すまで動かさない。
var AMA_LIVE = 1, _amaLive = null;
function amaLive(page, i, open) {
  if (!window.mountAmaLive) return;
  if (_amaLive) _amaLive.stop();
  _amaLive = null;
  var btn = page.querySelector(".amaMove");
  btn.hidden = !open || i !== AMA_LIVE;
  if (btn.hidden) return;
  _amaLive = mountAmaLive(page.querySelector(".reiArt img"), {
    still: reduced() || !!(navigator.connection && navigator.connection.saveData),
    on: function (s) { btn.hidden = s === "fail"; btn.textContent = s === "play" ? "一時停止" : s === "load" ? "準備中…" : "動かす" }
  });
}
function showAmaterasu(i) {
  var a = AMATERASU[i];
  if (!a) return;
  var p = amaProgress(today()), open = i < p.seen, ready = !open && i < p.stage;
  var page = $("layer").querySelector(".amaSheet");
  if (!page) {
    page = layer('<section class="artSheet amaSheet" role="dialog" aria-modal="true" aria-label="和の神・アマテラス"></section>').firstChild;
    page.innerHTML = '<header><div><h2>アマテラス</h2><small aria-live="polite"></small></div><button class="chip sm" data-act="closeLayer">閉じる</button></header>' +
      '<button class="reiArt" data-act="reiFocus"><img alt=""></button>' +
      '<footer><p aria-live="polite"></p><div class="amaTools"><button class="chip sm amaPlay"></button><button class="chip sm amaMove" data-act="amaMove" hidden></button><button class="chip sm" data-act="amaSound">' + amaSoundLabel() + '</button></div><div class="reiList" role="group" aria-label="アマテラスの姿">' +
      AMATERASU.map(function (form,j) {
        return '<button class="chip sm" data-act="amaOpen" data-v="'+j+'">'+form.stage+'</button>';
      }).join("") + '</div><a class="dawnLink" href="mock/amaterasu.html?v=7">演出と動くカードを体験する<span>保存なし ›</span></a></footer>';
  }
  var img = page.querySelector("img"), play = page.querySelector(".amaPlay");
  page.classList.toggle("amaSealed", !open);
  img.alt = open ? a.alt : "まだ見ぬ姿の影";
  img.parentNode.setAttribute("aria-label", img.alt+"。絵だけの表示を切り替える");
  img.src = amaSrc(i, !open);
  page.querySelector("small").textContent = open ? a.title + "　獲得 " + p.saved["day" + AMA_DAYS[i]].replace(/-/g, "/") : "未解放";
  page.querySelector("p").textContent = open ? a.story : ready ? AMA_HOW[i] + "、達成しました。" :
    !i ? "累計6日の筋トレで降臨します。あと" + p.left + "日" :
    !p.stage ? "降臨のあと、ボス戦に連れて行って週3日できると育ち、" + AMA_GOAL[i] + "します。" :
    "連れて行って週3日できた週が、あと" + Math.max(1, LEGEND_WEEKS[i - 1] - p.total) + "週で" + AMA_GOAL[i] + "します。";
  play.hidden = !open && !ready;
  play.textContent = open ? "演出をもう一度" : AMA_GOAL[i] + "の演出を見る";
  play.setAttribute("data-act", open ? "amaReplay" : "amaNew");
  play.setAttribute("data-v", i);
  amaLive(page, i, open);
  page.querySelectorAll("[data-act=amaOpen]").forEach(function (btn,j) {
    btn.setAttribute("aria-pressed", i === j);
    if (i === j && !page.classList.contains("immersive")) btn.focus({preventScroll:true});
  });
  function move(step) { showAmaterasu((i+step+AMATERASU.length)%AMATERASU.length) }
  bindArtSwipe(page, move);
  page.onkeydown = function(e) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowRight" ? 1 : -1);
    }
  };
}
function cardFace(r, img, off) { // カード1枚の見た目。img が無ければ裏面
  return '<span class="kc k' + r + (img ? '' : ' back') + (off ? ' off' : '') + '">' + (img || '') + '<i>' + RAR_NAME[r] + '</i></span>';
}
function evoLeft(n) { return "進化まで あと" + n + "週" }
// 一覧の1枚：{ id, r, own, act, v, name, note, face, hot }。レジェンドは1人1枚で、別の姿は開いた先で見せる。
function legendCards() {
  var rp = reiProgress(today()), ap = amaProgress(today()), fresh = ap.stage > ap.seen, f = reiFace(rp);
  function img(src) { return '<img src="' + src + '" alt="" loading="lazy">' }
  return [
    { id:"reishia", own:!!rp.owned[0], act:"reiOpen", v:rp.choose ? 1 : f, name:"レイシア", how:"累計3日", hot:rp.choose,
      note:rp.choose ? "進化先を選べます" : rp.active ? "覚醒中" : rp.saved.day20 ? (rp.eligible ? "覚醒できます" : "進化ずみ") :
        evoLeft(Math.max(1, LEGEND_WEEKS[rp.saved.day10 ? 1 : 0] - rp.weeks)), face:img("chara/reishia/" + REISHIA[f].img) },
    { id:"amaterasu", own:!!ap.stage, act:fresh ? "amaNew" : "amaOpen", v:Math.max(0, ap.seen - 1), name:ap.seen ? "アマテラス" : "？？？", how:"累計6日", hot:fresh,
      note:fresh ? AMA_GOAL[ap.seen] + "できます" : ap.need ? evoLeft(ap.left) : "進化ずみ", face:ap.seen ? img(amaSrc(ap.seen - 1, true)) : "" }
  ].concat(memProgress(today()).map(function (p) {
    return { id:p.id, own:!!p.day, act:"memOpen", v:p.id, name:p.card.n, how:p.card.how, hot:!p.seen, note:p.seen ? "記念カード" : "新しいカード",
      face:memArt(p.card), left:p.count.map(function (x) { return EXK[x.k].n + " " + x.n + " / " + x.need + "日" }).join("　") };
  })).map(function (c) { c.r = 3; return c });
}
// 記念カード。進化もボス戦もなく、絵と物語を楽しむ1枚
function memArt(c) { return '<img class="' + c.id + '" src="chara/memory/' + c.art + '.webp" alt="" loading="lazy">' }
function memUnseen() { return memProgress(today()).filter(function (p) { return p.day && !p.seen }) }
function showMemory(id, isNew) {
  var p = memProgress(today()).filter(function (x) { return x.id === id })[0];
  if (!p || !p.day) return;
  isNew = isNew || !p.seen;
  if (isNew) { memMarkSeen(id); render(); sfx("win") }
  cardSheet((isNew ? '<div class="memNew">' + p.card.how + '、達成！</div>' : '') + cardFace(3, memArt(p.card)) + '<h2>' + p.card.n + '</h2><small>' + p.card.who + '・記念カード</small><p>' + p.card.t + '</p>' +
    '<p class="memDay">' + p.day.replace(/-/g, "/") + ' に出会いました</p>');
  $("layer").querySelector(".cardSheet").classList.add("memSheet");
  if (isNew) $("layer").querySelector(".cardSheet").classList.add("memMeet");
}
function monsterCards() {
  return MONSTERS.map(function (m) {
    var o = state.mon.owned[m.id];
    return { id:m.id, r:m.r, own:!!o, act:"monDetail", v:m.id, name:o ? monName(m.id, o.evo) : "", how:m.r === 2 ? "週5日目" : "週3日目",
      note:o ? monNote(m, o) : "", face:monArt(m.id, { evo:o && o.evo }) };
  });
}
function monNote(m, o) { return o.evo ? "進化ずみ" : evoLeft(Math.max(1, EVO_WEEKS[m.r] - monWeeks(o))) }
function allCards() { return legendCards().concat(monsterCards()).sort(function (a, b) { return b.r - a.r }) }
function cardTile(c) {
  if (!c.own) return '<button class="shut" id="' + c.id + '" data-act="cardLocked" data-v="' + c.id + '" aria-label="まだ出会っていない' + RAR_NAME[c.r] + 'カード。' + c.how + 'で出会える">' +
    cardFace(c.r, c.r === 3 ? "" : c.face, true) + '<b>？？？</b><small>' + c.how + 'で出会える</small></button>';
  return '<button id="' + c.id + '" data-act="' + c.act + '" data-v="' + c.v + '">' + cardFace(c.r, c.face) + '<b>' + esc(c.name) + '</b><small' + (c.hot ? ' class="hot"' : '') + '>' + c.note + '</small></button>';
}
function viewBox() {
  var all = allCards(), f = ui.boxFilter, list = all.filter(function (c) { return f === "all" || c.r === Number(f) });
  var have = list.filter(function (c) { return c.own }), none = list.filter(function (c) { return !c.own });
  function done(rs) { return all.every(function (c) { return c.own || rs.indexOf(c.r) < 0 }) }
  var over = [[[0, 1], "3"], [[2], "5"]].filter(function (x) { return done(x[0]) }).map(function (x) { return "週" + x[1] + "日目" });
  return placePanel("den", "den", "森のすみか", "コレクション", all.filter(function (c) { return c.own }).length + " / " + all.length + "枚",
    '<div class="colRules"><div><b>頑張ると手に入る</b>週3日目に1枚。週5日目は超レア</div><div><b>連れて行くと進化する</b>ボス戦の3枚が、週3日で育つ</div></div>' +
    '<div class="bfil" role="group" aria-label="レア度で絞り込む">' + [["all", "すべて"], ["3", RAR_NAME[3]], ["2", RAR_NAME[2]], ["1", RAR_NAME[1]], ["0", RAR_NAME[0]]].map(function (x) {
      return '<button class="chip sm" data-act="filter" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>';
    }).join("") + '</div>' +
    (have.length ? '<div class="colCards">' + have.map(cardTile).join("") + '</div>' : '<p class="colNote">' + (f === "all" ? "最初のカードは、筋トレ3日目にやってきます。" : "このレア度のカードは、まだありません。") + '</p>') +
    (over.length ? '<p class="colNote">' + over.join("と") + 'のカードは全部そろいました。かわりにトレーナーへ200 EXP。</p>' : '')) +
    (none.length ? placePanel("altar", "altar", "封印の祭壇", "まだ見ぬカード", "あと" + none.length + "枚", '<div class="colCards">' + none.map(cardTile).join("") + '</div>') : '');
}
function cardSheet(html) { // 開いている間の姿の切り替えは、中身だけ差し替える
  var sheet = $("layer").querySelector(".cardSheet");
  if (!sheet) sheet = layer('<div class="sheet cardSheet" role="dialog" aria-modal="true" aria-label="カード"></div>').firstChild;
  sheet.innerHTML = html + '<button class="btn sec2 block" data-act="closeLayer">閉じる</button>';
}
function cardLocked(id) {
  var c = allCards().filter(function (x) { return x.id === id })[0];
  if (!c) return;
  cardSheet(cardFace(c.r, c.r === 3 ? "" : c.face, true) + '<h2>？？？</h2><p>' + (c.r === 3 ? c.how + "で必ず出会えます。" + (c.left ? "<br>いま　" + c.left : "") :
    c.r === 2 ? "1週間に5日できると、超レアが1枚届きます。" : "1週間に3日できると、まだ持っていない1枚が届きます。") + '</p>');
}
function monDetail(id, i) {
  var m = monById(id), o = state.mon.owned[id]; if (!m || !o) return;
  i = i === undefined ? (o.evo ? 1 : 0) : Number(i) && o.evo ? 1 : 0;
  cardSheet(cardFace(m.r, monArt(id, { evo:i })) + '<h2>' + esc(monName(id, i)) + '</h2><small>' + RAR_NAME[m.r] + '・' + EM[m.el][1] + '</small><p>' + esc(m.t) + '</p>' +
    '<div class="cardForms"><button data-act="monDetail" data-v="' + id + '" data-i="0" aria-pressed="' + !i + '">' + cardFace(m.r, monArt(id)) + '最初の姿</button>' +
    '<button data-act="monDetail" data-v="' + id + '" data-i="1" aria-pressed="' + !!i + '"' + (o.evo ? '' : ' disabled') + '>' +
    cardFace(m.r, monArt(id, { evo:1 }), !o.evo) + (o.evo ? '進化の姿' : monNote(m, o)) + '</button></div>');
}
// 体験版は本番データに触れず、リンクから効果音の初期値だけ受け取る。
function dawnTrialUrl(k) {
  return "mock/dawn.html?v=3&amp;sound=" + (state.settings.sound ? "1" : "0") + (k ? "&amp;trainer=" + k : "");
}
function dawnTeam() {
  var p = trainerProgress();
  return placePanel("camp teamCard", "camp", "旅の野営地", "夜明けを運ぶ三人", "共通 Lv." + p.lv,
    '<p>小さな太陽を、東の山の頂へ。休む日は三人が交代で火を守ります。</p>' +
    '<div class="dawnRoster">' + EXORDER.map(function (k) {
      var t = trOf(k);
      return '<button class="ec ' + EXK[k].el + '" data-act="trainerDetail" data-v="' + k + '" aria-label="' + t.n + 'の物語を見る">' +
        trainerArt(k, trainerStage(k)) + '<b>' + t.n + '<i class="chev"></i></b><small>' + t.titles[trainerStage(k)] + '</small></button>';
    }).join("") + '</div>' +
    '<div class="gauge"><i style="width:' + p.cur + '%"></i></div>' +
    '<details><summary>トレーナーの成長<span>次のLvまで ' + (100-p.cur) + ' EXP</span></summary>' +
    '<p>どの種目でも3人が一緒に成長します。1日の最初の記録で20 EXP、2回目からは10 EXP。週3日目はさらに100 EXP。100 EXPごとに共通レベルが上がります。</p></details>' +
    '<a class="dawnLink" href="' + dawnTrialUrl() + '">進化を体験する<span>保存なし ›</span></a>');
}
// 本番で進化するのは、いまは3人とも1章まで（trainerStage）。全段階を試す体験版は記録にも設定にも書き込まない。
function dawnProfile(k, i) {
  var t = trOf(k);
  return '<div class="dawnScene">' + trainerArt(k, i) + '</div>' +
    '<div class="dawnStory" aria-live="polite"><small>' + EXK[k].rec + '担当　' + DAWN_FORMS[i] +
    (i === 2 ? '　奥義「' + t.move + '」' : '') + '</small>' +
    '<h2>' + t.titles[i] + '・' + t.n + '</h2><p>' + t.scenes[i] + '</p></div>';
}
function trainerDetail(k) {
  if (!EXORDER.includes(k)) k = trKey();
  var sheet = $("layer").querySelector(".dawnSheet");
  if (!sheet) sheet = layer('<section class="sheet dawnSheet" role="dialog" aria-modal="true" aria-label="夜明けを運ぶ三人"></section>').firstChild;
  sheet.className = "sheet dawnSheet ec " + EXK[k].el;
  sheet.innerHTML = '<div class="dawnHeading"><b>夜明けを運ぶ三人</b><button class="tbtn" data-act="closeLayer">閉じる</button></div>' +
    '<div class="dawnTabs" role="group" aria-label="トレーナー">' + EXORDER.map(function (key) {
      return '<button class="ec ' + EXK[key].el + '" data-act="trainerDetail" data-v="' + key + '" aria-pressed="' + (k === key) + '">' + trOf(key).n + '</button>';
    }).join("") + '</div>' + dawnProfile(k, trainerStage(k)) +
    (trainerStage(k) ? '<button class="btn sec2 block" data-act="chapReplay" data-v="' + k + '">進化をもう一度見る</button>' : '') +
    '<a class="dawnLink" href="' + dawnTrialUrl(k) + '">' + trOf(k).n + 'の進化を体験<span>保存なし ›</span></a>';
  sheet.querySelector('[aria-pressed=true]').focus({preventScroll:true});
}

// ---------- 設定 ----------
function viewSet() {
  var h = "", b;
  EXORDER.forEach(function (k) {
    var e = EXK[k], mn = state.menus[k], vs = mn.videos;
    b = vs.map(function (v, i) {
        return '<div class="vrow"><a class="vp" href="' + ytUrl(v.id) + '" target="_blank" rel="noopener" aria-label="' + esc(v.t) + 'を開く">▶</a><div class="vt"><b>' + esc(v.t) + '</b><small>' + [v.ch, v.min ? v.min + "分" : ""].filter(Boolean).map(esc).join("・") + '</small></div>' +
          '<button class="vd" data-act="delv" data-v="' + k + '" data-i="' + i + '" aria-label="' + esc(v.t) + 'を消す">✕</button></div>';
      }).join("") +
      '<button class="addv" data-act="addv" data-v="' + k + '">＋ 動画を足す</button>' +
      '<div class="lad"><b>あと' + plusReps(k) + '回</b>　動画のあとに、余力があれば足す回数<span class="small" style="display:block">' + (plusLeft(k) ? 'あと' + plusLeft(k) + '日できたら、' + PLUS[mn.lv] + '回に増えます' : 'これ以上は増えません') + '</span></div>' +
      (mn.weight ? '<div class="lad"><b>重り</b>　' + esc(mn.weight) + '</div>' : '');
    h += placePanel("menu ec " + e.el, k, TRIAL[e.el], e.n, "動画 " + vs.length + "本", b);
  });
  var t = state.settings.theme;
  h += '<p class="colNote">動画は今日の番で選べます。最初に出るのは、前回と違う動画です。</p>' +
    placePanel("work", "work", "工房", "画面と音", "", '<div class="sr2">テーマ</div><div class="seg" role="group" aria-label="テーマ">' +
    [["auto", "自動"], ["dark", "ダーク"], ["light", "ライト"]].map(function (x) { return '<button data-act="theme" data-v="' + x[0] + '" aria-pressed="' + (t === x[0]) + '">' + x[1] + '</button>' }).join("") + '</div>' +
    '<div class="sr2" style="margin-top:8px">効果音<button class="btn sec2" style="min-height:40px;font-size:14px" data-act="sound">' + (state.settings.sound ? "オン" : "オフ") + '</button></div>' +
    '<div class="sr2">音だけ確認<button class="btn sec2" style="min-height:40px;font-size:14px" data-act="soundCheck">鳴らす</button></div><p class="small" id="audioState" role="status"></p>') +
    placePanel("vault", "vault", "宝物庫", "バックアップ", "記録はこの端末の中だけ",
    '<div class="sr2">入るもの<span>記録・コレクション・トレーナー・種目と動画・力だめし</span></div><div class="row"><button class="btn sec2" style="flex:1" data-act="export">書き出す</button><button class="btn sec2" style="flex:1" data-act="import">読み込む</button></div><input type="file" id="file" accept="application/json,.json" hidden>') +
    // 前の版は、その頃から使っている人だけに出す
    (state.records.some(function (r) { return r.date < "2026-12-14" }) ? '<a class="linkb oldv" href="v1/">前の版の画面を開く（記録は同じものを使います）</a>' : '');
  return h;
}
function addSheet(k) {
  layer('<div class="sheet" role="dialog" aria-modal="true"><h3>' + EXK[k].em + ' ' + EXK[k].n + 'の動画を足す</h3>' +
    '<div class="fld" id="f-url">YouTube のリンク<input type="text" id="in-url" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"><div class="err">YouTube のリンク（youtube.com か youtu.be）を貼ってください</div><div class="hint">共有ボタンの「コピー」で取ったリンクでOK。名前は自動で入ります。</div></div>' +
    '<div class="fld">名前（短く）<input type="text" id="in-name" maxlength="40" placeholder="例：地獄編"></div>' +
    '<div class="fld">長さ（分・なくてもOK）<input type="number" id="in-min" inputmode="numeric" min="1" max="60"></div>' +
    '<button class="btn block" data-act="savev" data-v="' + k + '">足す</button><button class="btn sec2 block" style="margin-top:8px" data-act="closeLayer">やめる</button></div>');
  var inp = $("in-url");
  inp.addEventListener("input", function () {
    var id = ytId(inp.value); $("f-url").classList.remove("invalid");
    if (!id || $("in-name").value) return;
    // 名前の自動入力：YouTube に動画のリンクだけを問い合わせる（記録は送らない）
    fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(ytUrl(id)))
      .then(function (r) { return r.ok ? r.json() : null })
      .then(function (j) { var nm = $("in-name"); if (j && j.title && nm && !nm.value) { nm.value = j.title.replace(/【[^】]*】/g, "").trim().slice(0, 40); nm.dataset.t = j.title; nm.dataset.ch = j.author_name || "" } })
      .catch(function () {});
  });
}

// ---------- 操作 ----------
var ACT = {
  tab: function (el) { sfx("tap"); go(el.dataset.v) },
  detail: function () { ui.rec = newRec(); go("record") },
  open: function () { TS.opened = { k: curEx(), date: today() }; tsave(); setTimeout(function () { render() }, 600) },
  novideo: function () { TS.opened = { k: curEx(), date: today(), nv: 1 }; tsave(); render() },
  undo: function () { TS.opened = null; tsave(); render() },
  pick: function (el) { TS.pick = { k: el.dataset.v, d: today() }; tsave(); render() },
  vsel: function (el) { TS.vsel[curEx()] = { d: today(), i: +el.dataset.i }; tsave(); render() },
  again: function (el) { var k = el.dataset.v; TS.opened = { k: k, date: today(), round: roundsOn(today(), k) + 1 }; tsave(); setTimeout(function () { render() }, 600) },
  againnv: function (el) { var k = el.dataset.v; TS.opened = { k: k, date: today(), round: roundsOn(today(), k) + 1, nv: 1 }; tsave(); render() },
  reviewResult: function (el) { replayResult(todayResult(), el) },
  feel: function (el) { el.classList.add("pop"); recordFace(+el.dataset.v) },
  newb: function () { var id = state.mon.newBuddy; delete state.mon.newBuddy; save(); go("box"); if (id && state.mon.owned[id]) monDetail(id) },
  trial: function () { var k = curEx(); TS.trial = curTrial(k) ? null : { k: k, d: today(), plus: 1 }; tsave(); render() },
  party: function () { ui.party = battleNow(today()).party.slice(); partySheet() },
  partySel: function (el) {
    var id = el.dataset.v, i = ui.party.indexOf(id), y = el.closest(".cardSheet").scrollTop;
    if (i >= 0) ui.party.splice(i, 1); else if (ui.party.length < 3) ui.party.push(id);
    else { snack("先に、外すカードをタップしてね"); return }
    partySheet(); $("layer").querySelector(".cardSheet").scrollTop = y;
  },
  partySet: function () { if (setParty(ui.party)) { closeLayer(); render() } },
  btInfo: function (el) { btInfo(el.dataset.v) },
  bar: function (el) { snack(el.dataset.v) },
  test: function (el) { testSheet(el.dataset.v) },
  saveTest: function (el) {
    var v = parseInt(($("in-test") || {}).value, 10); if (!(v > 0 && v < 1000)) { snack("数字を入れてね"); return }
    addTest(el.dataset.v, v); closeLayer(); render(); confetti(40); snack("力だめしを記録しました");
  },
  "save": function () { saveRec() },
  cancelEdit: function () { ui.rec = newRec(); go("growth") },
  recSheet: function (el) { recSheet(el.dataset.v) },
  delAsk: function (el) { recSheet(el.dataset.v, true) },
  editRec: function (el) {
    closeLayer();
    var r = state.records.filter(function (x) { return x.id === el.dataset.v })[0]; if (!r) return;
    var n = newRec(); n.editId = r.id; n.date = r.date; n.feel = r.feeling;
    if (EXERCISES.indexOf(r.exercise) >= 0) n.ex = r.exercise; else { n.ex = "その他"; n.exFree = r.exercise }
    if (r.mode === "sets" && r.sets) { n.mode = "sets"; n.sets = r.sets.map(function (s) { return { kg: s.kg || "", reps: s.reps || "", done: false } }) }
    else { n.mode = "quick"; if (r.minutes) { if (MINS.indexOf(r.minutes) >= 0) n.min = r.minutes; else { n.minFree = true; n.minVal = String(r.minutes) } } }
    ui.rec = n; go("record");
  },
  delRec: function (el) {
    forgetResult(el.dataset.v);
    deleteRecord(el.dataset.v); closeLayer(); render(); snack("記録を消しました");
  },
  listAll: function () { ui.listAll = !ui.listAll; renderView() },
  closeLayer: function () { closeLayer() },
  filter: function (el) { ui.boxFilter = el.dataset.v; renderView() },
  reiNext: function (el) {
    go("box");
    showReishia(el.dataset.v !== "" ? Number(el.dataset.v) : reiFace(reiProgress(today())) || 1);
  },
  reiChoose: function (el) {
    var i = Number(el.dataset.v);
    if (!chooseReishia(i)) return;
    renderView(); showReishia(i); snack(REISHIA[i].title + "を獲得！　" + evoGain("reishia", 1));
  },
  reiAwaken: function (el) {
    var i = Number(el.dataset.v);
    if (!awakenReishia(i)) { showReishia(i); return }
    renderView();
    showReishia(i);
    reiReveal(i);
  },
  reiFocus: function (el) { el.closest(".artSheet").classList.toggle("immersive") },
  reiPlay: function (el) {
    var v = el.closest(".reiSheet").querySelector("video");
    if (v.paused) v.play().catch(function () { snack("動画を再生できませんでした") });
    else v.pause();
  },
  memOpen: function (el) { showMemory(el.dataset.v) },
  memNew: function () { var p = memUnseen()[0]; if (!p) return; ui.boxFilter = "all"; go("box"); showMemory(p.id) },
  amaOpen: function (el) { showAmaterasu(Number(el.dataset.v)) },
  amaNew: function () {
    var list = amaUnseen();
    if (list.length) playAma(list, {}, function () { openAmaBox(list[list.length - 1]) });
  },
  amaSound: function (el) { state.settings.sound = !state.settings.sound; save(); el.textContent = amaSoundLabel(); sfx("ok") },
  amaMove: function () { if (_amaLive) _amaLive.toggle() },
  amaReplay: function (el) {
    var i = Number(el.dataset.v);
    playAma([i], {}, function () { showAmaterasu(i) });
  },
  reiOpen: function (el) { showReishia(Number(el.dataset.v)) },
  monDetail: function (el) { monDetail(el.dataset.v, el.dataset.i) },
  cardLocked: function (el) { cardLocked(el.dataset.v) },
  trainerDetail: function (el) { trainerDetail(el.dataset.v) },
  chapRead: function () {
    var k = chapterNow();
    if (k === "push") chapPlay(CHAP_OPENING, false, function () { state.mon.chapter.read = 1; save(); render() });
    else if (k) chapPlay(chapScenes(CHAPTERS[k].opening), false, function () {});
  },
  chapPick: function (el) {
    ui.chapPick = el.dataset.v; renderView();
    var b = $("view").querySelector('[data-act=chapPick][data-v="' + ui.chapPick + '"]'); if (b) b.focus({ preventScroll: true });
  },
  chapStart: function (el) {
    if (!startChapter(el.dataset.v)) return;
    ui.chapPick = ""; render(); ACT.chapRead();
  },
  chapStorm: function () {
    var k = chapterNow(), count = chapterProgress(k).count;
    new Image().src = dawnSrc(1);
    // 先に保存する。演出の途中で閉じても、進化は残る
    function evolve() { if (evolveChapter(k)) { render(); chapShow(k) } }
    if (k === "push") chapStorm(count, evolve);
    else if (k) chapPlay(chapScenes(CHAPTERS[k].climax(count)), true, evolve);
  },
  chapReplay: function (el) { chapShow(el.dataset.v) },
  mail: function () { openMail(true) },
  mailOpen: function (el) { mailRead(el.dataset.v) },
  mailBack: function () { openMail(false) },
  mailGet: function (el) { var x = mailReceive(el.dataset.v); if (!x) return; render(); showGet([x]) },
  mailAll: function () { var a = mailReceiveAll(); if (!a.length) { snack("受け取れるものはありません"); return } render(); showGet(a) },
  getToBox: function () { closeLayer(); go("box") },
  soundCheck: function () { checkAudio($("audioState")) },
  sound: function () { state.settings.sound = !state.settings.sound; save(); renderView(); sfx("ok") },
  theme: function (el) { state.settings.theme = el.dataset.v; save(); applyTheme(); renderView() },
  "export": function () { dl(); snack("バックアップを書き出しました") },
  "import": function () { var f = $("file"); if (f) f.click() },
  addv: function (el) { addSheet(el.dataset.v) },
  savev: function (el) {
    var k = el.dataset.v, vid = ytId($("in-url").value), nm = $("in-name"), vs = state.menus[k].videos;
    if (!vid) { $("f-url").classList.add("invalid"); $("in-url").focus(); return }
    if (vs.some(function (x) { return x.id === vid })) { snack("その動画はもう入っています"); return }
    var name = nm.value.trim() || "動画" + (vs.length + 1), mins = parseInt($("in-min").value, 10);
    vs.push(cleanVid({ id: vid, t: nm.dataset.t || name, s: name, ch: nm.dataset.ch || "", min: mins > 0 ? mins : 0 }));
    save(); closeLayer(); render(); snack(EXK[k].n + "に「" + name + "」を足しました");
  },
  delv: function (el) {
    var k = el.dataset.v, i = +el.dataset.i, vs = state.menus[k].videos;
    if (vs.length <= 1) { snack("最後の1本は消せません（先に別の動画を足す）"); return }
    if (!confirm("「" + vs[i].t + "」を消しますか？（これまでの記録は消えません）")) return;
    vs.splice(i, 1); delete TS.vsel[k]; tsave(); save(); render();
  }
};
// 詳しく記録の画面で使う、前の版の操作（モード・種目・時間・セット・タイマー）
["mode", "pickEx", "pickMin", "pickMinFree", "pickFeel", "setDate", "copyPrev", "addSet", "rmSet", "doneSet", "tmPreset", "tmToggle", "tmReset"].forEach(function (k) { ACT[k] = OLDACT[k] });

// ---------- init ----------
function boot() {
  initState(); watchReishiaDate(); tload(); applyTheme(); ui.rec = newRec(); ui.timer.preset = state.settings.timerSec; ui.timer.total = ui.timer.left = ui.timer.preset;
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    var f = ACT[el.dataset.act]; if (f) f(el, e);
  });
  document.addEventListener("input", function (e) { var el = e.target.closest("[data-in]"); if (el) onInput(el) });
  document.addEventListener("change", function (e) {
    if (e.target.id === "file") {
      var f = e.target.files[0]; if (!f) return;
      var fr = new FileReader(); fr.onload = function () {
        var r = importData(fr.result); if (!r.ok) { snack(r.msg); return }
        if (!confirm(r.n + "件の記録で現在のデータを置き換えます。よろしいですか？")) return;
        applyImport(r.d); forgetResult(); ui.rec = newRec(); applyTheme(); render(); snack(r.n + "件を読み込みました");
      }; fr.readAsText(f); e.target.value = "";
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("layer").firstChild) closeLayer() });
  $("layer").addEventListener("click", function (e) { if (e.target.id === "scrim") closeLayer() });
  // YouTube から戻ったとき（読み込み直さずに戻る場合）にも2ステップ目を出す
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { tload(); if (ui.tab === "home" && !$("layer").firstChild) render() } });
  var arrived = mailSync(today());
  if (location.hash === "#dawn") ui.tab = "growth";
  if (location.hash === "#amaterasu") ui.tab = "box";
  render();
  if (location.hash === "#amaterasu") {
    $("amaterasu").scrollIntoView({block:"center",behavior:"instant"});
    showAmaterasu(Math.max(0, amaProgress(today()).seen - 1));
  }
  // 手紙が届いたことはホームの行で伝える（起動時のお知らせは出さない。カードの演出と重なるため）
}
