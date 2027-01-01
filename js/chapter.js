"use strict";
// トレーナーの進化の「章」。物語・記録後の一言・嵐の夜・進化の演出。本番と見本（mock/chapter.html、mock/chapter2.html）で共用する。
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

// シズクとフタバの章。背景は chara/home/ の cove（船が見えるまでは before の cove-empty）と valley。
const chapIcon = d => '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + d + '"/></svg>';
const CHAP_SHIP = chapIcon("M11 3v11H4zM13 6l6 8h-6zM3 16h18l-3 5H6z");
const CHAP_HOOF = chapIcon("M11 3C6 6 4 12 6 20c3 1 5 0 5-3zM13 3c5 3 7 9 5 17-3 1-5 0-5-3z");
const CHAP_BUD = chapIcon("M11 22v-8C5 14 2 11 2 5c6 0 9 2 10 6 1-4 4-6 10-6 0 6-3 9-9 9v8z");

// help は種目ごとの回数で選ぶ。順番どおりでも、1種目に偏っても話が通るように書く。
const CHAPTERS = {
  abs: {
    title:"帰らない船", art:"cove", before:"cove-empty", wall:"嵐の夜から、最後の一隻が戻らない。シズクは今夜も、眠らずに歌っている。",
    until:"船が着く夜まで", ready:"船の灯が見えた", call:"沖に、小さな灯がひとつ見える。そのうしろで、海がうなっている。", go:"入江へ走る",
    mark:CHAP_SHIP, label:"船の鐘が聞こえた場所", places:["まだ聞こえない", "水平線の向こう", "沖の遠く", "沖の岩場", "岬の先", "灯台の光の中", "入江のすぐ外"], ends:["沖", "港"],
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
    mark:CHAP_HOOF, label:"子鹿が自分で動けたところ", places:["まだ立てない", "ひざを立てた", "四本の脚で立った", "はじめての三歩", "たき火のまわりを半分", "たき火のまわりを一周", "坂道の手前まで"], ends:["背中の上", "となり"],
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
// who = 話す人（名前も出す）、by = 地の文に添える人。絵は、そのときの姿で出す
function chapScenes(pages, form = trainerStage) {
  return pages.map(p => { const k = p.who || p.by; return k ? { ...p, art:k, form:form(k) } : p; });
}
// 章の進み具合の帯。シズクは船が港へ、フタバは子鹿が背中からとなりへ
function chapWay(k, n, done) {
  if (k === "push") return chapNightBar(n, done);
  const c = CHAPTERS[k];
  return '<div class="night way ' + EXK[k].el + '" style="--p:' + (done ? .95 : chapPlace(n)) + '"><div class="now">' +
    (done ? c.doneText : c.label + '<br><strong>' + c.places[n] + '</strong>') +
    '</div><div class="bar" aria-hidden="true">' + (done && k === "glute" ? '<span class="buds">' + CHAP_BUD.repeat(6) + '</span>' : "") +
    '<i></i><b>' + c.mark + '</b></div><div class="ends"><span>' + c.ends[0] + '</span><span>' + c.ends[1] + '</span></div></div>';
}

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
// c = { ch:進んでいる章, k:種目, n:その種目で何日目か, from:前の日の数, to:今日までの数 }
function chapNight(c, done, form = trainerStage) {
  const box = chapDialog("chapNight", "記録したあとの一言");
  if (box.open) return;
  const ch = c.ch || "push", push = ch === "push", lines = (push ? CHAP_HELP : CHAPTERS[ch].help)[c.k], line = lines[Math.min(c.n, lines.length) - 1];
  box.className = "chap ec " + EXK[c.k].el;
  box.innerHTML = '<div class="top">' + trainerArt(c.k, form(c.k), true) + '<div><small>' + EXK[c.k].n + 'を記録　' + trOf(c.k).n + '</small><p class="say">「' +
    line.replace(/。$/, "") + '」</p></div></div>' + chapWay(ch, c.from) +
    '<button class="btn block" autofocus>' + (c.to >= CHAPTER_DAYS ? "その夜……" : push ? "また次の夜へ" : "また次の日へ") + '</button>';
  box.querySelector("button").onclick = () => box.close();
  box.onclose = () => { if (done) done(); };
  box.showModal();
  // 前の日の位置から、今日の位置まで印が動く
  const night = box.querySelector(".night");
  setTimeout(() => {
    night.style.setProperty("--p", chapPlace(c.to));
    night.querySelector("strong").textContent = push ? CHAP_NIGHTS[c.to] + "まで" : CHAPTERS[ch].places[c.to];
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
