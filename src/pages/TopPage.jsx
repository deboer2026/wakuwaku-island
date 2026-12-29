/* global __WW_HOME_SOCIAL__, __WW_HOME_FAQ__ */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Helmet } from 'react-helmet-async';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import HomeStage from '../components/home/HomeStage';
import Library from '../components/home/Library';
import SeaFloor from '../components/home/SeaFloor';
import { normalizeKisekaeState, syncSpecialUnlocks } from '../components/kisekae/data';
import { ALL_GAMES } from '../data/games';
import { sfx, unlockSfx } from '../island/sfx';
import { startBGM, stopBGM } from '../utils/audio';
import { checkLoginBonus, claimLoginBonus, getCoins } from '../utils/coins';
import { consumeHomeBrowseReturn, readHomeBrowseReturn, stageHomeBrowseReturn } from '../utils/homeBrowseReturn';
import { detectLang } from '../utils/i18n';
import { getPlayHistory } from '../utils/playHistory';
import { getRecentGames } from '../utils/recentGames';
import { getFavorites, toggleFavorite } from '../utils/favorites';
import { trackEvent } from '../utils/analytics';
import { claimPending, getToday, todayKey } from '../utils/today';
import { homeMemory, launchGame } from '../utils/transition';
import { pageUrl } from '../utils/urls';

const KisekaeCharacters = lazy(() => import('../components/Kisekae').then((m) => ({ default: m.KisekaeCharacters })));
const KisekaePanel = lazy(() => import('../components/Kisekae').then((m) => ({ default: m.KisekaePanel })));
const LoginBonus = lazy(() => import('../components/LoginBonus'));
const Shop = lazy(() => import('../components/Shop'));
const Roulette = lazy(() => import('../components/home/Overlays').then((m) => ({ default: m.Roulette })));
const StampBook = lazy(() => import('../components/home/Overlays').then((m) => ({ default: m.StampBook })));
const FamilyPanel = lazy(() => import('../components/home/Overlays').then((m) => ({ default: m.FamilyPanel })));

const COIN_WORD = { ja: 'コイン', en: 'coins', zh: '金币', ko: '코인', es: 'monedas' };
const TOUR_DONE = { ja: 'きょうの３つ できた！', en: "Today's three: done!", zh: '今天的三个完成了！', ko: '오늘의 세 가지 완성!', es: '¡Los tres de hoy, listos!' };

/* さわられたら、位置合わせをやめて本人の操作にまかせる */
const TOUCH = ['pointerdown', 'touchstart', 'wheel', 'keydown'];

/* 並びはページを開くたびに変わり、ゲームから戻った時は同じ並びのまま */
let orderCache = null;
function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const readItem = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const writeItem = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 保存できない時は、この画面の間だけ覚えておく */ } };

/* 事前生成ページと最初の表示をそろえるため、端末に保存された値は表示後に読む */
const BLANK = { ready: false, lang: 'ja', muted: false, coins: 0, gift: false, hist: {}, recent: [], favs: [], today: null, order: ALL_GAMES, welcome: null, kisekae: null };
function readDevice() {
  let lang = readItem('wakuwaku_lang');
  if (!lang) { lang = detectLang(); writeItem('wakuwaku_lang', lang); }
  let kisekae = normalizeKisekaeState(null);
  try {
    const saved = readItem('kisekae_state');
    const { state, newlyUnlocked } = syncSpecialUnlocks(normalizeKisekaeState(saved ? JSON.parse(saved) : null));
    if (newlyUnlocked.length > 0) writeItem('kisekae_state', JSON.stringify(state));
    kisekae = state;
  } catch { /* 読めない時は最初の服 */ }
  if (!orderCache) orderCache = shuffled(ALL_GAMES);
  let coins = 0, gift = false, today = null, pend = null, hist = {}, recent = [];
  try { today = getToday(); coins = getCoins(); pend = claimPending(); today = getToday(); gift = Boolean(checkLoginBonus()); hist = getPlayHistory(); recent = getRecentGames(); } catch { /* 保存が使えなくても遊べる */ }
  return { ready: true, lang, muted: readItem('wakuwaku_bgm') === 'off', coins, gift, hist, recent, favs: getFavorites(), today, order: orderCache, welcome: pend || homeMemory.route ? { pend } : null, kisekae };
}

