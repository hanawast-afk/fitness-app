"use strict";
// シズクとフタバの1章の見本。ホムラの章が終わったところから始まり、次に助ける相手を自分で選ぶ。
// boot・initState・記録・保存処理は呼ばない。進み具合はこのページを開いている間だけ持つ。
// 物語の場面と進化は、本番と同じ js/chapter.js を使う。背景は chara/home/ の cove（船が見えるまでは cove-empty）と valley。
const GOAL = CHAPTER_DAYS;
const icon = d => '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + d + '"/></svg>';
const SHIP = icon("M11 3v11H4zM13 6l6 8h-6zM3 16h18l-3 5H6z");
const HOOF = icon("M11 3C6 6 4 12 6 20c3 1 5 0 5-3zM13 3c5 3 7 9 5 17-3 1-5 0-5-3z");
const BUD = icon("M11 22v-8C5 14 2 11 2 5c6 0 9 2 10 6 1-4 4-6 10-6 0 6-3 9-9 9v8z");

// help は種目ごとの回数で選ぶ。順番どおりでも、1種目に偏っても話が通るように書く。
const CHAPTERS = {
  abs: {
    title:"帰らない船", art:"cove", before:"cove-empty", wall:"嵐の夜から、最後の一隻が戻らない。シズクは今夜も、眠らずに歌っている。",
    until:"船が着く夜まで", ready:"船の灯が見えた", call:"沖に、小さな灯がひとつ見える。そのうしろで、海がうなっている。", go:"入江へ走る",
    mark:SHIP, label:"船の鐘が聞こえた場所", places:["まだ聞こえない", "水平線の向こう", "沖の遠く", "沖の岩場", "岬の先", "灯台の光の中", "入江のすぐ外"], ends:["沖", "港"],
    doneName:"帰ってきた船", doneNote:"潮騒の奏者 シズク", doneText:"最後の船は、<strong>港</strong>で眠っている", bell:"船を迎える",
    help: {
      push: [
        "「あと一拍、待ってみて」って、あたしに言ったの、だれだっけ？",
        "あたしが耳を立ててる。だから、歌わない番もつくって！",
        "また鳴った！　さっきより、近いよ！",
        "腕も、休ませた次の一回がいちばん強いんだ。声も、たぶん同じ！",
        "火はあたしが見てる。シズクは、海だけ見てて。",
        "ねえ、今の静かなとこ、いちばんきれいだった。"
      ],
      abs: [
        "歌を止めるのは、こわいです。……あれ。いま、何か鳴りました？",
        "息を吸うあいだだけ、黙ってみました。……鐘です。まだ、遠い。",
        "歌わない時間にも、長さがあるんですね。",
        "四つ数えて、待てました。前は、一つも待てなかったのに。",
        "貝殻に、弦を一本張りました。指で止めると、海がよく聞こえます。",
        "もう、静かでもこわくありません。"
      ],
      glute: [
        "声がかすれてるよ。ほら、座って。海は逃げやしない。",
        "迷ったときはね、呼ぶより先に、耳をすますんだ。",
        "子鹿の耳も沖を向いてる。ちゃんと近づいてるよ。",
        "足の裏で波を聞いてごらん。来る前に、一度引くだろ。",
        "ひと晩寝たら、いい声になったじゃないか。",
        "帰ってくるやつのぶんも、汁を温めとくよ。"
      ]
    },
    opening: [
      { home:"cove-empty", text:"三人は、灯台のある入江に野営した。\n港には、船の数だけ帰りの歌がある。" },
      { home:"cove-empty", text:"あの嵐の夜から、最後の一隻だけが戻らない。\nシズクは毎晩、眠らずに歌っている。" },
      { who:"abs", text:"「私が歌をやめたら、あの船は帰り道をなくします」" },
      { home:"cove-empty", text:"明け方、とうとう声が途切れた。\n息を継いだその一拍だけ、高い波がぴたりと止まった。" },
      { who:"push", text:"「ねえ、今、鐘が鳴らなかった？\n歌ってると、聞こえないんだよ！」" },
      { who:"abs", text:"「……待つのは、苦手です。\n一緒に、聞いてくれますか」", go:"三人で耳をすます" }
    ],
    climax: count => [
      { home:"cove", text:"船の灯が、入江の口に見えた。\nそのうしろで、海が立ち上がる。灯台より高い波だった。" },
      { who:"abs", text:"「歌わなきゃ。もっと、大きな声で――」" },
      ...(count.push ? [{ who:"push", text:"――「あと一拍、待ってみて」って、\nあたしに言ったの、だれだっけ？" }] : []),
      ...(count.glute ? [{ who:"glute", text:"――「座って。海は逃げやしない」" + (count.glute > 1 ? "\n――「呼ぶより先に、耳をすますんだ」" : "") }] : []),
      ...(count.push || count.glute ? [] : [{ by:"abs", text:"ひとりで黙った夜の静けさを、耳がぜんぶ覚えている。" }]),
      { by:"abs", choose:true, go:"進化させる", text:"シズクは息を吸い、歌わなかった。\n静けさの中で、貝殻の弦に指をかける。" }
    ],
    dawn: [
      { by:"abs", text:"波が、空中で止まっていた。\nその下を、船が一隻、ゆっくり帰ってくる。" },
      { who:"push", text:"「おかえりーーっ！\n……あ。シズクより先に言っちゃった」" },
      { who:"glute", text:"「さあ、汁が温まってるよ。船のみんなのぶんもね」" },
      { home:"cove", who:"abs", lit:true, text:"「今夜は、歌わずに眠れそうです」\n灯台の灯だけが、静かに海を照らしていた。", go:"野営地へ" }
    ]
  },
  glute: {
    title:"歩けない子鹿", art:"valley", wall:"谷で拾った子鹿が、まだ立てない。フタバは荷物を、誰にも持たせてくれない。",
    until:"雨の夜まで", ready:"雨の夜が来た", call:"坂の上で、土の崩れる音がした。フタバの両手は、荷物でふさがっている。", go:"雨の坂へ",
    mark:HOOF, label:"子鹿が自分で動けたところ", places:["まだ立てない", "ひざを立てた", "四本の脚で立った", "はじめての三歩", "たき火のまわりを半分", "たき火のまわりを一周", "坂道の手前まで"], ends:["背中の上", "となり"],
    doneName:"双葉の足あと", doneNote:"若葉の精霊使い フタバ", doneText:"子鹿は、フタバの<strong>となり</strong>を走っている", bell:"坂を駆け上がる",
    help: {
      push: [
        "荷物、半分ちょうだい！　腕立てしたから、持てるって！",
        "あたしも、見ててもらえたから、火を守れたんだよ。",
        "歩いた！　いま歩いたよね！？　……あ、フタバが先に言いたかった？",
        "となりで応援してたら、あたしのほうが息切れした！",
        "あったかくしといたよ。転んでも、すぐ戻ってこられるように。",
        "ねえ、あの子の耳、フタバの声にだけ動くんだよ。"
      ],
      abs: [
        "手を貸すのは、あと一拍だけ、待ってみませんか。",
        "倒れそうに見えるときが、いちばん踏んばっているときです。",
        "今の足音、この前より一つ多かったですよ。",
        "包帯を替えました。もう、ほとんど治っています。",
        "荷物は私が。フタバは、となりを歩いてあげてください。",
        "呼ばなくても、ついてきていますよ。"
      ],
      glute: [
        "降ろすのは、まだ早いよ。……おや。いま、ひざを立てたかい？",
        "つい手が出そうになる。両手は、後ろに組んどこう。",
        "転んだ。でも、あたしが起こす前に、自分で起きたんだ。",
        "背中が軽いってのは、落ち着かないもんだねえ。",
        "あたしの歩幅に、合わせようとしてる。生意気だろ？",
        "もう、振り返らなくても足音でわかる。"
      ]
    },
    opening: [
      { home:"valley", text:"三人は、谷へ続く森に野営した。\n橋は落ちていて、先へ進む道はまだ見つからない。" },
      { who:"glute", text:"「重くないかって？　羽みたいなもんさ」" },
      { by:"glute", text:"脚を痛めた子鹿は、拾った日からずっとフタバの背中にいる。\n三人ぶんの荷物も、誰にも持たせてくれない。" },
      { who:"abs", text:"「包帯の下は、もう治りかけています。\nでも、立とうとしないんです」" },
      { who:"glute", text:"「……あたしの背中は、そんなに居心地がいいかい」", go:"子鹿を降ろしてみる" }
    ],
    climax: count => [
      { home:"valley", text:"夜の雨で、坂道が崩れはじめた。\n急いで上まで登らないと、道ごと流される。" },
      { who:"glute", text:"「ほら、乗りな！　あたしがぜんぶ背負って――」\n荷物が重くて、足が前に出ない。" },
      ...(count.push ? [{ who:"push", text:"――「荷物、半分ちょうだい！」" + (count.push > 1 ? "\n――「見ててもらえたから、守れたんだよ」" : "") }] : []),
      ...(count.abs ? [{ who:"abs", text:"――「手を貸すのは、あと一拍だけ、待ってみませんか」" }] : []),
      ...(count.push || count.abs ? [] : [{ by:"glute", text:"転んでも、自分で起きた。\nあの足音を、耳がぜんぶ覚えている。" }]),
      { by:"glute", choose:true, go:"進化させる", text:"荷物を仲間に渡し、子鹿を地面に降ろす。\nフタバは枝を杖にして、先に一歩、踏み出した。" }
    ],
    dawn: [
      { by:"glute", text:"雨の坂を、子鹿が先に駆けていく。\n蹄の跡に、ひとつ残らず双葉が開いていた。" },
      { who:"push", text:"「はやっ！　待って待って、荷物はあたしが持ってるから！」" },
      { who:"abs", text:"「フタバの杖にも、芽が出ていますよ」" },
      { home:"valley", who:"glute", lit:true, text:"「ただの子鹿じゃないらしいね。\n……ま、相棒は相棒さ」", go:"野営地へ" }
    ]
  }
};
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
// who = 話す人（名前も出す）、by = 地の文に添える人。絵は、そのときの姿で出す
const scene = pages => pages.map(p => { const k = p.who || p.by; return k ? { ...p, art:k, form:stage[k] } : p; });

