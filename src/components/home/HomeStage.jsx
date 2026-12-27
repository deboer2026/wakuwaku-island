import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ALL_GAMES, GAME_BY_ROUTE, LAND_LIST, ageText, artFor, gameName, isNewGame, landOf } from '../../data/games';
import { buzz, hush, sfx, speak } from '../../island/sfx';
import { homeMemory } from '../../utils/transition';
import { pageUrl } from '../../utils/urls';
import { WORLDS } from '../../data/worlds';
import { hasDoor } from '../../data/hasDoor';
import World from './World';
import Heart from './Heart';
import GameTitle from './GameTitle';
import './home.css';

const COPY = {
  today:    { ja: 'きょう', en: 'Today', zh: '今天', ko: '오늘', es: 'Hoy' },
  play:     { ja: 'あそぶ', en: 'Play', zh: '开始玩', ko: '놀기', es: 'Jugar' },
  resume:   { ja: 'つづき', en: 'Resume', zh: '继续', ko: '이어서', es: 'Seguir' },
  isNew:    { ja: 'NEW', en: 'NEW', zh: 'NEW', ko: 'NEW', es: 'NEW' },
  next:     { ja: 'つぎは これ！', en: 'Next one!', zh: '下一个！', ko: '다음은 이거!', es: '¡Ahora este!' },
  coin:     { ja: 'コインでこうかん', en: 'Coin exchange', zh: '金币兑换', ko: '코인 교환', es: 'Canjear monedas' },
  gift:     { ja: 'きょうの プレゼント', en: "Today's gift", zh: '今天的礼物', ko: '오늘의 선물', es: 'Regalo de hoy' },
  dress:    { ja: 'きせかえ', en: 'Dress up', zh: '换装', ko: '옷 갈아입기', es: 'Vestir' },
  family:   { ja: 'おうちの人', en: 'For families', zh: '给家长', ko: '보호자', es: 'Para familias' },
  music:    { ja: 'おんがくと こうかおん', en: 'Music and sounds', zh: '音乐和音效', ko: '음악과 효과음', es: 'Música y sonidos' },
  all:      { ja: 'ぜんぶの ゲーム', en: 'All games', zh: '所有游戏', ko: '모든 게임', es: 'Todos los juegos' },
  read:     { ja: 'なまえを よむ', en: 'Read the name aloud', zh: '朗读名称', ko: '이름 읽기', es: 'Leer el nombre' },
  shelf:    { ja: 'ゲームを えらぶ', en: 'Choose a game', zh: '选择游戏', ko: '게임 고르기', es: 'Elige un juego' },
  mine:     { ja: 'わたしの', en: 'Mine', zh: '我的', ko: '내 게임', es: 'Míos' },
  mineNone: { ja: 'ハートを おすと ここに ならぶよ', en: 'Tap a heart to keep a game here', zh: '点爱心，游戏就会放在这里', ko: '하트를 누르면 여기에 모여요', es: 'Toca el corazón para guardar juegos aquí' },
  fav:      { ja: 'おきにいり', en: 'Favorite', zh: '收藏', ko: '즐겨찾기', es: 'Favorito' },
  more:     { ja: 'くわしく', en: 'Details', zh: '详情', ko: '자세히', es: 'Detalles' },
  toIsle:   { ja: 'しまを みる', en: 'See the island', zh: '看小岛', ko: '섬 보기', es: 'Ver la isla' },
  before:   { ja: 'つづきから どうぞ', en: 'Played before', zh: '之前玩过', ko: '전에 했던 게임', es: 'Ya lo jugaste' },
  kPick:    { ja: 'えらぶ', en: 'Choose', zh: '选择', ko: '고르기', es: 'Elegir' },
  kShelf:   { ja: 'たなを かえる', en: 'Change shelf', zh: '换一排', ko: '칸 바꾸기', es: 'Cambiar fila' },
  island:   { ja: 'しまを さわって あそべるよ', en: 'Tap the island to play with it', zh: '点一点小岛', ko: '섬을 만져 보세요', es: 'Toca la isla para jugar' },
};
const c = (k, lang) => COPY[k][lang] || COPY[k].ja;

