"use strict";
// 思い出カードの見本。本番のコードも保存データも読み書きしない。日数は仮。
(function () {
const $ = id => document.getElementById(id);
const EX = { push: ["腕立て", "var(--c-fire)"], abs: ["腹筋", "var(--c-water)"], glute: ["お尻", "var(--c-wood)"] };
const ORDER = ["push", "abs", "glute"]; // 本番の「今日の番」と同じ順
const CARDS = [
  { id: "duo", n: "炎と雫", who: "ホムラ＆シズク", img: "fire-water", need: { push: 5, abs: 5 },
    alt: "ダンベルを掲げるホムラとピースするシズクが、炎と水の渦の中で並んで跳ぶ姿",
    t: "旅の途中、石の稽古場ではじめて二人で稽古した日。「いくよ！」と飛び出すホムラの手を、シズクがつかむ。「あと一拍」。二人の足がそろって床を離れたとき、炎と水がひとつの渦になった。" },
  { id: "wood", n: "芽吹き", who: "フタバ", img: "wood", need: { glute: 10 },
    alt: "片脚で立ち、こぶしを突き上げてウインクするフタバを、光る花とつるが囲む姿",
    t: "同じ稽古場に、フタバが加わった日。背負ってきた荷物を下ろし、三つ編みをほどいて、片脚ですっと立つ。石の床のすき間から芽が伸びた。「見た？　今の、あたしの根っこ！」" }
];
const OTHERS = [["レイシア", "chara/reishia/base.webp"], ["アマテラス", "chara/heroes/amaterasu/thread-small.webp"]];
let view = "done", days, count, queue = [];

function fresh() { days = 0; count = { push: 0, abs: 0, glute: 0 }; queue = []; }
const met = c => Object.keys(c.need).every(k => count[k] >= c.need[k]);
const open = c => view === "done" || met(c);
function record() {
  const had = CARDS.filter(met);
  count[ORDER[days % 3]]++; days++;
  queue.push(...CARDS.filter(c => met(c) && !had.includes(c)));
}

// ---------- 表示 ----------
const how = c => {
  const k = Object.keys(c.need);
  return k.map(x => EX[x][0]).join("と") + (k.length > 1 ? " 各" : " ") + c.need[k[0]] + "日";
};
function face(c, tag) {
  const on = open(c), el = tag || "button";
  return '<' + el + ' class="mc' + (on ? '' : ' shut') + ' ' + c.id + '"' + (el === "button" ? ' data-card="' + c.id + '"' : '') + '>' +
    '<img src="chara/memory/' + c.img + '.webp" alt="' + (on ? c.alt : '未所持のカード') + '"><span class="rar">レジェンド</span>' +
    (on ? '' : '<span class="cap"><b>？？？</b><small>' + how(c) + '</small></span>') + '</' + el + '>';
}
const need = c => '<div class="need">' + Object.keys(c.need).map(k => {
  const v = Math.min(count[k], c.need[k]);
  return '<div><span>' + EX[k][0] + '</span><b>' + v + ' / ' + c.need[k] + '日</b></div><div class="gauge"><i style="--k:' + EX[k][1] + ';width:' + v / c.need[k] * 100 + '%"></i></div>';
}).join("") + '</div>';
function render() {
  const done = view === "done";
  $("page").innerHTML = '<h1>思い出カード</h1><p class="note">保存なしの見本です。本物の記録やカードは変わりません。</p>' +
    '<div class="view" role="group" aria-label="見本の切り替え"><button class="chip sm" data-view="done" aria-pressed="' + done + '">カードを見る</button><button class="chip sm" data-view="try" aria-pressed="' + !done + '">出会うまでを試す</button></div>' +
    (done ? '' : '<p class="note">累計' + days + '日' + (days ? '（週3日なら約' + Math.ceil(days / 3) + '週）' : '') + '</p>') +
    '<div class="duo">' + CARDS.map(c => '<div>' + face(c) + (done ? '<div class="name"><b>' + c.n + '</b><small>' + c.who + '</small></div><p class="note">' + how(c) + 'で出会う（仮）</p>' : need(c)) + '</div>').join("") + '</div>' +
    '<h2>コレクションに並べると</h2><div class="grid">' +
    OTHERS.map(o => '<div><span class="mc"><img src="' + o[1] + '" alt=""><span class="rar">レジェンド</span></span><b>' + o[0] + '</b><small>今あるカード</small></div>').join("") +
    CARDS.map(c => '<div>' + face(c) + '<b>' + (open(c) ? c.n : '？？？') + '</b><small>' + (open(c) ? '思い出の1枚' : how(c)) + '</small></div>').join("") + '</div>';
  $("ctl").hidden = done;
  $("rec").textContent = EX[ORDER[days % 3]][0] + "を1日記録";
}
function show(c, isNew) {
  const on = open(c);
  $("ev").className = isNew ? "meet" : "";
  $("ev").innerHTML = (isNew ? '<div class="tag">' + how(c) + ' 達成　レジェンドカード！</div>' : '') + face(c, "div") +
    '<h2 id="evT">' + (on ? c.n : '？？？') + '</h2>' + (on ? '<small>' + c.who + '</small><p>' + c.t + '</p>' : '<p>' + how(c) + 'で、必ず出会えます。</p>') +
    '<button class="btn block" data-next>' + (isNew ? 'コレクションに加える' : '閉じる') + '</button>';
  if (!$("ev").open) $("ev").showModal();
  $("ev").scrollTop = 0;
}
function next() {
  const c = queue.shift(), y = $("page").scrollTop;
  render();
  $("page").scrollTop = y;
  if (c) show(c, true); else if ($("ev").open) $("ev").close();
}
document.addEventListener("click", e => {
  const c = e.target.closest("[data-card]"), v = e.target.closest("[data-view]");
  if (c) show(CARDS.find(x => x.id === c.dataset.card));
  if (v) { view = v.dataset.view; render(); }
  if (e.target.closest("[data-next]")) next();
});
$("ev").addEventListener("cancel", e => { e.preventDefault(); next(); });
$("rec").onclick = () => { record(); next(); };
$("skip").onclick = () => { for (let i = 0; i < 6; i++) record(); next(); };
$("reset").onclick = () => { fresh(); render(); };
fresh(); render();
})();
