"use strict";
// ===== BURN UP! モンスター（バディ）定義とインラインSVGアート =====
// 外部画像は使わない。すべてここで描く。IDの c01〜c16 は旧カード図鑑（v1）と同じ（引き継ぎ用）。

var ATTRS = ["fire", "water", "wood", "light", "dark"];
var ATTR_INFO = {
  fire:  { n: "火", icon: "🔥", c: "#ff6b4a", parts: "胸・腕立て系" },
  water: { n: "水", icon: "💧", c: "#3da9fc", parts: "体幹・腹筋系" },
  wood:  { n: "木", icon: "🌿", c: "#34c77b", parts: "脚・お尻・スクワット系" },
  light: { n: "光", icon: "⚡", c: "#ffd43b", parts: "全身・有酸素・その他" },
  dark:  { n: "闇", icon: "🌙", c: "#9a6bff", parts: "背中・きつさ8以上" }
};
var RAR_NAME = ["コモン", "レア", "超レア", "レジェンド"];
var RAR_STAR = ["★", "★★★", "★★★★★"];
var EVO_TITLE = { fire: "紅蓮の", water: "蒼海の", wood: "翠緑の", light: "天光の", dark: "常闇の" };
// 進化素材：レベルMAX＋このバッジがシルバー以上
var EVO_BADGE = { fire: "streak", water: "mission", wood: "days", light: "rank", dark: "rec" };

var MONSTERS = [
  { id: "c01", r: 0, el: "fire",  shape: "round", f: ["earsP", "tail"],        n: "腕立てリス",        t: "どんぐりより先に腕立てを拾う。" },
  { id: "c02", r: 0, el: "water", shape: "round", f: ["beak", "fin"],          n: "腹筋ペンギン",      t: "氷の上でも腹筋は崩れない。" },
  { id: "c03", r: 0, el: "wood",  shape: "round", f: ["earsP", "tail"],        n: "お尻ピラ猫",        t: "伸びをしながらヒップリフト。" },
  { id: "c04", r: 0, el: "wood",  shape: "wide",  f: ["bulge"],                n: "スクワットガエル",  t: "跳ぶ前に必ずしゃがむ。" },
  { id: "c05", r: 0, el: "water", shape: "wide",  f: ["shell"],                n: "プランクガメ",      t: "動かないのが得意技。" },
  { id: "c06", r: 0, el: "fire",  shape: "tall",  f: ["earsR"],                n: "ダンベルくま",      t: "鮭より重いものを持ち上げたい。" },
  { id: "c07", r: 0, el: "water", shape: "drop",  f: ["tentacles"],            n: "ストレッチたこ",    t: "全身どこでも伸びる。" },
  { id: "c08", r: 0, el: "light", shape: "round", f: ["beak", "tuft"],         n: "ひよこ体操あひる",  t: "3分だけ、がモットー。" },
  { id: "c09", r: 1, el: "fire",  shape: "drop",  f: ["wings", "tuft"],        n: "腕立ての妖精",      t: "1回できたら羽が1枚ふえる。" },
  { id: "c10", r: 1, el: "water", shape: "tall",  f: ["horns", "stone"],       n: "腹筋の番人",        t: "6つに割れた伝説を守っている。" },
  { id: "c11", r: 1, el: "wood",  shape: "round", f: ["crown", "earsR"],       n: "お尻ピラティスの女王", t: "背筋もヒップも、女王の風格。" },
  { id: "c12", r: 1, el: "light", shape: "round", f: ["mane", "earsR"],        n: "三分間ライオン",    t: "3分で百獣の王になる。" },
  { id: "c13", r: 1, el: "wood",  shape: "tall",  f: ["hat", "beard"],         n: "休養の仙人",        t: "休むのも修行、と教えてくれる。" },
  { id: "c14", r: 2, el: "fire",  shape: "wide",  f: ["horns", "wings", "tail"], n: "筋肉ドラゴン",    t: "炎のかわりにプロテインを吐く。" },
  { id: "c15", r: 2, el: "light", shape: "round", f: ["wings", "flame"],       n: "不死鳥フェニックス", t: "休んでも、何度でも立ち上がる。" },
  { id: "c16", r: 2, el: "light", shape: "tall",  f: ["halo", "wings"],        n: "継続の神さま",      t: "続けたあなたの背中を押している。" },
  { id: "c17", r: 1, el: "dark",  shape: "round", f: ["wings", "earsP"],       n: "夜ふかしコウモリ",  t: "夜のうちに背中を鍛える。" },
  { id: "c18", r: 1, el: "dark",  shape: "tall",  f: ["mask"],                 n: "背中の影ニンジャ",  t: "ロウもプルも音を立てない。" },
  { id: "c19", r: 2, el: "dark",  shape: "wide",  f: ["earsP", "tail", "fang"], n: "月影ウルフ",       t: "きつい日ほど遠吠えが響く。" },
  { id: "c20", r: 2, el: "dark",  shape: "drop",  f: ["crown", "spikes"],      n: "闇スライム王",      t: "RPE8の向こう側で待っている。" }
];
function monById(id) { for (var i = 0; i < MONSTERS.length; i++) if (MONSTERS[i].id === id) return MONSTERS[i]; return null; }

