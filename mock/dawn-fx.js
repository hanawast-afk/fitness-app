"use strict";
// 夜明けの進化。位置は一辺360の舞台上。原画の拳・貝・鹿などを光の受け渡し地点にする。
// 軌跡は [開始秒, 所要秒, 始点, 制御点2つ, 終点]。最終進化は時計を15%ゆっくり進める。
function createDawnScene(canvas, images, trainer, stage) {
  const scenes = {
    push: {
      light:[255,103,32], pale:"#ffe696", focus:[[267,86],[144,165],[248,161]],
      paths:stage === 1 ? [ // 三本の尾
        [2.84,1.04, 174,196, 262,147, 278,27, 184,51],
        [3.04,1.10, 180,199, 284,166, 319,199, 307,112],
        [3.23,1.12, 185,202, 243,213, 314,184, 302,253]
      ] : [ // 太陽から腕を伝い、炎の狐の掌が開く
        [2.78,.78, 248,161, 208,174, 150,115, 102,132],
        [3.45,.70, 102,132, 59,146, 4,130, 35,79],
        [3.51,.65, 102,132, 73,115, 48,54, 86,18],
        [3.58,.68, 102,132, 104,77, 120,35, 181,17]
      ]
    },
    abs: {
      light:[44,163,255], pale:"#aeffff", focus:[[124,76],[94,44],[96,30]],
      paths:stage === 1 ? [ // 貝から竪琴の胴と弦へ
        [2.70,1.05, 94,44, 47,90, 81,171, 175,145],
        ...Array.from({length:5}, (_,j) => [3+j*.12,.65, 94+7*j,62-j*3, 96+7*j,85, 105+8*j,115, 117+9*j,140])
      ] : [ // 上下に張る弓、水の矢
        [2.75,1.14, 96,30, 9,47, 21,212, 104,241],
        [3.04,.92, 96,30, 158,51, 204,83, 252,113],
        [3.27,.8, 104,241, 151,199, 209,143, 252,113],
        [4.05,.38, 252,113, 161,113, 85,110, 9,110]
      ]
    },
    glute: {
      light:[49,207,124], pale:"#efff94", focus:[[110,60],[73,140],[99,115]],
      paths:stage === 1 ? [ // 子鹿と、新芽の杖
        [2.81,.97, 73,140, 58,113, 42,109, 65,86],
        [3.06,1.03, 73,140, 109,123, 87,94, 111,100],
        [3.27,1.12, 206,175, 190,105, 132,96, 152,31]
      ] : [ // 大鹿の角が枝分かれする
        [2.75,1.02, 99,115, 82,61, 3,92, 18,31],
        [2.98,1.01, 99,115, 119,67, 194,92, 180,23],
        [3.17,1.04, 73,82, 39,36, 73,16, 115,16],
        [3.34,.98, 144,83, 165,45, 142,23, 111,27]
      ]
    }
  };
  const {light,pale,focus,paths} = scenes[trainer];
  const from = focus[stage-1], to = focus[stage], color = 'rgb(' + light + ')';
  // 3倍密度のスマホでもピクセル数を抑える。
  const size = Math.min(620, Math.round(canvas.clientWidth * devicePixelRatio));
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.scale(size/360,size/360);
  const tau = Math.PI*2;
  const clamp = n => Math.min(1,Math.max(0,n));
  function smooth(a,b,t) {
    const u = clamp((t-a)/(b-a));
    return u*u*(3-2*u);
  }

  // 一度だけ各原画から輪郭と発光の順序を取る。顔や身体の座標は動かさない。
  // 光源からの距離に緩い波を加え、輪郭になる波と色が戻る波を別々に走らせる。
  const buffer = document.createElement("canvas");
  buffer.width = buffer.height = size;
  const pen = buffer.getContext("2d", {willReadFrequently:true});
  const frame = pen.createImageData(size,size);
  function figure(img, origin, form) {
    const w = img.naturalWidth/3;
    pen.drawImage(img,EXORDER.indexOf(trainer)*w,0,w,img.naturalHeight,0,0,size,size);
    if (trainer === "abs" && form === 2) pen.clearRect(Math.floor(size*.982),0,size,size);
    const src = pen.getImageData(0,0,size,size).data;
    const count = size*size;
    const distance = new Float32Array(count), ink = new Uint8Array(count), luma = new Uint8Array(count);
    const points = [];
    let far = 1;
    for (let n=0; n<count; n++) {
      const idx = n*4, r = src[idx], g = src[idx+1], b = src[idx+2];
      luma[n] = (r+2*g+b)/4;
      src[idx+3] = 255*clamp((Math.max(r,g-7,b-20)-7)/27);
    }
    for (let n=0; n<count; n++) {
      if (!src[n*4+3]) continue;
      const x = n%size*360/size, y = Math.floor(n/size)*360/size;
      const dx = x-origin[0], dy = y-origin[1];
      const d = Math.hypot(dx,dy) + 9*Math.sin(x*.08+y*.035) + 5*Math.cos(y*.145-dx*.12);
      distance[n] = Math.max(0,d);
      far = Math.max(far,d);
      const edge = n<size || n>=count-size || n%size===0 || n%size===size-1 ? 0 :
        Math.abs(luma[n-1]-luma[n+1]) + Math.abs(luma[n-size]-luma[n+size]);
      ink[n] = Math.min(255,edge*1.5 + luma[n]*.44);
      if (edge>75 && n%7 === 0) points.push([x,y]);
    }
    for (let n=0; n<count; n++) distance[n] /= far;
    return {src,distance,ink,points};
  }
  const old = figure(images[0],from,stage-1), next = figure(images[1],to,stage);

  function drawFigure({src,distance,ink}, shape, paint) {
    const pixels = frame.data;
    for (let n=0; n<distance.length; n++) {
      const j = n*4, d = distance[n];
      if (!src[j+3] || shape < d) { pixels[j+3] = 0; continue }
      const visible = Math.min(1,(shape-d)*6);
      const fill = clamp((paint-d)*4);
      const line = ink[n]/255;
      const glow = (.1+line*.85)*(1-fill) + (1-visible)*.78 + 1.6*fill*(1-fill);
      const white = Math.max(0,line-.66)*420*(1-fill) + 240*fill*(1-fill);
      pixels[j]   = src[j]  *fill + light[0]*glow + white;
      pixels[j+1] = src[j+1]*fill + light[1]*glow + white;
      pixels[j+2] = src[j+2]*fill + light[2]*glow + white;
      pixels[j+3] = src[j+3]*visible;
    }
    ctx.putImageData(frame,0,0);
  }

  function glow(x,y,r,alpha) {
    if (alpha <= 0 || r <= 0) return;
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,"#fffbd7");
    g.addColorStop(.12,pale);
    g.addColorStop(.34,color);
    g.addColorStop(1,"rgba("+light+",0)");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function star(x,y,r,alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffdd";
    ctx.beginPath();
    ctx.moveTo(x,y-r);
    ctx.quadraticCurveTo(x,y,x+r*.8,y);
    ctx.quadraticCurveTo(x,y,x,y+r);
    ctx.quadraticCurveTo(x,y,x-r*.8,y);
    ctx.quadraticCurveTo(x,y,x,y-r);
    ctx.fill();
  }

  // 太陽を囲む二重の光輪。背中側だけに描く。
  function halo(t,opacity) {
    ctx.save();
    ctx.translate(180,181);
    ctx.rotate(.24*t);
    const r = 150 + 16*Math.cos(t*2.3) - 75*smooth(1.7,2.45,t) + 80*smooth(2.53,3.9,t);
    for (let j=0; j<3; j++) {
      ctx.beginPath();
      ctx.arc(0,0,r+j*5,0,tau);
      ctx.lineWidth = j===1 ? 3 : .7;
      ctx.setLineDash(j===1 ? [1,5] : []);
      ctx.strokeStyle = j===2 ? pale : color;
      ctx.globalAlpha = opacity*(j===2 ? .58 : .75);
      ctx.stroke();
    }
    for (let j=0; j<12; j++) {
      ctx.rotate(tau/12);
      star(0,r+5,j%3 ? 5 : 12,opacity);
    }
    ctx.restore();
  }

  function trace([start,length,x0,y0,x1,y1,x2,y2,x3,y3],t) {
    const u = (t-start)/length;
    if (u<=0 || u>=1.55) return;
    const alpha = 1-smooth(.9,1.55,u);
    let x, y;
    ctx.beginPath();
    for (let j=0; j<=28; j++) {
      const a = clamp(u-.67*(1-j/28)), b = 1-a;
      x = b*b*b*x0 + 3*a*b*b*x1 + 3*a*a*b*x2 + a*a*a*x3;
      y = b*b*b*y0 + 3*a*b*b*y1 + 3*a*a*b*y2 + a*a*a*y3;
      ctx.lineTo(x,y);
    }
    for (const width of [12,4,1.25]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = width>2 ? color : "#ffffe4";
      ctx.globalAlpha = alpha/width;
      ctx.stroke();
    }
    glow(x,y,16,alpha*.95);
    star(x,y,10,alpha);
  }

  // 中間の一拍にも人の形を残す。2つの輪郭を中心から見た方角で対応づけ、
  // 近い方向の粒同士を結ぶと、肩・袖・足先がばらばらに飛び散らない。
  function constellation(points) {
    const byAngle = points.map(([x,y]) => ({x,y,angle:Math.atan2(y-180,x-180)}));
    return byAngle.sort((a,b) => a.angle-b.angle);
  }
  const outgoing = constellation(old.points), incoming = constellation(next.points);
  const count = Math.min(2200,outgoing.length,incoming.length);
  function transfer(t) {
    if (t<=1.7 || t>=3.64) return;
    const alpha = smooth(1.7,2.15,t)*(1-smooth(3.13,3.64,t));
    ctx.fillStyle = pale;
    ctx.globalAlpha = alpha*.81;
    for (let j=0; j<count; j++) {
      const a = outgoing[Math.floor(j/count*outgoing.length)], b = incoming[Math.floor(j/count*incoming.length)];
      const delay = .37*(a.y/360) + .02*(j%7);
      const u = smooth(1.95+delay,2.78+delay,t);
      const twist = Math.sin(u*Math.PI) * (12+3*(j%9));
      const x = a.x+(b.x-a.x)*u - twist*Math.sin(a.angle);
      const y = a.y+(b.y-a.y)*u + twist*Math.cos(a.angle);
      const side = j%5 ? .92 : 1.65;
      ctx.fillRect(x,y,side,side);
    }
  }

  // 光の粒は元の輪郭を離れ、光源を経て次の輪郭の上に着地する。
  const dust = Array.from({length:180},(_,j) => {
    const point = list => list[Math.floor(Math.random()*list.length)] || [180,180];
    return {a:point(old.points), b:point(next.points), angle:tau*j/180, seed:Math.random()};
  });
  function sparks(t,x,y) {
    for (let j=0; j<dust.length; j++) {
      const {a,b,angle,seed} = dust[j];
      const start = 1.13+seed*.86, end = 3.08+seed*.89;
      const gather = smooth(start,2.48,t), open = smooth(2.52,end,t);
      const r = (1-gather)*gather*196 + (1-open)*open*248 + (gather-open)*(9+seed*47);
      const phase = angle + t*(.9+seed*1.2);
      const px = a[0]*(1-gather) + x*(gather-open) + b[0]*open + r*Math.cos(phase);
      const py = a[1]*(1-gather) + y*(gather-open) + b[1]*open + r*Math.sin(phase);
      const power = smooth(start-.25,start,t)*(1-smooth(end,end+.23,t));
      if (power>0) {
        ctx.fillStyle = j%3 ? color : pale;
        ctx.globalAlpha = power;
        const side = .8+seed*1.5;
        ctx.fillRect(px,py,side,side);
        if (j%7===0) star(px,py,4+seed*6,power);
      }
      // 外側から集まる火の粉、しずく、葉。解放で逆向きに弾ける。
      if (j>=68) continue;
      const flight = t<2.5 ? 1-smooth(seed*.82,1.65+seed*.73,t) : smooth(3.82+seed*.56,4.85+seed*.85,t);
      const radius = flight*(175+seed*130);
      if (radius<1) continue;
      const p = angle + flight*(trainer==="abs" ? -.8 : 1.5);
      const sx = x+radius*Math.cos(p), sy = y+radius*Math.sin(p);
      const alpha = Math.sin(flight*Math.PI)*.9;
      ctx.fillStyle = j%2 ? pale : color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.ellipse(sx,sy,1.3,trainer==="abs" ? 1.9 : 2+seed*4,p-.95,0,tau);
      ctx.fill();
      if (j%4===0) star(sx,sy,5+seed*6,alpha);
    }
  }

  return function paint(t) {
    // 溜め → 輪郭がほどける → 光を渡す → 次の姿を描く → 色と一言を解放。
    const handoff = smooth(1.81,2.94,t);
    const x = from[0] + (to[0]-from[0])*handoff + (180-(from[0]+to[0])*.5)*Math.sin(handoff*Math.PI);
    const y = from[1] + (to[1]-from[1])*handoff + (168-(from[1]+to[1])*.5)*Math.sin(handoff*Math.PI);
    const fade = smooth(0,.45,t)*(1-smooth(4.6,5.57,t));
    if (t<2.5) drawFigure(old,1.18*(1-smooth(1.55,2.5,t)),1.26*(1-smooth(.86,2.14,t)));
    else drawFigure(next,1.18*smooth(2.5,3.85,t),1.26*smooth(3.79,4.96,t));

    ctx.globalCompositeOperation = "destination-over";
    halo(t,fade);
    glow(x,y,225,.32*fade);
    ctx.globalCompositeOperation = "lighter";
    const charge = smooth(.28,1.84,t)*(1-smooth(2.57,3.54,t));
    glow(x,y,36+charge*49,.42*fade+charge*.41);
    star(x,y,14+charge*31,fade);
    transfer(t);
    sparks(t,x,y);
    for (const path of paths) trace(path,t);
    const flash = smooth(3.72,4.17,t)*(1-smooth(4.17,4.93,t));
    glow(to[0],to[1],145,flash*.62);
    if (flash>0) {
      ctx.globalAlpha = flash*.7;
      ctx.strokeStyle = pale;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(to[0],to[1],smooth(3.84,4.97,t)*364,0,tau);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };
}
