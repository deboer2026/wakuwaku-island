// Audio system — Web Audio API
// Replaced Tone.js to ensure reliable visibilitychange pause/resume

// ===== AudioContext (singleton) =====
let _ctx = null;
function _getCtx() {
  if (!_ctx) {
    _ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return _ctx;
}

// ===== State =====
let isMuted = false;
try { isMuted = localStorage.getItem('wakuwaku_muted') === '1'; } catch { /* 保存を読めない環境では音ありで始める */ }

// Active BGM loop descriptor
// { steps, loopDuration, type, active, timeout }
let _loop = null;

// ===== Note → frequency =====
const _freqCache = {};
function _noteFreq(name) {
  if (_freqCache[name]) return _freqCache[name];
  const m = name.match(/^([A-G])(#|b)?(\d)$/);
  if (!m) return 440;
  const base = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 }[m[1]];
  const acc  = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const midi = (parseInt(m[3]) + 1) * 12 + base + acc;
  _freqCache[name] = 440 * Math.pow(2, (midi - 69) / 12);
  return _freqCache[name];
}

// ===== Tone.js duration string → seconds (BPM=120) =====
const BEAT = 0.5; // quarter note at 120BPM
function _durSecs(dur) {
  if (!dur) return BEAT;
  const dotted = dur.endsWith('+') || dur.endsWith('.');
  const base   = dur.replace(/[+.]/g, '');
  const m = base.match(/^(\d+)n$/);
  if (!m) return BEAT;
  const secs = (4 / parseInt(m[1])) * BEAT;
  return dotted ? secs * 1.5 : secs;
}

// ===== Gain constants =====
const BGM_GAIN = 0.08; // ≈ -22 dBFS
const SE_GAIN  = 0.20; // ≈ -14 dBFS

// ===== Schedule one set of notes against ctx.currentTime =====
function _schedNotes(ctx, steps, type, gain) {
  const now = ctx.currentTime;
  steps.forEach(({ note, dur, t }) => {
    const freq = _noteFreq(note);
    const ds   = _durSecs(dur);
    const osc  = ctx.createOscillator();
    const env  = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(env);
    env.connect(ctx.destination);
    const st = now + t;
    const en = st + ds;
    env.gain.setValueAtTime(0,    st);
    env.gain.linearRampToValueAtTime(gain,     st + 0.02);
    env.gain.setValueAtTime(gain * 0.55,       en - 0.04);
    env.gain.linearRampToValueAtTime(0,        en + 0.08);
    osc.start(st);
    osc.stop(en + 0.12);
  });
}

// ===== BGM loop =====
function _cancelLoop() {
  if (_loop) {
    _loop.active = false;
    clearTimeout(_loop.timeout);
    _loop = null;
  }
}

// ── 非アクティブ状態フラグ（ミュートとは別管理）──
let _bgmPaused = false;

// ── BGM一時停止（Android対応: setTimeout連鎖も即断ち切る）
function _pauseBgm() {
  if (!_loop) return;
  _bgmPaused = true;
  // setTimeout チェーンを即キャンセル（Android では suspend() が効かない場合もあるため必須）
  clearTimeout(_loop.timeout);
  // AudioContext の停止も試みる（iOS では有効）
  if (_ctx) _ctx.suspend().catch(() => {});
}

// ── BGM再開（フォーカス復帰 / 画面復帰時）
function _resumeBgm() {
  if (isMuted || !_loop?.active || !_bgmPaused) return;
  _bgmPaused = false;
  if (!_ctx) return;
  _ctx.resume()
    .then(() => {
      if (!_loop?.active || document.hidden || isMuted) return;
      const { steps, loopDuration, type } = _loop;
      _schedNotes(_ctx, steps, type, BGM_GAIN);
      function tick() {
        // Android 根本対策: hidden チェックをループ先頭で必ず行う
        if (!_loop?.active || document.hidden || isMuted || _bgmPaused) return;
        _schedNotes(_ctx, _loop.steps, _loop.type, BGM_GAIN);
        _loop.timeout = setTimeout(tick, _loop.loopDuration * 1000);
      }
      _loop.timeout = setTimeout(tick, loopDuration * 1000);
    })
    .catch(() => {});
}

function _startBgmLoop(steps, loopDuration, type) {
  _cancelLoop();
  _bgmPaused = false;
  const ctx  = _getCtx();
  const loop = { steps, loopDuration, type, active: true, timeout: null };
  _loop = loop;
  function tick() {
    if (!loop.active) return;
    // ── Android 根本対策: hidden/paused/muted をループ先頭で必ずチェック ──
    if (document.hidden || isMuted || _bgmPaused) return;
    if (ctx.state !== 'running') return;
    _schedNotes(ctx, loop.steps, loop.type, BGM_GAIN);
    loop.timeout = setTimeout(tick, loop.loopDuration * 1000);
  }
  tick();
}

// ===== Internal BGM helper =====
function _bgm(steps, loopDuration, type) {
  if (isMuted) return;
  const ctx = _getCtx();
  if (ctx.state === 'running') {
    _startBgmLoop(steps, loopDuration, type);
  } else if (ctx.state === 'suspended') {
    ctx.resume().then(() => _startBgmLoop(steps, loopDuration, type)).catch(() => {});
  }
}

// ===== Visibility / lifecycle (Android 多層対応) =====
if (typeof document !== 'undefined') {

  // ① visibilitychange — 最も標準的な方法（iOS / Android 共通）
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      _pauseBgm();
      _pauseTopBgmForVisibility();
    } else {
      _resumeBgm();
      _resumeTopBgmForVisibility();
    }
  });

  // ② pagehide — Android Chrome でアプリ切替時に確実に発火
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) {
      // BFCache（前後移動）: 一時停止のみ
      _pauseBgm();
      _pauseTopBgmForVisibility();
    } else {
      // 実際のアンロード（タブ閉じ等）: 完全破棄
      _cancelLoop();
      try { if (_ctx) { _ctx.close(); _ctx = null; } } catch { /* audio context may already be closed */ }
      stopBGM();
    }
  });

  // ③ blur / focus — タブ切替・別アプリ切替（主にデスクトップ、Android でも補助的に有効）
  window.addEventListener('blur', () => {
    // 仮想キーボード等の誤検知を避けるため 200ms 遅延してから hidden を確認
    setTimeout(() => {
      if (document.hidden) { _pauseBgm(); _pauseTopBgmForVisibility(); }
    }, 200);
    // blur 単体でも pause（Android でアプリ切替時に hidden より早く発火する場合がある）
    _pauseBgm();
    _pauseTopBgmForVisibility();
  });
  window.addEventListener('focus', () => {
    if (!document.hidden) {
      _resumeBgm();
      _resumeTopBgmForVisibility();
    }
  });

  // ④ beforeunload — ページ離脱時にクリーンアップ
  window.addEventListener('beforeunload', () => {
    _cancelLoop();
    if (_ctx) {
      try { _ctx.close(); } catch { /* audio context may already be closed */ }
      _ctx = null;
    }
    stopBGM();
  });
}