// 敵（今週のダンジョン用）
var ENEMIES = [
  { id: "e1", n: "サボりスライム", shape: "drop", f: [], pal: "grey" },
  { id: "e2", n: "だらだらゴブリン", shape: "round", f: ["earsP"], pal: "grey" },
  { id: "b0", n: "ぐうたらドラゴン", shape: "wide", f: ["horns", "wings", "tail"], pal: "boss", boss: true },
  { id: "b1", n: "ごろ寝デーモン", shape: "round", f: ["horns", "spikes", "fang"], pal: "boss", boss: true },
  { id: "b2", n: "三日坊主キング", shape: "tall", f: ["crown", "horns"], pal: "boss", boss: true },
  { id: "b3", n: "めんどくさ魔王", shape: "drop", f: ["horns", "spikes", "crown"], pal: "boss", boss: true }
];

var PAL = {
  fire:  ["#ff7a59", "#ffc9b3", "#c2412a"],
  water: ["#4aa8ff", "#c0e0ff", "#1f6fc2"],
  wood:  ["#3ecf84", "#c4f5d8", "#1e8a54"],
  light: ["#ffd84a", "#fff3b8", "#c9981a"],
  dark:  ["#9a6bff", "#dccbff", "#5a34b8"],
  grey:  ["#8d99ae", "#d3d9e4", "#4b5568"],
  boss:  ["#e0456a", "#ffc0cf", "#7d1530"]
};

var SHAPES = {
  round: { top: 29, eyeY: 54, mouthY: 67, body: '<ellipse cx="50" cy="58" rx="31" ry="29"/>', belly: '<ellipse cx="50" cy="68" rx="19" ry="16"/>' },
  tall:  { top: 21, eyeY: 46, mouthY: 59, body: '<ellipse cx="50" cy="55" rx="25" ry="34"/>', belly: '<ellipse cx="50" cy="66" rx="15" ry="19"/>' },
  wide:  { top: 40, eyeY: 58, mouthY: 70, body: '<ellipse cx="50" cy="64" rx="37" ry="24"/>', belly: '<ellipse cx="50" cy="72" rx="23" ry="13"/>' },
  drop:  { top: 22, eyeY: 62, mouthY: 74, body: '<path d="M50 22 C70 40 83 52 83 67 C83 83 68 91 50 91 C32 91 17 83 17 67 C17 52 30 40 50 22Z"/>', belly: '<ellipse cx="50" cy="76" rx="18" ry="10"/>' }
};

