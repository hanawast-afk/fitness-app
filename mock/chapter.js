"use strict";
// ホムラの章の見本。boot・initState・記録・保存処理は呼ばない。進み具合はこのページを開いている間だけ持つ。
// どの種目でも1つ進む。その日の担当が、自分のやり方でホムラを助ける。
const NIGHTS = ["宵の口", "夜ふけ", "真夜中", "丑三つ時", "一番鶏", "東の風が吹くころ", "朝の鐘の直前"];
const GOAL = NIGHTS.length - 1;
// 種目ごとの回数で選ぶので、順番どおりでも、1種目に偏っても話が通る。
const HELP = {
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
const NEXT = {
  abs: ["帰らない船", "嵐の夜から、最後の一隻が戻らない。シズクは今夜も、眠らずに歌っている。"],
  glute: ["歩けない子鹿", "谷で拾った子鹿が、まだ立てない。フタバは荷物を、誰にも持たせてくれない。"],
  push: ["開かない門", "夜明けの門は、殴っても開かない。ホムラの両手は、太陽でふさがっている。"]
};
const OPENING = [
  { art:"camp", text:"朝が来なくなって、七日目。\n三人は、次の太陽になる小さな火を運んでいる。" },
  { art:"camp", text:"夜は交代で火の番をする。\n火が消えれば、もう朝は来ない。" },
  { art:"push", who:"push", text:"「いっくぞー！　……あれ？」" },
  { art:"sun", size:34, text:"里でいちばん大きな炎を出せるホムラは、小さな火を守るのが、いちばん下手だった。\nホムラの番だけ、朝の鐘までもたない。" },
  { art:"push", who:"push", text:"「笑わないでよ。……どうやったら、消えないの？」", go:"三人で練習する" }
];
const DAWN = [
  { art:"grown", text:"朝の鐘が鳴った。空は、まだ暗い。\n三本の尾をほどくと、豆粒ほどの火が、変わらず灯っていた。" },
  { art:"abs", who:"abs", text:"「一拍どころか、一晩でしたね」" },
  { art:"glute", who:"glute", text:"「おや、寝ちまったかい。子鹿みたいに丸まってさ」" },
  { art:"camp", lit:true, text:"その夜から、野営地の火は一度もしぼんでいない。", go:"野営地へ" }
];

let days, count, pick, phase, resting, chosen;
let soundOn = new URLSearchParams(location.search).get("sound") !== "0"; // 体験ページは音ありで始める
const still = matchMedia("(prefers-reduced-motion: reduce)");
const audioAvailable = !!(window.AudioContext || window.webkitAudioContext);
const page = document.querySelector("main");
const turn = k => EXORDER[(EXORDER.indexOf(k) + 1) % EXORDER.length];
function reset() {
  days = 0; count = { push:0, abs:0, glute:0 };
  pick = "push"; phase = "days"; resting = false; chosen = null;
}

// ---------- ホーム ----------
const place = n => (n + .35) / (GOAL + 1);
function nightBar(n, done) {
  return '<div class="night" style="--p:' + (done ? 1 : place(n)) + '"><div class="now">' +
    (done ? '火は<strong>朝の鐘</strong>まで灯っている' : 'ホムラの番で火がもった時間<br><strong>' + NIGHTS[n] + 'まで</strong>') +
    '</div><div class="bar" aria-hidden="true"><i></i><b class="sun"></b></div><div class="ends"><span>日暮れ</span><span>朝の鐘</span></div></div>';
}
function render() {
  const done = phase === "done", storm = phase === "storm";
  const chapter = done
    ? placePanel("camp lit", "camp", "旅の野営地", "消えない火", "火の番　狐火の巫女 ホムラ", nightBar(GOAL, true))
    : placePanel(storm ? "storm" : "camp", "camp", "ホムラの章", "火を一晩、守る", storm ? "嵐の夜が来た" : "嵐の夜まで あと" + (GOAL - days) + "回",
      nightBar(days) + (storm ? '<p>風が強くなってきた。今夜の火の番は、ホムラ。</p><button class="btn gold block" id="storm">嵐の夜へ</button>' : ""));
  $("home").innerHTML = chapter + trialCard(done) + (done ? nextPanel() : "");
  $("jump").textContent = done ? "進化をもう一度見る" : "嵐の夜まで進める";
  $("jump").hidden = storm;
  if ($("storm")) $("storm").onclick = showStorm;
  if ($("rest")) $("rest").onclick = () => { resting = true; render(); };
  $("home").querySelectorAll("[data-log]").forEach(b => b.onclick = () => log(b.dataset.log));
  $("home").querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { pick = b.dataset.pick; render(); });
  $("home").querySelectorAll("[data-next]").forEach(b => b.onclick = () => {
    chosen = b.dataset.next;
    render();
    $("home").querySelector('[data-next="' + chosen + '"]').focus({ preventScroll:true });
  });
}
function trialCard(done) {
  const k = pick, e = EXK[k], grown = done && k === "push";
  const others = EXORDER.filter(x => x !== k);
  const said = resting
    ? { push:"おかえり！　火なら、三人でちゃんと守ってたよ。", abs:"おかえりなさい。火は、あの日のままです。", glute:"おかえり！　火の番は、交代でやっといたよ。" }[k]
    : grown ? "おはよ。火なら、ずっと見てたよ。さ、稽古しよ！"
    : { push:"今日は腕立て！　力の抜き方、一緒に練習して！", abs:"今日は腹筋です。息を合わせて、いきましょう。", glute:"今日はお尻だよ。まずは足元からだ！" }[k];
  let body;
  if (phase === "days") {
    body = '<button class="btn play block" data-log="' + k + '">' + e.n + 'を記録する</button><div class="others">' +
      others.map(x => '<button class="tbtn" data-pick="' + x + '">' + EXK[x].n + 'に変える</button>').join("") +
      (resting ? "" : '<button class="tbtn" id="rest">3日休んでみる</button>') + '</div>';
  } else if (done) {
    body = '<div class="others">' + others.map(x => '<button class="tbtn" data-pick="' + x + '">' + EXK[x].n + 'の日を見る</button>').join("") + '</div>';
  } else {
    body = '<p class="hint">嵐の夜は待ってくれます。筋トレは、いつもどおり続けられます。</p>';
  }
  return '<section class="today hq ec ' + e.el + '"><span class="hqtab">今日の番<i></i>' + TRIAL[e.el] + '</span>' +
    '<div class="hqb' + (grown ? " evolved" : "") + '">' + homeArt(grown ? "camp" : k) +
    (grown ? trainerArt("push", 1).replace("dawnArt", "grown dawnArt") : "") +
    '<span class="hqh"><span class="gqc" aria-hidden="true"><span>' + e.em + '</span></span><b class="hqn">' + e.n + '</b></span>' +
    '<span class="hqsay"><small>' + trOf(k).n + '</small>' + said + '</span></div><div class="hqd">' + body + '</div></section>';
}
function nextPanel() {
  const cards = Object.keys(NEXT).map(k =>
    '<button class="ec ' + EXK[k].el + '" data-next="' + k + '" aria-pressed="' + (chosen === k) + '">' + trainerArt(k, k === "push" ? 1 : 0, true) +
    '<span><b>' + trOf(k).n + '「' + NEXT[k][0] + '」</b><small>' + NEXT[k][1] + '</small></span></button>').join("");
  return placePanel("star", "week", "次の章", "次は、誰を助ける？", "", '<p>どの章でも、筋トレの順番は変わりません。</p><div class="next">' + cards + '</div>' +
    (chosen ? '<p class="end" role="status">見本はここまでです。本番では、ここから' + trOf(chosen).n + 'の章が始まります。</p>' : ""));
}