// ===== MP3 BGM (top page) — 2要素交互再生によるクロスフェードループ =====
// 30秒程度の短い曲をloop=trueで単純ループすると継ぎ目が耳につくため、
// 同じ音源を2つのAudio要素に読み込み、曲末近くで次を頭出し再生して
// 音量をクロスフェードすることでループ境界を目立たなくする。
const TOP_BGM_SRC       = '/games/wakuwaku_top_theme.mp3';
const TOP_BGM_VOLUME    = 0.30;
const TOP_BGM_CROSSFADE = 0.7; // 秒

let _bgmEls          = null;  // [AudioA, AudioB]
let _bgmActiveIdx    = 0;     // 現在再生中(または再生予定)側のindex
let _bgmEnabled      = false; // ユーザー操作上「ON」かどうか(pause中でも保持したい状態)
let _bgmHidden       = false; // visibilitychange等による一時停止フラグ
let _bgmScheduleTimer = null; // 次のクロスフェード開始をスケジュールするtimeout
let _bgmFadeRaf       = null; // クロスフェード中の音量補間 rAF
let _bgmRetryAttached = false;

function _ensureBgmEls() {
  if (_bgmEls) return;
  const a = new Audio(TOP_BGM_SRC);
  const b = new Audio(TOP_BGM_SRC);
  a.preload = 'auto';
  b.preload = 'auto';
  a.volume = 0;
  b.volume = 0;
  _bgmEls = [a, b];
}

function _clearBgmSchedule() {
  if (_bgmScheduleTimer) { clearTimeout(_bgmScheduleTimer); _bgmScheduleTimer = null; }
  if (_bgmFadeRaf) { cancelAnimationFrame(_bgmFadeRaf); _bgmFadeRaf = null; }
}

function _bgmTryPlay(el, onSuccess) {
  let p;
  try { p = el.play(); } catch { p = null; }
  if (p && typeof p.catch === 'function') {
    p.then(() => onSuccess && onSuccess()).catch(() => _attachBgmRetry());
  } else {
    onSuccess && onSuccess();
  }
}

// Autoplay policyで最初の再生が拒否された場合、次の1回のユーザー操作で再試行する。
function _attachBgmRetry() {
  if (_bgmRetryAttached) return;
  _bgmRetryAttached = true;
  window.addEventListener('pointerdown', function handler() {
    _bgmRetryAttached = false;
    if (!_bgmEnabled || _bgmHidden || !_bgmEls) return;
    const active = _bgmEls[_bgmActiveIdx];
    active.volume = TOP_BGM_VOLUME;
    _bgmTryPlay(active, () => _scheduleBgmCrossfade(active));
  }, { once: true });
}

// activeElの残り時間からクロスフェード開始タイミングを予約する。
function _scheduleBgmCrossfade(activeEl) {
  _clearBgmSchedule();
  const check = () => {
    if (!_bgmEnabled || _bgmHidden || !_bgmEls) return;
    const dur = activeEl.duration;
    if (!dur || !isFinite(dur)) {
      // メタデータ未取得: 短い間隔でリトライ
      _bgmScheduleTimer = setTimeout(check, 100);
      return;
    }
    const remain = Math.max(0, dur - activeEl.currentTime - TOP_BGM_CROSSFADE);
    _bgmScheduleTimer = setTimeout(() => {
      if (!_bgmEnabled || _bgmHidden) return;
      _runBgmCrossfade();
    }, remain * 1000);
  };
  check();
}