var _gid = 0;
function eyesSVG(s, mood, evil, dark) {
  var y = s.eyeY, x1 = 39, x2 = 61, w = "#fff", k = "#1b2236";
  if (mood === "sleep") {
    return '<path d="M' + (x1 - 5) + ' ' + y + ' q5 4 10 0 M' + (x2 - 5) + ' ' + y + ' q5 4 10 0" stroke="' + k + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  }
  if (mood === "happy") {
    return '<path d="M' + (x1 - 5) + ' ' + (y + 2) + ' q5 -7 10 0 M' + (x2 - 5) + ' ' + (y + 2) + ' q5 -7 10 0" stroke="' + k + '" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
  }
  var out = '<ellipse cx="' + x1 + '" cy="' + y + '" rx="6" ry="7" fill="' + w + '"/><ellipse cx="' + x2 + '" cy="' + y + '" rx="6" ry="7" fill="' + w + '"/>' +
    '<circle cx="' + (x1 + 1) + '" cy="' + (y + 1) + '" r="3.6" fill="' + k + '"/><circle cx="' + (x2 - 1) + '" cy="' + (y + 1) + '" r="3.6" fill="' + k + '"/>' +
    '<circle cx="' + (x1 + 2.2) + '" cy="' + (y - 1) + '" r="1.2" fill="#fff"/><circle cx="' + (x2 - -0.2) + '" cy="' + (y - 1) + '" r="1.2" fill="#fff"/>';
  if (evil) out += '<path d="M' + (x1 - 8) + ' ' + (y - 11) + ' L' + (x1 + 7) + ' ' + (y - 6) + ' M' + (x2 + 8) + ' ' + (y - 11) + ' L' + (x2 - 7) + ' ' + (y - 6) + '" stroke="' + k + '" stroke-width="3" stroke-linecap="round"/>';
  return out;
}
function mouthSVG(s, mood, evil) {
  var y = s.mouthY, k = "#1b2236";
  if (evil) return '<path d="M42 ' + (y + 2) + ' q8 -6 16 0" stroke="' + k + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  if (mood === "sleep") return '<ellipse cx="50" cy="' + y + '" rx="2.6" ry="2" fill="' + k + '"/>';
  if (mood === "happy") return '<path d="M43 ' + (y - 1) + ' q7 9 14 0 z" fill="#7a1d33" stroke="' + k + '" stroke-width="1.6" stroke-linejoin="round"/>';
  return '<path d="M44 ' + (y - 1) + ' q6 6 12 0" stroke="' + k + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
}
function mirror(inner) { return '<g transform="translate(100 0) scale(-1 1)">' + inner + '</g>'; }

