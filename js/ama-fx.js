"use strict";
// アマテラスの降臨・進化演出。本番と保存なしの体験版（mock/amaterasu.html）で共用する。
// ここでは記録・報酬・保存に触れない。見終えたことは opt.seen で呼び出し側に知らせる。
// 位置はすべて原画の座標（1122×1402）。3枚とも柱と床の日輪が同じ位置にある。
var AMA_FX = [
  { time: 6.6, reveal: 5.0, line: "夜の底に、小さな太陽がひとつ。", head: "アマテラス、降臨" },
  { time: 6.6, reveal: 4.9, line: "その糸で、夜をほどく。", head: "朝焼けの天衣へ" },
  { time: 8.6, reveal: 6.9, line: "最後の糸を、通す。", head: "日輪の織機、開門" }
];

function createAmaScene(canvas, before, after, stage) {
  var AW = 1122, AH = 1402, TAU = Math.PI * 2;
  var ctx = canvas.getContext("2d"), W, H, dpr, art, view;
  function clamp(n) { return Math.min(1, Math.max(0, n)) }
  function smooth(a, b, t) { var u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u) }
  function lerp(a, b, u) { return a + (b - a) * u }
  function pulse(a, b, c, t) { return smooth(a, b, t) * (1 - smooth(b, c, t)) }
  function seed(j) { var n = Math.sin(j * 91.7 + 13.1) * 43758.5; return n - Math.floor(n) }

  function sheet(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c }
  // 原画の端を溶かし、画面の夜空と境目なくつなぐ。
  function feather(img) {
    var c = sheet(AW, AH), g = c.getContext("2d");
    g.drawImage(img, 0, 0, AW, AH);
    g.globalCompositeOperation = "destination-out";
    [[0, 0, 0, 110, 0, 0, AW, 110], [0, AH, 0, AH - 150, 0, AH - 150, AW, 150], [0, 0, 46, 0, 0, 0, 46, AH], [AW, 0, AW - 46, 0, AW - 46, 0, 46, AH]].forEach(function (e) {
      var fade = g.createLinearGradient(e[0], e[1], e[2], e[3]);
      fade.addColorStop(0, "#000"); fade.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = fade; g.fillRect(e[4], e[5], e[6], e[7]);
    });
    return c;
  }
  function halo(stops) {
    var c = sheet(128, 128), g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(function (s) { r.addColorStop(s[0], s[1]) });
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }
  var GOLD = halo([[0, "rgba(255,252,226,1)"], [.14, "rgba(255,232,150,.9)"], [.38, "rgba(255,170,52,.34)"], [1, "rgba(255,120,20,0)"]]);
  var EMBER = halo([[0, "rgba(255,214,170,1)"], [.2, "rgba(255,104,58,.75)"], [.5, "rgba(190,34,58,.25)"], [1, "rgba(120,10,60,0)"]]);
  var old = before && feather(before), next = feather(after);

  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var room = H - 216, w = Math.min(W, room * AW / AH), h = w * AH / AW;
    art = { x: (W - w) / 2, y: Math.max(0, (room - h) * .55), s: w / AW };
  }
  // 見せたい一点 (fx,fy) を画面の中央寄りへ運ぶカメラ。pull=0 で絵の全体。
  function camera(zoom, fx, fy, pull, dy) {
    var s = art.s * zoom;
    var cx = lerp(art.x + fx * art.s, W / 2, pull), cy = lerp(art.y + fy * art.s, H * .42, pull);
    view = { s: s, x: cx - fx * s, y: cy - fy * s + (dy || 0) * art.s };
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * view.x, dpr * view.y);
  }
  function whole(fill, alpha) { // カメラに関係なく画面全体を塗る
    if (alpha <= 0) return;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  function sky(colors, alpha) {
    if (alpha <= 0) return;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    colors.forEach(function (c, i) { g.addColorStop(i / (colors.length - 1), c) });
    whole(g, alpha);
  }
  var NIGHT = ["#050716", "#0a0e2a", "#0a0d24", "#060818"];
  var DUSK = ["#07081c", "#130f33", "#2b1238", "#4a1730"];
  var DAWN = ["#140d2e", "#3a1a4a", "#8c3148", "#e2803f"];

  function light(img, x, y, r, alpha) {
    if (alpha <= 0 || r <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  }
  function star(x, y, r, alpha) {
    if (alpha <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = "#fffbe0";
    ctx.beginPath(); ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r * .7, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r * .7, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }
  // 小さな太陽：脈打つ光と、ゆらぐ炎のひげ
  function sun(x, y, r, alpha, t) {
    if (alpha <= 0) return;
    light(EMBER, x, y, r * 7, alpha * .4);
    light(GOLD, x, y, r * (3.6 + .3 * Math.sin(t * 7)), alpha * .62);
    ctx.globalAlpha = alpha * .8; ctx.fillStyle = "#d98a1e";
    ctx.beginPath();
    for (var j = 0; j < 24; j++) {
      var a = j * TAU / 24 + t * .5, q = j % 2 ? r * .86 : r * (1.55 + .3 * Math.sin(t * 6 + j * 2.1));
      ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a));
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fffbe2"; ctx.beginPath(); ctx.arc(x, y, r * .62, 0, TAU); ctx.fill();
  }

  // 数点を通るなめらかな線を、等間隔に近い点列へ。
  function curve(p) {
    var out = [];
    for (var i = 0; i < p.length - 1; i++) {
      var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
      for (var k = 0; k < 14; k++) {
        var u = k / 14, u2 = u * u, u3 = u2 * u;
        out.push([0, 1].map(function (n) {
          return .5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u3);
        }));
      }
    }
    out.push(p[p.length - 1]);
    return out;
  }
  // 金糸：tail から head までを光らせ、先端に火花を置く
  function thread(p, tail, head, width, alpha, spark) {
    var a = Math.floor(clamp(tail) * (p.length - 1)), b = Math.floor(clamp(head) * (p.length - 1));
    if (b <= a || alpha <= 0) return;
    ctx.lineCap = "butt"; ctx.lineJoin = "round";
    var parts = tail > 0 ? Math.min(10, b - a) : 1; // 走る糸は尾へ向かって消える
    for (var k = 0; k < parts; k++) {
      ctx.beginPath();
      for (var i = a + Math.floor((b - a) * k / parts), end = a + Math.floor((b - a) * (k + 1) / parts); i <= end; i++) ctx.lineTo(p[i][0], p[i][1]);
      [[7, "#ff8a2a", .16], [2.8, "#ffc34d", .5], [1, "#fffbe0", 1]].forEach(function (l) {
        ctx.lineWidth = width * l[0]; ctx.strokeStyle = l[1]; ctx.globalAlpha = alpha * l[2] * (k + 1) / parts; ctx.stroke();
      });
    }
    if (spark && head < 1) { light(GOLD, p[b][0], p[b][1], width * 26, alpha); star(p[b][0], p[b][1], width * 16, alpha) }
  }
  // 床の日輪：二つの光が輪を走り、出会うと紋が灯る
  function emblem(from, to, t) {
    var u = smooth(from, to, t), glow = pulse(to - .15, to + .15, to + 1.5, t);
    if (u <= 0 || (u >= 1 && glow <= 0)) return;
    var fade = 1 - smooth(to, to + 1.1, t);
    ctx.lineCap = "round";
    [1, -1].forEach(function (dir) {
      [[16, "#ff8a2a", .2], [5, "#ffe08a", .9]].forEach(function (l) {
        ctx.beginPath(); ctx.ellipse(550, 1252, 455, 104, 0, -Math.PI / 2, -Math.PI / 2 + dir * Math.PI * u, dir < 0);
        ctx.lineWidth = l[0]; ctx.strokeStyle = l[1]; ctx.globalAlpha = l[2] * fade; ctx.stroke();
      });
      var a = -Math.PI / 2 + dir * Math.PI * u;
      light(GOLD, 550 + 455 * Math.cos(a), 1252 + 104 * Math.sin(a), 90, fade);
    });
    ctx.save(); ctx.translate(550, 1252); ctx.scale(1, .24);
    light(GOLD, 0, 0, 760, glow * .85); ctx.restore();
  }
  function rays(x, y, length, count, turn, alpha) {
    if (alpha <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, length);
    g.addColorStop(0, "rgba(255,238,176,.85)"); g.addColorStop(.35, "rgba(255,176,70,.3)"); g.addColorStop(1, "rgba(255,110,40,0)");
    ctx.fillStyle = g; ctx.globalAlpha = alpha;
    for (var j = 0; j < count; j++) {
      var w = j % 2 ? .035 : .075, a = j * TAU / count;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(length * Math.cos(a - w), length * Math.sin(a - w)); ctx.lineTo(length * Math.cos(a + w), length * Math.sin(a + w));
      ctx.fill();
    }
    ctx.restore();
  }
  // 天衣：夜の藍から朱、金へ移る布。中心線 at(u) に沿って帯を張り、ひねりで明暗をつける。
  function cloth(at, width, alpha, t) {
    if (alpha <= 0) return;
    var n = 120, top = [], low = [], j;
    for (j = 0; j <= n; j++) {
      var u = j / n, p = at(u), q = at(u + .01), len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      var w = width * (.62 + .38 * Math.sin(u * 7 - t * 3.4)) * Math.min(1, 5 * u, 5 * (1 - u));
      var nx = -(q[1] - p[1]) / len * w, ny = (q[0] - p[0]) / len * w;
      top.push([p[0] + nx, p[1] + ny]); low.push([p[0] - nx, p[1] - ny]);
    }
    ctx.globalAlpha = alpha;
    for (j = 0; j < n; j++) {
      var m = j / n, shade = .84 + .3 * Math.sin(m * 11 - t * 3.4);
      var c = m < .5 ? mix([42, 30, 104], [206, 46, 54], m * 2) : mix([206, 46, 54], [255, 178, 82], m * 2 - 1);
      ctx.fillStyle = ctx.strokeStyle = "rgb(" + c.map(function (v) { return Math.round(Math.min(255, v * shade)) }) + ")";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(top[j][0], top[j][1]); ctx.lineTo(top[j + 1][0], top[j + 1][1]);
      ctx.lineTo(low[j + 1][0], low[j + 1][1]); ctx.lineTo(low[j][0], low[j][1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 金の縁取りと、縦に通る織り筋
    [[0, 6, 1], [1, 6, 1], [.09, 2, .8], [.91, 2, .8], [.3, 1.5, .28], [.5, 1.5, .28], [.7, 1.5, .28]].forEach(function (l) {
      ctx.beginPath(); top.forEach(function (e, i) { ctx.lineTo(lerp(e[0], low[i][0], l[0]), lerp(e[1], low[i][1], l[0])) });
      ctx.lineWidth = l[1]; ctx.strokeStyle = "#ffd77a"; ctx.globalAlpha = alpha * l[2]; ctx.stroke();
    });
    // 金糸の雲：弧を三つ重ねて布の上に流す
    for (j = 0; j < 9; j++) {
      var o = Math.floor(n * (.08 + j * .1)), h = Math.hypot(top[o][0] - low[o][0], top[o][1] - low[o][1]) * .15, side = j % 2 ? .3 : .68;
      var ox = lerp(top[o][0], low[o][0], side), oy = lerp(top[o][1], low[o][1], side), slant = Math.atan2(top[o + 1][1] - top[o][1], top[o + 1][0] - top[o][0]);
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(slant); ctx.lineWidth = 3; ctx.strokeStyle = "#ffdc8a"; ctx.globalAlpha = alpha * .8;
      [[-1.3, .8], [0, 1.2], [1.3, .8]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(c[0] * h, 0, c[1] * h, Math.PI, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(c[0] * h, 0, c[1] * h * .55, Math.PI, TAU); ctx.stroke();
      });
      ctx.beginPath(); ctx.moveTo(-2.9 * h, 0); ctx.lineTo(3.4 * h, 0); ctx.stroke();
      ctx.restore();
    }
    for (j = 0; j < 26; j++) { // 布に織り込まれた星
      var k = Math.floor(seed(j) * n), v = .15 + .7 * seed(j + 40);
      star(lerp(top[k][0], low[k][0], v), lerp(top[k][1], low[k][1], v), 7 + 9 * seed(j + 80), alpha * (.5 + .5 * Math.sin(t * 6 + j)));
    }
  }
  function mix(a, b, u) { return a.map(function (v, i) { return lerp(v, b[i], u) }) }
  function motes(count, alpha, t, rise) {
    if (alpha <= 0) return;
    for (var j = 0; j < count; j++) {
      var life = (seed(j) + t * (.09 + .12 * seed(j + 7))) % 1;
      var x = seed(j + 21) * AW + 46 * Math.sin(t * 1.3 + j), y = rise > 0 ? AH * (1.05 - life * 1.1) : AH * (life * 1.1 - .05);
      light(j % 3 ? GOLD : EMBER, x, y, 7 + 13 * seed(j + 60), alpha * Math.sin(life * Math.PI));
    }
  }

  // ---- 降臨：闇に小さな太陽が降り、最初の一糸を引く ----
  var PULL = curve([[562, 566], [528, 546], [486, 516], [452, 484], [434, 456]]);
  var FALL = curve([[840, -420], [700, -120], [470, 150], [500, 400], [565, 576]]);
  function descend(t) {
    sky(NIGHT, 1);
    var out = smooth(3.45, 5.0, t);
    camera(lerp(1.95, 1, out), 535, lerp(500, 640, out), 1 - out);
    var lamp = smooth(1.35, 2.5, t);
    ctx.globalAlpha = lamp; ctx.drawImage(next, 0, 0);
    // 掌の太陽が照らす範囲だけが見え、糸を引いたあと宮殿の奥まで届く。
    var r = 70 + 330 * smooth(1.35, 2.9, t) + 1500 * smooth(3.4, 4.9, t), dark = 1 - smooth(4.3, 5.1, t);
    if (dark > 0) {
      var g = ctx.createRadialGradient(565, 540, r * .25, 565, 540, r);
      g.addColorStop(0, "rgba(5,7,22,0)"); g.addColorStop(1, "rgba(5,7,22,1)");
      ctx.globalAlpha = dark; ctx.fillStyle = g; ctx.fillRect(-1500, -1500, 4200, 4600);
    }
    ctx.globalCompositeOperation = "lighter";
    var fall = Math.pow(smooth(.15, 1.45, t), .85), at = FALL[Math.round(fall * (FALL.length - 1))];
    thread(FALL, fall - .4, fall, 3.2, 1 - smooth(1.4, 1.8, t), false);
    sun(at[0], at[1], lerp(13, 27, fall), smooth(.05, .4, t) * (1 - smooth(4.4, 5.3, t)), t);
    var land = pulse(1.4, 1.58, 2.5, t);
    light(GOLD, 565, 576, 420, land * .8);
    ring(565, 576, 480 * smooth(1.42, 2.4, t), 1 - smooth(1.42, 2.4, t));
    thread(PULL, 0, smooth(2.55, 3.35, t), 2.4, 1 - smooth(4.5, 5.4, t), true);
    star(434, 456, 64 * pulse(3.2, 3.42, 4.1, t), 1); light(GOLD, 434, 456, 170, pulse(3.2, 3.42, 4.1, t));
    // 糸の光が届き、奥の岩戸にひと筋の隙間が灯る
    var door = pulse(4.35, 4.75, 5.9, t);
    ctx.globalAlpha = door; ctx.fillStyle = "#ff9a5a"; ctx.fillRect(262, 1005 - 505 * smooth(4.2, 4.7, t), 6, 505 * smooth(4.2, 4.7, t));
    light(EMBER, 265, 900, 230, door);
    emblem(3.7, 4.95, t);
    rays(565, 576, 1000, 14, t * .12, .5 * pulse(4.5, 5.05, 6.4, t));
    motes(22, smooth(3.6, 4.6, t) * (1 - smooth(5.8, 6.6, t)), t, 1);
    ctx.globalCompositeOperation = "source-over";
  }
  function ring(x, y, r, alpha) {
    if (alpha <= 0 || r <= 0) return;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffe6a0"; ctx.globalAlpha = alpha; ctx.stroke();
  }

  // ---- 進化：床から天衣が巻き上がり、その布が通ったあとに跳躍の姿が現れる ----
  var UPPER = curve([[318, 84], [430, 80], [560, 118], [700, 96], [850, 62], [985, 160], [1062, 330], [1030, 470], [930, 520]]);
  var LEFT = curve([[400, 425], [270, 412], [140, 470], [48, 620], [70, 750], [200, 862], [360, 905], [510, 948]]);
  var LOWER = curve([[640, 640], [800, 655], [905, 615], [1020, 690], [1078, 800], [960, 890], [750, 950], [560, 950], [420, 1010], [382, 1080], [460, 1150]]);
  function weave(t) {
    sky(NIGHT, 1); sky(DUSK, smooth(1.9, 3.8, t));
    var charge = smooth(.1, 1.7, t), sweep = smooth(1.55, 3.2, t), base = lerp(AH + 330, -360, sweep);
    var jump = smooth(2.1, 3.0, t), hop = 1 - Math.exp(-5 * jump) * Math.cos(7 * jump);
    camera(1 + .3 * charge * (1 - smooth(1.7, 3.1, t)), 561, lerp(620, 700, sweep), .35 * charge * (1 - sweep));
    function front(x) { return base + 120 * Math.sin(x / AW * 5.2 + t * 3.6) + 190 * (x / AW - .5) }
    ctx.globalAlpha = 1;
    if (sweep < 1) ctx.drawImage(old, 0, 0);
    whole("#050716", .5 * charge * (1 - sweep));
    if (sweep > 0) {
      ctx.save();
      if (sweep < 1) {
        ctx.beginPath(); ctx.moveTo(-60, AH + 400);
        for (var x = -60; x <= AW + 60; x += 34) ctx.lineTo(x, front(x));
        ctx.lineTo(AW + 60, AH + 400); ctx.closePath(); ctx.clip();
      }
      ctx.globalAlpha = 1; ctx.drawImage(next, 0, 130 * (1 - hop) * (jump < 1 ? 1 : 0));
      ctx.restore();
    }
    // 掌の太陽から糸がほどけ、らせんになって床へ降りる
    ctx.globalCompositeOperation = "lighter";
    var gone = 1 - smooth(1.9, 2.5, t);
    sun(565, 576, 27 + 13 * charge, gone * smooth(0, .3, t), t);
    for (var k = 0; k < 3; k++) {
      var coil = [];
      for (var j = 0; j <= 60; j++) {
        var u = j / 60, a = u * 9 + t * 3.2 + k * TAU / 3, w = 60 + 400 * u;
        coil.push([lerp(565, 550, u) + w * Math.cos(a), lerp(576, 1240, u) + w * .22 * Math.sin(a)]);
      }
      thread(coil, smooth(1.1, 2.1, t), smooth(.35 + k * .12, 1.45 + k * .12, t), 2, gone, true);
    }
    emblem(.75, 1.75, t);
    ctx.globalCompositeOperation = "source-over";
    if (sweep > 0 && sweep < 1) {
      var show = smooth(1.55, 1.75, t);
      cloth(function (u) { var a = u * 7.6 + t * 3; return [561 + 470 * Math.cos(a), base - 250 + 560 * u + 70 * Math.sin(a)] }, 44, show * .96, t + 2);
      cloth(function (u) { var x = lerp(-190, AW + 190, u); return [x, front(x)] }, 128, show, t);
    }
    // 跳び上がった瞬間：糸巻きの閃光、布の金縁を走る光、門から朝日
    ctx.globalCompositeOperation = "lighter";
    var burst = pulse(3.0, 3.25, 4.4, t);
    light(GOLD, 318, 84, 330, burst); star(318, 84, 150 * burst, 1);
    rays(318, 84, 1500, 16, t * .16, .75 * pulse(3.0, 3.4, 5.4, t));
    ring(318, 84, 1300 * smooth(3.05, 4.0, t), 1 - smooth(3.05, 4.0, t));
    [[UPPER, 3.1, 1.0], [LEFT, 3.35, 1.0], [LOWER, 3.45, 1.35]].forEach(function (l) {
      var q = (t - l[1]) / l[2]; thread(l[0], q - .45, q, 3.4, 1 - smooth(.95, 1.4, q), true);
    });
    light(GOLD, 242, 866, 330, pulse(3.7, 4.3, 6.2, t) * .8);
    light(GOLD, 776, 538, 210, pulse(3.4, 3.9, 5.6, t) * .8);
    [[318, 22], [716, 50], [423, 160], [253, 349], [1000, 574], [832, 722], [808, 780], [262, 198]].forEach(function (s, i) {
      star(s[0], s[1], 46 * pulse(3.5 + i * .14, 3.75 + i * .14, 4.6 + i * .14, t), 1);
    });
    motes(30, smooth(2.6, 3.4, t) * (1 - smooth(5.8, 6.6, t)), t, 1);
    ctx.globalCompositeOperation = "source-over";
  }

  // ---- 最終進化：太陽が織機の日輪になり、光の杼が絵を一段ずつ織る。最後に岩戸が開く ----
  var BANDS = 17, BAND = AH / BANDS;
  var RISE = curve([[776, 538], [880, 420], [800, 250], [660, 190], [562, 248]]);
  function bandStart(i) { return 2.75 + 2.35 * Math.pow(i / BANDS, .86) }
  function wheel(t, alpha, grow) {
    if (alpha <= 0) return;
    ctx.save(); ctx.translate(562, 248); ctx.rotate((1 - grow) * -2.2 + smooth(1.2, 5.2, t) * TAU / 4);
    ctx.lineCap = "round";
    [[12, "#ff8a2a", .2], [4, "#ffd978", .95]].forEach(function (l) {
      ctx.lineWidth = l[0]; ctx.strokeStyle = l[1]; ctx.globalAlpha = alpha * l[2];
      [[312, 1], [268, -1], [122, 1]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(0, 0, c[0], 0, c[1] * TAU * grow, c[1] < 0); ctx.stroke();
      });
      ctx.beginPath();
      for (var j = 0; j < 8; j++) {
        var a = j * TAU / 8, r = 50 + 262 * grow;
        ctx.moveTo(50 * Math.cos(a), 50 * Math.sin(a)); ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      ctx.stroke();
    });
    for (var k = 0; k < 8; k++) star(312 * Math.cos(k * TAU / 8), 312 * Math.sin(k * TAU / 8), 34 * grow, alpha);
    ctx.restore();
  }
  function doors(open) { // 閉じた岩戸。手前の衣にかからない範囲だけを塗る
    if (open >= 1) return;
    ctx.save(); ctx.beginPath();
    [[157, 722], [215, 735], [262, 775], [290, 820], [342, 850], [342, 992], [157, 992]].forEach(function (p) { ctx.lineTo(p[0], p[1]) });
    ctx.clip(); ctx.fillStyle = "#1a1322";
    ctx.fillRect(157, 700, 64 * (1 - open), 300); ctx.fillRect(221 + 121 * open, 700, 121 * (1 - open), 300);
    ctx.restore();
  }
  function loom(t) {
    sky(DUSK, 1); sky(DAWN, smooth(5.35, 6.7, t));
    var rise = smooth(.35, 1.45, t), night = smooth(.3, 1.6, t), lit = smooth(5.5, 6.5, t);
    var near = smooth(.4, 1.6, t) * (1 - smooth(2.5, 3.9, t)), shake = 7 * pulse(5.3, 5.5, 6.1, t) * Math.sin(t * 70);
    camera(1 + .22 * near, 562, lerp(640, 330, near), .3 * near, shake);
    if (night < 1) { ctx.globalAlpha = 1 - night; ctx.drawImage(old, 0, 0) }
    // 経糸：日輪から床へまっすぐ降りる
    ctx.globalCompositeOperation = "lighter";
    var warp = smooth(1.9, 2.75, t);
    if (warp > 0 && t < 5.7) {
      ctx.lineWidth = 2; ctx.strokeStyle = "#ffcf6a";
      for (var j = 0; j < 27; j++) {
        var x = 22 + j * 41.5, drop = clamp(warp * 1.5 - Math.abs(j - 13) / 26);
        ctx.globalAlpha = .5 * drop * (1 - smooth(5.0, 5.6, t));
        ctx.beginPath(); ctx.moveTo(x, 248); ctx.lineTo(x, 248 + (AH - 248) * drop); ctx.moveTo(x, 248); ctx.lineTo(x, 248 * (1 - drop)); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    // 緯糸：左右から交互に、絵が一段ずつ織り上がる
    var open = smooth(5.3, 6.0, t);
    for (var i = 0; i < BANDS; i++) {
      var u = smooth(bandStart(i), bandStart(i) + .34, t); if (u <= 0) break;
      ctx.save();
      if (u < 1 || t < 5.6) { ctx.beginPath(); ctx.rect(i % 2 ? AW * (1 - u) : 0, i * BAND, AW * u, BAND + 1); ctx.clip() }
      ctx.globalAlpha = 1; ctx.drawImage(next, 0, 0); doors(open);
      ctx.restore();
      if (t >= 5.6) break; // 織り終えたら継ぎ目のない一枚に
    }
    // 岩戸が開くまでは夜の色
    whole("#0a0720", .5 * smooth(2.6, 3.2, t) * (1 - lit));
    ctx.globalCompositeOperation = "lighter";
    for (i = 0; i < BANDS; i++) {
      var q = (t - bandStart(i)) / .34; if (q <= 0 || q > 3.2) continue;
      var e = smooth(0, 1, q), hx = i % 2 ? AW * (1 - e) : AW * e, hy = (i + .5) * BAND, dim = 1 - smooth(1, 3.2, q);
      ctx.lineWidth = 3; ctx.strokeStyle = "#ffe49a"; ctx.globalAlpha = .8 * dim;
      ctx.beginPath(); ctx.moveTo(i % 2 ? AW : 0, hy); ctx.lineTo(hx, hy); ctx.stroke();
      if (q < 1) { // 光の杼
        light(GOLD, hx, hy, 150, 1); ctx.globalAlpha = 1; ctx.fillStyle = "#fffbe2";
        ctx.beginPath(); ctx.ellipse(hx, hy, 62, 13, 0, 0, TAU); ctx.fill();
      }
    }
    var at = RISE[Math.round(rise * (RISE.length - 1))], turning = smooth(1.3, 2.5, t);
    thread(RISE, rise - .5, rise, 4, 1 - smooth(1.4, 1.9, t), false);
    sun(at[0], at[1], lerp(38, 54, rise), smooth(0, .3, t) * (1 - smooth(2.9, 3.5, t)), t); // 顔が織り上がる前に日輪へ溶ける
    wheel(t, smooth(1.25, 1.6, t) * (1 - smooth(3.0, 3.9, t)), turning);
    light(GOLD, 562, 248, 520, pulse(2.2, 2.5, 3.4, t) * .7);
    // 開門：隙間の光が広がり、朝が画面いっぱいに届く
    var crack = smooth(5.0, 5.35, t) * (1 - smooth(5.7, 6.2, t));
    ctx.globalAlpha = crack; ctx.fillStyle = "#fff0b8"; ctx.fillRect(221 - 3 - 50 * open, 735, 6 + 130 * open, 257);
    light(GOLD, 221, 856, 240 + 820 * smooth(5.4, 6.2, t), .8 * smooth(5.05, 5.6, t) * (1 - smooth(5.9, 7.1, t)));
    rays(221, 856, 1700, 18, .1 + t * .05, .7 * pulse(5.4, 5.9, 7.6, t));
    rays(562, 248, 1500, 24, -t * .1, .55 * pulse(5.8, 6.5, 8.5, t));
    ring(562, 248, 1500 * smooth(5.6, 6.9, t), 1 - smooth(5.6, 6.9, t));
    emblem(5.3, 6.3, t);
    motes(40, smooth(5.6, 6.6, t) * (1 - smooth(7.7, 8.6, t)), t, -1);
    whole("#ffb45e", .26 * pulse(5.45, 5.8, 6.7, t));
    ctx.globalCompositeOperation = "source-over";
  }

  return function (t) {
    if (!W || W !== canvas.clientWidth || H !== canvas.clientHeight) layout();
    ctx.globalCompositeOperation = "source-over";
    [descend, weave, loom][stage](t);
    ctx.globalAlpha = 1;
  };
}

// ---------- 音：箏の一音、太鼓、布の風、日輪の響き。設定の効果音がオンのときだけ ----------
function playAmaSound(stage) {
  if (!state.settings.sound) return null;
  try {
    wakeAudio();
    var ac = _ac, t0 = ac.currentTime + .03, out = ac.createGain(), limit = ac.createDynamicsCompressor(), last = ac.createGain();
    // 小さなスピーカーでも届く音量にし、音が重なる山だけ抑える
    out.gain.value = 1.7; limit.threshold.value = -12; limit.ratio.value = 10; limit.attack.value = .003;
    last.gain.value = .7; // 音割れを防ぐ
    out.connect(limit); limit.connect(last); last.connect(ac.destination);
    function voice(at, freq, length, volume, type, attack, slide) {
      var o = ac.createOscillator(), g = ac.createGain(), t = t0 + at;
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + length * .5);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + attack);
      g.gain.exponentialRampToValueAtTime(.0001, t + length);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + length + .05);
    }
    var pluck = function (at, f, v) { voice(at, f, 1.7, v || .24, "triangle", .006); voice(at, f * 2.003, .8, (v || .24) * .35, "sine", .005) };
    var drum = function (at, v) { voice(at, 118, .9, v, "sine", .005, 44); voice(at, 250, .35, v * .5, "triangle", .004, 120) };
    var bell = function (at, f, v) { [1, 2.01, 2.76, 4.1].forEach(function (m, i) { voice(at, f * m, 3.4 - i * .6, v / (1 + i * 1.6), "sine", .02) }) };
    var wind = function (at, length, v) {
      var size = Math.ceil(ac.sampleRate * length), b = ac.createBuffer(1, size, ac.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < size; i++) d[i] = Math.random() * 2 - 1;
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = t0 + at;
      s.buffer = b; f.type = "bandpass"; f.Q.value = 1.1;
      f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1900, t + length * .6); f.frequency.exponentialRampToValueAtTime(500, t + length);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + length * .55); g.gain.exponentialRampToValueAtTime(.0001, t + length);
      s.connect(f); f.connect(g); g.connect(out); s.start(t);
    };
    var D = 293.66, E = 329.63, G = 392, A = 440, B = 493.88;
    if (stage === 0) {
      bell(.2, D * 2, .05); drum(1.45, .3); bell(1.45, D, .12);
      pluck(2.6, A); pluck(2.95, B); pluck(3.3, D * 2, .32);
      bell(4.7, D, .12); [D, A, D * 2, E * 2].forEach(function (f, i) { pluck(4.9 + i * .09, f) });
    } else if (stage === 1) {
      drum(.4, .3); drum(1.0, .4); drum(1.45, .5);
      wind(1.5, 1.8, .34);
      [D, E, G, A, B, D * 2, E * 2, G * 2, A * 2].forEach(function (f, i) { pluck(2.0 + i * .11, f, .17) });
      drum(3.05, .6); bell(3.05, D * 2, .13); pluck(3.5, A * 2); pluck(3.9, D * 4, .16); bell(4.9, D, .1);
    } else {
      drum(.4, .3); bell(1.4, D, .13); bell(2.3, A, .08);
      for (var i = 0; i < 17; i++) pluck(2.8 + 2.35 * Math.pow(i / 17, .86), [D, E, G, A, B][i % 5] * (1 + Math.floor(i / 6)), .13);
      drum(5.0, .4); drum(5.35, .65); wind(5.2, 1.7, .3);
      bell(5.6, D / 2, .2); bell(5.7, D * 2, .12); [D, A, D * 2, E * 2, A * 2].forEach(function (f, j) { pluck(6.9 + j * .08, f, .2) });
    }
    return function () { // スキップや画面を離れたとき
      try { out.gain.setTargetAtTime(0, ac.currentTime, .06); setTimeout(function () { last.disconnect() }, 500) } catch (e) {}
    };
  } catch (e) { return null }
}