function _runBgmCrossfade() {
  if (!_bgmEls || !_bgmEnabled || _bgmHidden) return;
  const fromIdx = _bgmActiveIdx;
  const toIdx   = 1 - fromIdx;
  const from = _bgmEls[fromIdx];
  const to   = _bgmEls[toIdx];
  to.currentTime = 0;
  to.volume = 0;
  _bgmTryPlay(to);
  const startTime = performance.now();
  const durationMs = TOP_BGM_CROSSFADE * 1000;
  function step(now) {
    const t = Math.max(0, Math.min(1, (now - startTime) / durationMs)); // 最初のコマは開始より少し前の時刻になることがある
    from.volume = TOP_BGM_VOLUME * (1 - t);
    to.volume   = TOP_BGM_VOLUME * t;
    if (t < 1) {
      _bgmFadeRaf = requestAnimationFrame(step);
    } else {
      _bgmFadeRaf = null;
      from.pause();
      from.currentTime = 0;
      from.volume = 0;
      _bgmActiveIdx = toIdx;
      _scheduleBgmCrossfade(to);
    }
  }
  _bgmFadeRaf = requestAnimationFrame(step);
}

export function startBGM() {
  if (_bgmEnabled) return; // 多重起動防止
  _ensureBgmEls();
  _bgmEnabled = true;
  _bgmHidden  = false;
  _bgmActiveIdx = 0;
  const [a, b] = _bgmEls;
  b.pause(); b.currentTime = 0; b.volume = 0;
  a.currentTime = 0;
  a.volume = TOP_BGM_VOLUME;
  _bgmTryPlay(a, () => _scheduleBgmCrossfade(a));
}

export function stopBGM() {
  _bgmEnabled = false;
  _bgmHidden  = false;
  _clearBgmSchedule();
  if (_bgmEls) {
    _bgmEls.forEach(el => { el.pause(); el.currentTime = 0; el.volume = 0; });
  }
}

export function toggleBGM() {
  if (!_bgmEls) {
    startBGM();
    return;
  }
  if (!_bgmEnabled) {
    // OFF → ON: currentTime=0へは戻さず、現在の曲位置から再開する
    _bgmEnabled = true;
    _bgmHidden  = false;
    const active = _bgmEls[_bgmActiveIdx];
    const other  = _bgmEls[1 - _bgmActiveIdx];
    other.pause();
    active.volume = TOP_BGM_VOLUME;
    _bgmTryPlay(active, () => _scheduleBgmCrossfade(active));
    return;
  }
  // ON → OFF: 現在位置を保持したまま一時停止するだけ(完全リセットしない)
  _bgmEnabled = false;
  _clearBgmSchedule();
  _bgmEls.forEach(el => el.pause());
}

// トップページ非表示時の一時停止/復帰(ゲーム側WebAudioの
// visibilitychange等ライフサイクルとは独立して動作させる)。
function _pauseTopBgmForVisibility() {
  if (!_bgmEnabled || _bgmHidden || !_bgmEls) return;
  _bgmHidden = true;
  _clearBgmSchedule();
  _bgmEls.forEach(el => el.pause());
}
function _resumeTopBgmForVisibility() {
  if (!_bgmEnabled || !_bgmHidden || !_bgmEls) return;
  _bgmHidden = false;
  const active = _bgmEls[_bgmActiveIdx];
  const other  = _bgmEls[1 - _bgmActiveIdx];
  other.pause();
  active.volume = TOP_BGM_VOLUME;
  _bgmTryPlay(active, () => _scheduleBgmCrossfade(active));
}

export function setMuted(muted) {
  if (_bgmEls) _bgmEls.forEach(el => { el.muted = muted; });
}

// ===== Public API =====

export async function ensureAudioStarted() {
  // closed 状態のコンテキストは再生成する（ページ復帰後など）
  if (_ctx && _ctx.state === 'closed') {
    _ctx = null;
    _cancelLoop();
  }
  const ctx = _getCtx();
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // resume に失敗してもクラッシュしない
    }
  }
  // まだ running でなければ短い遅延後に再試行（Android Safari 対策）
  if (ctx.state !== 'running') {
    await new Promise(r => setTimeout(r, 80));
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
  }
}

export function toggleMute() {
  isMuted = !isMuted;
  localStorage.setItem('wakuwaku_muted', isMuted ? '1' : '0');
  console.log('[Audio] mute toggled:', isMuted);
  if (isMuted) {
    _cancelLoop();
    if (_ctx) _ctx.suspend().catch(() => {});
  } else {
    // ミュート解除: _bgmPaused をリセットして AudioContext を起こす
    _bgmPaused = false;
    if (_ctx && _ctx.state === 'suspended') {
      _ctx.resume().catch(() => {});
    }
  }
  return isMuted;
}

