"use strict";
// ホムラの章の見本。boot・initState・記録・保存処理は呼ばない。進み具合はこのページを開いている間だけ持つ。
// 物語・一言・嵐の夜・進化は、本番と同じ js/chapter.js を使う。
const GOAL = CHAPTER_DAYS;
const NEXT = {
  abs: ["帰らない船", "嵐の夜から、最後の一隻が戻らない。シズクは今夜も、眠らずに歌っている。"],
  glute: ["歩けない子鹿", "谷で拾った子鹿が、まだ立てない。フタバは荷物を、誰にも持たせてくれない。"],
  push: ["開かない門", "夜明けの門は、殴っても開かない。ホムラの両手は、太陽でふさがっている。"]
};
let days, count, pick, phase, resting, chosen;
let soundOn = new URLSearchParams(location.search).get("sound") !== "0"; // 体験ページは音ありで始める
const page = document.querySelector("main");
const turn = k => EXORDER[(EXORDER.indexOf(k) + 1) % EXORDER.length];
function reset() {
  days = 0; count = { push:0, abs:0, glute:0 };
  pick = "push"; phase = "days"; resting = false; chosen = null;
}

// ---------- ホーム ----------
function render() {
  const done = phase === "done", storm = phase === "storm";
  const chapter = done
    ? placePanel("camp lit", "camp", "旅の野営地", "消えない火", "火の番　狐火の巫女 ホムラ", chapNightBar(GOAL, true))
    : placePanel(storm ? "storm" : "camp", "camp", "ホムラの章", "火を一晩、守る", storm ? "嵐の夜が来た" : "嵐の夜まで あと" + (GOAL - days) + "回",
      chapNightBar(days) + (storm ? '<p>風が強くなってきた。今夜の火の番は、ホムラ。</p><button class="btn gold block" id="storm">嵐の夜へ</button>' : ""));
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
    '<div class="hqb">' + trialArt(k, grown ? 1 : 0) +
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

// ---------- 記録と嵐の夜 ----------
function log(k) {
  if (phase !== "days") return;
  const from = days++;
  count[k]++;
  resting = false;
  pick = turn(k);
  if (days === GOAL) phase = "storm";
  render();
  page.scrollTop = 0;
  chapNight({ k, n:count[k], from, to:days });
}
function showStorm() { chapStorm(count, evolve); }
function evolve() {
  phase = "done"; pick = "push";
  render();
  page.scrollTop = 0;
  chapEvolve(soundOn);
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
  chapPlay(CHAP_OPENING, false, () => {});
}
$("restart").onclick = begin;
renderSound();
begin();
