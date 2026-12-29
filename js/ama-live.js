"use strict";
// 動くカード：アマテラス「朝焼けの天衣」の10秒ループ。絵の部位を網目で曲げ、光を重ねる。
// 鑑賞画面（js/ui.js の showAmaterasu）と体験版（mock/amaterasu.html）で共用。記録・報酬・保存に触れない。
// 座標は原画 1122×1402。すべて t の関数なので、同じ時刻なら必ず同じ絵になる。
function createAmaAnim(canvas, img) {
  var W = 1122, H = 1402, T = 10, TAU = Math.PI * 2;
  var gl = canvas.getContext("webgl", { alpha: false, antialias: true });
  if (!gl) return null;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v };
  var ss = function (a, b, v) { var u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u) };
  var rnd = function (j) { var n = Math.sin(j * 91.7 + 13.1) * 43758.5; return n - Math.floor(n) };

  function prog(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, "precision highp float;\n" + fs]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    });
    gl.linkProgram(p);
    var loc = {}; return { p: p, u: function (n) { return n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n)) }, a: function (n) { return gl.getAttribLocation(p, n) } };
  }
  var CAM = "uniform vec3 cam;vec4 clip(vec2 p){p=(p-vec2(561.,640.))*cam.x+vec2(561.,640.)+cam.yz;return vec4(p.x/561.-1.,1.-p.y/701.,0.,1.);}";
  var sprite = prog("attribute vec2 pos;attribute vec2 rest;varying vec2 q;" + CAM + "void main(){q=rest;gl_Position=clip(pos);}",
    "varying vec2 q;uniform sampler2D tex,eye;uniform float cut,cutDir,sil,blink,dim,warm,sweep,sweepA,isBg,door,floorG;" +
    "void main(){vec4 c=texture2D(tex,q/vec2(1122.,1402.));" +
    "if(blink>0.){vec2 e=(q-vec2(440.,200.))/vec2(140.,120.);float m=1.-smoothstep(.75,1.,length((q-vec2(503.,258.))/vec2(50.,27.)));if(m>0.)c.rgb=mix(c.rgb,texture2D(eye,e).rgb,m*blink);}" +
    "float l=dot(c.rgb,vec3(.3,.59,.11));float gold=smoothstep(.12,.5,c.r-c.b)*smoothstep(.35,.8,l);" +
    "if(isBg>.5){float fl=smoothstep(1080.,1150.,q.y);float d=1.-smoothstep(40.,330.,length((q-vec2(245.,860.))*vec2(1.,.6)));" +
    "float lit=smoothstep(.40,.80,max(c.r,max(c.g,c.b)));vec3 room=1.-c.rgb*.92;c.rgb*=mix(dim,1.,max(lit,gold*fl));c.rgb+=c.rgb*room*(gold*fl*floorG*1.6+d*door*1.4+vec3(1.7,1.05,.55)*warm);}" +
    "else{float r=length((q-vec2(480.,520.))*vec2(1.,.85));float s=exp(-pow((r-sweep)/70.,2.))*sweepA;" +
    "c.rgb+=c.rgb*gold*(.1+s*1.1)+vec3(1.,.72,.32)*s*.10;c.rgb=min(c.rgb*mix(1.,dim,.45),1.);c.rgb+=c.rgb*(1.-c.rgb)*vec3(.95,.55,.18)*warm;}" +
    "float ed=0.;if(cutDir!=0.){float y=q.y-cut-14.*sin(q.x*.021+cut*.02)-6.*sin(q.x*.057);c.a*=smoothstep(-3.,3.,y*cutDir);ed=exp(-abs(y)/24.);}" +
    "float hot=max(sil,ed);c.rgb=mix(c.rgb,vec3(1.,.97,.84),smoothstep(.62,1.,hot))+vec3(1.,.62,.20)*hot*(.30+.75*l);" +
    "gl_FragColor=vec4(c.rgb*c.a,c.a);}");
  var quadV = "attribute vec2 pos;varying vec2 q;" + CAM + "void main(){q=pos;gl_Position=clip(pos);}";
  var rays = prog(quadV, "varying vec2 q;uniform vec2 c;uniform float amt,core,bloom,tm,ring,ringA;" +
    "float h(float n){return fract(sin(n*127.1)*43758.5);}" +
    "float beam(float a,float n,float o){float x=a/6.2831853*n+o;float i=mod(floor(x),n);float f=fract(x);float w=.18+.3*h(i+3.);return smoothstep(w,0.,abs(f-.5))*(.35+.65*h(i));}" +
    "void main(){vec2 d=q-c;float r=length(d),a=atan(d.y,d.x);" +
    "float b=beam(a,26.,tm*.10)*.65+beam(a,15.,-tm*.07)*.5;" +
    "float fall=exp(-r/620.)*smoothstep(40.,200.,r);" +
    "vec3 col=mix(vec3(1.,.80,.44),vec3(1.,.40,.24),smoothstep(150.,850.,r))*b*fall*amt;" +
    "col+=vec3(1.,.80,.46)*exp(-r*r/(2.*260.*260.))*bloom+vec3(.85,.34,.34)*exp(-r/480.)*bloom*.35;" +
    "vec2 m=(q-vec2(540.,560.))/vec2(1.,1.15);float mr=length(m);col+=(vec3(1.,.84,.52)*exp(-mr*mr/(2.*300.*300.))+vec3(1.,.45,.2)*exp(-mr/420.)*.5)*core;vec2 e=(q-vec2(550.,1240.))/vec2(1.,.27);float er=length(e);col+=vec3(1.,.74,.32)*exp(-pow((er-ring)/26.,2.))*ringA;" +
    "gl_FragColor=vec4(col,0.);}");
  var sun = prog("attribute vec2 pos;varying vec2 q;uniform vec2 c;uniform float size;" + CAM + "void main(){q=pos;gl_Position=clip(c+pos*size);}",
    "varying vec2 q;uniform float rot,power;void main(){float r=length(q)*4.2,a=atan(q.y,q.x)+rot;" +
    "float k=12.;float ph=a/6.2831853*k;float tw=ph+.22*sin(r*5.);float f=abs(fract(tw)-.5)*2.;float len=1.62+.34*step(.5,fract(floor(tw)*.5));" +
    "float w=clamp((len-r)/(len-1.),0.,1.);float fl=smoothstep(1.-w*.75,1.-w*.75+.10,f)*step(.9,r)*step(r,len);" +
    "float disc=1.-smoothstep(.94,1.02,r);vec3 dc=mix(vec3(1.,.95,.66),vec3(1.,.62,.12),smoothstep(.1,1.,r));" +
    "float rim=smoothstep(.80,.92,r)*disc;dc=mix(dc,vec3(1.,.47,.06),rim*.7);" +
    "float body=max(disc,fl);vec3 col=mix(vec3(1.,.66,.20),dc,disc)*body;" +
    "float g=exp(-r*1.25)*(1.-smoothstep(3.2,4.2,r));col+=vec3(1.,.48,.13)*g*.9*power;" +
    "gl_FragColor=vec4(col,body);}");
  var glow = prog("attribute vec2 pos;attribute vec4 dat;varying vec4 v;" + CAM + "void main(){v=dat;gl_Position=clip(pos);}",
    // dat: x=横位置(-1..1) y=縦位置(-1..1) z=明るさ w=種類(0糸 1粒 2星 3糸くず)
    "varying vec4 v;void main(){float i;vec3 c=vec3(1.,.76,.34);if(v.w<.5){float d=abs(v.x);i=smoothstep(.34,.12,d)+.38*exp(-d*d*7.);}" +
    "else if(v.w<1.5){float d=length(v.xy);i=exp(-d*d*9.)+.9*smoothstep(.3,.1,d);i*=1.-smoothstep(.8,1.,d);}" +
    "else{vec2 a=abs(v.xy);i=smoothstep(.075,0.,a.x*a.y*4.+max(a.x,a.y)*.06)+.5*exp(-dot(a,a)*18.);i*=1.-smoothstep(.75,1.,max(a.x,a.y));c=vec3(1.,.86,.52);}" +
    "gl_FragColor=vec4(c*i*v.z,0.);}");

  function texture(src) {
    var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]) });
    return x;
  }
  var tex = { bg: texture(img.bg), body: texture(img.body), arm: texture(img.arm), pose: texture(img.pose), eyes: texture(img.eyes) };

  // 網目
  var NX = 86, NY = 107, rest = new Float32Array((NX + 1) * (NY + 1) * 2), idx = [], i, j, k = 0;
  for (j = 0; j <= NY; j++) for (i = 0; i <= NX; i++) { rest[k++] = i * W / NX; rest[k++] = j * H / NY }
  for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { var o = j * (NX + 1) + i; idx.push(o, o + 1, o + NX + 1, o + 1, o + NX + 2, o + NX + 1) }
  var live = new Float32Array(rest.length), N = rest.length / 2;
  var bRest = gl.createBuffer(), bLive = gl.createBuffer(), bIdx = gl.createBuffer(), bQuad = gl.createBuffer(), bUnit = gl.createBuffer(), bGlow = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bRest); gl.bufferData(gl.ARRAY_BUFFER, rest, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bQuad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-200, -200, 1322, -200, -200, 1602, 1322, 1602]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bUnit); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // 部位ごとの動きやすさ（0=動かない）。時間で変わらないので最初に一度だけ計算する。
  function weights(x, y) {
    var right = ss(610, 1010, x);
    return {
      up: right * (1 - ss(560, 640, y)) * ss(0, 60, 60 + y) + .55 * ss(420, 700, x) * (1 - ss(150, 250, y)) * (1 - right), // 右上の天衣と髪
      hair: ss(630, 930, x) * ss(200, 300, y) * (1 - ss(560, 640, y)) * (1 - ss(930, 1010, x)),
      left: ss(330, 90, x) * ss(330, 420, y) * (1 - ss(860, 960, y)),
      low: ss(700, 960, x) * ss(585, 680, y) * (1 - ss(1040, 1120, y)) ,
      tail: Math.max(ss(505, 390, x), .45 * ss(640, 760, x)) * ss(880, 960, y) * (1 - ss(1060, 1130, y)),
      skirt: ss(560, 800, y) * (1 - ss(850, 960, y)) * ss(235, 300, x) * (1 - ss(610, 690, x)),
      tassel: Math.exp(-(Math.pow((x - 655) / 70, 2) + Math.pow((y - 400) / 65, 2))),
      lift: ss(345, 100, y) * (1 - ss(395 + 400 * ss(190, 120, y), 450 + 520 * ss(190, 120, y), x))
    };
  }
  var wt = []; for (i = 0; i < N; i++) wt.push(weights(rest[i * 2], rest[i * 2 + 1]));

  // 決めポーズ側の動きやすさ
  function poseWeights(x, y) {
    return {
      hair: ss(490, 170, x) * ss(225, 290, y) * (1 - ss(570, 640, y)),
      top: (1 - ss(225, 300, y)) * ss(0, 1, 1) * (1 - ss(800, 880, x)) * ss(560, 330, x + (y - 60) * .2) + .8 * ss(560, 760, x) * (1 - ss(150, 290, y)) * (1 - ss(815, 875, x)),
      right: ss(760, 960, x) * ss(400, 500, y) * (1 - ss(960, 1040, y)),
      tail: ss(820, 900, y) * (1 - ss(960, 1030, y)) * ss(400, 470, x) * (1 - ss(800, 960, x)) * ss(610, 480, x),
      skirt: ss(600, 830, y) * (1 - ss(860, 930, y)) * ss(335, 380, x) * (1 - ss(640, 740, x)),
      tassel: Math.exp(-(Math.pow((x - 435) / 55, 2) + Math.pow((y - 415) / 55, 2)))
    };
  }
  var pw = []; for (i = 0; i < N; i++) pw.push(poseWeights(rest[i * 2], rest[i * 2 + 1]));
  var SWAP = 4.5, BACK0 = 7.35, BACK1 = 8.35;                // 入れ替わる時刻と、元の姿へ織り戻す時間

  function movePose(x, y, s, w, out, n) {
    var q = s.w, g = 1 + 1.3 * s.gust, dx = 0, dy = 0;
    dx += w.hair * g * (7 * Math.sin(5 * q + x * .013 + y * .012)); dy += w.hair * g * (13 * Math.sin(5 * q + x * .017 - y * .004) + 4 * Math.sin(8 * q + x * .024));
    dx += w.top * g * 6 * Math.sin(4 * q + y * .012 + x * .006); dy += w.top * g * 10 * Math.sin(4 * q + x * .013 + .8);
    dx += w.right * g * 9 * Math.sin(4 * q - y * .012 + 1); dy += w.right * g * 9 * Math.sin(3 * q - y * .008 + x * .006);
    dy += w.tail * g * 9 * Math.sin(4 * q + x * .014 + .4);
    dx += w.skirt * g * 6 * Math.sin(5 * q + y * .015 + x * .01); dy += w.skirt * g * 6 * Math.sin(5 * q + x * .024);
    dx += w.tassel * 6 * Math.sin(5 * q + .5) * g;
    var u = Math.max(0, s.t - SWAP), k = 1 - Math.exp(-u * 11) * Math.cos(u * 9), z = .84 + .16 * k + .006 * Math.min(u, 3);
    var a = .10 * (1 - k) + .006 * Math.sin(3 * q), c = Math.cos(a), si = Math.sin(a), X = (x + dx - 540) * z, Y = (y + dy - 640) * z;
    out[n] = 540 + X * c - Y * si - 62 * (1 - k) + 3 * Math.min(u, 3); out[n + 1] = 640 + X * si + Y * c + 74 * (1 - k) - 3 * Math.min(u, 3) + 5 * Math.sin(3 * q);
  }
  function atPose(x, y, s) { movePose(x, y, s, poseWeights(x, y), tmp, 0); return [tmp[0], tmp[1]] }

  function state(t) {
    t = ((t % T) + T) % T;
    var s = { t: t, w: TAU * t / T };
    s.charge = ss(2.9, 4.2, t) * (1 - ss(4.42, 4.62, t));
    var u = t - 4.45;                                        // 突き出してから、行き過ぎて戻る
    s.thrust = u < 0 ? 0 : (t < SWAP ? 1 - Math.exp(-u * 13) * Math.cos(u * 11) : 0);
    s.flash = u < 0 ? 0 : ss(-.01, .055, u) * Math.exp(-Math.max(0, u - .16) * 2.6) * (1 - ss(8, 9.4, t));
    s.after = u < 0 ? 0 : ss(0, .3, u) * (1 - ss(6.9, 9.2, t));
    s.gust = u < 0 ? 0 : ss(.02, .35, u) * Math.exp(-Math.max(0, u - .35) * .75) * (1 - ss(8, 9.7, t));
    var bl = function (c, d) { return clamp(1.5 - Math.abs(t - c) / d * 1.5) };
    s.back = clamp((t - BACK0) / (BACK1 - BACK0));
    s.pose = t >= SWAP && t < BACK1; s.weave = t < SWAP || t > BACK0;
    s.line = 1230 - 1290 * (s.back * s.back * (3 - 2 * s.back)); // 昇っていく糸の輪の高さ
    s.silOld = t < SWAP ? ss(4.40, 4.49, t) : 0; s.silNew = t >= SWAP ? Math.pow(1 - clamp((t - 4.5) / .34), 1.6) : 0;
    s.blink = Math.max(bl(1.35, .13), bl(8.75, .13), ss(3.25, 3.6, t) * (t < SWAP ? 1 : 0));
    s.bobY = 7 * Math.sin(3 * s.w) + 17 * s.charge - 17 * s.thrust;
    s.bobX = 3 * Math.sin(2 * s.w) + 3 * s.thrust;
    s.lean = .010 * Math.sin(2 * s.w) + .030 * s.charge - .034 * s.thrust;
    s.arm = .035 * (Math.sin(3 * s.w - .7) + Math.sin(.7)) + .17 * s.charge - .40 * s.thrust;
    s.reach = 1 - .07 * s.charge + .035 * s.thrust;
    s.liftA = .022 * (Math.sin(2 * s.w + .4) - Math.sin(.4)) - .075 * s.charge + .055 * s.thrust;
    s.spread = -.075 * s.charge + .034 * s.thrust;
    return s;
  }
  function move(x, y, s, w, arm, out, n) {
    var px = x, py = y, q = s.w, g = 1 + 1.05 * s.gust, dx = 0, dy = 0, a, c, si, X, Y;
    if (arm) {                                               // 太陽を持つ腕：肩を軸に回す
      var along = ((x - 548) * 235 + (y - 425) * 165) / 287.1, k = ss(18, 85, along);
      a = s.arm * k; c = Math.cos(a); si = Math.sin(a); X = (x - 550); Y = (y - 432); var re = 1 + (s.reach - 1) * k;
      px = 550 + (X * c - Y * si) * re; py = 432 + (X * si + Y * c) * re;
    } else {
      if (w.lift > 0) { a = s.liftA * w.lift; c = Math.cos(a); si = Math.sin(a); X = x - 440; Y = y - 360; px = 440 + X * c - Y * si; py = 360 + X * si + Y * c }
      var p1 = x * .0105 + y * .0085;                        // 波は体から先へ走る
      dx += w.up * g * (9 * Math.sin(4 * q - y * .013 - 1) + 3 * Math.sin(7 * q - y * .02));
      dy += w.up * g * (13 * Math.sin(4 * q - x * .0125) + 4 * Math.sin(7 * q - p1 * 1.7));
      dy += w.hair * g * 8 * Math.sin(5 * q - x * .017 + y * .006 + 1.2); dx += w.hair * g * 5 * Math.sin(3 * q - x * .012 + y * .010);
      dx += w.left * g * (10 * Math.sin(3 * q + y * .0125) + 3 * Math.sin(6 * q + y * .021));
      dy += w.left * g * (10 * Math.sin(4 * q + x * .016 + .8));
      dx += w.low * g * (9 * Math.sin(3 * q - y * .012 + 2)); dy += w.low * g * (12 * Math.sin(4 * q - x * .0125 + y * .004 + 1.5));
      dx += w.tail * g * 6 * Math.sin(3 * q + x * .013); dy += w.tail * g * 9 * Math.sin(4 * q + x * .015 + .5);
      dx += w.skirt * g * 5 * Math.sin(4 * q - y * .016 + x * .004); dy += w.skirt * g * 4.5 * Math.sin(4 * q + x * .026) - w.skirt * 12 * s.thrust + w.skirt * 5 * s.charge;
      dx += w.tassel * g * 6 * Math.sin(5 * q + .6); dy += w.tassel * g * 2 * Math.sin(4 * q);
      var sp = s.spread * Math.min(1, w.up + w.left + w.low + w.tail);
      dx += (x - 520) * sp; dy += (y - 560) * sp;
      px += dx; py += dy;
    }
    c = Math.cos(s.lean); si = Math.sin(s.lean); X = px - 470; Y = py - 600;
    out[n] = 470 + X * c - Y * si + s.bobX; out[n + 1] = 600 + X * si + Y * c + s.bobY;
  }
  var tmp = [0, 0];
  function at(x, y, s, arm) { move(x, y, s, arm ? null : weights(x, y), arm, tmp, 0); return [tmp[0], tmp[1]] }

  // 光の帯・粒をまとめて置く入れ物
  var buf = new Float32Array(6 * 30000), bn = 0;
  function v(x, y, a, b, c, d) { if (bn + 6 > buf.length) return; buf[bn++] = x; buf[bn++] = y; buf[bn++] = a; buf[bn++] = b; buf[bn++] = c; buf[bn++] = d }
  function dot(x, y, r, bright, kind, ang) {
    var c = Math.cos(ang || 0) * r, si = Math.sin(ang || 0) * r;
    var P = [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]];
    for (var m = 0; m < 6; m++) v(x + P[m][0] * c - P[m][1] * si, y + P[m][0] * si + P[m][1] * c, P[m][0], P[m][1], bright, kind);
  }
  function strand(pts, width, bright, run) {                 // なめらかな糸。run は光の走る位置(0..1)
    var list = [], m, n;
    for (m = 0; m < pts.length - 1; m++) {
      var p0 = pts[Math.max(0, m - 1)], p1 = pts[m], p2 = pts[m + 1], p3 = pts[Math.min(pts.length - 1, m + 2)];
      for (n = 0; n < 14; n++) { var u = n / 14, u2 = u * u, u3 = u2 * u;
        list.push([0, 1].map(function (d) { return .5 * (2 * p1[d] + (p2[d] - p0[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * u3) })) }
    }
    list.push(pts[pts.length - 1]);
    var L = list.length - 1, side = list.map(function (p, z) { var a = list[Math.max(0, z - 1)], b = list[Math.min(L, z + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l * width, x / l * width] });
    var lum = function (z) { var u = z / L, d = Math.abs(u - run); d = Math.min(d, 1 - d); return bright * (.55 + 1.5 * Math.exp(-d * d * 220)) * Math.min(1, u * 12 + .15, (1 - u) * 12 + .15) };
    for (m = 0; m < L; m++) {
      var a = list[m], b = list[m + 1], A = side[m], B = side[m + 1], la = lum(m), lb = lum(m + 1);
      v(a[0] + A[0], a[1] + A[1], 1, 0, la, 0); v(a[0] - A[0], a[1] - A[1], -1, 0, la, 0); v(b[0] + B[0], b[1] + B[1], 1, 0, lb, 0);
      v(b[0] + B[0], b[1] + B[1], 1, 0, lb, 0); v(a[0] - A[0], a[1] - A[1], -1, 0, la, 0); v(b[0] - B[0], b[1] - B[1], -1, 0, lb, 0);
    }
  }
  function poseThreads(s) {
    var q = s.w, br = (.8 + .5 * s.after) * (1 - s.back), r = (s.t / T * 4) % 1, w = function (x, y, p) { return [x + 9 * Math.sin(4 * q + p), y + 7 * Math.sin(4 * q + p + 1.4)] };
    strand([atPose(222, 612, s), w(140, 640, 0), w(92, 695, .6), w(150, 735, 1.2), atPose(290, 742, s)], 5, br, r);
    strand([atPose(210, 640, s), w(118, 640, 1), w(215, 565, 1.7), w(370, 505, 2.3), atPose(530, 455, s)], 5, br, (r + .4) % 1);
    strand([atPose(434, 934, s), w(330, 975, .4), w(215, 1060, 1), w(132, 1150, 1.6), [160, 1215]], 5, br, (r + .2) % 1);
  }
  function weaveRing(s, front) {                             // 元の姿へ織り戻す金の輪
    if (s.back <= 0 || s.back >= 1) return;
    for (var ring = 0; ring < 3; ring++) {
      var p = [], y = s.line + ring * 30, rx = 470 - ring * 46, e = Math.sin(Math.PI * s.back);
      for (var m = 0; m <= 10; m++) { var a = Math.PI * m / 10 + (front ? 0 : Math.PI); p.push([550 + Math.cos(a) * rx, y + Math.sin(a) * 58 + 10 * Math.sin(a * 3 + s.t * 9 + ring)]) }
      strand(p, 9 - ring * 2, (1.7 - ring * .4) * Math.min(1, e * 3), (s.t * 1.6 + ring * .3) % 1);
    }
  }
  function threads(s) {
    var q = s.w, br = (.62 + .5 * s.charge) * (s.t < SWAP ? 1 : ss(.55, 1, s.back)), r = (s.t / T * 3) % 1;
    var wob = function (x, y, a, k, p) { return [x + a * Math.sin(k * q + p), y + a * .8 * Math.sin(k * q + p + 1.4)] };
    strand([at(232, 92, s), wob(176, 135, 8, 3, 0), wob(190, 195, 10, 3, .6), wob(270, 285, 9, 3, 1.2), wob(345, 345, 6, 3, 1.8), at(412, 388, s)], 5, br, r);
    strand([at(108, 790, s), wob(170, 850, 6, 3, 2), wob(290, 900, 9, 3, 2.7), wob(420, 930, 7, 3, 3.3), at(510, 955, s)], 5, br, (r + .3) % 1);
    strand([at(405, 995, s), wob(382, 1050, 7, 3, .4), wob(400, 1100, 8, 3, 1), [462, 1142]], 5, br, r);
    strand([at(450, 975, s), wob(320, 1005, 6, 3, 1.4), wob(255, 1075, 8, 3, 2), wob(262, 1130, 6, 3, 2.6), [292, 1160]], 5, br, (r + .5) % 1);
    strand([at(610, 935, s), wob(690, 870, 7, 3, .3), wob(790, 842, 8, 3, .9), at(882, 862, s)], 4.5, br * .8, (r + .7) % 1);
  }
  function sparks(s) {
    var t = s.t, m, z;
    // いつも瞬いている星
    [[317, 24], [716, 50], [422, 160], [261, 198], [254, 350], [1000, 574], [832, 722], [809, 780], [140, 735], [752, 1141], [686, 455]].forEach(function (p, n) {
      var f = .35 + .65 * Math.pow(.5 + .5 * Math.sin((2 + n % 3) * s.w + n * 2.1), 2); dot(p[0], p[1], 17 + 9 * rnd(n), f * (1 + s.after), 2);
    });
    // 床から昇る火の粉（10秒でちょうど一周）
    for (m = 0; m < 46; m++) { z = (t / T * (1 + m % 2) + rnd(m + 40)) % 1; dot(550 + (rnd(m) - .5) * 820 + 16 * Math.sin(3 * s.w + m), 1270 - z * (420 + 380 * rnd(m + 9)), 5 + 5 * rnd(m + 5), Math.sin(Math.PI * z) * .8, 1) }
    // ため：糸の光が太陽へ集まる
    var c = sunPos(s);
    if (t > 2.9 && t < 4.6) for (m = 0; m < 70; m++) {
      z = (t - 2.9 - rnd(m) * .95) / .75; if (z <= 0 || z >= 1) continue;
      var a = rnd(m + 77) * TAU + z * 1.7, R = (150 + 330 * rnd(m + 31)) * Math.pow(1 - z, 1.5);
      dot(c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, 5 + 6 * rnd(m + 3), Math.sin(Math.PI * z) * 1.3, 1);
    }
    // 決め：飛び散った火花と糸くずが、ゆっくり舞い落ちる
    var u = t - 4.48;
    if (u > 0) for (m = 0; m < 130; m++) {
      var life = 1.6 + 3.1 * rnd(m + 200); if (u > life) continue;
      var an = rnd(m + 300) * TAU, sp = 170 + 560 * rnd(m + 400), go = (1 - Math.exp(-u * 3.4)), x = 640 + Math.cos(an) * sp * go + 22 * Math.sin(u * 2 + m), y = 420 + Math.sin(an) * sp * .95 * go + 26 * u * u;
      var f2 = (1 - u / life) * (.65 + .35 * Math.sin(u * 9 + m)) * Math.min(1, u * 9);
      if (m % 4 === 0) { var h = 11 + 12 * rnd(m), w = u * 1.4 + m; strand([[x - Math.cos(w) * h, y - Math.sin(w) * h], [x + 5 * Math.sin(w * 2), y + 4], [x + Math.cos(w) * h, y + Math.sin(w) * h]], 3.4, f2 * 1.3, .5) }
      else if (m % 9 === 1) dot(x, y, 20, f2 * 1.2, 2); else dot(x, y, 5 + 7 * rnd(m + 8), f2 * 1.5, 1);
    }
  }
  function sunPos(s) {
    var a = at(778, 536, s, true), y = 3 * Math.sin(3 * s.w + 1) - 3 * Math.sin(1); a[1] += y;
    if (!s.pose && s.t < SWAP) return a;
    var b = atPose(944, 160, s), k = ss(BACK0 + .1, BACK1 + .05, s.t), arc = 95 * Math.sin(Math.PI * k);
    return [b[0] + (a[0] - b[0]) * k + arc, b[1] + (a[1] - b[1]) * k - arc * .2];
  }

  function attr(p, name, b, size, stride, off) { var l = p.a(name); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride || 0, off || 0) }
  function drawGlow(cam) {
    if (!bn) return; gl.useProgram(glow.p); gl.uniform3fv(glow.u("cam"), cam);
    gl.bindBuffer(gl.ARRAY_BUFFER, bGlow); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, bn), gl.DYNAMIC_DRAW);
    attr(glow, "pos", bGlow, 2, 24, 0); attr(glow, "dat", bGlow, 4, 24, 8); gl.drawArrays(gl.TRIANGLES, 0, bn / 6); bn = 0;
  }
  function layer(which, s, cam, dim) {
    var bg = which === "bg", p = sprite, n;
    if (!bg && which !== "pose") { for (n = 0; n < N; n++) move(rest[n * 2], rest[n * 2 + 1], s, wt[n], which === "arm", live, n * 2) }
    if (which === "pose") for (n = 0; n < N; n++) movePose(rest[n * 2], rest[n * 2 + 1], s, pw[n], live, n * 2);
    gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, bLive); gl.bufferData(gl.ARRAY_BUFFER, bg ? rest : live, gl.DYNAMIC_DRAW);
    attr(p, "pos", bLive, 2); attr(p, "rest", bRest, 2);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[which]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.eyes);
    gl.uniform1i(p.u("tex"), 0); gl.uniform1i(p.u("eye"), 1); gl.uniform3fv(p.u("cam"), cam);
    var wipe = !bg && s.back > 0 && s.back < 1; gl.uniform1f(p.u("cut"), s.line); gl.uniform1f(p.u("cutDir"), wipe ? (which === "pose" ? -1 : 1) : 0);
    gl.uniform1f(p.u("sil"), bg ? 0 : which === "pose" ? s.silNew : s.silOld);
    gl.uniform1f(p.u("isBg"), bg ? 1 : 0); gl.uniform1f(p.u("blink"), which === "body" ? s.blink : 0); gl.uniform1f(p.u("dim"), dim);
    gl.uniform1f(p.u("warm"), s.flash * (bg ? .55 : .7) + s.after * .10);
    var cyc = (s.t / T * 3) % 1, u = s.t - 4.5, burst = u > 0 && u < 1.1;
    gl.uniform1f(p.u("sweep"), burst ? 60 + u * 700 : 80 + cyc * 700); gl.uniform1f(p.u("sweepA"), burst ? 1.5 * (1 - u / 1.1) : .55 * Math.sin(Math.PI * cyc) * (1 - s.after));
    gl.uniform1f(p.u("door"), .12 * Math.sin(2 * s.w) + .12 + .30 * s.after); gl.uniform1f(p.u("floorG"), .16 + .14 * Math.sin(3 * s.w) + .3 * s.charge + .28 * s.after);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  }
  function render(t) {
    var s = state(t), u = s.t - 4.48, dim = 1 - .42 * s.charge;
    var shake = u > 0 && u < .5 ? (1 - u / .5) * 6 : 0;
    var cam = [1.008 + .035 * s.charge, shake * Math.sin(u * 61), shake * Math.cos(u * 53)];
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    layer("bg", s, cam, dim);
    gl.useProgram(rays.p); attr(rays, "pos", bQuad, 2); gl.uniform3fv(rays.u("cam"), cam); var c = sunPos(s); gl.uniform2f(rays.u("c"), c[0], c[1]);
    gl.uniform1f(rays.u("amt"), 1.25 * s.after * (1 - .3 * ss(5, 7, s.t)) + .5 * s.flash); gl.uniform1f(rays.u("bloom"), .75 * s.flash + .13 * s.after); gl.uniform1f(rays.u("tm"), s.t); gl.uniform1f(rays.u("core"), .9 * Math.max(s.silOld * .5, s.silNew) + .35 * s.flash);
    gl.uniform1f(rays.u("ring"), u > 0 ? 60 + 900 * (1 - Math.exp(-u * 1.8)) : 0); gl.uniform1f(rays.u("ringA"), u > 0 && u < 1.8 ? .95 * Math.pow(1 - u / 1.8, 1.5) : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (s.weave) threads(s); if (s.pose) poseThreads(s); weaveRing(s, false); drawGlow(cam);
    if (s.pose) layer("pose", s, cam, dim);
    if (s.weave) {
      layer("body", s, cam, dim);
      strand([at(568, 455, s, true), at(660, 500, s, true), at(752, 530, s, true)], 4.2, (.7 + .6 * s.charge) * (s.t < SWAP ? 1 : ss(8.4, 9, s.t)), (s.t / 2) % 1); drawGlow(cam);
      layer("arm", s, cam, dim);
    }
    weaveRing(s, true); drawGlow(cam);
    gl.useProgram(sun.p); attr(sun, "pos", bUnit, 2); gl.uniform3fv(sun.u("cam"), cam); gl.uniform2f(sun.u("c"), c[0], c[1] - 14 * s.after);
    gl.uniform1f(sun.u("size"), 25 * 4.2 * (1 + .035 * Math.sin(6 * s.w) - .22 * s.charge + .50 * s.after + .35 * s.flash)); gl.uniform1f(sun.u("rot"), TAU * s.t / T * .5);
    gl.uniform1f(sun.u("power"), 1 + 1.2 * s.charge + 1.1 * s.flash + .4 * s.after); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    sparks(s); drawGlow(cam);
  }
  return { render: render, length: T, dispose: function () { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext() } };
}