const Ic = ({ n, s = 44 }) => <img src={`/home/ui/${n}.webp`} width={s} height={s} alt="" draggable="false" decoding="async" />;
const NoteIcon = ({ off }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M9 17.5V6.2L19 4v11.3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" /><ellipse cx="6.6" cy="17.8" rx="3.3" ry="2.7" fill="currentColor" /><ellipse cx="16.6" cy="15.6" rx="3.3" ry="2.7" fill="currentColor" />{off && <path d="M3.5 3.5l17 17" stroke="#ff4d5e" strokeWidth="3" strokeLinecap="round" />}</svg>
);
const Paw = () => <svg viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor"><ellipse cx="24" cy="32" rx="11.5" ry="9.5" /><ellipse cx="9.5" cy="21.5" rx="4.8" ry="6" transform="rotate(-24 9.5 21.5)" /><ellipse cx="18.5" cy="12.5" rx="4.9" ry="6.4" transform="rotate(-8 18.5 12.5)" /><ellipse cx="29.5" cy="12.5" rx="4.9" ry="6.4" transform="rotate(8 29.5 12.5)" /><ellipse cx="38.5" cy="21.5" rx="4.8" ry="6" transform="rotate(24 38.5 21.5)" /></g></svg>;

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* 最初に見せる棚（事前生成ページでも同じ並びになる固定の3本） */
const STATIC_PICKS = ['/animal-soccer', '/kart', '/shabondama'];

function Tile({ game, lang, focus, stamp, badge, played, eager, onPlay, onFocusTile, glow, pressed }) {
  const land = landOf(game);
  return (
    <a
      href={pageUrl(game.route)}
      className={`tile${focus ? ' is-focus' : ''}${glow ? ' is-glow' : ''}`}
      data-route={game.route}
      style={{ '--c1': land.c1, '--c2': land.c2 }}
      aria-label={`${gameName(game, lang)} ${c('play', lang)}`}
      onFocus={onFocusTile}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onFocusTile(e); }}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onPlay(game, e.currentTarget);
      }}
    >
      <span className="tile-art">
        <img src={artFor(game, true)} srcSet={`${artFor(game, true)} 288w, ${artFor(game)} 560w`} sizes="(max-width: 700px) 140px, 220px" width="288" height="288" alt="" draggable="false" decoding="async" loading={eager ? 'eager' : 'lazy'} />
        <i className="tile-gloss" />
        {stamp !== undefined && <b className={`tile-stamp${stamp ? ' is-on' : ''}${pressed ? ' is-press' : ''}`}><Paw /></b>}
        {badge && <em className={`tile-badge tile-badge--${badge}`}>{badge === 'new' ? c('isNew', lang) : c('resume', lang)}</em>}
        {played && !badge && stamp === undefined && <u className="tile-played"><Paw /></u>}
      </span>
      {glow && <span className="tile-next">{c('next', lang)}</span>}
    </a>
  );
}

