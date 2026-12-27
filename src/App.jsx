import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import GameSEO from './seo/GameSEO'
import GAME_META from './seo/gameMeta'
import TopPage from './pages/TopPage'
import { recordRecentGame } from './utils/recentGames'
import { recordGamePlay } from './utils/playHistory'
import { usePlaySession } from './utils/playSession'
import { observeHomeBrowseNavigation } from './utils/homeBrowseReturn'
import { handleGameAnalyticsMessage, isAnalyticsSuppressed, QA_MODE_CHANGE_EVENT, trackGameView, trackPageView } from './utils/analytics'
import { routeOf } from './utils/urls'
import { hasDoor } from './data/hasDoor'
import { GameDoor } from './pages/lazyDoor'

const Shabondama = lazy(() => import('./games/Shabondama'))
const KudamonoCatch = lazy(() => import('./games/KudamonoCatch'))
const DoubutsuPuzzle = lazy(() => import('./games/DoubutsuPuzzle'))
const KazuAsobi = lazy(() => import('./games/KazuAsobi'))
const AnimalSoccer = lazy(() => import('./games/AnimalSoccer'))
const SushiGame = lazy(() => import('./games/SushiGame'))
const IchigoGame = lazy(() => import('./games/IchigoGame'))
const DoubutsuKakurenbo = lazy(() => import('./games/DoubutsuKakurenbo'))
const MojiAsobi = lazy(() => import('./games/MojiAsobi'))
const TashizanGame = lazy(() => import('./games/TashizanGame'))
const IroAwase = lazy(() => import('./games/IroAwase'))
const MachiDukuri = lazy(() => import('./games/MachiDukuri'))
const DoubutsuBlock = lazy(() => import('./games/DoubutsuBlock'))
const DoubutsuRunner = lazy(() => import('./games/DoubutsuRunner'))
const DoubutsuShoot = lazy(() => import('./games/DoubutsuShoot'))
const DoubutsuSniper = lazy(() => import('./games/DoubutsuSniper'))
const KokkiQuiz = lazy(() => import('./games/KokkiQuiz'))
const JewelryMaster = lazy(() => import('./games/JewelryMaster'))
const DressUp = lazy(() => import('./games/DressUp'))
const OkashiCrossing = lazy(() => import('./games/OkashiCrossing'))
const MoriGame = lazy(() => import('./games/MoriGame'))
const DonguriGame = lazy(() => import('./games/DonguriGame'))
const SoraGame = lazy(() => import('./games/SoraGame'))
const BikeGame = lazy(() => import('./games/BikeGame'))
const AnimalKart = lazy(() => import('./games/AnimalKart'))
const BlockKuzushi = lazy(() => import('./games/BlockKuzushi'))
const MahouHouki = lazy(() => import('./games/MahouHouki'))
const MahouMeiro = lazy(() => import('./games/MahouMeiro'))
const UsagiCarrot = lazy(() => import('./games/UsagiCarrot'))
const NekoChou = lazy(() => import('./games/NekoChou'))
const TokeiYomi = lazy(() => import('./games/TokeiYomi'))
const KatakanaAsobi = lazy(() => import('./games/KatakanaAsobi'))
const NurieOekaki = lazy(() => import('./games/NurieOekaki'))
const MahouNakama = lazy(() => import('./games/MahouNakama'))
const OtakaraHorihori = lazy(() => import('./games/OtakaraHorihori'))
const KatachiAwase = lazy(() => import('./games/KatachiAwase'))
const SoraKyoshitsu = lazy(() => import('./games/SoraKyoshitsu'))
const MuraGame = lazy(() => import('./games/MuraGame'))
const NeonDrive = lazy(() => import('./games/NeonDrive'))
const AstralFang = lazy(() => import('./games/AstralFang'))
const NijiiroOukoku = lazy(() => import('./games/NijiiroOukoku'))
const PokopokoIsland = lazy(() => import('./games/PokopokoIsland'))
const AwaawaOfuro = lazy(() => import('./games/AwaawaOfuro'))
const KotsuSafety = lazy(() => import('./games/KotsuSafety'))
const BallPool = lazy(() => import('./games/BallPool'))
const WakuwakuReji = lazy(() => import('./games/WakuwakuReji'))
const PitattoPoppo = lazy(() => import('./games/PitattoPoppo'))
const Bowling = lazy(() => import('./games/Bowling'))
const KouenAsobo = lazy(() => import('./games/KouenAsobo'))
const FreeThrow = lazy(() => import('./games/FreeThrow'))
const FuwafuwaKoubou = lazy(() => import('./games/FuwafuwaKoubou'))
const HomerunKyousou = lazy(() => import('./games/HomerunKyousou'))
const KorokoroPinball = lazy(() => import('./games/KorokoroPinball'))
const NakayoshiZoo = lazy(() => import('./games/NakayoshiZoo'))
const ParkingGame = lazy(() => import('./games/ParkingGame'))
const RescueTai = lazy(() => import('./games/RescueTai'))
const DoubutsuToride = lazy(() => import('./games/DoubutsuToride'))
const HamigakiMonster = lazy(() => import('./games/HamigakiMonster'))
const GrandmaTown = lazy(() => import('./games/GrandmaTown'))
const PutterGolf = lazy(() => import('./games/PutterGolf'))
const AsaNoShitaku = lazy(() => import('./games/AsaNoShitaku'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const ParentsPage = lazy(() => import('./pages/ParentsPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

function RouteLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: 'linear-gradient(180deg, #37bdf0, #0c5fb0)', color: '#fff', fontSize: 20, fontWeight: 900, textShadow: '0 2px 4px rgba(6, 40, 90, .4)' }}
    >
      よみこみ中…
    </div>
  )
}