export function getMuteState() { return isMuted; }
export function stopBgm() { _cancelLoop(); _bgmPaused = false; stopBGM(); }

// ===== Visual feedback =====

export function triggerFlash(color = 'rgba(255,230,50,0.45)') {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;inset:0;background:${color};pointer-events:none;z-index:9999;animation:ww-flash 0.35s forwards`;
  document.body.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 400);
}

export function triggerShake() {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;inset:0;background:rgba(255,50,50,0.18);pointer-events:none;z-index:9999;animation:ww-flash 0.3s forwards`;
  document.body.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 350);
  document.body.classList.add('ww-shake');
  setTimeout(() => document.body.classList.remove('ww-shake'), 400);
}

// ===== BGM functions =====


export function playShabondamaBgm() {
  console.log('[Audio] playShabondamaBgm');
  _bgm([
    { note:'D5',  dur:'8n', t:0.00 }, { note:'F#5', dur:'8n', t:0.25 },
    { note:'A5',  dur:'4n', t:0.50 }, { note:'F#5', dur:'8n', t:1.00 },
    { note:'E5',  dur:'8n', t:1.25 }, { note:'G5',  dur:'4n', t:1.50 },
    { note:'E5',  dur:'8n', t:2.00 }, { note:'D5',  dur:'8n', t:2.25 },
    { note:'F#5', dur:'8n', t:2.50 }, { note:'B5',  dur:'4n', t:2.75 },
    { note:'A5',  dur:'8n', t:3.25 }, { note:'G5',  dur:'8n', t:3.50 },
    { note:'F#5', dur:'4n', t:3.75 }, { note:'D5',  dur:'4n', t:4.25 },
  ], 4.75, 'sine');
}

export function playKudamonoCatchBgm() {
  console.log('[Audio] playKudamonoCatchBgm');
  _bgm([
    { note:'C5', dur:'16n', t:0.00 }, { note:'E5', dur:'16n', t:0.20 },
    { note:'G5', dur:'8n',  t:0.40 }, { note:'E5', dur:'16n', t:0.80 },
    { note:'C5', dur:'16n', t:1.00 }, { note:'D5', dur:'8n',  t:1.20 },
    { note:'F5', dur:'8n',  t:1.60 }, { note:'A5', dur:'16n', t:2.00 },
    { note:'G5', dur:'16n', t:2.20 }, { note:'E5', dur:'8n',  t:2.40 },
    { note:'C5', dur:'8n',  t:2.80 }, { note:'G4', dur:'8n',  t:3.20 },
    { note:'C5', dur:'4n',  t:3.60 },
  ], 4.2, 'triangle');
}

export function playMeiroBgm() {
  console.log('[Audio] playMeiroBgm');
  _bgm([
    { note:'A4', dur:'4n', t:0.00 }, { note:'C5', dur:'8n', t:0.60 },
    { note:'E5', dur:'4n', t:1.00 }, { note:'C5', dur:'8n', t:1.60 },
    { note:'A4', dur:'8n', t:2.00 }, { note:'G4', dur:'4n', t:2.40 },
    { note:'F4', dur:'8n', t:3.00 }, { note:'E4', dur:'4n', t:3.40 },
    { note:'G4', dur:'8n', t:4.00 }, { note:'B4', dur:'4n', t:4.40 },
    { note:'A4', dur:'2n', t:5.00 },
  ], 6.0, 'sine');
}

export function playDoubutsuPuzzleBgm() {
  console.log('[Audio] playDoubutsuPuzzleBgm');
  _bgm([
    { note:'G4', dur:'8n', t:0.00 }, { note:'B4', dur:'8n', t:0.40 },
    { note:'D5', dur:'4n', t:0.80 }, { note:'B4', dur:'8n', t:1.40 },
    { note:'G4', dur:'8n', t:1.80 }, { note:'A4', dur:'4n', t:2.20 },
    { note:'C5', dur:'8n', t:2.80 }, { note:'E5', dur:'4n', t:3.20 },
    { note:'D5', dur:'8n', t:3.80 }, { note:'B4', dur:'8n', t:4.20 },
    { note:'G4', dur:'4n', t:4.60 }, { note:'D4', dur:'4n', t:5.20 },
    { note:'G4', dur:'2n', t:5.80 },
  ], 6.8, 'sine');
}

export function playKazuAsobiBgm() {
  console.log('[Audio] playKazuAsobiBgm');
  _bgm([
    { note:'C5', dur:'8n',  t:0.00 }, { note:'D5', dur:'8n',  t:0.25 },
    { note:'E5', dur:'8n',  t:0.50 }, { note:'G5', dur:'4n',  t:0.75 },
    { note:'E5', dur:'8n',  t:1.25 }, { note:'D5', dur:'8n',  t:1.50 },
    { note:'C5', dur:'4n',  t:1.75 }, { note:'A4', dur:'8n',  t:2.25 },
    { note:'C5', dur:'8n',  t:2.50 }, { note:'D5', dur:'8n',  t:2.75 },
    { note:'E5', dur:'8n',  t:3.00 }, { note:'G5', dur:'8n',  t:3.25 },
    { note:'A5', dur:'8n',  t:3.50 }, { note:'G5', dur:'4n',  t:3.75 },
    { note:'E5', dur:'8n',  t:4.25 }, { note:'C5', dur:'4n',  t:4.50 },
  ], 5.0, 'triangle');
}