function featSVG(f, s, p) {
  var t = s.top, b = p[0], l = p[1], d = p[2], gold = "#ffcb47", gold2 = "#b8860b";
  switch (f) {
    case "wings": { var w = '<path d="M24 58 C4 46 2 26 16 22 C16 36 24 46 33 52Z" fill="' + l + '" stroke="' + d + '" stroke-width="1.8" stroke-linejoin="round"/>'; return w + mirror(w); }
    case "tail": return '<path d="M78 70 C94 70 96 48 86 44 C90 56 82 60 76 60Z" fill="' + b + '" stroke="' + d + '" stroke-width="1.8" stroke-linejoin="round"/>';
    case "tentacles": return '<path d="M26 78 q-8 12 -2 16 M40 86 q-4 10 2 12 M60 86 q4 10 -2 12 M74 78 q8 12 2 16" stroke="' + d + '" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M26 78 q-8 12 -2 16 M40 86 q-4 10 2 12 M60 86 q4 10 -2 12 M74 78 q8 12 2 16" stroke="' + b + '" stroke-width="4" fill="none" stroke-linecap="round"/>';
    case "shell": return '<ellipse cx="50" cy="52" rx="33" ry="22" fill="' + d + '"/><path d="M30 48 h40 M40 38 v20 M60 38 v20" stroke="' + l + '" stroke-width="1.6" opacity=".6"/>';
    case "mane": { var mc = ""; for (var mi = 0; mi < 12; mi++) { var ma = mi * Math.PI / 6; mc += '<circle cx="' + (50 + 33 * Math.cos(ma)).toFixed(1) + '" cy="' + (56 + 33 * Math.sin(ma)).toFixed(1) + '" r="11" fill="' + d + '" stroke="#7a4a00" stroke-width="1.4"/>' } return mc + '<circle cx="50" cy="56" r="34" fill="' + d + '"/><circle cx="50" cy="56" r="31" fill="' + l + '" opacity=".35"/>' }
    case "fin": { var fn = '<ellipse cx="17" cy="62" rx="6" ry="13" transform="rotate(20 17 62)" fill="' + d + '"/>'; return fn + mirror(fn); }
    case "earsP": return '<path d="M26 ' + (t + 6) + ' L24 ' + (t - 14) + ' L42 ' + (t - 1) + 'Z M74 ' + (t + 6) + ' L76 ' + (t - 14) + ' L58 ' + (t - 1) + 'Z" fill="' + b + '" stroke="' + d + '" stroke-width="2" stroke-linejoin="round"/><path d="M28 ' + (t + 1) + ' L28 ' + (t - 8) + ' L37 ' + (t - 1) + 'Z M72 ' + (t + 1) + ' L72 ' + (t - 8) + ' L63 ' + (t - 1) + 'Z" fill="' + l + '"/>';
    case "earsR": return '<circle cx="28" cy="' + (t + 2) + '" r="9" fill="' + b + '" stroke="' + d + '" stroke-width="2"/><circle cx="72" cy="' + (t + 2) + '" r="9" fill="' + b + '" stroke="' + d + '" stroke-width="2"/><circle cx="28" cy="' + (t + 2) + '" r="4.5" fill="' + l + '"/><circle cx="72" cy="' + (t + 2) + '" r="4.5" fill="' + l + '"/>';
    case "horns": return '<path d="M30 ' + (t + 8) + ' L24 ' + (t - 10) + ' L42 ' + (t + 2) + 'Z M70 ' + (t + 8) + ' L76 ' + (t - 10) + ' L58 ' + (t + 2) + 'Z" fill="#fff6d6" stroke="' + gold2 + '" stroke-width="1.8" stroke-linejoin="round"/>';
    case "crown": return '<path d="M34 ' + (t + 4) + ' L36 ' + (t - 12) + ' L43 ' + (t - 3) + ' L50 ' + (t - 15) + ' L57 ' + (t - 3) + ' L64 ' + (t - 12) + ' L66 ' + (t + 4) + 'Z" fill="' + gold + '" stroke="' + gold2 + '" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="' + (t - 6) + '" r="2.4" fill="#ff4d6d"/>';
    case "halo": return '<ellipse cx="50" cy="' + (t - 9) + '" rx="19" ry="5.5" fill="none" stroke="' + gold + '" stroke-width="4"/>';
    case "beak": return '<path d="M43 ' + (s.mouthY - 8) + ' L57 ' + (s.mouthY - 8) + ' L50 ' + (s.mouthY + 1) + 'Z" fill="#ff9d2e" stroke="#c46a00" stroke-width="1.4" stroke-linejoin="round"/>';
    case "tuft": return '<path d="M50 ' + (t + 1) + ' q-3 -12 -9 -14 q8 2 9 9 q1 -9 9 -13 q-6 4 -9 18Z" fill="' + b + '" stroke="' + d + '" stroke-width="1.6" stroke-linejoin="round"/>';
    case "flame": return '<path d="M50 ' + (t + 2) + ' C36 ' + (t - 6) + ' 40 ' + (t - 20) + ' 50 ' + (t - 26) + ' C50 ' + (t - 14) + ' 64 ' + (t - 8) + ' 60 ' + (t + 2) + 'Z" fill="#ff7a29" stroke="#c2412a" stroke-width="1.8" stroke-linejoin="round"/><path d="M50 ' + (t + 1) + ' C44 ' + (t - 4) + ' 46 ' + (t - 11) + ' 50 ' + (t - 14) + ' C52 ' + (t - 8) + ' 57 ' + (t - 5) + ' 55 ' + (t + 1) + 'Z" fill="#ffd84a"/>';
    case "hat": return '<path d="M26 ' + (t + 8) + ' L50 ' + (t - 28) + ' L74 ' + (t + 8) + ' Q50 ' + (t + 14) + ' 26 ' + (t + 8) + 'Z" fill="#5b4bbf" stroke="#2f2680" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="' + (t - 20) + '" r="3" fill="' + gold + '"/>';
    case "beard": return '<path d="M32 ' + (s.mouthY - 2) + ' Q50 ' + (s.mouthY + 28) + ' 68 ' + (s.mouthY - 2) + ' Q50 ' + (s.mouthY + 6) + ' 32 ' + (s.mouthY - 2) + 'Z" fill="#fff" stroke="#c9ced8" stroke-width="1.6" stroke-linejoin="round"/>';
    case "mask": return '<path d="M22 ' + (s.eyeY - 8) + ' Q50 ' + (s.eyeY - 16) + ' 78 ' + (s.eyeY - 8) + ' L78 ' + (s.eyeY + 8) + ' Q50 ' + (s.eyeY + 2) + ' 22 ' + (s.eyeY + 8) + 'Z" fill="#241a45" opacity=".92"/>';
    case "fang": return '<path d="M43 ' + (s.mouthY + 1) + ' l3 7 l3 -7Z M51 ' + (s.mouthY + 1) + ' l3 7 l3 -7Z" fill="#fff" stroke="#999" stroke-width=".8" stroke-linejoin="round"/>';
    case "spikes": return '<path d="M30 ' + (t + 8) + ' l-3 -14 l9 8Z M42 ' + (t + 1) + ' l0 -15 l8 12Z M58 ' + (t + 1) + ' l8 -15 l1 15Z M70 ' + (t + 8) + ' l10 -8 l-3 14Z" fill="' + d + '" stroke="#1b2236" stroke-width="1.2" stroke-linejoin="round"/>';
    case "stone": return '<path d="M32 ' + (t + 14) + ' l5 -6 l5 6Z M58 ' + (t + 14) + ' l5 -6 l5 6Z" fill="#aab2c0" stroke="#6b7384" stroke-width="1.2"/>';
    case "bulge": return '<circle cx="35" cy="' + (s.eyeY - 7) + '" r="10" fill="' + b + '" stroke="' + d + '" stroke-width="2"/><circle cx="65" cy="' + (s.eyeY - 7) + '" r="10" fill="' + b + '" stroke="' + d + '" stroke-width="2"/>';
  }
  return "";
}
var BACK_F = { wings: 1, tail: 1, tentacles: 1, shell: 1, mane: 1, fin: 1 };