// とびらのあるゲームは、ホームなどで「あそぶ」を押して来た時だけ、すぐに始める
const atDoor = (route, state) => hasDoor(route) && !state?.play;

function GameWithSEO({ route, children }) {
  const meta = GAME_META[route];
  const door = atDoor(route, useLocation().state);
  usePlaySession(route, door ? null : meta);
  useEffect(() => {
    const game = { route, name: meta?.name || '', category: meta?.category || '' };
    const onMessage = (event) => handleGameAnalyticsMessage(event, {
      game_id: game.route,
      game_name: game.name,
      game_category: game.category
    });
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [route, meta]);
  if (!meta) return children;
  return (
    <>
      <GameSEO route={route} {...meta} />
      {door ? <GameDoor route={route} /> : children}
    </>
  );
}

// ゲームルートの一覧（トップ・プライバシー等は除外）
const GAME_ROUTES = new Set([
  '/shabondama', '/kudamono-catch', '/doubutsu-puzzle',
  '/kazu-asobi', '/animal-soccer', '/sushi',
  '/ichigo', '/kakurenbo', '/moji', '/tashizan', '/sansu', '/iro', '/machi',
  '/kokki', '/jewelry-master', '/animal-block', '/runner', '/shooting',
  '/sniper', '/dressup', '/okashi-crossing',
  '/moji-asobi', '/iro-awase', '/flag-quiz', '/shoot',
  '/mori', '/donguri', '/sora', '/bike', '/kart', '/block', '/houki', '/usagi-carrot', '/usagi', '/neko-chou', '/neko', '/mahou-meiro',
  '/tokei-yomi', '/katakana-asobi', '/nurie', '/mahou-nakama', '/katachi', '/katachi-awase',
  '/otakara-horihori',
  '/sora-kyoshitsu', '/kyoshitsu',
  '/mura', '/doubutsu-mura',
  '/neon-drive', '/neon',
  '/astral-fang', '/astral',
  '/nijiiro-oukoku', '/nijiiro',
  '/pokopoko-island',
  '/ofuro', '/awaawa-ofuro',
  '/kotsu-safety',
  '/ball-pool',
  '/reji',
  '/pitatto-poppo',
  '/bowling',
  '/kouen-asobo',
  '/freethrow',
  '/fuwafuwa-koubou',
  '/homerun-kyousou',
  '/korokoro-pinball',
  '/nakayoshi-zoo',
  '/parking-game',
  '/rescue-tai',
  '/doubutsu-toride',
  '/hamigaki-monster',
  '/grandma-town',
  '/putter-golf',
  '/asa-no-shitaku',
  // 短縮URLエイリアスも記録
  '/kudamono', '/puzzle', '/kazu', '/soccer',
]);

const START_CONFIRMED_ROUTES = new Set(['/animal-block', '/doubutsu-puzzle', '/puzzle']);

// These games have no verified play-start message; do not infer play from entry.
const PLAY_HISTORY_UNAVAILABLE_ROUTES = new Set(['/doubutsu-toride', '/putter-golf', '/asa-no-shitaku', '/hamigaki-monster']);

// ルート変更を監視して localStorage に記録するコンポーネント
function RouteTracker() {
  // 検索や更新で「/machi/」に着いても、記録は「/machi」としてそろえる
  const { key, pathname, state } = useLocation();
  const door = atDoor(routeOf(pathname), state);
  const location = useMemo(() => ({ key, pathname: routeOf(pathname) }), [key, pathname]);
  const navCount = useRef(0);
  const navigationType = useNavigationType();
  useEffect(() => { observeHomeBrowseNavigation(location, navigationType); }, [location, navigationType]);
  useEffect(() => {
    // ブラウザの自動スクロール復元を無効化（bfcache 戻り対策）
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    // ルート遷移ごとに最上部へ戻す（ゲームは必ず開始画面から見せる）
    window.scrollTo(0, 0);
    trackPageView(location.pathname, document.title);

    navCount.current += 1;
    // 着地の初回では立てず、サイト内で動いた2回目以降にフラグを立てる
    if (navCount.current >= 2) {
      try { sessionStorage.setItem('ww_nav_internal', '1'); } catch { /* private-mode storage can be unavailable */ }
    }
  }, [location.pathname, door]);
  useEffect(() => {
    if (door) return; // とびらを見ているだけの間は、遊んだことにしない
    if (GAME_ROUTES.has(location.pathname)) {
      // These routes report a successful playable start from their own iframe.
      if (!START_CONFIRMED_ROUTES.has(location.pathname) && !PLAY_HISTORY_UNAVAILABLE_ROUTES.has(location.pathname)) {
        recordRecentGame(location.pathname);
        recordGamePlay(location.pathname);
      }
      const meta = GAME_META[location.pathname];
      trackGameView({ route: location.pathname, name: meta?.name || '', category: meta?.category || '' });
    }
  }, [location.pathname, door]);
  return null;
}

function QATrackingIndicator() {
  const [disabled, setDisabled] = useState(() => typeof window !== 'undefined' && isAnalyticsSuppressed());
  useEffect(() => {
    const update = () => setDisabled(isAnalyticsSuppressed());
    window.addEventListener(QA_MODE_CHANGE_EVENT, update);
    return () => window.removeEventListener(QA_MODE_CHANGE_EVENT, update);
  }, []);
  if (!disabled) return null;
  return <aside role="status" aria-live="polite" style={{ position: 'fixed', zIndex: 10000, right: 10, bottom: 10, padding: '5px 9px', borderRadius: 999, background: '#263445', color: '#fff', font: '600 11px/1.3 system-ui,sans-serif', opacity: 0.84, pointerEvents: 'none' }}>QA tracking disabled · QA 計測停止中</aside>;
}

export default function App() {
  return (
    <>
      <QATrackingIndicator />
      <RouteTracker />
      <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/" element={<TopPage />} />
        <Route path="/shabondama" element={<GameWithSEO route="/shabondama"><Shabondama /></GameWithSEO>} />
        <Route path="/kudamono-catch" element={<GameWithSEO route="/kudamono-catch"><KudamonoCatch /></GameWithSEO>} />
        <Route path="/doubutsu-puzzle" element={<GameWithSEO route="/doubutsu-puzzle"><DoubutsuPuzzle /></GameWithSEO>} />
        <Route path="/kazu-asobi" element={<GameWithSEO route="/kazu-asobi"><KazuAsobi /></GameWithSEO>} />
        <Route path="/animal-soccer" element={<GameWithSEO route="/animal-soccer"><AnimalSoccer /></GameWithSEO>} />
        <Route path="/sushi" element={<GameWithSEO route="/sushi"><SushiGame /></GameWithSEO>} />
        <Route path="/ichigo" element={<GameWithSEO route="/ichigo"><IchigoGame /></GameWithSEO>} />
        <Route path="/kakurenbo" element={<GameWithSEO route="/kakurenbo"><DoubutsuKakurenbo /></GameWithSEO>} />
        <Route path="/moji" element={<GameWithSEO route="/moji"><MojiAsobi /></GameWithSEO>} />
        <Route path="/tashizan" element={<GameWithSEO route="/tashizan"><TashizanGame /></GameWithSEO>} />
        <Route path="/sansu" element={<GameWithSEO route="/tashizan"><TashizanGame /></GameWithSEO>} />
        <Route path="/iro" element={<GameWithSEO route="/iro"><IroAwase /></GameWithSEO>} />
        <Route path="/machi" element={<GameWithSEO route="/machi"><MachiDukuri /></GameWithSEO>} />
        <Route path="/katachi" element={<GameWithSEO route="/katachi"><KatachiAwase /></GameWithSEO>} />
        {/* ── URL エイリアス ── */}
        <Route path="/katachi-awase" element={<GameWithSEO route="/katachi"><KatachiAwase /></GameWithSEO>} />
        <Route path="/kudamono"   element={<GameWithSEO route="/kudamono-catch"><KudamonoCatch /></GameWithSEO>} />
        <Route path="/puzzle"     element={<GameWithSEO route="/doubutsu-puzzle"><DoubutsuPuzzle /></GameWithSEO>} />
        <Route path="/kazu"       element={<GameWithSEO route="/kazu-asobi"><KazuAsobi /></GameWithSEO>} />
        <Route path="/soccer"     element={<GameWithSEO route="/animal-soccer"><AnimalSoccer /></GameWithSEO>} />
        <Route path="/moji-asobi" element={<GameWithSEO route="/moji"><MojiAsobi /></GameWithSEO>} />
        <Route path="/iro-awase"  element={<GameWithSEO route="/iro"><IroAwase /></GameWithSEO>} />
        <Route path="/flag-quiz"  element={<GameWithSEO route="/kokki"><KokkiQuiz /></GameWithSEO>} />
        <Route path="/shoot"      element={<GameWithSEO route="/shooting"><DoubutsuShoot /></GameWithSEO>} />
        <Route path="/animal-block" element={<GameWithSEO route="/animal-block"><DoubutsuBlock /></GameWithSEO>} />
        <Route path="/runner"   element={<GameWithSEO route="/runner"><DoubutsuRunner /></GameWithSEO>} />
        <Route path="/shooting" element={<GameWithSEO route="/shooting"><DoubutsuShoot /></GameWithSEO>} />
        <Route path="/sniper"   element={<GameWithSEO route="/sniper"><DoubutsuSniper /></GameWithSEO>} />
        <Route path="/okashi-crossing" element={<GameWithSEO route="/okashi-crossing"><OkashiCrossing /></GameWithSEO>} />
        <Route path="/kokki"          element={<GameWithSEO route="/kokki"><KokkiQuiz /></GameWithSEO>} />
        <Route path="/jewelry-master" element={<GameWithSEO route="/jewelry-master"><JewelryMaster /></GameWithSEO>} />
        <Route path="/dressup"        element={<GameWithSEO route="/dressup"><DressUp /></GameWithSEO>} />
        <Route path="/mori" element={<GameWithSEO route="/mori"><MoriGame /></GameWithSEO>} />
        <Route path="/donguri" element={<GameWithSEO route="/donguri"><DonguriGame /></GameWithSEO>} />
        <Route path="/sora" element={<GameWithSEO route="/sora"><SoraGame /></GameWithSEO>} />
        <Route path="/bike" element={<GameWithSEO route="/bike"><BikeGame /></GameWithSEO>} />
        <Route path="/kart" element={<GameWithSEO route="/kart"><AnimalKart /></GameWithSEO>} />
        <Route path="/block" element={<GameWithSEO route="/block"><BlockKuzushi /></GameWithSEO>} />
        <Route path="/houki" element={<GameWithSEO route="/houki"><MahouHouki /></GameWithSEO>} />
        <Route path="/mahou-meiro" element={<GameWithSEO route="/mahou-meiro"><MahouMeiro /></GameWithSEO>} />
        <Route path="/usagi-carrot" element={<GameWithSEO route="/usagi-carrot"><UsagiCarrot /></GameWithSEO>} />
        <Route path="/usagi"        element={<GameWithSEO route="/usagi-carrot"><UsagiCarrot /></GameWithSEO>} />
        <Route path="/neko-chou" element={<GameWithSEO route="/neko-chou"><NekoChou /></GameWithSEO>} />
        <Route path="/neko"      element={<GameWithSEO route="/neko-chou"><NekoChou /></GameWithSEO>} />
        <Route path="/tokei-yomi" element={<GameWithSEO route="/tokei-yomi"><TokeiYomi /></GameWithSEO>} />
        <Route path="/katakana-asobi" element={<GameWithSEO route="/katakana-asobi"><KatakanaAsobi /></GameWithSEO>} />
        <Route path="/nurie" element={<GameWithSEO route="/nurie"><NurieOekaki /></GameWithSEO>} />
        <Route path="/mahou-nakama" element={<GameWithSEO route="/mahou-nakama"><MahouNakama /></GameWithSEO>} />
        <Route path="/otakara-horihori" element={<GameWithSEO route="/otakara-horihori"><OtakaraHorihori /></GameWithSEO>} />
        <Route path="/sora-kyoshitsu" element={<GameWithSEO route="/sora-kyoshitsu"><SoraKyoshitsu /></GameWithSEO>} />
        <Route path="/kyoshitsu"      element={<GameWithSEO route="/sora-kyoshitsu"><SoraKyoshitsu /></GameWithSEO>} />
        <Route path="/mura" element={<GameWithSEO route="/mura"><MuraGame /></GameWithSEO>} />
        <Route path="/doubutsu-mura" element={<GameWithSEO route="/mura"><MuraGame /></GameWithSEO>} />
        <Route path="/neon-drive" element={<GameWithSEO route="/neon-drive"><NeonDrive /></GameWithSEO>} />
        <Route path="/neon"       element={<GameWithSEO route="/neon-drive"><NeonDrive /></GameWithSEO>} />
        <Route path="/astral-fang" element={<GameWithSEO route="/astral-fang"><AstralFang /></GameWithSEO>} />
        <Route path="/astral"      element={<GameWithSEO route="/astral-fang"><AstralFang /></GameWithSEO>} />
        <Route path="/nijiiro-oukoku" element={<GameWithSEO route="/nijiiro-oukoku"><NijiiroOukoku /></GameWithSEO>} />
        <Route path="/nijiiro"        element={<GameWithSEO route="/nijiiro-oukoku"><NijiiroOukoku /></GameWithSEO>} />
        <Route path="/pokopoko-island" element={<GameWithSEO route="/pokopoko-island"><PokopokoIsland /></GameWithSEO>} />
        <Route path="/ofuro" element={<GameWithSEO route="/ofuro"><AwaawaOfuro /></GameWithSEO>} />
        <Route path="/awaawa-ofuro" element={<GameWithSEO route="/ofuro"><AwaawaOfuro /></GameWithSEO>} />
        <Route path="/kotsu-safety" element={<GameWithSEO route="/kotsu-safety"><KotsuSafety /></GameWithSEO>} />
        <Route path="/ball-pool" element={<GameWithSEO route="/ball-pool"><BallPool /></GameWithSEO>} />
        <Route path="/reji" element={<GameWithSEO route="/reji"><WakuwakuReji /></GameWithSEO>} />
        <Route path="/pitatto-poppo" element={<GameWithSEO route="/pitatto-poppo"><PitattoPoppo /></GameWithSEO>} />
        <Route path="/bowling" element={<GameWithSEO route="/bowling"><Bowling /></GameWithSEO>} />
        <Route path="/kouen-asobo" element={<GameWithSEO route="/kouen-asobo"><KouenAsobo /></GameWithSEO>} />
        <Route path="/freethrow" element={<GameWithSEO route="/freethrow"><FreeThrow /></GameWithSEO>} />
        <Route path="/fuwafuwa-koubou" element={<GameWithSEO route="/fuwafuwa-koubou"><FuwafuwaKoubou /></GameWithSEO>} />
        <Route path="/homerun-kyousou" element={<GameWithSEO route="/homerun-kyousou"><HomerunKyousou /></GameWithSEO>} />
        <Route path="/korokoro-pinball" element={<GameWithSEO route="/korokoro-pinball"><KorokoroPinball /></GameWithSEO>} />
        <Route path="/nakayoshi-zoo" element={<GameWithSEO route="/nakayoshi-zoo"><NakayoshiZoo /></GameWithSEO>} />
        <Route path="/parking-game" element={<GameWithSEO route="/parking-game"><ParkingGame /></GameWithSEO>} />
        <Route path="/rescue-tai" element={<GameWithSEO route="/rescue-tai"><RescueTai /></GameWithSEO>} />
        <Route path="/grandma-town" element={<GameWithSEO route="/grandma-town"><GrandmaTown /></GameWithSEO>} />
        <Route path="/doubutsu-toride" element={<GameWithSEO route="/doubutsu-toride"><DoubutsuToride /></GameWithSEO>} />
        <Route path="/putter-golf" element={<GameWithSEO route="/putter-golf"><PutterGolf /></GameWithSEO>} />
        <Route path="/asa-no-shitaku" element={<GameWithSEO route="/asa-no-shitaku"><AsaNoShitaku /></GameWithSEO>} />
        <Route path="/hamigaki-monster" element={<GameWithSEO route="/hamigaki-monster"><HamigakiMonster /></GameWithSEO>} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms"   element={<TermsPage />} />
        <Route path="/parents" element={<ParentsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
    </>
  )
}
