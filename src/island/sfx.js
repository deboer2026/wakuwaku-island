/* 島の効果音。音声ファイルは使わず、その場で鳴らす。
   音のオン・オフはトップの音楽ボタン（wakuwaku_bgm）と同じ */
let ctx = null, master = null, lastTick = 0;

export const soundOn = () => { try { return localStorage.getItem('wakuwaku_bgm') !== 'off'; } catch { return true; } };

function ready() {
  if (!soundOn()) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = 0.42;
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state === 'closed' ? null : ctx;
  } catch { return null; }
}
/* 最初に画面へさわった時に呼ぶ（iPhoneはこれで音が出るようになる） */
export function unlockSfx() { ready(); }

function note(f, at, dur, { type = 'sine', vol = 0.3, to, attack = 0.006 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
/* 木琴のような音: 高い倍音を少し足す */
function mallet(f, at, vol = 0.3, dur = 0.42) { note(f, at, dur, { vol }); note(f * 3.01, at, dur * 0.35, { vol: vol * 0.28 }); note(f * 6.2, at, 0.06, { vol: vol * 0.12 }); }
function noise(at, dur, f0, f1, vol, q = 0.9) {
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t);
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
const PLAY = {
  tick: (i = 0) => { const n = performance.now(); if (n - lastTick < 45) return; lastTick = n; mallet(SCALE[((i % 8) + 8) % 8], 0, 0.13, 0.18); },
  land: () => { mallet(523.25, 0, 0.22); mallet(783.99, 0.07, 0.22); mallet(1046.5, 0.14, 0.24); noise(0, 0.5, 300, 1600, 0.07); },
  open: () => { mallet(659.25, 0, 0.2); mallet(987.77, 0.06, 0.2); },
  launch: () => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => mallet(f, i * 0.055, 0.26, 0.6)); noise(0.05, 0.6, 400, 4200, 0.16); note(130, 0.02, 0.5, { vol: 0.24, to: 392, type: 'triangle' }); },
  home: () => { [1046.5, 783.99, 659.25].forEach((f, i) => mallet(f, i * 0.06, 0.2)); noise(0, 0.45, 2600, 420, 0.13); },
  stamp: () => { note(190, 0, 0.16, { vol: 0.6, to: 70, type: 'triangle' }); noise(0, 0.08, 1800, 500, 0.3); [783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => mallet(f, 0.12 + i * 0.07, 0.24, 0.6)); },
  coin: (i = 0) => { note(987.77 * (1 + (i % 5) * 0.03), 0, 0.07, { type: 'square', vol: 0.06 }); note(1318.5 * (1 + (i % 5) * 0.03), 0.06, 0.28, { type: 'square', vol: 0.07 }); },
  fanfare: () => { [[523.25, 0], [523.25, 0.13], [523.25, 0.26], [698.46, 0.39], [880, 0.65], [783.99, 0.8], [1046.5, 1.05]].forEach(([f, t]) => { mallet(f, t, 0.3, 0.8); note(f / 2, t, 0.3, { vol: 0.12, type: 'triangle' }); }); },
  hop: () => note(420, 0, 0.2, { vol: 0.25, to: 980 }),
  honk: () => { note(392, 0, 0.1, { type: 'square', vol: 0.09 }); note(523.25, 0.12, 0.18, { type: 'square', vol: 0.09 }); },
  splash: () => { noise(0, 0.35, 900, 300, 0.22, 0.6); note(700, 0.03, 0.12, { vol: 0.1, to: 1400 }); },
  rocket: () => { noise(0, 1.6, 180, 900, 0.32, 0.5); note(70, 0, 1.4, { vol: 0.25, to: 220, type: 'triangle' }); },
  boom: () => { noise(0, 0.5, 700, 160, 0.2, 0.5); [1318.5, 1567.98, 2093].forEach((f, i) => mallet(f, 0.05 + i * 0.05, 0.08, 0.5)); },
  night: () => { [1046.5, 880, 659.25, 523.25].forEach((f, i) => mallet(f, i * 0.14, 0.16, 1)); },
  day: () => { [523.25, 659.25, 880, 1046.5].forEach((f, i) => mallet(f, i * 0.1, 0.18, 0.7)); },
};
export function sfx(name, arg) { if (!ready()) return; try { PLAY[name]?.(arg); } catch { /* 音が出せなくても続ける */ } }

/* 字が読めない子のために、えらんだゲームの名前を声で読む */
const VOICE = { ja: 'ja-JP', en: 'en-US', zh: 'zh-CN', ko: 'ko-KR', es: 'es-ES' };
export function speak(text, lang = 'ja') {
  if (!soundOn() || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[｜〜].*$/, ''));
    u.lang = VOICE[lang] || 'ja-JP'; u.rate = 0.98; u.pitch = 1.25; u.volume = 0.9;
    window.speechSynthesis.speak(u);
  } catch { /* 読み上げがない端末 */ }
}
export function hush() { try { window.speechSynthesis?.cancel(); } catch { /* なし */ } }

/* さわった後にだけ、ほんの少しふるえる（使えない端末では何もしない） */
export const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