// iPhoneの消音モードでは Web Audio が鳴らない。演出の間だけ動画と同じ扱いにして鳴らし、終わったら戻す。
// 音楽アプリの再生を止めることがあるので、ふだんの短い効果音には使わない。
var _loudT = null;
function loudAudio(on) {
  if (!navigator.audioSession || (on && !state.settings.sound)) return;
  clearTimeout(_loudT);
  if (on) { try { navigator.audioSession.type = "playback" } catch (e) {} }
  else _loudT = setTimeout(function () { try { navigator.audioSession.type = "auto" } catch (e) {} }, 700); // 余韻を切らない
}

// 「音だけ確認」。タップの中で音を始め、ブラウザが鳴らしているつもりかを el に書く。
var _stopCheck = null;
function checkAudio(el) {
  if (!state.settings.sound) { el.textContent = "効果音がオフです。オンにしてから、もう一度押してください。"; return }
  if (_stopCheck) _stopCheck();
  loudAudio(true); wakeAudio();
  _stopCheck = playAmaSound(1);
  var from = _ac ? _ac.currentTime : 0;
  el.textContent = "確認中…";
  setTimeout(function () {
    var ok = _ac && _ac.state === "running" && _ac.currentTime > from, session = navigator.audioSession;
    el.textContent = (ok ? "音を出しています。聞こえないときは、本体の音量とイヤホンなどの接続先を確認してください。" : "ブラウザが音を止めています。") +
      "［" + (_ac ? _ac.state : "音声非対応") + " / " + (session ? session.type : "消音の解除に未対応") + "］";
  }, 1200);
  setTimeout(function () { if (!$("layer").firstChild) loudAudio(false) }, 6500);
}