// img の上に動く絵を重ねる。読み込み中・非対応・失敗のときは、下の静止画がそのまま見える。
// 返り値：toggle() 再生と一時停止 / stop() 片づけ。opt.still は最初は動かさない（読み込みもしない）。opt.on(状態) は load・play・pause・fail。
function mountAmaLive(img, opt) {
  var canvas = document.createElement("canvas"), on = opt.on || function () {}, anim, frame, last = 0, t = 0, want = !opt.still, dead = false, loading = false;
  canvas.className = "amaLive"; canvas.setAttribute("aria-hidden", "true");
  img.parentNode.appendChild(canvas);
  function size() {                                          // 画面に出る大きさに合わせ、原画より大きくはしない
    var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3), w = Math.min(1122, Math.round(Math.min(r.width, r.height * 1122 / 1402) * dpr));
    if (w > 0 && canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * 1402 / 1122) }
  }
  function fail() { if (dead) return; stop(); on("fail") }
  function draw() { size(); anim.render(t) }
  function tick(now) {
    if (dead) return;
    if (!canvas.isConnected) { stop(); return }              // 鑑賞画面が閉じられた
    if (!want) return;
    if (last) t = (t + Math.min(.05, (now - last) / 1000)) % anim.length;
    last = now;
    try { draw() } catch (e) { fail(); return }
    frame = requestAnimationFrame(tick);
  }
  function play() { want = true; last = 0; cancelAnimationFrame(frame); if (anim) { on("play"); frame = requestAnimationFrame(tick) } else load() }
  function pause() { want = false; cancelAnimationFrame(frame); on("pause") }
  function load() {
    if (loading) return;
    loading = true; on("load");
    var art = {}, names = ["bg", "body", "arm", "pose", "eyes"];
    Promise.all(names.map(function (n) {
      return new Promise(function (ok, ng) { var i = new Image(); i.onload = function () { art[n] = i; ok() }; i.onerror = ng; i.src = "chara/heroes/amaterasu/live/" + n + ".webp" });
    })).then(function () {
      if (dead) return;
      if (!canvas.isConnected) { stop(); return }
      size(); anim = createAmaAnim(canvas, art);
      if (!anim) { fail(); return }
      draw(); canvas.classList.add("ready");
      if (want) play(); else on("pause");
    }).catch(fail);
  }
  function stop() {
    if (dead) return;
    dead = true; cancelAnimationFrame(frame); window.removeEventListener("resize", again);
    canvas.remove(); if (anim) anim.dispose();
  }
  function again() { if (anim && !want && !dead && canvas.isConnected) draw() }
  canvas.addEventListener("webglcontextlost", fail);         // 端末のメモリが足りないときなどは静止画に戻す
  window.addEventListener("resize", again);
  if (want) load(); else on("pause");
  return { toggle: function () { if (want) pause(); else play() }, stop: stop };
}