// ---------- ホーム ----------
function wayBar(k, n, done) {
  const c = CHAPTERS[k];
  return '<div class="night way ' + EXK[k].el + '" style="--p:' + (done ? .95 : chapPlace(n)) + '"><div class="now">' +
    (done ? c.doneText : c.label + '<br><strong>' + c.places[n] + '</strong>') +
    '</div><div class="bar" aria-hidden="true">' + (done && k === "glute" ? '<span class="buds">' + BUD.repeat(6) + '</span>' : "") +
    '<i></i><b>' + c.mark + '</b></div><div class="ends"><span>' + c.ends[0] + '</span><span>' + c.ends[1] + '</span></div></div>';
}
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
    wayBar(cur, days) + (ready ? '<p>' + c.call + '</p><button class="btn gold block" id="climax">' + c.go + '</button>' : ""));
}
function trialCard() {
  const k = pick, e = EXK[k], bg = { push:"camp", abs:"cove", glute:"valley" }[k];
  const art = stage[k] ? homeArt(bg).replace('"hart"', '"hart back"') + trainerArt(k, 1).replace('"dawnArt', '"grown dawnArt') : homeArt(k);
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
  return placePanel("chapter " + EXK[k].el + " lit", c.art, "旅の思い出", c.doneName, c.doneNote, wayBar(k, GOAL, true) + '<button class="tbtn" data-replay="' + k + '">進化をもう一度見る</button>');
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
  showNight(k, CHAPTERS[cur].help[k][count[k] - 1], from);
}
// 記録したあとの一言。前の日の位置から、今日の位置まで印が動く
function showNight(k, line, from) {
  const box = chapDialog("chapNight", "記録したあとの一言"), c = CHAPTERS[cur], to = days;
  box.className = "chap ec " + EXK[k].el;
  box.innerHTML = '<div class="top">' + trainerArt(k, stage[k], true) + '<div><small>' + EXK[k].n + 'を記録　' + trOf(k).n + '</small><p class="say">「' +
    line.replace(/。$/, "") + '」</p></div></div>' + wayBar(cur, from) + '<button class="btn block" autofocus>' + (to >= GOAL ? "その夜……" : "また次の日へ") + '</button>';
  box.querySelector("button").onclick = () => box.close();
  box.showModal();
  const bar = box.querySelector(".night");
  setTimeout(() => {
    bar.style.setProperty("--p", chapPlace(to));
    bar.querySelector("strong").textContent = c.places[to];
  }, 350);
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
