"use strict";
// 週のボス戦の攻撃の演出。結果は core.js の battleAttack で決まっていて、ここでは見せるだけ（保存に触れない）。
// タップで飛ばせる。b = { k, list:[{who, s, d, sp}], party, ex, boss, from, to, max, win }
function playBattle(b, done) {
  var foe = ENEMIES.filter(function (e) { return e.id === b.boss })[0] || ENEMIES[2], hp = b.from, i = 0, timer, over = false;
  var stages = {};
  b.list.forEach(function (x) { if (x.s !== undefined) stages[x.who] = x.s });
  var cards = (b.party || []).filter(function (id) { return btCard(id) });
  var scrim = layer('<div class="btScene" role="dialog" aria-modal="true" aria-label="ボスへの攻撃">' + homeArt("week") +
    '<div class="hd"><h2>' + foe.n + '</h2><span class="wsum"></span></div><div class="bthp"><i></i></div><div class="btfoe">' + enemyArt(foe) + '</div>' +
    '<div class="btparty">' + cards.map(function (id) {
      // 今回の記録で進化した子も、攻撃したときの姿で出す
      var s = stages[id] === undefined ? btCard(id).s : stages[id];
      return '<div class="btc k' + btCard(id).r + '" data-id="' + id + '">' + btArt(id, s) + '</div>';
    }).join("") + '</div><p class="btend" aria-live="polite"></p><button class="tap">タップで進む</button></div>', "center res-l bt-l");
  var box = scrim.firstChild, stage = box.querySelector(".btfoe");
  function paint() {
    box.querySelector(".wsum").textContent = "HP " + hp + " / " + b.max;
    box.querySelector(".bthp i").style.width = hp / b.max * 100 + "%";
  }
  function who(x) {
    if (x.who === "you") return "あなたの" + (EXK[b.k] ? EXK[b.k].n : "筋トレ");
    if (x.who === "trial") return "あと" + (x.n || 3) + "回";
    if (x.who === "second") return "2セット目";
    return x.sp && BT_SKILL[x.sp] ? BT_SKILL[x.sp][0] + "！" : btName(x.who, x.s);
  }
  function clearHit() {
    box.querySelectorAll(".bthit").forEach(function (e) { e.remove() });
  }
  function step() {
    var x = b.list[i++];
    if (!x) { end(); return }
    hp = Math.max(0, hp - x.d); paint(); clearHit();
    var h = document.createElement("div");
    h.className = "bthit" + (x.sp ? " sp" : "");
    h.innerHTML = "<small>" + esc(who(x)) + "</small>" + x.d;
    stage.appendChild(h);
    stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake");
    box.querySelectorAll(".btc").forEach(function (c) { c.classList.toggle("act", c.dataset.id === x.who) });
    sfx("hit");
    timer = setTimeout(step, x.sp ? 700 : 480);
  }
  function end() {
    over = true; hp = b.to; paint(); clearHit();
    box.querySelectorAll(".act").forEach(function (e) { e.classList.remove("act") });
    box.classList.toggle("won", b.win);
    box.querySelector(".btend").innerHTML = "合計 <b>" + b.sum + "</b> ダメージ" +
      (b.win ? "<strong>" + (b.ex ? "裏ボス撃破！" : "今週のボスを撃破！") + "</strong>" + (b.ex ? "連れて行ったカードが、1週ぶん早く育った" : "余力がある日は、裏ボスにも挑めます") : "");
    if (b.win) { confetti(40, b.ex); sfx("win") }
    timer = setTimeout(close, b.win ? 2200 : 900);
  }
  function close() {
    clearTimeout(timer);
    if (scrim.classList.contains("closing")) return;
    scrim.classList.add("closing");
    setTimeout(function () { scrim.remove(); done() }, reduced() ? 0 : 180);
  }
  // 1回目のタップで結果まで飛ばし、2回目で閉じる
  scrim.addEventListener("click", function (ev) { ev.stopPropagation(); clearTimeout(timer); if (over) close(); else end() });
  box.querySelector("button").focus({ preventScroll: true });
  paint();
  if (reduced()) end(); else timer = setTimeout(step, 350);
}
