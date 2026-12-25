// node tests/dawn-sound.cjs
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

// 画像待ちや遅い回線でも、一度過ぎた場面の音が再生されないことを確かめる。
let now = 0, resolveClip, loads = 0;
const starts = [], stops = [];
class Context {
  state = "running";
  currentTime = 0;
  resume() { return Promise.resolve() }
  decodeAudioData() { return Promise.resolve({ duration:5.6 }) }
  createGain() {
    return { connect(){}, gain:{ setValueAtTime(){}, linearRampToValueAtTime(){},
      cancelScheduledValues(){}, setTargetAtTime(){} } };
  }
  createBufferSource() {
    return {
      playbackRate:{}, connect(){},
      start(t,offset) { starts.push([offset,this.playbackRate.value]) },
      stop(t) { stops.push(t) }
    };
  }
}
const app = vm.createContext({
  document:{hidden:false}, window:{AudioContext:Context}, performance:{now:()=>now},
  EXK:{push:{el:"fire"},abs:{el:"water"}},
  fetch: url => {
    loads++;
    if (url.endsWith("water.mp3")) return Promise.reject(new Error("offline"));
    return new Promise(resolve => { resolveClip = () => resolve({ok:true,arrayBuffer:()=>new ArrayBuffer(4)}) });
  }
});
const sound = vm.runInContext(fs.readFileSync(__dirname+"/../mock/dawn-sound.js","utf8")+"\ndawnSound", app);
(async () => {
  sound.preload("push");
  const old = sound.prepare("push",1);
  const first = old.play();
  old.stop();
  const replay = sound.prepare("push",1/1.15);
  const second = replay.play();
  now = 1150;
  resolveClip();
  await Promise.all([first,second]);
  assert.equal(loads,1);
  assert.equal(starts.length,1);
  assert.ok(Math.abs(starts[0][0]-1)<1e-6);
  assert.equal(starts[0][1],1/1.15);
  replay.stop();
  replay.stop();
  assert.equal(stops.length,1);

  const late = sound.prepare("push",1).play();
  now += 6000;
  await late;
  await sound.prepare("abs",1).play();
  assert.equal(starts.length,1);
  await sound.prepare("push",1).play(3.84);
  assert.deepEqual(starts[1],[3.84,1]);
  console.log("Dawn sound timing, skip, replay and offline fallback passed");
})().catch(e=>{console.error(e);process.exitCode=1});