export function playAnimalSoccerBgm() {
  console.log('[Audio] playAnimalSoccerBgm');
  _bgm([
    { note:'G4', dur:'16n', t:0.00 }, { note:'B4', dur:'16n', t:0.18 },
    { note:'D5', dur:'8n',  t:0.36 }, { note:'G5', dur:'16n', t:0.66 },
    { note:'D5', dur:'16n', t:0.84 }, { note:'B4', dur:'8n',  t:1.02 },
    { note:'G4', dur:'16n', t:1.32 }, { note:'A4', dur:'16n', t:1.50 },
    { note:'C5', dur:'8n',  t:1.68 }, { note:'E5', dur:'16n', t:1.98 },
    { note:'D5', dur:'16n', t:2.16 }, { note:'B4', dur:'8n',  t:2.34 },
    { note:'G4', dur:'16n', t:2.64 }, { note:'B4', dur:'16n', t:2.82 },
    { note:'D5', dur:'8n',  t:3.00 }, { note:'G5', dur:'4n',  t:3.30 },
    { note:'D5', dur:'4n',  t:3.80 },
  ], 4.3, 'triangle');
}

export function playJewelryShopBgm() {
  console.log('[Audio] playJewelryShopBgm');
  _bgm([
    { note:'A4',  dur:'16n', t:0.00 }, { note:'C#5', dur:'16n', t:0.25 },
    { note:'E5',  dur:'8n',  t:0.50 }, { note:'A5',  dur:'8n',  t:0.90 },
    { note:'E5',  dur:'16n', t:1.30 }, { note:'C#5', dur:'16n', t:1.55 },
    { note:'A4',  dur:'8n',  t:1.80 }, { note:'B4',  dur:'8n',  t:2.20 },
    { note:'D5',  dur:'16n', t:2.60 }, { note:'F#5', dur:'16n', t:2.85 },
    { note:'B5',  dur:'8n',  t:3.10 }, { note:'F#5', dur:'16n', t:3.50 },
    { note:'E5',  dur:'16n', t:3.75 }, { note:'C#5', dur:'8n',  t:4.00 },
    { note:'A4',  dur:'4n',  t:4.40 },
  ], 5.0, 'sine');
}

export function playSushiBgm() {
  console.log('[Audio] playSushiBgm');
  _bgm([
    { note:'D4', dur:'4n', t:0.00 }, { note:'F4', dur:'8n', t:0.60 },
    { note:'G4', dur:'4n', t:1.00 }, { note:'A4', dur:'8n', t:1.60 },
    { note:'C5', dur:'4n', t:2.00 }, { note:'A4', dur:'8n', t:2.60 },
    { note:'G4', dur:'8n', t:3.00 }, { note:'F4', dur:'4n', t:3.40 },
    { note:'D4', dur:'8n', t:4.00 }, { note:'G4', dur:'8n', t:4.40 },
    { note:'A4', dur:'4n', t:4.80 }, { note:'D4', dur:'2n', t:5.40 },
  ], 6.4, 'sine');
}

export function playIchigoBgm() {
  console.log('[Audio] playIchigoBgm');
  _bgm([
    { note:'G4', dur:'8n',  t:0.00 }, { note:'A4', dur:'8n',  t:0.28 },
    { note:'B4', dur:'8n',  t:0.56 }, { note:'D5', dur:'4n',  t:0.84 },
    { note:'B4', dur:'8n',  t:1.36 }, { note:'A4', dur:'8n',  t:1.64 },
    { note:'G4', dur:'4n',  t:1.92 }, { note:'E4', dur:'8n',  t:2.44 },
    { note:'G4', dur:'8n',  t:2.72 }, { note:'A4', dur:'8n',  t:3.00 },
    { note:'C5', dur:'8n',  t:3.28 }, { note:'B4', dur:'8n',  t:3.56 },
    { note:'A4', dur:'8n',  t:3.84 }, { note:'G4', dur:'4n',  t:4.12 },
    { note:'D4', dur:'8n',  t:4.64 }, { note:'G4', dur:'4n',  t:4.92 },
  ], 5.5, 'triangle');
}

export function playKakurenboBgm() {
  console.log('[Audio] playKakurenboBgm');
  _bgm([
    { note:'F4', dur:'8n', t:0.00 }, { note:'G4', dur:'8n', t:0.35 },
    { note:'A4', dur:'4n', t:0.70 }, { note:'C5', dur:'8n', t:1.30 },
    { note:'A4', dur:'8n', t:1.65 }, { note:'G4', dur:'4n', t:2.00 },
    { note:'F4', dur:'8n', t:2.60 }, { note:'A4', dur:'8n', t:2.95 },
    { note:'C5', dur:'8n', t:3.30 }, { note:'D5', dur:'4n', t:3.65 },
    { note:'C5', dur:'8n', t:4.25 }, { note:'A4', dur:'8n', t:4.60 },
    { note:'G4', dur:'8n', t:4.95 }, { note:'F4', dur:'4n', t:5.30 },
    { note:'C4', dur:'8n', t:5.90 }, { note:'F4', dur:'4n', t:6.25 },
  ], 6.85, 'sine');
}

