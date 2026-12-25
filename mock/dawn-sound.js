"use strict";
// 体験版専用。確認画面で選んだ一人分だけ準備し、決定・再生のタップで音を有効にする。
const dawnSound = (() => {
  const clips = new Map();
  let context;
  function preload(key) {
    if (!clips.has(key)) {
      const request = fetch("mock/sfx/" + EXK[key].el + ".mp3").then(response => {
        if (!response.ok) throw new Error("Sound unavailable");
        return response.arrayBuffer();
      }).catch(() => {
        clips.delete(key);
        return null;
      });
      clips.set(key,request);
    }
    return clips.get(key);
  }

  function prepare(key, rate) {
    // Web Audioの起動は画像のdecodeを待たず、ユーザー操作の中で行う。
    try {
      context = context || new (window.AudioContext || window.webkitAudioContext)();
    } catch { return null }
    const ready = Promise.all([context.resume(),preload(key)])
      .then(([,bytes]) => bytes && context.decodeAudioData(bytes.slice(0)))
      .catch(() => null);
    let source, gain, cancelled = false;
    return {
      async play(offset = 0) {
        const start = performance.now();
        const clip = await ready;
        if (!clip || cancelled || document.hidden || context.state !== "running") return;
        // 通信が遅いときも絵を止めず、すでに過ぎた音は飛ばす。
        const position = offset + (performance.now()-start)*rate/1000;
        if (position >= clip.duration) return;
        const now = context.currentTime;
        source = context.createBufferSource();
        source.buffer = clip;
        source.playbackRate.value = rate;
        gain = context.createGain();
        gain.gain.setValueAtTime(0,now);
        gain.gain.linearRampToValueAtTime(1,now+.012);
        source.connect(gain);
        gain.connect(context.destination);
        source.start(now,position);
      },
      stop() {
        if (cancelled) return;
        cancelled = true;
        if (!source) return;
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0,now,.005);
        source.stop(now+.03);
      }
    };
  }
  return {preload,prepare};
})();
