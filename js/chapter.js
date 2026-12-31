"use strict";
// トレーナーの進化の「章」。物語・記録後の一言・嵐の夜・進化の演出。本番と見本（mock/chapter.html）で共用する。
// ここでは保存しない。火がもった時間の帯（chapNightBar）はホームでも使うので ui.js にある。
// 進み具合の計算と保存は core.js の chapterProgress / evolveChapter。
// 進化の描画と音は mock/dawn-fx.js と mock/dawn-sound.js を使う。

// 種目ごとの回数で選ぶので、順番どおりでも、1種目に偏っても話が通る。
const CHAP_HELP = {
  push: [
    "見て、昨日より長くもった！　……あ、しぼんだ。シズク、交代！",
    "全力だと、一発で終わっちゃう。半分の力って、こんなに難しいの？",
    "腕はぷるぷる。でも火は、ぷるぷるしてない！",
    "握るより、手のひらを開いてるほうが、あったかいんだ。",
    "鐘が三つ鳴るまで守れた。あたし、数えてたもん！",
    "もう一晩。次は、いける気がする。"
  ],
  abs: [
    "吹かないで。あと一拍、待ってみて。",
    "火も息をしています。ホムラが焦ると、一緒に揺れるんです。",
    "歌ひとつぶん、黙っていられましたね。新記録です。",
    "小さくなっても、まだ足さないで。……ほら、戻ってきた。",
    "今夜は、私のほうが先に眠くなりました。",
    "もう、数えなくても待てていますよ。"
  ],
  glute: [
    "火を動かすんじゃない。あんたが風上に回りな。",
    "子鹿を見てごらん。寒い夜は、体ぜんぶで丸くなってる。",
    "どっしり座れてるじゃないか。風がよけて通ってるよ。",
    "足がしびれた？　そりゃ、動かずに守れた証拠さ。",
    "いい背中だ。後ろで寝てても、ちっとも寒くない。",
    "今夜の番は任せたよ。あたしは寝る！"
  ]
};
const CHAP_OPENING = [
  { art:"camp", text:"朝が来なくなって、七日目。\n三人は、次の太陽になる小さな火を運んでいる。" },
  { art:"camp", text:"夜は交代で火の番をする。\n火が消えれば、もう朝は来ない。" },
  { art:"push", who:"push", text:"「いっくぞー！　……あれ？」" },
  { art:"sun", size:34, text:"里でいちばん大きな炎を出せるホムラは、小さな火を守るのが、いちばん下手だった。\nホムラの番だけ、朝の鐘までもたない。" },
  { art:"push", who:"push", text:"「笑わないでよ。……どうやったら、消えないの？」", go:"三人で練習する" }
];
const CHAP_DAWN = [
  { art:"grown", text:"朝の鐘が鳴った。空は、まだ暗い。\n三本の尾をほどくと、豆粒ほどの火が、変わらず灯っていた。" },
  { art:"abs", who:"abs", text:"「一拍どころか、一晩でしたね」" },
  { art:"glute", who:"glute", text:"「おや、寝ちまったかい。子鹿みたいに丸まってさ」" },
  { art:"camp", lit:true, text:"その夜から、野営地の火は一度もしぼんでいない。", go:"野営地へ" }
];

const chapStill = matchMedia("(prefers-reduced-motion: reduce)");
function chapDialog(id, label) {
  let box = $(id);
  if (!box) {
    box = document.createElement("dialog");
    box.id = id;
    box.setAttribute("aria-label", label);
    document.body.append(box);
  }
  return box;
}