export function playMojiAsobiBgm() {
  console.log('[Audio] playMojiAsobiBgm');
  _bgm([
    { note:'C5', dur:'8n',  t:0.00 }, { note:'E5', dur:'8n',  t:0.30 },
    { note:'G5', dur:'4n',  t:0.60 }, { note:'E5', dur:'8n',  t:1.20 },
    { note:'D5', dur:'8n',  t:1.50 }, { note:'C5', dur:'4n',  t:1.80 },
    { note:'A4', dur:'8n',  t:2.40 }, { note:'C5', dur:'8n',  t:2.70 },
    { note:'E5', dur:'8n',  t:3.00 }, { note:'G5', dur:'4n',  t:3.30 },
    { note:'F5', dur:'8n',  t:3.90 }, { note:'E5', dur:'8n',  t:4.20 },
    { note:'D5', dur:'8n',  t:4.50 }, { note:'C5', dur:'4n',  t:4.80 },
  ], 5.6, 'triangle');
}

export function playTashizanBgm() {
  console.log('[Audio] playTashizanBgm');
  _bgm([
    { note:'G4', dur:'8n',  t:0.00 }, { note:'B4', dur:'8n',  t:0.25 },
    { note:'D5', dur:'4n',  t:0.50 }, { note:'G5', dur:'8n',  t:1.00 },
    { note:'D5', dur:'8n',  t:1.25 }, { note:'B4', dur:'4n',  t:1.50 },
    { note:'A4', dur:'8n',  t:2.00 }, { note:'C5', dur:'8n',  t:2.25 },
    { note:'E5', dur:'4n',  t:2.50 }, { note:'D5', dur:'8n',  t:3.00 },
    { note:'B4', dur:'8n',  t:3.25 }, { note:'G4', dur:'8n',  t:3.50 },
    { note:'A4', dur:'8n',  t:3.75 }, { note:'B4', dur:'8n',  t:4.00 },
    { note:'G4', dur:'4n',  t:4.25 },
  ], 5.0, 'triangle');
}

export function playIroAwaseBgm() {
  console.log('[Audio] playIroAwaseBgm');
  _bgm([
    { note:'A4',  dur:'4n',  t:0.00 }, { note:'C#5', dur:'8n',  t:0.55 },
    { note:'E5',  dur:'8n',  t:0.90 }, { note:'A5',  dur:'8n',  t:1.25 },
    { note:'E5',  dur:'8n',  t:1.65 }, { note:'C#5', dur:'4n',  t:2.00 },
    { note:'B4',  dur:'8n',  t:2.55 }, { note:'D5',  dur:'8n',  t:2.90 },
    { note:'F#5', dur:'4n',  t:3.25 }, { note:'E5',  dur:'8n',  t:3.80 },
    { note:'C#5', dur:'8n',  t:4.15 }, { note:'A4',  dur:'4n',  t:4.50 },
  ], 5.2, 'sine');
}

export function playMachiBgm() {
  console.log('[Audio] playMachiBgm');
  _bgm([
    { note:'G4',  dur:'4n',  t:0.00 }, { note:'B4',  dur:'8n',  t:0.50 },
    { note:'D5',  dur:'8n',  t:0.75 }, { note:'G5',  dur:'4n',  t:1.00 },
    { note:'E5',  dur:'8n',  t:1.50 }, { note:'D5',  dur:'8n',  t:1.75 },
    { note:'C5',  dur:'4n',  t:2.00 }, { note:'E5',  dur:'8n',  t:2.50 },
    { note:'G5',  dur:'4n',  t:2.75 }, { note:'A5',  dur:'8n',  t:3.25 },
    { note:'G5',  dur:'8n',  t:3.50 }, { note:'F#5', dur:'8n',  t:3.75 },
    { note:'G5',  dur:'4n+', t:4.00 }, { note:'D5',  dur:'8n',  t:4.75 },
    { note:'G4',  dur:'4n',  t:5.00 }, { note:'B4',  dur:'8n',  t:5.50 },
    { note:'D5',  dur:'8n',  t:5.75 }, { note:'C5',  dur:'4n',  t:6.00 },
    { note:'A4',  dur:'4n',  t:6.50 }, { note:'G4',  dur:'2n',  t:7.00 },
  ], 8.2, 'triangle');
}

// ===== Sound Effects =====

function _se(notes, type, gain = SE_GAIN) {
  if (isMuted) return;
  const ctx = _getCtx();
  if (ctx.state !== 'running') return;
  const now = ctx.currentTime;
  notes.forEach(({ note, dur, t }) => {
    const freq = _noteFreq(note);
    const ds   = _durSecs(dur);
    const osc  = ctx.createOscillator();
    const env  = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(env);
    env.connect(ctx.destination);
    const st = now + t;
    const en = st + ds;
    env.gain.setValueAtTime(0,    st);
    env.gain.linearRampToValueAtTime(gain, st + 0.01);
    env.gain.linearRampToValueAtTime(0,    en + 0.05);
    osc.start(st);
    osc.stop(en + 0.08);
  });
}