// opts: evo(0/1) / mood("happy"|"sleep"|"normal") / enemy(true) / cls
function artSVG(cfg, opts) {
  opts = opts || {};
  var id = "g" + (++_gid), s = SHAPES[cfg.shape], pal = PAL[cfg.pal || cfg.el] || PAL.grey;
  var evo = !!opts.evo, evil = !!cfg.pal;
  if (evo) pal = [pal[1], "#ffffff", pal[0]];
  var feats = cfg.f.slice();
  if (evo && feats.indexOf("crown") < 0 && feats.indexOf("halo") < 0) feats.push("halo");
  var back = "", front = "";
  feats.forEach(function (f) { if (BACK_F[f]) back += featSVG(f, s, pal); else front += featSVG(f, s, pal); });
  var svg = '<svg class="art ' + (opts.cls || "") + '" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + (opts.label || cfg.n || "") + '">' +
    '<defs><radialGradient id="' + id + 'b" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="' + pal[1] + '"/><stop offset=".5" stop-color="' + pal[0] + '"/><stop offset="1" stop-color="' + pal[2] + '"/></radialGradient>' +
    (evo ? '<radialGradient id="' + id + 'a"><stop offset="0" stop-color="' + (PAL[cfg.el] || PAL.light)[0] + '" stop-opacity=".55"/><stop offset="1" stop-color="' + (PAL[cfg.el] || PAL.light)[0] + '" stop-opacity="0"/></radialGradient>' : '') + '</defs>';
  if (evo) svg += '<circle cx="50" cy="55" r="49" fill="url(#' + id + 'a)"/><path d="M12 22 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2Z M88 30 l1.5 3 l3 1.5 l-3 1.5 l-1.5 3 l-1.5 -3 l-3 -1.5 l3 -1.5Z" fill="#fff" opacity=".9"/>';
  svg += '<ellipse cx="50" cy="94" rx="26" ry="4" fill="#000" opacity=".22"/>';
  svg += back;
  svg += '<g fill="url(#' + id + 'b)" stroke="' + pal[2] + '" stroke-width="2.4" stroke-linejoin="round">' + s.body + '</g>';
  svg += '<g fill="' + pal[1] + '" opacity=".55">' + s.belly + '</g>';
  svg += '<ellipse cx="31" cy="' + (s.eyeY + 9) + '" rx="5" ry="3" fill="#ff8aa0" opacity=".55"/><ellipse cx="69" cy="' + (s.eyeY + 9) + '" rx="5" ry="3" fill="#ff8aa0" opacity=".55"/>';
  svg += eyesSVG(s, opts.mood || "normal", evil, false) + mouthSVG(s, opts.mood || "normal", evil);
  svg += front;
  return svg + '</svg>';
}
function monName(id, evo) { var m = monById(id); if (!m) return ""; return evo ? (EVO_TITLE[m.el] + m.n) : m.n; }
// チャッピーで描いた絵（あるものだけ）。無い子は下の SVG のまま。進化形は chara/buddies/evo/。
var MON_IMG = { c01: "chara/c01.png" };
MONSTERS.slice(1).forEach(function (m) {
  MON_IMG[m.id] = "chara/buddies/" + m.id + ".webp";
});
var IMG_BASE = "";
function monArt(id, opts) {
  var m = monById(id); if (!m) return "";
  opts = opts || {};
  if (MON_IMG[id] && !opts.evo) return '<img class="art mimg" src="' + IMG_BASE + MON_IMG[id] + '" alt="' + monName(id) + '" decoding="async">';
  if (MON_IMG[id]) return '<img class="art mimg" src="' + IMG_BASE + 'chara/buddies/evo/' + id + '.webp" alt="' + monName(id, 1) + '" decoding="async">';
  return artSVG(m, { evo: opts.evo, mood: opts.mood, cls: opts.cls, label: monName(id, opts.evo) });
}
// 週のボスは絵（chara/boss/）、道中の敵は SVG
function enemyArt(e, opts) {
  opts = opts || {};
  if (e.boss) return '<img class="art mimg ' + (opts.cls || "") + '" src="' + IMG_BASE + 'chara/boss/' + e.id + '.webp" alt="' + e.n + '" decoding="async">';
  return artSVG(e, { mood: opts.mood || "normal", cls: opts.cls, label: e.n });
}