export default function TopPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const navType = useNavigationType();
  const [browseReturn] = useState(() => readHomeBrowseReturn(location, navType));
  const restored = useRef(false);
  const selection = useRef({ catKey: browseReturn?.catKey ?? 'all', subKey: browseReturn?.subKey ?? 'all' });

  const [dev, setDev] = useState(BLANK);
  const patch = useCallback((p) => setDev((d) => ({ ...d, ...p })), []);
  const { ready, lang, muted, coins, gift, hist, recent, favs, today, order, welcome, kisekae } = dev;
  const [open, setOpen] = useState(null); // 'dress' | 'shop' | 'family' | 'roulette' | 'book'
  const [chara, setChara] = useState('princess');
  const [bonus, setBonus] = useState(null);
  const [toast, setToast] = useState(null);
  const [finale, setFinale] = useState(false);
  const [offStage, setOffStage] = useState(false);
  const coinRef = useRef(null), giftFrom = useRef(null), island = useRef(null), root = useRef(null);

  useEffect(() => { patch(readDevice()); }, [patch]);

  /* 開いたままで日付が変わったら、新しい「きょうの3つ」と新しい版で開き直す */
  useEffect(() => {
    const day = todayKey();
    const on = () => { if (!document.hidden && todayKey() !== day) window.location.reload(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  /* 音は最初にさわってから。大きな曲の読み込みも、その時まで始めない */
  const mutedRef = useRef(true);
  useEffect(() => { mutedRef.current = !ready || muted; }, [ready, muted]);
  useEffect(() => {
    if (!ready) return undefined;
    const begin = () => { unlockSfx(); if (!mutedRef.current) startBGM(); };
    if (navigator.userActivation?.hasBeenActive) begin();
    else { window.addEventListener('pointerup', begin, { once: true }); window.addEventListener('keydown', begin, { once: true }); }
    return () => { window.removeEventListener('pointerup', begin); window.removeEventListener('keydown', begin); stopBGM(); };
  }, [ready]);

  /* 島が画面から見えない間は、3Dを止めて電池を守る */
  useEffect(() => {
    const el = document.getElementById('hero');
    if (!el || !window.IntersectionObserver) return undefined;
    const io = new IntersectionObserver(([e]) => setOffStage(!e.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* 一覧から遊んで戻った時は、同じ場所・同じ絞りこみへ */
  useEffect(() => {
    if (!browseReturn || restored.current || browseReturn.homeKey !== location.key || !ready) return undefined;
    /* 画面の外の絵は高さが見積もりなので、近くが描かれるたびに位置がずれる。落ち着くまで数コマ合わせ直す */
    let frame = 0, calm = 0, left = 30;
    const align = () => {
      const list = document.getElementById('games');
      if (!list) return;
      const link = [...list.querySelectorAll('a[href]')].find((n) => n.getAttribute('href') === pageUrl(browseReturn.route));
      const gap = link ? link.getBoundingClientRect().top - browseReturn.cardTop : browseReturn.y - window.scrollY;
      if (Math.abs(gap) > 1) window.scrollTo({ top: Math.max(0, window.scrollY + gap), behavior: 'instant' });
      if (!restored.current) {
        (link || list).focus({ preventScroll: true });
        restored.current = true;
        consumeHomeBrowseReturn(browseReturn);
      }
      calm = Math.abs(gap) > 1 ? 0 : calm + 1;
      if (calm < 6 && --left > 0) frame = requestAnimationFrame(align); else stop();
    };
    const stop = () => { cancelAnimationFrame(frame); TOUCH.forEach((k) => window.removeEventListener(k, stop, true)); };
    TOUCH.forEach((k) => window.addEventListener(k, stop, { capture: true, passive: true }));
    frame = requestAnimationFrame(align);
    return stop;
  }, [browseReturn, ready, location.key]);

  const play = (game, node, context, extra = {}) => launchGame(navigate, game, node, { lang, context, ...extra });
  const playFromLibrary = (game, node, browse) => play(game, node, 'grid', { before: () => stageHomeBrowseReturn(location.key, game.route, browse) });
  const backTo = useRef(null);
  const close = () => { sfx('open'); setOpen(null); requestAnimationFrame(() => { if (backTo.current?.isConnected) backTo.current.focus({ preventScroll: true }); }); };
  const show = (what) => { backTo.current = document.activeElement; sfx('open'); setOpen(what); };
  useEffect(() => {
    if (open !== 'dress' && open !== 'shop') return undefined;
    const on = (e) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open]);

  function toggleMute() {
    const next = !muted;
    mutedRef.current = next;
    writeItem('wakuwaku_bgm', next ? 'off' : 'on');
    patch({ muted: next });
    if (next) stopBGM(); else { unlockSfx(); startBGM(); sfx('open'); }
  }
  function openGift(event) {
    const now = checkLoginBonus();
    patch({ gift: Boolean(now) });
    if (!now) return;
    giftFrom.current = event?.currentTarget || null;
    sfx('open');
    setBonus(now);
  }
  function claimGift() {
    const result = claimLoginBonus();
    if (!result) { patch({ gift: Boolean(checkLoginBonus()) }); return false; }
    patch({ coins: result.coins, gift: false });
    sfx('gift');
    return true;
  }
  function dismissGift() {
    setBonus(null);
    island.current?.celebrate(3);
    requestAnimationFrame(() => (giftFrom.current?.isConnected ? giftFrom.current : coinRef.current)?.focus({ preventScroll: true }));
  }
  function toAll(event) {
    const list = document.getElementById('games');
    if (event?.detail === 0) list.focus({ preventScroll: true });
    list.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  }

  /* 帰ってきた時: コインが飛んで、お財布の数が増える */
  function payOut(node) {
    const p = welcome?.pend;
    if (!p) return;
    const to = coinRef.current?.getBoundingClientRect();
    const from = node?.getBoundingClientRect() || { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const total = p.total ?? coins + p.coins;
    if (p.coins > 0) {
      setToast(p.coins);
      window.setTimeout(() => setToast(null), 2700);
      const n = still || !to ? 0 : Math.min(10, p.coins);
      for (let i = 0; i < n; i++) {
        const c = document.createElement('img');
        c.src = '/home/ui/coin.webp'; c.alt = ''; c.className = 'fly-coin';
        document.body.appendChild(c);
        const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, a = (i / n) * Math.PI * 2, x1 = x0 + Math.cos(a) * 74, y1 = y0 + Math.sin(a) * 60 - 20;
        const fly = c.animate([{ transform: `translate(${x0}px,${y0}px) scale(.2)` }, { transform: `translate(${x1}px,${y1}px) scale(1.25)`, offset: 0.34, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: `translate(${to.left + 24}px,${to.top + 24}px) scale(.8)` }], { duration: 820, delay: i * 65, fill: 'both', easing: 'cubic-bezier(.2,.8,.3,1)' });
        fly.finished.then(() => { c.remove(); sfx('coin', i); patch({ coins: Math.round(total - p.coins + (p.coins * (i + 1)) / n) }); coinRef.current?.classList.remove('is-bump'); void coinRef.current?.offsetWidth; coinRef.current?.classList.add('is-bump'); }).catch(() => c.remove());
      }
      if (!n) patch({ coins: total });
    }
    if (p.complete) window.setTimeout(() => { setFinale(true); sfx('complete'); window.setTimeout(() => setFinale(false), 4200); }, 1500);
  }

  const modal = Boolean(open || bonus);
  return (
    <>
      <div className="home" lang={lang} ref={root} inert={modal}>
        <Helmet>
          <title>わくわくアイランド｜こども向け無料ブラウザゲーム</title>
          <meta name="description" content="幼児・小学生向けの無料ブラウザゲームがたくさん。かず・もじ・パズル・アクション・レースなどを、登録不要・インストール不要でスマホ・タブレット・PCからすぐ遊べます。" />
          <link rel="canonical" href="https://wakuwakuislands.com/" />
          {__WW_HOME_SOCIAL__.map((attrs) => <meta key={attrs.property || attrs.name} {...attrs} />)}
          <script type="application/ld+json">{JSON.stringify(__WW_HOME_FAQ__)}</script>
        </Helmet>
        <main>
          <HomeStage
            lang={lang} coins={coins} muted={muted} giftOn={gift} today={today} playHist={hist} order={order} ready={ready}
            recent={recent} favs={favs} onFav={(r) => patch({ favs: toggleFavorite(r) })} onMore={(g) => { trackEvent('game_select', { game_id: g.route, game_name: g.ja.name, game_category: g.category, source_context: 'home_details' }); navigate(pageUrl(g.route)); }} welcome={welcome} coinRef={coinRef} dimmed={modal || offStage}
            avatars={ready && kisekae ? <Suspense fallback={null}><KisekaeCharacters kisekaeState={kisekae} lang={lang} onOpen={(who) => { setChara(who || 'princess'); show('dress'); }} /></Suspense> : null}
            onPlay={(game, node, context, tab) => play(game, node, context, { tab })}
            onCoin={() => show('shop')} onGift={openGift} onDress={() => { setChara('princess'); show('dress'); }} onFamily={() => show('family')} onMute={toggleMute}
            onRoulette={() => show('roulette')} onAll={toAll} onWelcomeDone={payOut} onIsland={(a) => { island.current = a; }}
          />
          <Library lang={lang} games={order} playHist={hist} ready={ready} initial={browseReturn} onSelection={(catKey, subKey) => { selection.current = { catKey, subKey }; }}
            onPlay={playFromLibrary} onRoulette={() => show('roulette')} onZukan={() => { patch({ hist: getPlayHistory() }); show('book'); }} />
        </main>
        <SeaFloor lang={lang} onGo={(to) => navigate(pageUrl(to))} />
      </div>

      {toast !== null && <div className="reward-toast" role="status"><img src="/home/ui/coin.webp" width="34" height="34" alt="" />+{toast} {COIN_WORD[lang] || COIN_WORD.ja}</div>}
      {finale && <div className="finale" role="status"><b>{TOUR_DONE[lang] || TOUR_DONE.ja}</b><div>{today?.picks.map((r) => <img key={r} src={`/art${r}-s.webp`} width="288" height="288" alt="" />)}</div></div>}

      <Suspense fallback={null}>
        {open === 'roulette' && <Roulette lang={lang} onClose={close} onPlay={(g, node) => { play(g, node, 'roulette'); }} />}
        {open === 'book' && <StampBook lang={lang} playHist={hist} onClose={close} onPlay={(g, node) => { play(g, node, 'zukan'); }} />}
        {open === 'family' && <FamilyPanel lang={lang} muted={muted} onMute={toggleMute} onClose={close} onLang={(l) => { writeItem('wakuwaku_lang', l); patch({ lang: l }); }} onGo={(to) => navigate(pageUrl(to))} />}
        {open === 'dress' && <KisekaePanel initialChara={chara} onClose={close} kisekaeState={kisekae} onStateChange={(next) => { writeItem('kisekae_state', JSON.stringify(next)); patch({ kisekae: next }); }} lang={lang} onCoinsChange={(v) => patch({ coins: v })} />}
        {open === 'shop' && <Shop isOpen onClose={close} lang={lang} onCoinsChange={(v) => patch({ coins: v })} />}
        {bonus && createPortal(<LoginBonus bonus={bonus.bonus} stampPos={bonus.stampPos} completedBefore={bonus.completedBefore} isBigGift={bonus.isBigGift} coinsBefore={coins} onClaim={claimGift} onDismiss={dismissGift} lang={lang} />, document.body)}
      </Suspense>
    </>
  );
}