export function playSoundCorrect() {
  _se([
    { note:'C5', dur:'32n', t:0.00 },
    { note:'E5', dur:'32n', t:0.05 },
    { note:'G5', dur:'32n', t:0.10 },
    { note:'C6', dur:'16n', t:0.15 },
  ], 'sine');
  triggerFlash();
}

export function playSoundWrong() {
  _se([
    { note:'G3',  dur:'32n', t:0.00 },
    { note:'F#3', dur:'32n', t:0.08 },
    { note:'G3',  dur:'32n', t:0.16 },
  ], 'sawtooth', SE_GAIN * 0.7);
  triggerShake();
}

export function playSoundClear() {
  _se([
    { note:'C5', dur:'32n', t:0.00 },
    { note:'G4', dur:'32n', t:0.06 },
    { note:'C5', dur:'32n', t:0.12 },
    { note:'E5', dur:'16n', t:0.18 },
    { note:'G5', dur:'16n', t:0.30 },
    { note:'C6', dur:'8n',  t:0.42 },
  ], 'triangle');
  triggerFlash('rgba(255,200,50,0.5)');
}

export function playSoundDamage() {
  _se([
    { note:'G3', dur:'32n', t:0.00 },
    { note:'F3', dur:'32n', t:0.10 },
  ], 'sine');
  triggerShake();
}

export function playSoundPop() {
  _se([{ note:'A4', dur:'16n', t:0.00 }], 'sine', SE_GAIN * 0.8);
}

export function playSoundReveal() {
  _se([
    { note:'E5', dur:'16n', t:0.00 },
    { note:'G5', dur:'16n', t:0.08 },
    { note:'B5', dur:'8n',  t:0.16 },
  ], 'sine');
}

export function playSoundWiggle() {
  _se([
    { note:'C4', dur:'32n', t:0.00 },
    { note:'B3', dur:'32n', t:0.06 },
    { note:'C4', dur:'32n', t:0.12 },
  ], 'sine', SE_GAIN * 0.6);
}

// ===== 新ゲーム BGM =====

export function playTetrisBgm() {
  _bgm([
    {note:'E5',dur:'4n',t:0},{note:'B4',dur:'8n',t:0.5},{note:'C5',dur:'8n',t:0.75},
    {note:'D5',dur:'4n',t:1},{note:'C5',dur:'8n',t:1.5},{note:'B4',dur:'8n',t:1.75},
    {note:'A4',dur:'4n',t:2},{note:'A4',dur:'8n',t:2.5},{note:'C5',dur:'8n',t:2.75},
    {note:'E5',dur:'4n',t:3},{note:'D5',dur:'8n',t:3.5},{note:'C5',dur:'8n',t:3.75},
    {note:'B4',dur:'4n.',t:4},{note:'C5',dur:'8n',t:4.75},
    {note:'D5',dur:'4n',t:5},{note:'E5',dur:'4n',t:5.5},
    {note:'C5',dur:'4n',t:6},{note:'A4',dur:'4n',t:6.5},{note:'A4',dur:'2n',t:7},
  ], 8*BEAT, 'square');
}

export function playRunnerBgm() {
  _bgm([
    {note:'G4',dur:'8n',t:0},{note:'A4',dur:'8n',t:0.25},{note:'B4',dur:'8n',t:0.5},{note:'D5',dur:'8n',t:0.75},
    {note:'G5',dur:'4n',t:1},{note:'F#5',dur:'8n',t:1.5},{note:'E5',dur:'8n',t:1.75},
    {note:'D5',dur:'8n',t:2},{note:'E5',dur:'8n',t:2.25},{note:'D5',dur:'8n',t:2.5},{note:'B4',dur:'8n',t:2.75},
    {note:'G4',dur:'4n',t:3},{note:'A4',dur:'4n',t:3.5},
    {note:'B4',dur:'8n',t:4},{note:'C5',dur:'8n',t:4.25},{note:'D5',dur:'4n',t:4.5},{note:'E5',dur:'4n',t:5},
    {note:'G5',dur:'8n',t:5.5},{note:'E5',dur:'8n',t:5.75},{note:'D5',dur:'4n',t:6},{note:'B4',dur:'4n',t:6.5},
    {note:'G4',dur:'2n',t:7},
  ], 8*BEAT, 'triangle');
}

export function playShootingBgm() {
  _bgm([
    {note:'A3',dur:'8n',t:0},{note:'A4',dur:'8n',t:0.25},{note:'G#4',dur:'8n',t:0.5},{note:'A4',dur:'8n',t:0.75},
    {note:'F4',dur:'8n',t:1},{note:'A4',dur:'8n',t:1.25},{note:'E4',dur:'8n',t:1.5},{note:'A4',dur:'8n',t:1.75},
    {note:'D4',dur:'8n',t:2},{note:'A4',dur:'8n',t:2.25},{note:'E4',dur:'8n',t:2.5},{note:'A4',dur:'8n',t:2.75},
    {note:'F4',dur:'8n',t:3},{note:'A4',dur:'8n',t:3.25},{note:'G4',dur:'4n',t:3.5},
    {note:'C5',dur:'8n',t:4},{note:'B4',dur:'8n',t:4.25},{note:'C5',dur:'8n',t:4.5},{note:'G#4',dur:'8n',t:4.75},
    {note:'F4',dur:'8n',t:5},{note:'C5',dur:'8n',t:5.25},{note:'E4',dur:'8n',t:5.5},{note:'D4',dur:'8n',t:5.75},
    {note:'A3',dur:'2n',t:6},
  ], 7*BEAT, 'sawtooth');
}

