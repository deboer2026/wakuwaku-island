/* 島 ⇄ ゲームの切り替え。絵がそのまま広がってゲームになり、
   読み込みの待ち時間も同じ世界の中で見せる。 */
import { trackGameSelect } from './analytics';
import { artFor, gameName, landOf } from '../data/games';
import { sfx, hush } from '../island/sfx';
import { pageUrl } from './urls';

const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false;

/* 島に帰った時、どの棚のどのゲームから始めたかを思い出す */
// look: 「くわしく」でとびらを見に行ったゲーム。戻った時に、同じ棚の同じ絵から続ける
export const homeMemory = { tab: null, route: null, from: null, look: null };

const el = (cls, parent, tag = 'div') => { const n = document.createElement(tag); n.className = cls; parent?.appendChild(n); return n; };
const anim = (n, frames, o) => { try { return n.animate(frames, { fill: 'both', ...o }).finished.catch(() => {}); } catch { Object.assign(n.style, frames[frames.length - 1]); return wait(o.duration || 0); } };

function gameReady() {
  // ゲームの iframe が読み終わるまで（最大4秒）
  const until = performance.now() + 4000;
  return new Promise((resolve) => {
    const look = () => {
      const f = document.querySelector('.game-page iframe');
      if (f) {
        let done = false;
        const ok = () => { if (!done) { done = true; setTimeout(resolve, 180); } };
        try { if (f.contentDocument?.readyState === 'complete' && f.contentWindow.location.href !== 'about:blank') { ok(); return; } } catch { /* 読めない時は load を待つ */ }
        f.addEventListener('load', ok, { once: true });
        setTimeout(ok, Math.max(0, until - performance.now()));
        return;
      }
      if (performance.now() > until || (document.querySelector('.game-page') && performance.now() > until - 2600)) { resolve(); return; }
      setTimeout(look, 60);
    };
    look();
  });
}

export async function launchGame(navigate, game, node, { lang = 'ja', context = 'unknown', tab = null, before } = {}) {
  if (busy) return;
  busy = true;
  hush();
  try { trackGameSelect({ route: game.route, name: gameName(game, lang), category: game.category }, context); } catch { /* 計測は遊びを止めない */ }
  Object.assign(homeMemory, { tab, route: game.route, from: context, look: null });
  const go = () => { before?.(); navigate(pageUrl(game.route), { state: { play: true } }); };
  if (reduced() || !node?.getBoundingClientRect || !document.body.animate) { go(); busy = false; return; }

  sfx('launch');
  const land = landOf(game), r = node.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
  const o = el('ww-cur', document.body);
  o.setAttribute('role', 'status');
  o.style.setProperty('--c1', land.c1); o.style.setProperty('--c2', land.c2);
  const bg = el('ww-cur-bg', o);
  bg.style.backgroundImage = `url(${artFor(game, true)})`;
  const card = el('ww-cur-card', o);
  const img = el('', card, 'img');
  img.alt = ''; img.src = node.querySelector?.('img')?.currentSrc || artFor(game, true);
  const hi = new Image(); hi.onload = () => { img.src = hi.src; }; hi.src = artFor(game);
  el('ww-cur-shine', card);
  const name = el('ww-cur-name', o); name.textContent = gameName(game, lang);
  const dots = el('ww-cur-dots', o); for (let i = 0; i < 3; i++) el('', dots, 'i');
  const s = Math.min(W * 0.72, H * 0.46, 420), cx = W / 2, cy = H * 0.42;
  Object.assign(card.style, { width: `${s}px`, height: `${s}px`, left: `${cx - s / 2}px`, top: `${cy - s / 2}px` });
  name.style.top = `${cy + s / 2 + 22}px`; dots.style.top = `${cy + s / 2 + 40 + name.offsetHeight}px`;
  const k = r.width / s, dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
  const px = `${(((r.left + r.width / 2) / W) * 100).toFixed(1)}% ${(((r.top + r.height / 2) / H) * 100).toFixed(1)}%`;
  const t0 = performance.now();
  try {
    anim(bg, [{ clipPath: `circle(0% at ${px})` }, { clipPath: `circle(150% at ${px})` }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' });
    anim(name, [{ opacity: 0, transform: 'translateY(18px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 260, easing: 'cubic-bezier(.2,1.5,.4,1)' });
    anim(dots, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 900 });
    await anim(card, [{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: 'translate(0,-14px) scale(1.07)', offset: 0.72 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)' });
    go();
    await gameReady();
    await wait(Math.max(0, 1150 - (performance.now() - t0)));
    anim(card, [{ transform: 'none', opacity: 1 }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.5,0,.8,.6)' });
    await anim(o, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 60, easing: 'ease-in' });
  } finally {
    o.remove();
    busy = false;
  }
}

/* ゲーム → 島: 波がさっと満ちて、引くと島に着いている */
export async function returnHome(navigate, target = '/') {
  if (busy) return;
  if (reduced() || !document.body.animate) { navigate(target); return; }
  busy = true;
  sfx('home');
  const o = el('ww-cur ww-cur--sea', document.body);
  const w = el('ww-cur-wave', o);
  w.innerHTML = '<svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40V22C40 4 70 4 110 20s70 16 110 0 70-16 110 0 50 12 70 4v16z" fill="#2fb9e6"/><path d="M0 40V30C40 14 70 14 110 28s70 14 110 0 70-14 110 0 50 10 70 4v8z" fill="#1690cf"/></svg>';
  try {
    await anim(w, [{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }], { duration: 400, easing: 'cubic-bezier(.3,.8,.3,1)' });
    navigate(target);
    await wait(260);
    await anim(w, [{ transform: 'translateY(0)' }, { transform: 'translateY(110%)' }], { duration: 520, easing: 'cubic-bezier(.6,0,.7,.4)' });
  } finally {
    o.remove();
    busy = false;
  }
}
