"use strict";
// シズクとフタバの1章の見本。ホムラの章が終わったところから始まり、次に助ける相手を自分で選ぶ。
// boot・initState・記録・保存処理は呼ばない。進み具合はこのページを開いている間だけ持つ。
// 物語・台詞・進化は、本番と同じ js/chapter.js（CHAPTERS）を使う。
const GOAL = CHAPTER_DAYS;
const SAID = { // [ふだん, 休んだあと]
  push:["今日は腕立て！　いっしょに力、入れるよ！", "おかえり！　続きは、ちゃんと待ってたよ。"],
  abs:["今日は腹筋です。息を合わせて、いきましょう。", "おかえりなさい。何も減っていませんよ。"],
  glute:["今日はお尻だよ。まずは足元からだ！", "おかえり！　あの日の続きから、始めよう。"]
};

let stage, finished, cur, chosen, days, count, pick, resting;
let soundOn = new URLSearchParams(location.search).get("sound") !== "0"; // 体験ページは音ありで始める
const page = document.querySelector("main");
const turn = k => EXORDER[(EXORDER.indexOf(k) + 1) % EXORDER.length];
const left = () => Object.keys(CHAPTERS).filter(k => !finished.includes(k));
const form = k => stage[k], scene = pages => chapScenes(pages, form);

// ---------- ホーム ----------
function choosePanel() {
  const rest = left(), both = rest.length > 1;
  if (rest.length === 1) chosen = rest[0]; // 残り1人なら、選ぶ手間はいらない
  if (!rest.length) return placePanel("camp lit", "camp", "旅の野営地", "三人とも、強くなった", "", '<p>見本はここまでです。「最初から」で、逆の順番も試せます。</p>');
  const cards = rest.map(k => '<button class="ec ' + EXK[k].el + '" data-next="' + k + '" aria-pressed="' + (chosen === k) + '">' + trainerArt(k, 0, true) +
    '<span><b>' + trOf(k).n + '「' + CHAPTERS[k].title + '」</b><small>' + CHAPTERS[k].wall + '</small></span></button>').join("");
  return placePanel("star", "week", "次の章", both ? "次は、誰を助ける？" : "次は、" + trOf(rest[0]).n + "の番", "", '<div class="next">' + cards + '</div>' +
    (chosen ? '<button class="btn gold block" id="begin">' + trOf(chosen).n + 'を助ける</button>' : "") +
    '<p class="hint">' + (both ? "選ばなかった人は、その次の章で助けられます。" : "") + '章の間も、筋トレの順番は変わりません。</p>');
}
function chapterPanel() {
  const c = CHAPTERS[cur], ready = days >= GOAL;
  return placePanel("chapter " + (ready ? "storm" : EXK[cur].el), !ready && c.before || c.art, trOf(cur).n + "の章", c.title, ready ? c.ready : c.until + " あと" + (GOAL - days) + "日",
    chapWay(cur, days) + (ready ? '<p>' + c.call + '</p><button class="btn gold block" id="climax">' + c.go + '</button>' : ""));
}
function trialCard() {
  const k = pick, e = EXK[k], art = trialArt(k, stage[k]);
  let body;
  if (cur && days < GOAL) {
    body = '<button class="btn play block" data-log="' + k + '">' + e.n + 'を記録する</button><div class="others">' +
      EXORDER.filter(x => x !== k).map(x => '<button class="tbtn" data-pick="' + x + '">' + EXK[x].n + 'に変える</button>').join("") +
      (resting ? "" : '<button class="tbtn" id="rest">3日休んでみる</button>') + '</div>';
  } else {
    body = '<p class="hint">' + (cur ? "物語は待ってくれます。筋トレは、いつもどおり続けられます。" : "本番では、章を選ぶ前でも筋トレを記録できます。") + '</p>';
  }
  return '<section class="today hq ec ' + e.el + '"><span class="hqtab">今日の番<i></i>' + TRIAL[e.el] + '</span><div class="hqb">' + art +
    '<span class="hqh"><span class="gqc" aria-hidden="true"><span>' + e.em + '</span></span><b class="hqn">' + e.n + '</b></span>' +
    '<span class="hqsay"><small>' + trOf(k).n + '</small>' + SAID[k][resting ? 1 : 0] + '</span></div><div class="hqd">' + body + '</div></section>';
}
function donePanel(k) {
  const c = CHAPTERS[k];
  return placePanel("chapter " + EXK[k].el + " lit", c.art, "旅の思い出", c.doneName, c.doneNote, chapWay(k, GOAL, true) + '<button class="tbtn" data-replay="' + k + '">進化をもう一度見る</button>');
}
function render() {
  $("home").innerHTML = (cur ? chapterPanel() : choosePanel()) + trialCard() + finished.slice().reverse().map(donePanel).join("");
  $("jump").textContent = "6日目の夜まで進める";
  $("jump").hidden = !cur || days >= GOAL;
  const on = (sel, fn) => $("home").querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b); });
  on("[data-next]", b => {
    chosen = b.dataset.next;
    render();
    $("home").querySelector('[data-next="' + chosen + '"]').focus({ preventScroll:true });
  });
  on("#begin", start);
  on("#climax", () => chapPlay(scene(CHAPTERS[cur].climax(count)), true, evolve));
  on("#rest", () => { resting = true; render(); });
  on("[data-pick]", b => { pick = b.dataset.pick; render(); });
  on("[data-log]", b => log(b.dataset.log));
  on("[data-replay]", b => showEvolution(b.dataset.replay));
}
function renderTop() { render(); page.scrollTop = 0; }

// ---------- 章の流れ ----------
function start() {
  cur = chosen; chosen = null; days = 0; resting = false;
  count = { push:0, abs:0, glute:0 };
  renderTop();
  chapPlay(scene(CHAPTERS[cur].opening), false, () => {});
}
function log(k) {
  if (days >= GOAL) return;
  const from = days++;
  count[k]++;
  resting = false;
  pick = turn(k);
  renderTop();
  chapNight({ ch:cur, k, n:count[k], from, to:days }, null, form);
}
function evolve() {
  const k = cur;
  stage[k] = 1; finished.push(k); cur = null; pick = k;
  renderTop();
  showEvolution(k);
}
function showEvolution(k) { chapEvolve(soundOn, k, CHAPTERS[k].bell, scene(CHAPTERS[k].dawn)); }

// ---------- 操作 ----------
function renderSound() {
  $("sound").textContent = "効果音 " + (soundOn ? "オン" : "オフ");
  $("sound").setAttribute("aria-pressed", soundOn);
}
$("sound").onclick = () => { soundOn = !soundOn; renderSound(); };
$("jump").onclick = () => {
  while (days < GOAL) { count[pick]++; days++; pick = turn(pick); }
  resting = false;
  renderTop();
};
function reset() {
  stage = { push:1, abs:0, glute:0 };
  finished = []; cur = chosen = null; days = 0; pick = "abs"; resting = false;
  renderTop();
}
$("restart").onclick = reset;
renderSound();
reset();
