"use strict";
// 「命が宿る」の見本。小さな挑戦をした日が5回になると、朝焼けの天衣が動き出す。
// 保存なし：boot・initState・記録処理は呼ばず、保存領域を読み書きしない。動く絵と音は本番の部品を使う。
state = { settings: { sound: new URLSearchParams(location.search).get("sound") !== "0" }, records: [], mon: {} };
(function () {
  var NEED = 5, SUN = [778, 536], BURST = 4.5; // BURST：10秒ループの中で決めポーズが飛び出す時刻
  var HIT = 3.05;                              // 演出の中で決めが来る時刻。playAmaSound(1) の太鼓に合わせる
  var STIR = [0, .7, 1.2, 1.8, 2.5];           // 挑戦するたび、少しだけ動いて止まる。回を追って大きくなる
  var SAY = ["ボス戦に連れて行った日に小さな挑戦をすると、金の糸が1本届きます。できなくても、挑戦すれば1本です。",
    "1本目の糸が届いた。小さな太陽が、かすかに揺れた。", "2本目。髪の先が、風を思い出したように揺れた。",
    "3本目。天衣に、ぬくもりが戻ってきた。", "4本目。いま、たしかに息をした。あと1本。"];
  var art = $("art"), img = art.querySelector("img"), over = art.querySelector(".threads"), ctx = over.getContext("2d");
  var n = 0, run = 0, frame = 0, anim = null, live = null, loading = null, silence = null, moving = false;
  var cl = function (v) { return Math.min(1, Math.max(0, v)) }, ease = function (v) { v = cl(v); return v * v * (3 - 2 * v) };
  img.src = amaSrc(AMA_LIVE);

  // 糸の通り道。画面の端から太陽まで
  var PATHS = [[-30, 250, 330, 60, 520, 640], [1152, 160, 960, 200, 1010, 470], [-30, 1010, 260, 1190, 560, 700], [1152, 1080, 900, 1150, 960, 700], [560, -30, 700, 130, 640, 380]].map(function (p) {
    var out = [];
    for (var j = 0; j <= 60; j++) {
      var u = j / 60, v = 1 - u;
      out.push([v * v * v * p[0] + 3 * v * v * u * p[2] + 3 * v * u * u * p[4] + u * u * u * SUN[0], v * v * v * p[1] + 3 * v * v * u * p[3] + 3 * v * u * u * p[5] + u * u * u * SUN[1]]);
    }
    return out;
  });
  function glow(x, y, r, a) {
    if (a <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,250,220," + a + ")"); g.addColorStop(.25, "rgba(255,206,100," + a * .5 + ")"); g.addColorStop(1, "rgba(255,150,40,0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // k 本目の糸の from〜to を描く
  function thread(k, from, to, a) {
    var p = PATHS[k], i = Math.floor(cl(from) * 60), e = Math.floor(cl(to) * 60);
    if (e <= i || a <= 0) return;
    ctx.beginPath(); ctx.moveTo(p[i][0], p[i][1]);
    for (i++; i <= e; i++) ctx.lineTo(p[i][0], p[i][1]);
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,160,50," + a * .28 + ")"; ctx.lineWidth = 13; ctx.stroke();
    ctx.strokeStyle = "rgba(255,226,140," + a + ")"; ctx.lineWidth = 3.5; ctx.stroke();
    if (to < 1) glow(p[e][0], p[e][1], 70, a);
  }
  function wipe() { ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, 1122, 1402) }
  function rest() { // 届いた糸だけが見えている、止まった姿
    wipe(); ctx.globalCompositeOperation = "lighter";
    for (var k = 0; k < n; k++) thread(k, 0, 1, .6);
    if (n) glow(SUN[0], SUN[1], 90 + n * 22, .1 + n * .07);
  }

  // 動く絵。読み込みは最初の挑戦のとき1回だけ
  function load() {
    if (loading) return loading;
    var pics = {};
    loading = Promise.all(["bg", "body", "arm", "pose", "eyes"].map(function (name) {
      return new Promise(function (ok, ng) { var i = new Image(); i.onload = function () { pics[name] = i; ok() }; i.onerror = ng; i.src = "chara/heroes/amaterasu/live/" + name + ".webp" });
    })).then(function () {
      live = document.createElement("canvas"); live.className = "amaLive"; live.setAttribute("aria-hidden", "true");
      art.insertBefore(live, over);
      live.addEventListener("webglcontextlost", broken);
      size(); anim = createAmaAnim(live, pics);
      if (!anim) throw new Error("webgl");
    }).catch(broken);
    return loading;
  }
  function broken() { anim = null; if (live) live.remove(); live = null }
  function size() {
    var r = art.getBoundingClientRect(), w = Math.min(1122, Math.round(Math.min(r.width, r.height * 1122 / 1402) * Math.min(window.devicePixelRatio || 1, 3)));
    if (w > 0 && live.width !== w) { live.width = w; live.height = Math.round(w * 1402 / 1122) }
  }
  function pose(t) { if (!anim) return; try { size(); anim.render(t) } catch (e) { broken() } }
  function showLive(on) { if (live) live.classList.toggle("ready", on) }

  // step(秒) が true を返すまで毎コマ呼ぶ。別の再生が始まったら止まる
  function animate(step) {
    var id = ++run, start = 0;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(function tick(now) {
      if (id !== run) return;
      if (!start) start = now;
      if (!step((now - start) / 1000)) frame = requestAnimationFrame(tick);
    });
  }
  function hush() { if (silence) silence(); silence = null }

  function stir() { // 1〜4回目：糸が1本届き、少しだけ動いて、また止まる
    var k = n - 1, len = 1.5 + STIR[n] * .7;
    animate(function (t) {
      var u = cl((t - .9) / len);
      wipe(); ctx.globalCompositeOperation = "lighter";
      for (var j = 0; j < k; j++) thread(j, 0, 1, .6);
      thread(k, 0, ease(t / .95), 1 - .4 * u);
      glow(SUN[0], SUN[1], 90 + n * 22 + 150 * Math.sin(Math.PI * u), .1 + k * .07 + .55 * Math.sin(Math.PI * u));
      if (t > .85) showLive(u < 1);
      pose(STIR[n] * Math.sin(Math.PI * u)); // 行って戻るので、最後は元の絵と同じ
      if (u >= 1) { rest(); return true }
    });
  }
  function loop(from) {
    moving = true; showLive(true); wipe();
    animate(function (t) { pose((from + t) % 10); return !anim });
    paint();
  }
  function wake() { // 5回目：鼓動 → 五本の糸が太陽へ → 目を閉じる → 決めポーズ → そのまま10秒ループへ
    $("skip").hidden = false; $("tell").classList.remove("on");
    silence = playAmaSound(1);
    paint(true);
    animate(function (t) {
      var at = BURST - HIT + t;
      wipe();
      if (t < HIT) { // 周りを暗くして、太陽だけを残す
        ctx.fillStyle = "rgba(4,6,20," + .62 * ease(t / .5) * (1 - ease((t - 2.3) / .7)) + ")"; ctx.fillRect(0, 0, 1122, 1402);
      }
      ctx.globalCompositeOperation = "lighter";
      var beat = 0; [.4, 1, 1.45].forEach(function (b, j) { if (t >= b) beat = Math.max(beat, Math.exp(-(t - b) * 5) * (.6 + j * .2)) });
      if (t < HIT) {
        glow(SUN[0], SUN[1], 150 + 330 * beat + 60 * ease(t / HIT), .4 + .6 * beat);
        for (var j = 0; j < NEED; j++) { // 五本目は鼓動の間に届き、そのあと順に太陽へ巻き取られる
          var pull = ease((t - 1.75 - j * .16) / .55);
          thread(j, pull, j === NEED - 1 ? ease(t / 1.2) : 1, .7 + .3 * beat);
        }
      }
      if (t > 1.55) { showLive(true); pose(at) }
      if (t > HIT + 1.3) $("tell").classList.add("on");
      if (t >= 8.2) { land(at % 10); return true }
    });
  }
  function land(at) { // 演出の終わり・スキップ
    $("skip").hidden = true; $("tell").classList.remove("on");
    loop(at);
  }

  function paint(waking) {
    var full = n >= NEED;
    $("badge").textContent = full && !waking && anim ? "動く" : "静止"; $("badge").classList.toggle("on", !!(full && !waking && anim));
    $("goal").textContent = waking ? "最後の糸が届いた" : full ? "命が宿った姿" : "命が宿るまで、小さな挑戦 あと" + (NEED - n) + "回";
    $("beads").innerHTML = Array.from({ length: NEED }, function (_, i) { return '<i class="' + (i < n ? "on" : "") + '"></i>' }).join("");
    $("say").textContent = waking ? "" : full ? (anim ? "これからは、カードを開くといつでも動きます。" : "この端末では動く絵を表示できませんでした。") : SAY[n];
    $("go").textContent = !full ? "挑戦した日を進める" : reduced() && !moving ? "動かす" : "演出をもう一度";
    $("sound").textContent = "音 " + (state.settings.sound ? "オン" : "オフ");
    $("sound").setAttribute("aria-pressed", state.settings.sound);
  }
  $("go").onclick = function () {
    var again = n >= NEED, id;
    if (!again) n++;
    hush(); loudAudio(true); wakeAudio(); // タップの中で音を起こす
    if (n < NEED) sfx("ok");
    id = ++run; cancelAnimationFrame(frame);
    $("go").disabled = true;
    load().then(function () {
      $("go").disabled = false;
      if (id !== run) return; // 読み込み中に「最初から」が押された
      if (reduced()) { // 動きを減らす設定：演出はせず、動くのも押したときだけ
        if (again && anim) loop(0); else { rest(); if (n >= NEED) wipe(); paint() }
        return;
      }
      if (n < NEED) { paint(); stir() }
      else if (!anim) { wipe(); paint() }
      else { moving = false; showLive(false); wake() }
    });
  };
  $("skip").onclick = function () { hush(); run++; land(0) };
  $("reset").onclick = function () { hush(); run++; cancelAnimationFrame(frame); n = 0; moving = false; showLive(false); $("skip").hidden = true; $("tell").classList.remove("on"); rest(); paint() };
  $("sound").onclick = function () { state.settings.sound = !state.settings.sound; if (!state.settings.sound) hush(); paint() };
  document.addEventListener("visibilitychange", function () { if (document.hidden) { hush(); loudAudio(false) } });
  rest(); paint();
})();