// 卵のSVG（star=ブルー / gold=金 / diamond=水晶）
function eggArt(kind, cls) {
  var c = { star: ["#e8f2ff", "#7fb2ff", "#3b6fd6"], gold: ["#fff3b8", "#ffcb47", "#b8860b"], diamond: ["#e6fbff", "#7be3ff", "#2a8fb8"] }[kind] || ["#fff", "#ccc", "#888"];
  var id = "e" + (++_gid);
  var mark = kind === "star" ? '<path d="M50 40 l4 9 l10 1 l-8 7 l3 10 l-9 -6 l-9 6 l3 -10 l-8 -7 l10 -1Z" fill="#fff" opacity=".9"/>'
    : kind === "gold" ? '<path d="M30 64 q20 -18 40 0 M32 76 q18 -14 36 0" stroke="#fff" stroke-width="3" fill="none" opacity=".75" stroke-linecap="round"/>'
    : '<path d="M50 38 L64 54 L50 74 L36 54Z" fill="#fff" opacity=".8"/><path d="M36 54 H64 M50 38 L44 54 L50 74 L56 54Z" stroke="#2a8fb8" stroke-width="1.2" fill="none"/>';
  return '<svg class="egg ' + (cls || "") + '" viewBox="0 0 100 110" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + ({ star: "星卵", gold: "金卵", diamond: "ダイヤ卵" }[kind]) + '"><defs><radialGradient id="' + id + '" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".55" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient></defs>' +
    '<ellipse cx="50" cy="104" rx="26" ry="4" fill="#000" opacity=".25"/><path d="M50 6 C74 6 88 44 88 68 C88 90 72 102 50 102 C28 102 12 90 12 68 C12 44 26 6 50 6Z" fill="url(#' + id + ')" stroke="' + c[2] + '" stroke-width="2.5"/>' + mark +
    '<ellipse cx="36" cy="30" rx="6" ry="11" fill="#fff" opacity=".45" transform="rotate(18 36 30)"/></svg>';
}
// バーンストーン（努力報酬通貨）
function stoneSVG(sz) {
  return '<svg class="stone" width="' + (sz || 16) + '" height="' + (sz || 16) + '" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="bs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".5" stop-color="#ff7a3d"/><stop offset="1" stop-color="#d12f1f"/></linearGradient></defs><path d="M12 2 L21 9 L17 21 L7 21 L3 9Z" fill="url(#bs)" stroke="#8c1d12" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 2 L12 21 M3 9 H21 M7 21 L12 9 L17 21" stroke="#fff" stroke-opacity=".45" stroke-width=".9" fill="none"/></svg>';
}