export default function HomeStage({
  lang, coins, muted, giftOn, today, playHist, order, recent, favs, onFav, onMore, avatars, welcome, ready,
  onPlay, onCoin, onGift, onDress, onFamily, onMute, onRoulette, onAll, onWelcomeDone, onIsland, coinRef, dimmed,
}) {
  const host = useRef(null), stage = useRef(null), shelf = useRef(null), rail = useRef(null), top = useRef(null), pins = useRef({}), island = useRef(null);
  const [tab, setTab] = useState(() => homeMemory.tab || 'today');
  const resumeRoute = recent[0] || null;
  const [idx, setIdx] = useState(0);
  const [world, setWorld] = useState(() => !!homeMemory.look); // 選んだゲームの世界を出しているか
  const [layers, setLayers] = useState([]);
  const [live, setLive] = useState(false);
  const [glow, setGlow] = useState(null);
  const [pressed, setPressed] = useState(null);
  const [touched, setTouched] = useState(false);
  const talk = useRef(false), speakTimer = useRef(0), cb = useRef({});
  useEffect(() => { cb.current = { onGift, onRoulette, onDress, giftOn, lang }; });

  /* ── 棚の中身 ── */
  const list = useMemo(() => {
    if (tab === 'mine') {
      const again = recent.filter((r) => GAME_BY_ROUTE[r]);
      return again.map((r) => ({ g: GAME_BY_ROUTE[r], badge: 'resume' })).concat(favs.filter((r) => GAME_BY_ROUTE[r] && !again.includes(r)).map((r) => ({ g: GAME_BY_ROUTE[r] })));
    }
    if (tab !== 'today') { const l = LAND_LIST.find((x) => x.key === tab); return order.filter(l.match).map((g) => ({ g })); }
    const picks = (today?.picks || STATIC_PICKS).map((r) => ({ g: GAME_BY_ROUTE[r], stamp: !!today?.done?.[r] }));
    const used = new Set(picks.map((p) => p.g.route));
    const out = [];
    if (resumeRoute && !used.has(resumeRoute) && GAME_BY_ROUTE[resumeRoute]) { out.push({ g: GAME_BY_ROUTE[resumeRoute], badge: 'resume' }); used.add(resumeRoute); }
    out.push(...picks);
    if (!ready) return out.concat(ALL_GAMES.filter((g) => !used.has(g.route)).slice(0, 6).map((g) => ({ g })));
    const fresh = order.filter((g) => !used.has(g.route) && isNewGame(g)).slice(0, 5); fresh.forEach((g) => used.add(g.route));
    const other = order.filter((g) => !used.has(g.route) && !playHist[g.route]).slice(0, 5);
    return out.concat(fresh.map((g) => ({ g, badge: 'new' })), other.map((g) => ({ g })));
  }, [tab, today, order, resumeRoute, playHist, ready, recent, favs]);
  const land = LAND_LIST.find((l) => l.key === tab);
  const cur = list[Math.min(idx, list.length - 1)] || list[0];

  const say = useCallback((game) => {
    window.clearTimeout(speakTimer.current);
    if (!talk.current) return;
    speakTimer.current = window.setTimeout(() => speak(gameName(game, cb.current.lang), cb.current.lang), 620);
  }, []);
  useEffect(() => () => { window.clearTimeout(speakTimer.current); hush(); }, []);

  const center = useCallback((i, smooth = true) => {
    const r = rail.current, t = r?.children[i];
    if (!t) return;
    r.scrollTo({ left: t.offsetLeft + t.offsetWidth / 2 - r.clientWidth / 2, behavior: smooth && !reduced() ? 'smooth' : 'instant' });
  }, []);

  /* 棚が入れ替わったら、いちばん見せたい絵を真ん中へ */
  const startAt = Math.max(0, Math.min(1, list.length - 1));
  const wanted = useRef(homeMemory.look || homeMemory.route);
  useLayoutEffect(() => {
    let i = wanted.current ? list.findIndex((x) => x.g.route === wanted.current) : -1;
    if (ready) wanted.current = null;
    if (i < 0) i = startAt;
    setIdx(i);
    center(i, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, ready]);
  useEffect(() => { const on = () => center(idx, false); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, [center, idx]);

  /* 指で動かしている間、真ん中の絵を選ぶ */
  const idxRef = useRef(0);
  useEffect(() => { idxRef.current = idx; }, [idx]);
  useEffect(() => {
    const r = rail.current;
    let raf = 0, users = false;
    const look = () => {
      raf = 0;
      if (!r.querySelector('.tile')) return;
      const mid = r.scrollLeft + r.clientWidth / 2;
      let best = 0, bd = 1e9;
      for (let i = 0; i < r.children.length; i++) { const t = r.children[i], d = Math.abs(t.offsetLeft + t.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } }
      if (best !== idxRef.current && users) { idxRef.current = best; setIdx(best); setWorld(true); sfx('tick', best); buzz(6); const g = GAME_BY_ROUTE[r.children[best].dataset.route]; if (g) say(g); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(look); };
    const wide = window.matchMedia?.('(min-width: 1000px) and (hover: hover)').matches;
    const touch = () => { users = !wide; };
    const end = () => { users = false; };
    r.addEventListener('scroll', on, { passive: true });
    r.addEventListener('touchstart', touch, { passive: true });
    r.addEventListener('wheel', touch, { passive: true });
    r.addEventListener('scrollend', end);
    return () => { r.removeEventListener('scroll', on); r.removeEventListener('touchstart', touch); r.removeEventListener('wheel', touch); r.removeEventListener('scrollend', end); cancelAnimationFrame(raf); };
  }, [say, tab, ready]);

  const focusTile = (i) => { if (i === idxRef.current) return; idxRef.current = i; setIdx(i); setWorld(true); sfx('tick', i); say(list[i].g); };
  const move = useCallback((d) => {
    const n = rail.current.querySelectorAll('.tile').length, i = Math.max(0, Math.min(n - 1, idxRef.current + d));
    if (!n) return;
    setWorld(true);
    if (i === idxRef.current) return;
    idxRef.current = i; setIdx(i); sfx('tick', i); center(i);
    const g = GAME_BY_ROUTE[rail.current.children[i].dataset.route]; if (g) say(g);
  }, [center, say]);

  const choose = useCallback((key) => {
    setTab((t) => { if (t !== key) sfx(key === 'today' ? 'open' : 'land'); return key; });
    setGlow(null);
    setWorld(key === 'mine');
    island.current?.setFocus(key === 'today' || key === 'mine' ? null : key);
  }, []);
  const tabKeys = useMemo(() => ['today', 'mine', ...LAND_LIST.map((l) => l.key)], []);
  const shiftTab = useCallback((d) => { setTab((t) => { const n = tabKeys[(tabKeys.indexOf(t) + d + tabKeys.length) % tabKeys.length]; sfx(n === 'today' ? 'open' : 'land'); setWorld(n === 'mine'); island.current?.setFocus(n === 'today' || n === 'mine' ? null : n); return n; }); }, [tabKeys]);
  const heart = (game) => { sfx(favs.includes(game.route) ? 'tick' : 'stamp'); buzz(12); onFav(game.route); };
  const more = (game) => { sfx('open'); Object.assign(homeMemory, { tab, look: game.route }); onMore(game); };
  const play = (game, node) => {
    talk.current = true; hush();
    const t = node.querySelector?.('.tile-art') || rail.current.querySelector(`[data-route="${game.route}"] .tile-art`) || node;
    island.current?.dive();
    onPlay(game, t, tab === 'today' && today?.picks?.includes(game.route) ? 'today' : 'hero', tab);
  };

  /* ── 3Dの島: 最初の表示が終わってから読み込む ── */
  useEffect(() => {
    let gone = false, api = null, idle = 0;
    const conn = navigator.connection;
    let tooHeavy = false;
    try { tooHeavy = sessionStorage.getItem('ww_island_still') === '1'; } catch { /* 読めない時は試す */ }
    if (tooHeavy || conn?.saveData || /2g/.test(conn?.effectiveType || '')) return undefined;
    const insets = () => ({ top: (top.current?.getBoundingClientRect().bottom || 0) - (stage.current?.getBoundingClientRect().top || 0) - 6, bottom: (shelf.current?.offsetHeight || 0) - 12 });
    const begin = async () => {
      try {
        const m = await import('../../island/island3d.js');
        if (gone) return;
        api = await m.createIsland(host.current, {
          mood: document.documentElement.dataset.tod || 'day', reduceMotion: reduced(), gift: cb.current.giftOn, insets: insets(),
          intro: !window.__wwIslandSeen,
          onReady: () => { setLive(true); window.__wwIslandSeen = true; },
          onLost: () => setLive(false),
          keep: !!window.__WW_QA_TRACKING_DISABLED__,
          onHeavy: () => { // 3Dが重すぎるPCなど: 次からも静止画にして、操作を軽く保つ
            try { sessionStorage.setItem('ww_island_still', '1'); } catch { /* 次に開いた時にまた試す */ }
            setLive(false); island.current = null; onIsland?.(null); const a = api; api = null; window.setTimeout(() => a?.destroy(), 900);
          },
          onTouch: () => { talk.current = true; setTouched(true); },
          onPick: (id, at) => {
            if (id.startsWith('kart')) sfx('honk');
            else if (id === 'whale' || id === 'sea') sfx('splash');
            else if (id === 'rocket') sfx('rocket');
            else if (id === 'castle') sfx('boom');
            else if (id === 'gift') cb.current.onGift();
            else if (id === 'balloon') cb.current.onRoulette();
            else if (id === 'sun') { const n = { day: 'sunset', sunset: 'night', night: 'day' }[api.mood]; sfx(n === 'day' ? 'day' : 'night'); document.documentElement.dataset.tod = n; api.setMood(n); }
            else if (id !== 'ground' && id !== 'sky') sfx('hop');
            void at;
          },
          onFrame: (a) => {
            for (const [k, n] of Object.entries(pins.current)) {
              if (!n) continue;
              const p = a.LANDS[k].pin, q = a.project(p[0], p[1], p[2]);
              n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
            }
          },
        });
        if (gone) { api.destroy(); return; }
        island.current = api;
        if (LAND_LIST.some((l) => l.key === homeMemory.tab)) api.setFocus(homeMemory.tab);
        onIsland?.(api);
        if (import.meta.env.DEV || window.__WW_QA_TRACKING_DISABLED__) window.__island = api;
      } catch { /* 3Dが使えない端末では、静止画の島のまま */ }
    };
    const start = () => { idle = window.requestIdleCallback ? window.requestIdleCallback(begin, { timeout: 900 }) : window.setTimeout(begin, 200); };
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true });
    const ro = new ResizeObserver(() => { const i = insets(); island.current?.setInsets(i.top, i.bottom); });
    ro.observe(shelf.current); ro.observe(stage.current);
    return () => { gone = true; window.removeEventListener('load', start); if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle); ro.disconnect(); island.current = null; onIsland?.(null); api?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { island.current?.setGift(giftOn); }, [giftOn, live]);
  /* 世界の絵: 少し止まってから読み、読めたら前の絵の上にふわっと重ねる */
  const shown = world && cur ? cur.g : null;
  useEffect(() => {
    if (!shown) return undefined;
    let gone = false;
    const key = shown.route.slice(1), tall = window.matchMedia?.('(max-aspect-ratio: 4/5)').matches;
    const t = window.setTimeout(() => {
      const img = new Image();
      const put = () => { if (!gone) setLayers((l) => (l.at(-1)?.route === shown.route ? l : [...l.filter((g) => g.route !== shown.route).slice(-1), shown])); };
      img.onload = put; img.onerror = put;
      img.src = WORLDS[key] ? `/home/world/${key}${tall ? '-p' : ''}.webp?v=${WORLDS[key]}` : artFor(shown);
    }, 130);
    return () => { gone = true; window.clearTimeout(t); };
  }, [shown]);
  const worldOn = !!shown && layers.length > 0;
  /* せまい画面では棚の見出しが横に流れるので、選んだ見出しを見える所へ */
  useEffect(() => {
    const box = stage.current?.querySelector('.tabs'), on = box?.querySelector('[aria-selected="true"]');
    if (box && on && box.scrollWidth > box.clientWidth) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [tab]);
  useEffect(() => { island.current?.setPaused(!!dimmed || worldOn); }, [dimmed, live, worldOn]);

  /* ── ゲームから帰ってきた時: スタンプ → コイン → つぎの1本 ── */
  const doneRef = useRef(onWelcomeDone);
  useEffect(() => { doneRef.current = onWelcomeDone; });
  useEffect(() => {
    if (!welcome || !ready) return undefined;
    const ts = [];
    const at = (ms, f) => ts.push(window.setTimeout(f, ms));
    const { pend } = welcome;
    const picks = today?.picks || [];
    const inToday = pend?.stamps.length > 0;
    if (inToday) { wanted.current = pend.stamps[pend.stamps.length - 1]; setTab('today'); at(30, () => { const i = [...rail.current.children].findIndex((n) => n.dataset.route === pend.stamps[pend.stamps.length - 1]); if (i >= 0) { setIdx(i); center(i, false); } }); }
    if (inToday) at(700, () => { setPressed(pend.stamps[pend.stamps.length - 1]); sfx('stamp'); buzz(20); });
    if (pend) at(inToday ? 1150 : 700, () => doneRef.current(rail.current.querySelector('.is-focus .tile-art')));
    if (pend) at(1000, () => island.current?.celebrate(pend.complete ? 12 : 3));
    const next = picks.find((r) => !today.done?.[r] && r !== homeMemory.route);
    if (next && (inToday || !homeMemory.tab || homeMemory.tab === 'today')) at(pend ? 2700 : 900, () => { setTab('today'); const i = [...rail.current.children].findIndex((n) => n.dataset.route === next); if (i >= 0) { idxRef.current = i; setIdx(i); center(i); setGlow(next); } });
    return () => ts.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [welcome, ready]);

  /* ── キーボードとゲームパッド ── */
  const act = useRef({}), steering = useRef(false);
  useEffect(() => { act.current = { move, shiftTab, play: () => cur && play(cur.g, rail.current.children[idxRef.current]), fav: () => cur && heart(cur.g), more: () => cur && hasDoor(cur.g.route) && more(cur.g), dimmed }; });
  useEffect(() => {
    let raf = 0; const was = {};
    const hit = (k, on, f) => { if (on && !was[k]) { was[k] = performance.now(); f(); } else if (on && performance.now() - was[k] > 420) { was[k] = performance.now() - 300; f(); } else if (!on) was[k] = 0; };
    const poll = () => {
      const p = [...(navigator.getGamepads?.() || [])].find(Boolean);
      if (!p) { raf = 0; return; }
      raf = requestAnimationFrame(poll);
      if (act.current.dimmed || document.querySelector('.ww-cur')) return;
      const b = (i) => p.buttons[i]?.pressed, a = p.axes;
      hit('l', b(14) || a[0] < -0.5, () => act.current.move(-1)); hit('r', b(15) || a[0] > 0.5, () => act.current.move(1));
      hit('u', b(12) || b(4) || a[1] < -0.6, () => act.current.shiftTab(-1)); hit('d', b(13) || b(5) || a[1] > 0.6, () => act.current.shiftTab(1));
      if (b(0) && !was.a) act.current.play(); was.a = b(0);
      if (b(3) && !was.y) act.current.fav(); was.y = b(3);
      if (b(2) && !was.x) act.current.more(); was.x = b(2);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(poll); };
    window.addEventListener('gamepadconnected', on); on();
    return () => { window.removeEventListener('gamepadconnected', on); cancelAnimationFrame(raf); };
  }, []);
  /* PC: どこも選んでいない時も、左右の矢印とEnterで遊べる */
  useEffect(() => {
    const on = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || act.current.dimmed || document.querySelector('.ww-cur')) return;
      const inShelf = !!e.target.closest?.('.shelf');
      if ((e.key === 'f' || e.key === 'F') && (inShelf || e.target === document.body)) { act.current.fav(); return; }
      if (inShelf && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && window.scrollY < 4) { e.preventDefault(); act.current.shiftTab(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.target !== document.body) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); talk.current = true; steering.current = true; act.current.move(e.key === 'ArrowRight' ? 1 : -1); }
      /* 左右で選び始めた後だけ、上下で棚を変える（それまでは、いつもどおりページを送る） */
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && steering.current && window.scrollY < 4) { e.preventDefault(); act.current.shiftTab(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Enter') { e.preventDefault(); act.current.play(); }
    };
    const off = () => { steering.current = false; };
    window.addEventListener('keydown', on);
    window.addEventListener('wheel', off, { passive: true });
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('wheel', off); };
  }, []);
  const onKey = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const d = e.key === 'ArrowRight' ? 1 : -1; talk.current = true; if (e.target.closest?.('.tabs')) shiftTab(d); else { move(d); rail.current.children[idxRef.current]?.focus({ preventScroll: true }); } }
  };

  const style = { '--c1': land?.c1 || '#ffb52e', '--c2': land?.c2 || '#ff7a3d' };
  return (
    <section className={`stage${live ? ' is-live' : ''}${tab === 'today' ? ' is-home' : ''}${worldOn ? ' is-world' : ''}`} id="hero" ref={stage} style={style} aria-label="わくわくアイランド" onPointerDownCapture={() => { talk.current = true; }}>
      <div className="stage-view" ref={host}><div className="stage-poster" /></div>
      <div className="worlds" aria-hidden="true">{layers.map((g) => { const l = landOf(g); return <div key={g.route} style={{ '--c1': l.c1, '--c2': l.c2 }}><World game={g} /></div>; })}</div>
      {worldOn && <button type="button" className="isle-btn" onClick={() => { sfx('open'); setWorld(false); }}><Ic n="today" s={30} />{c('toIsle', lang)}</button>}

      <div className="pins" aria-hidden={!live || tab !== 'today'}>
        {LAND_LIST.map((l) => (
          <button key={l.key} type="button" className="pin" ref={(n) => { pins.current[l.key] = n; }} tabIndex={-1} style={{ '--c1': l.c1, '--c2': l.c2 }} aria-label={l.label[lang] || l.label.ja} onClick={() => choose(l.key)}>
            <span><Ic n={l.key} s={36} /></span>
          </button>
        ))}
      </div>

      <div className="stage-top" ref={top}>
        <div className="hud">
          <button type="button" className="hud-btn hud-coin" ref={coinRef} onClick={onCoin} aria-label={`${c('coin', lang)}：${coins}`}><Ic n="coin" s={30} /><b>{coins}</b></button>
          {giftOn && <button type="button" className="hud-btn hud-gift" onClick={onGift} aria-label={c('gift', lang)} aria-haspopup="dialog"><Ic n="gift" s={34} /></button>}
          <span className="hud-gap" />
          <button type="button" className="hud-btn" onClick={onDress} aria-label={c('dress', lang)}><Ic n="dress" s={34} /></button>
          <button type="button" className="hud-btn" onClick={onFamily} aria-label={c('family', lang)}><Ic n="family" s={34} /></button>
          <button type="button" className="hud-btn hud-note" aria-pressed={!muted} onClick={onMute} aria-label={c('music', lang)}><NoteIcon off={muted} /></button>
        </div>
        <h1 className="logo"><img src="/home/ui/logo.webp" width="960" height="175" alt="わくわくアイランド" fetchPriority="high" draggable="false" /></h1>
      </div>

      <div className="shelf" ref={shelf} onKeyDown={onKey}>
        <div className="avatars">{avatars}</div>
        {worldOn && <div className="info" key={cur.g.route} aria-live="polite">
          <GameTitle as="h2" name={gameName(cur.g, lang)} />
          <p>{(cur.g[lang] || cur.g.ja).desc.replace(/\n/g, ' ')}</p>
          <ul className="chips"><li>{ageText(cur.g, lang)}</li>{playHist[cur.g.route] ? <li className="is-hot">{c('before', lang)}</li> : isNewGame(cur.g) && <li className="is-hot">{c('isNew', lang)}</li>}</ul>
        </div>}
        {live && !touched && tab === 'today' && <p className="hint" aria-hidden="true">{c('island', lang)}</p>}
        <div className="tabs" role="tablist" aria-label={c('shelf', lang)}>
          {tabKeys.map((k) => { const l = LAND_LIST.find((x) => x.key === k); const label = l ? l.label[lang] || l.label.ja : c(k, lang); return (
            <button key={k} type="button" role="tab" aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} className="tab" style={{ '--c1': l?.c1 || '#ffb52e', '--c2': l?.c2 || '#ff7a3d' }} onClick={() => choose(k)}>
              <span>{k === 'mine' ? <i className="tab-heart"><Heart on size={34} /></i> : <Ic n={k} s={40} />}</span><small>{label}</small>
            </button>); })}
        </div>
        <div className="rail" ref={rail} key={tab + (ready ? 1 : 0)}>
          {list.map((x, i) => (
            <Tile key={x.g.route} game={x.g} lang={lang} focus={i === idx} stamp={x.stamp} badge={x.badge} played={!!playHist[x.g.route]} eager={i < 4} glow={glow === x.g.route} pressed={pressed === x.g.route} onPlay={play} onFocusTile={() => focusTile(i)} />
          ))}
          {tab === 'mine' && !list.length && <p className="mine-empty"><Heart on size={40} />{c('mineNone', lang)}</p>}
        </div>
        {[-1, 1].map((d) => <button key={d} type="button" tabIndex={-1} aria-hidden="true" className={`rail-nav rail-nav--${d < 0 ? 'l' : 'r'}`} onClick={() => rail.current.scrollBy({ left: d * rail.current.clientWidth * 0.7, behavior: reduced() ? 'instant' : 'smooth' })}><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M15 4L7 12l8 8" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></svg></button>)}
        <div className="go-row">
          {cur && <button type="button" className="go" onClick={(e) => play(cur.g, e.currentTarget)}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M7.5 4.6c0-1.3 1.4-2 2.5-1.4l11 6.9c1 .7 1 2.1 0 2.8l-11 6.9c-1.1.7-2.5-.1-2.5-1.4z" fill="currentColor" /></svg>
            <span>{worldOn ? c('play', lang) : gameName(cur.g, lang)}</span>
          </button>}
          {cur && <button type="button" className="round-btn" aria-pressed={favs.includes(cur.g.route)} aria-label={`${c('fav', lang)} ${gameName(cur.g, lang)}`} onClick={() => heart(cur.g)}><Heart on={favs.includes(cur.g.route)} /></button>}
          {cur && hasDoor(cur.g.route) && <button type="button" className="round-btn" aria-label={`${c('more', lang)} ${gameName(cur.g, lang)}`} onClick={() => more(cur.g)}><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="5.4" r="2.3" fill="currentColor" /><path d="M12 11v8.500" stroke="currentColor" strokeWidth="4.400" strokeLinecap="round" /></svg></button>}
          <button type="button" className="go-say" aria-label={c('read', lang)} onClick={() => { talk.current = true; sfx('tick'); if (cur) speak(gameName(cur.g, lang), lang); }}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 9.5v5h3.5L13 19V5L7.5 9.5z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M16.2 8.5c1.9 2 1.9 5 0 7M18.9 5.8c3.3 3.5 3.3 8.9 0 12.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          </button>
        </div>
        <button type="button" className="to-all" aria-controls="games" onClick={onAll}><span>{c('all', lang)}</span><svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><path d="M3 2l9 8 9-8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <p className="keys" aria-hidden="true"><span><kbd>← →</kbd>{c('kPick', lang)}</span><span><kbd>Enter</kbd>{c('play', lang)}</span><span><kbd>F</kbd>{c('fav', lang)}</span><span><kbd>↑ ↓</kbd>{c('kShelf', lang)}</span></p>
      </div>
    </section>
  );
}