export function playSniperBgm() {
  _bgm([
    {note:'E3',dur:'4n',t:0.00},{note:'E4',dur:'8n',t:0.50},{note:'D4',dur:'8n',t:0.75},
    {note:'C4',dur:'4n',t:1.00},{note:'B3',dur:'8n',t:1.50},{note:'A3',dur:'4n',t:1.75},
    {note:'G3',dur:'4n',t:2.25},{note:'E3',dur:'4n',t:2.75},
    {note:'A3',dur:'8n',t:3.25},{note:'B3',dur:'8n',t:3.50},{note:'C4',dur:'4n',t:3.75},
    {note:'B3',dur:'4n',t:4.25},{note:'A3',dur:'8n',t:4.75},{note:'G3',dur:'8n',t:5.00},
    {note:'E3',dur:'2n',t:5.50},
  ], 7.0, 'sawtooth');
}

export function playKokkiBgm() {
  _bgm([
    {note:'C5',dur:'8n',t:0.00},{note:'E5',dur:'8n',t:0.20},{note:'G5',dur:'8n',t:0.40},
    {note:'C6',dur:'4n',t:0.60},{note:'G5',dur:'8n',t:1.10},{note:'E5',dur:'8n',t:1.30},
    {note:'F5',dur:'8n',t:1.50},{note:'A5',dur:'4n',t:1.70},{note:'G5',dur:'8n',t:2.20},
    {note:'E5',dur:'8n',t:2.40},{note:'D5',dur:'8n',t:2.60},{note:'C5',dur:'4n',t:2.80},
    {note:'D5',dur:'8n',t:3.30},{note:'F5',dur:'8n',t:3.50},{note:'A5',dur:'8n',t:3.70},
    {note:'G5',dur:'4n',t:3.90},{note:'E5',dur:'8n',t:4.40},{note:'C5',dur:'8n',t:4.60},
    {note:'G4',dur:'8n',t:4.80},{note:'C5',dur:'4n',t:5.00},
  ], 5.5, 'triangle');
}

export function playCrossingBgm() {
  _bgm([
    {note:'C5',dur:'8n',t:0.00},{note:'E5',dur:'8n',t:0.25},{note:'G5',dur:'4n',t:0.50},
    {note:'E5',dur:'8n',t:1.00},{note:'G5',dur:'8n',t:1.25},{note:'C6',dur:'4n',t:1.50},
    {note:'B5',dur:'8n',t:2.00},{note:'A5',dur:'8n',t:2.25},{note:'G5',dur:'4n',t:2.50},
    {note:'E5',dur:'8n',t:3.00},{note:'D5',dur:'8n',t:3.25},{note:'C5',dur:'4n',t:3.50},
    {note:'D5',dur:'8n',t:4.00},{note:'F5',dur:'8n',t:4.25},{note:'A5',dur:'4n',t:4.50},
    {note:'G5',dur:'8n',t:5.00},{note:'E5',dur:'8n',t:5.25},{note:'C5',dur:'4n',t:5.50},
    {note:'G4',dur:'8n',t:6.00},{note:'C5',dur:'2n',t:6.25},
  ], 6.75, 'triangle');
}

export function playJewelryMasterBgm() {
  _bgm([
    {note:'E5',dur:'16n',t:0.00},{note:'G#5',dur:'16n',t:0.15},{note:'B5',dur:'8n',t:0.30},
    {note:'E6',dur:'16n',t:0.65},{note:'B5',dur:'16n',t:0.80},{note:'G#5',dur:'8n',t:0.95},
    {note:'F#5',dur:'16n',t:1.30},{note:'A5',dur:'16n',t:1.45},{note:'C#6',dur:'8n',t:1.60},
    {note:'F#6',dur:'16n',t:1.95},{note:'C#6',dur:'16n',t:2.10},{note:'A5',dur:'8n',t:2.25},
    {note:'G#5',dur:'16n',t:2.60},{note:'B5',dur:'16n',t:2.75},{note:'E6',dur:'8n',t:2.90},
    {note:'B5',dur:'16n',t:3.25},{note:'G#5',dur:'16n',t:3.40},{note:'E5',dur:'8n',t:3.55},
    {note:'F#5',dur:'16n',t:3.90},{note:'A5',dur:'16n',t:4.05},{note:'D6',dur:'8n',t:4.20},
    {note:'A5',dur:'16n',t:4.55},{note:'F#5',dur:'16n',t:4.70},{note:'E5',dur:'4n',t:4.85},
  ], 5.5, 'sine');
}