// ---------- 記録したあとの一言 ----------
// c = { k:種目, n:その種目で何夜目か, from:前の夜の数, to:今夜までの数 }
function chapNight(c, done) {
  const box = chapDialog("chapNight", "記録したあとの一言");
  if (box.open) return;
  const lines = CHAP_HELP[c.k], line = lines[Math.min(c.n, lines.length) - 1];
  box.className = "chap ec " + EXK[c.k].el;
  box.innerHTML = '<div class="top">' + trainerArt(c.k, 0, true) + '<div><small>' + EXK[c.k].n + 'を記録　' + trOf(c.k).n + '</small><p class="say">「' +
    line.replace(/。$/, "") + '」</p></div></div>' + chapNightBar(c.from) +
    '<button class="btn block" autofocus>' + (c.to >= CHAPTER_DAYS ? "その夜……" : "また次の夜へ") + '</button>';
  box.querySelector("button").onclick = () => box.close();
  box.onclose = () => { if (done) done(); };
  box.showModal();
  // 前の夜の位置から、今夜の位置まで太陽が動く
  const night = box.querySelector(".night");
  setTimeout(() => {
    night.style.setProperty("--p", chapPlace(c.to));
    night.querySelector("strong").textContent = CHAP_NIGHTS[c.to] + "まで";
  }, 350);
}