// ---------- 画面 ----------
// list の姿を順に見せる。opt.seen(i) は見終えた・スキップした時点。done(true) は「コレクションで会う」。
function showAmaFx(list, opt, done) {
  loudAudio(true);
  wakeAudio(); // 絵の読み込みを待つ前、タップの中で音を起こす
  var i = list[0], a = AMATERASU[i], fx = AMA_FX[i], rest = list.slice(1);
  var scrim = layer('<section class="amaFx" data-stage="' + i + '" role="dialog" aria-modal="true" aria-label="アマテラスの' + AMA_GOAL[i] + '">' +
    '<img alt="' + a.alt + '" src="' + amaSrc(i) + '"><canvas aria-hidden="true"></canvas>' +
    '<button class="amaExit">スキップ</button><p class="amaLine">' + fx.line + '</p>' +
    '<div class="amaFinale" aria-live="polite"></div></section>', "still ama-l");
  var panel = scrim.firstChild, canvas = panel.querySelector("canvas"), img = panel.querySelector("img");
  var exit = panel.querySelector(".amaExit"), finale = panel.querySelector(".amaFinale");
  var frame, loading, silence, paint, ended = false, shown = false;
  function finish() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(frame); clearTimeout(loading);
    document.removeEventListener("visibilitychange", away);
    if (opt.seen && !document.hidden) opt.seen(i); // 途中で画面を離れたときは、戻って閉じるまで未読のまま
    if (paint) { try { paint(fx.time) } catch (e) { canvas.remove() } }
    else canvas.remove(); // 描画できないときは絵をそのまま表示
    panel.classList.add("done");
    exit.textContent = "閉じる";
    showFinale();
    finale.querySelector("button").focus({ preventScroll: true });
  }
  function showFinale() {
    if (shown) return;
    shown = true;
    finale.innerHTML = '<small>' + AMA_HOW[i] + '　' + AMA_GOAL[i] + '</small><h2>' + fx.head + '</h2><p>' + a.story + '</p>' +
      '<div class="row"><button class="btn gold">' + (rest.length ? AMA_GOAL[rest[0]] + 'へ' : opt.box ? "コレクションで会う" : "閉じる") + '</button></div>';
    finale.querySelector("button").onclick = function (e) {
      e.stopPropagation();
      if (rest.length) { leave(); showAmaFx(rest, opt, done) } else close(!!opt.box);
    };
    panel.classList.add("told");
  }
  function leave() {
    finish(); // 終わり際に押されても既読を残す
    if (opt.seen) opt.seen(i);
    if (silence) silence();
    window.removeEventListener("resize", again);
  }
  function close(toBox) {
    if (scrim.classList.contains("closing")) return;
    leave();
    loudAudio(false);
    scrim.classList.add("closing");
    setTimeout(function () { scrim.remove(); done(toBox) }, reduced() ? 0 : 180);
  }
  function away() { if (document.hidden) { if (silence) silence(); finish() } }
  function again() { if (ended && paint) paint(fx.time) }
  function skip() { if (silence) silence(); finish() }
  exit.onclick = function (e) { e.stopPropagation(); if (ended) close(false); else skip() };
  scrim.onclick = function (e) { e.stopPropagation(); if (!ended) skip() };
  window.addEventListener("resize", again);
  exit.focus({ preventScroll: true });
  img.onerror = function () { img.remove() }; // 絵が届かなくても、夜空と言葉だけで見せる

  if (reduced() || !img.decode || !canvas.getContext) { sfx("win"); finish(); return }
  document.addEventListener("visibilitychange", away);
  var before = null, waits = [img.decode()];
  if (i) { before = new Image(); before.src = amaSrc(i - 1); waits.push(before.decode()) }
  loading = setTimeout(finish, 7000); // 通信が遅いときは待たせすぎず、絵と言葉だけにする
  Promise.all(waits).then(function () {
    if (ended || !canvas.isConnected) return;
    clearTimeout(loading);
    paint = createAmaScene(canvas, before, img, i);
    var start = 0;
    panel.classList.add("play");
    function tick(now) {
      if (ended || !canvas.isConnected) { if (!ended && silence) silence(); return }
      if (!start) { start = now; silence = playAmaSound(i); buzz(20) }
      var t = (now - start) / 1000;
      if (t >= fx.time) { finish(); return }
      try { paint(t) } catch (e) { paint = null; finish(); return }
      if (t >= fx.reveal) showFinale();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }).catch(finish);
}