// ---------- 記録したあとの一言 ----------
function log(k) {
  const box = $("after");
  if (phase !== "days" || box.open) return;
  const line = HELP[k][count[k]++], from = days++;
  resting = false;
  pick = turn(k);
  if (days === GOAL) phase = "storm";
  box.className = "ec " + EXK[k].el;
  box.innerHTML = '<div class="top">' + trainerArt(k, 0, true) + '<div><small>' + EXK[k].n + 'を記録　' + trOf(k).n + '</small><p class="say">「' +
    line.replace(/。$/, "") + '」</p></div></div>' + nightBar(from) +
    '<button class="btn block" autofocus>' + (days === GOAL ? "その夜……" : "次の日へ") + '</button>';
  box.querySelector("button").onclick = () => box.close();
  render(); // 閉じたときには、次の日のホームになっている
  page.scrollTop = 0;
  box.showModal();
  // 前の夜の位置から、今夜の位置まで太陽が動く
  const night = box.querySelector(".night"), to = days;
  setTimeout(() => {
    night.style.setProperty("--p", place(to));
    night.querySelector("strong").textContent = NIGHTS[to] + "まで";
  }, 350);
}

// ---------- 物語の場面 ----------
function weather(canvas, storm) { // 嵐は横なぐりの雨、ふだんは火の粉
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
    if (!still.matches) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function sceneArt(p) {
  if (p.art === "camp") return '<img src="chara/home/camp.webp" alt="">';
  if (p.art === "sun") return '<i class="sun" style="--s:' + p.size + 'px"></i>';
  return p.art === "grown" ? trainerArt("push", 1) : trainerArt(p.art, 0);
}
function play(pages, storm, end) {
  const box = $("scene");
  let i = 0;
  function show() {
    const p = pages[i], k = p.who;
    box.className = k ? "ec " + EXK[k].el : "";
    box.innerHTML = '<div class="view' + (storm ? " storm" : "") + (p.lit ? " lit" : "") + '" aria-hidden="true">' + sceneArt(p) + '<canvas></canvas></div>' +
      '<div class="words"><div class="txt" tabindex="-1" aria-live="polite">' + (k ? '<small>' + trOf(k).n + '</small>' : "") + '<p>' + p.text + '</p>' +
      (p.choose ? '<p class="warn">一度進化すると、前の姿には戻せません。</p>' : "") + '</div>' +
      '<button class="btn' + (p.choose ? " gold" : "") + '" data-go>' + (p.go || "つぎへ") + '</button>' +
      (p.choose ? '<button class="btn" data-stay>今は見送る</button>' : "") + '</div>';
    weather(box.querySelector("canvas"), storm);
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
function showStorm() {
  // 実際にやった種目の教えだけを思い出す
  const memory = [];
  if (count.abs) memory.push({ art:"abs", who:"abs", text:"――「あと一拍、待ってみて」" });
  if (count.glute) memory.push({ art:"glute", who:"glute", text:"――「あんたが風上に回りな」" + (count.glute > 1 ? "\n――「寒い夜は、体ぜんぶで丸くなってる」" : "") });
  if (!memory.length) memory.push({ art:"push", who:"push", text:"何度もしぼませた夜を、腕がぜんぶ覚えている。" });
  play([
    { art:"camp", text:"嵐が来た。\nシズクはテントを、フタバは子鹿を押さえている。火のそばには、ホムラひとり。" },
    { art:"sun", size:30, text:"小さな太陽が、みるみる縮んでいく。" },
    { art:"push", who:"push", text:"「大きな炎なら、出せる。\nでも、それじゃ一発で終わりだ」" },
    ...memory,
    { art:"sun", size:12, choose:true, go:"進化させる", text:"残った火は、豆粒ほど。\nホムラは、握った拳をゆっくり開いた。背中で、尾が風をはらむ。" }
  ], true, evolve);
}

// ---------- 進化（mock/dawn.html と同じ描画と音） ----------
function session(type) { // 消音モードのiPhoneでも、演出の間だけ鳴らす
  if (navigator.audioSession) try { navigator.audioSession.type = type; } catch (e) {}
}
function evolve() {
  const panel = $("effect"), t = trOf("push"), [before, after] = t.evolution[0];
  if (panel.open) return;
  phase = "done"; pick = "push";
  render();
  panel.className = "ec fire";
  panel.innerHTML = '<div class="burst" aria-hidden="true">' + trainerArt("push", 0) + trainerArt("push", 1) + '<canvas></canvas></div>' +
    '<div class="speech" aria-live="polite"><div class="vow"><small>' + t.n + '</small><p>' + before + '</p></div>' +
    '<div class="finale"><small>進化</small><h2 id="newTitle">' + t.titles[1] + ' ' + t.n + '</h2><p>' + after + '</p></div></div><button class="btn gold"></button>';
  const canvas = panel.querySelector("canvas"), images = [...panel.querySelectorAll("img")], action = panel.querySelector("button");
  const vow = panel.querySelector(".vow"), finale = panel.querySelector(".finale");
  if (soundOn) session("playback");
  const sound = soundOn && audioAvailable ? dawnSound.prepare("push", 1) : null;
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
    action.textContent = "朝の鐘が鳴る";
    session("auto");
  }
  function hide() { if (document.hidden) finish(); }
  panel.onclick = e => {
    if (!ended) finish();
    else if (e.target.closest("button")) panel.close();
  };
  panel.onclose = () => {
    finish();
    play(DAWN, false, () => { page.scrollTop = 0; });
  };
  panel.showModal();
  if (still.matches) return finish();
  panel.classList.add("play");
  action.textContent = "スキップ";
  document.addEventListener("visibilitychange", hide);
  loading = setTimeout(finish, 6000);
  Promise.all(images.map(img => img.decode())).then(() => {
    if (ended) return;
    clearTimeout(loading);
    const paint = createDawnScene(canvas, images, "push", 1);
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

// ---------- 操作 ----------
function renderSound() {
  $("sound").textContent = "効果音 " + (soundOn ? "オン" : "オフ");
  $("sound").setAttribute("aria-pressed", soundOn);
}
$("sound").onclick = () => { soundOn = !soundOn; renderSound(); };
$("jump").onclick = () => {
  if (phase === "done") return evolve();
  while (days < GOAL) { count[pick]++; days++; pick = turn(pick); }
  phase = "storm"; resting = false;
  render();
  page.scrollTop = 0;
};
function begin() {
  reset();
  render();
  page.scrollTop = 0;
  play(OPENING, false, () => {});
}
$("restart").onclick = begin;
renderSound();
begin();