// ---------- 物語の場面 ----------
function chapWeather(canvas, storm) { // 嵐は横なぐりの雨、ふだんは火の粉
  const ctx = canvas.getContext("2d");
  const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
  const drops = Array.from({ length:storm ? 130 : 22 }, () => [Math.random(), Math.random(), .5 + Math.random()]);
  function draw(now) {
    if (!canvas.isConnected) return;
    const t = now / 1000;
    ctx.clearRect(0, 0, w, h);
    for (const [x, y, v] of drops) {
      if (storm) {
        const py = (y + t * v * 1.5) % 1, px = (x - t * v * .7 % 1 + 1) % 1;
        ctx.strokeStyle = "rgba(170,195,240," + .32 * v + ")";
        ctx.beginPath();
        ctx.moveTo(px * w, py * h);
        ctx.lineTo(px * w - 13 * v, py * h + 28 * v);
        ctx.stroke();
      } else {
        const py = 1 - (y + t * v * .07) % 1;
        ctx.fillStyle = "rgba(255,160,70," + .8 * py + ")";
        ctx.fillRect((x + .02 * Math.sin(t + y * 9)) * w, py * h, 1 + v, 1 + v);
      }
    }
    if (!chapStill.matches) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function chapSceneArt(p) {
  if (p.art === "camp") return '<img src="chara/home/camp.webp" alt="">';
  if (p.art === "sun") return '<i class="sun" style="--s:' + p.size + 'px"></i>';
  if (p.home) return '<img src="chara/home/' + p.home + '.webp" alt="">';
  return p.art === "grown" ? trainerArt("push", 1) : trainerArt(p.art, p.form || 0);
}
function chapPlay(pages, storm, end) {
  const box = chapDialog("chapScene", "物語");
  let i = 0;
  function show() {
    const p = pages[i], k = p.who;
    box.className = "chap " + (k ? "ec " + EXK[k].el : "");
    box.innerHTML = '<div class="view' + (storm ? " storm" : "") + (p.lit ? " lit" : "") + '" aria-hidden="true">' + chapSceneArt(p) + '<canvas></canvas></div>' +
      '<div class="words"><div class="txt" tabindex="-1" aria-live="polite">' + (k ? '<small>' + trOf(k).n + '</small>' : "") + '<p>' + p.text + '</p>' +
      (p.choose ? '<p class="warn">一度進化すると、前の姿には戻せません。</p>' : "") + '</div>' +
      '<button class="btn' + (p.choose ? " gold" : "") + '" data-go>' + (p.go || "つぎへ") + '</button>' +
      (p.choose ? '<button class="btn" data-stay>今は見送る</button>' : "") + '</div>';
    chapWeather(box.querySelector("canvas"), storm);
    box.querySelector(".txt").focus({ preventScroll:true });
    box.onclick = e => {
      if (e.target.closest("[data-stay]")) return box.close();
      if (p.choose && !e.target.closest("[data-go]")) return; // 決めるときだけは、ボタンを押してもらう
      if (i < pages.length - 1) { i++; return show(); }
      box.close();
      end();
    };
  }
  box.showModal();
  show();
}
// count は種目ごとの夜の数、evolve は「進化させる」を押したとき
function chapStorm(count, evolve) {
  // 実際にやった種目の教えだけを思い出す
  const memory = [];
  if (count.abs) memory.push({ art:"abs", who:"abs", text:"――「あと一拍、待ってみて」" });
  if (count.glute) memory.push({ art:"glute", who:"glute", text:"――「あんたが風上に回りな」" + (count.glute > 1 ? "\n――「寒い夜は、体ぜんぶで丸くなってる」" : "") });
  if (!memory.length) memory.push({ art:"push", who:"push", text:"何度もしぼませた夜を、腕がぜんぶ覚えている。" });
  chapPlay([
    { art:"camp", text:"嵐が来た。\nシズクはテントを、フタバは子鹿を押さえている。火のそばには、ホムラひとり。" },
    { art:"sun", size:30, text:"小さな太陽が、みるみる縮んでいく。" },
    { art:"push", who:"push", text:"「大きな炎なら、出せる。\nでも、それじゃ一発で終わりだ」" },
    ...memory,
    { art:"sun", size:12, choose:true, go:"進化させる", text:"残った火は、豆粒ほど。\nホムラは、握った拳をゆっくり開いた。背中で、尾が風をはらむ。" }
  ], true, evolve);
}

// ---------- 進化（mock/dawn.html と同じ描画と音） ----------
function chapSession(type) { // 消音モードのiPhoneでも、演出の間だけ鳴らす
  if (navigator.audioSession) try { navigator.audioSession.type = type; } catch (e) {}
}
// k = 進化する人、bell = 演出のあとのボタン、dawn = そのあとの場面
function chapEvolve(soundOn, k = "push", bell = "朝の鐘が鳴る", dawn = CHAP_DAWN) {
  const t = trOf(k), panel = chapDialog("chapEffect", t.n + "の進化"), [before, after] = t.evolution[0];
  if (panel.open) return;
  panel.setAttribute("aria-label", t.n + "の進化");
  panel.className = "chap ec " + EXK[k].el;
  panel.innerHTML = '<div class="burst" aria-hidden="true">' + trainerArt(k, 0) + trainerArt(k, 1) + '<canvas></canvas></div>' +
    '<div class="speech" aria-live="polite"><div class="vow"><small>' + t.n + '</small><p>' + before + '</p></div>' +
    '<div class="finale"><small>進化</small><h2 id="newTitle">' + t.titles[1] + ' ' + t.n + '</h2><p>' + after + '</p></div></div><button class="btn gold"></button>';
  const canvas = panel.querySelector("canvas"), images = [...panel.querySelectorAll("img")], action = panel.querySelector("button");
  const vow = panel.querySelector(".vow"), finale = panel.querySelector(".finale");
  if (soundOn) chapSession("playback");
  const sound = soundOn && (window.AudioContext || window.webkitAudioContext) ? dawnSound.prepare(k, 1) : null;
  let frame, loading, ended = false;
  function finish() {
    if (ended) return;
    ended = true;
    document.removeEventListener("visibilitychange", hide);
    sound?.stop();
    clearTimeout(loading);
    cancelAnimationFrame(frame);
    panel.classList.remove("play");
    canvas.remove();
    finale.removeAttribute("style");
    action.textContent = bell;
    chapSession("auto");
  }
  function hide() { if (document.hidden) finish(); }
  panel.onclick = e => {
    if (!ended) finish();
    else if (e.target.closest("button")) panel.close();
  };
  panel.onclose = () => {
    finish();
    chapPlay(dawn, false, () => {});
  };
  panel.showModal();
  if (chapStill.matches) return finish();
  panel.classList.add("play");
  action.textContent = "スキップ";
  document.addEventListener("visibilitychange", hide);
  loading = setTimeout(finish, 6000);
  Promise.all(images.map(img => img.decode())).then(() => {
    if (ended) return;
    clearTimeout(loading);
    const paint = createDawnScene(canvas, images, k, 1);
    let start;
    frame = requestAnimationFrame(function tick(now) {
      if (ended) return;
      if (start == null) { start = now; sound?.play(); }
      const time = (now - start) / 1000;
      if (time >= 5.6) return finish();
      paint(time);
      images[0].style.visibility = "hidden";
      vow.style.opacity = Math.min(1, Math.max(0, (4.02 - time) / .45));
      if (time >= 4.15) {
        finale.style.visibility = "visible";
        finale.style.opacity = Math.min(1, (time - 4.15) / .6);
      }
      frame = requestAnimationFrame(tick);
    });
  }).catch(finish);
}
