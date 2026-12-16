import { KisekaeCharacters } from './Kisekae';
import './IslandHero.css';

const COPY = {
  ja: { coin:'コインでこうかん', dress:'きせかえ', family:'おうちの人', music:'トップのおんがく', gift:"きょうの プレゼント", giftShort:"ギフト", on:'オン', off:'オフ', resume:'つづきから', start:'ゲームを えらぶ', all:'ぜんぶの ゲーム', picks:'おすすめの あそび', quick:'さくっと バスケ', friends:'どうぶつと なかよし' },
  en: { coin:'Coin exchange', dress:'Dress up', family:'For families', music:'Home music', gift:"Today's Gift", giftShort:"Gift", on:'On', off:'Off', resume:'Continue playing', start:'Choose a game', all:'All games', picks:'Featured games', quick:'Quick hoops', friends:'Befriend animals' },
  zh: { coin:'金币兑换', dress:'换装', family:'给家长', music:'首页音乐', gift:"今天的礼物", giftShort:"礼物", on:'开', off:'关', resume:'继续游戏', start:'选择游戏', all:'所有游戏', picks:'推荐游戏', quick:'轻松投篮', friends:'和动物交朋友' },
  ko: { coin:'코인 교환', dress:'옷 갈아입기', family:'보호자', music:'홈 음악', gift:"오늘의 선물", giftShort:"선물", on:'켜짐', off:'꺼짐', resume:'이어하기', start:'게임 고르기', all:'모든 게임', picks:'추천 게임', quick:'가볍게 농구', friends:'동물과 친구 되기' },
  es: { coin:'Canjear monedas', dress:'Vestir', family:'Para familias', music:'Música de inicio', gift:"Regalo de hoy", giftShort:"Regalo", on:'Sí', off:'No', resume:'Continuar jugando', start:'Elige un juego', all:'Todos los juegos', picks:'Juegos recomendados', quick:'Canastas rápidas', friends:'Amigos animales' },
};

const PICKS = [
  { route:'/freethrow', label:'quick', position:'basket' },
  { route:'/nijiiro-oukoku', label:'friends', position:'friends' },
];

function IslandLogo() {
  return (
    <h1 className="sunset-logo">
      <span className="sunset-visually-hidden">わくわくアイランド</span>
      <svg viewBox="0 0 850 142" aria-hidden="true">
        <defs>
          <linearGradient id="sunset-word-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff4bb" /><stop offset=".44" stopColor="#ffdf65" /><stop offset="1" stopColor="#f89b1f" />
          </linearGradient>
          <linearGradient id="sunset-word-blue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" /><stop offset=".42" stopColor="#ceefff" /><stop offset="1" stopColor="#69c8fa" />
          </linearGradient>
          <g id="sunset-word-a" transform="rotate(-4 234 79)">
            <text x="68" y="102" textLength="328" lengthAdjust="spacingAndGlyphs">わくわく</text>
          </g>
          <g id="sunset-word-b" transform="rotate(3 595 79)">
            <text x="402" y="102" textLength="382" lengthAdjust="spacingAndGlyphs">アイランド</text>
          </g>
        </defs>
        <g fill="none" stroke="#ffe479" strokeWidth="8" strokeLinecap="round">
          <path d="M22 38l16 10M10 61l24 2M15 86l23-7M828 38l-16 10m28 13-24 2m19 23-23-7" />
        </g>
        <g strokeLinejoin="round" paintOrder="stroke" stroke="#fff" strokeWidth="33">
          <use href="#sunset-word-a" /><use href="#sunset-word-b" />
        </g>
        <g strokeLinejoin="round" paintOrder="stroke" stroke="#0a2854" strokeWidth="22">
          <use href="#sunset-word-a" /><use href="#sunset-word-b" />
        </g>
        <use href="#sunset-word-a" fill="url(#sunset-word-gold)" />
        <use href="#sunset-word-b" fill="url(#sunset-word-blue)" />
      </svg>
    </h1>
  );
}

function Icon({ name, off }) {
  const items = {
    coin: <>
      <circle cx="12" cy="12" r="11" fill="#d7890d" />
      <circle cx="12" cy="11.3" r="9.6" fill="#ffd352" />
      <circle cx="12" cy="11.3" r="7.15" fill="#ffe685" stroke="#f2a719" strokeWidth="1.1" />
      <path d="m12 6.4 1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4L7.1 10l3.4-.5z" fill="#e6a014" />
    </>,
    gift: <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
      <path d="M4 10h16v11H4zm-1 0V7h18v3M12 7v14m0-14c-5.8 0-7-1.3-6-3.3 1.1-2.2 5 .1 6 3.3Zm0 0c5.8 0 7-1.3 6-3.3C16.9 1.5 13 3.8 12 7Z" />
    </g>,
    dress: <path fill="currentColor" d="m8 3 4 3 4-3 6 4-3 5-2.4-1.4V21H7.4V10.6L5 12 2 7z" />,
    family: <path fill="currentColor" d="M9 3a4.4 4.4 0 1 0 0 8.8A4.4 4.4 0 0 0 9 3Zm8.1 2.7a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8ZM9 13.2c-4.7 0-8 2.6-8 6V21h16v-1.8c0-3.4-3.3-6-8-6Zm8.1.6c-.8 0-1.4.1-2.1.3 2.3 1.1 3.7 3 3.7 5.1V21H23v-1.7c0-2.7-2.3-5.5-5.9-5.5Z" />,
    music: <>
      <path d="M9 17V6l10-2v11M9 9l10-2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <ellipse cx="6.5" cy="18" rx="3.5" ry="2.5" fill="currentColor" />
      <ellipse cx="16.6" cy="16" rx="3.4" ry="2.5" fill="currentColor" />
      {off && <><path d="m4 4 16 16" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><path d="m4 4 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>}
    </>,
    next: <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    play: <path d="M7 4v16l13-8z" fill="currentColor" />,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{items[name]}</svg>;
}

function Thumb({ game, thumbFor, className }) {
  const src = thumbFor(game);
  return (
    <span className={className} aria-hidden="true">
      <span className="sunset-thumb-fallback"><Icon name="play" /></span>
      {src && <img src={src} width="800" height="600" alt="" decoding="async" onError={(e) => { e.currentTarget.hidden = true; }} />}
    </span>
  );
}

export default function IslandHero({
  lang, coins, games, thumbFor, resumeGame, onPlay, onCoinChipClick, onDressUpClick,
  onFamilyClick, onResumeClick, onCtaClick, kisekaeState, onOpenKisekaeChara,
  coinButtonRef, giftAvailable, onGiftClick,
  bgmMuted, onBgmToggle,
}) {
  const t = COPY[lang] || COPY.ja;
  const gameTitle = (game) => (game[lang] || game.ja).name;
  const featured = PICKS.flatMap(item => {
    const game = games.find(candidate => candidate.route === item.route);
    return game && game.route !== resumeGame?.route ? [{ ...item, game }] : [];
  });

  return (
    <section className="sunset-hero" id="hero" aria-label="わくわくアイランド">
      <div className="sunset-stage">
        <picture className="sunset-art" aria-hidden="true">
          <source media="(min-width: 680px)" srcSet="/assets/sunset-dock-clean-1200.webp" />
          <img
            src="/assets/sunset-dock-clean-780.webp"
            alt="" width="780" height="780" fetchPriority="high"
          />
        </picture>
        <div className="sunset-tools">
          <div className="sunset-tools-start">
            <button ref={coinButtonRef} type="button" className="sunset-tool sunset-coins" onClick={onCoinChipClick} aria-label={`${t.coin}：${coins}`}>
              <Icon name="coin" /><b>{coins}</b>
            </button>
            {giftAvailable && (
              <button type="button" className="sunset-tool sunset-gift" aria-label={t.gift} aria-haspopup="dialog" onClick={onGiftClick}>
                <Icon name="gift" /><span aria-hidden="true">{t.giftShort}</span>
              </button>
            )}
          </div>
          <div className="sunset-tools-end">
            <button type="button" className="sunset-tool sunset-dress" onClick={onDressUpClick} aria-label={t.dress}>
              <Icon name="dress" />
            </button>
            <button type="button" className="sunset-tool" onClick={onFamilyClick} aria-label={t.family}>
              <Icon name="family" />
            </button>
            <button type="button" className="sunset-tool sunset-music" aria-label={t.music} aria-pressed={!bgmMuted} onClick={onBgmToggle}>
              <Icon name="music" off={bgmMuted} /><span aria-hidden="true">{bgmMuted ? t.off : t.on}</span>
            </button>
          </div>
        </div>
        <IslandLogo />
        <div className="sunset-avatars">
          <KisekaeCharacters kisekaeState={kisekaeState} onOpen={onOpenKisekaeChara} lang={lang} />
        </div>
      </div>

      <div className="sunset-landing">
        {resumeGame ? (
          <button type="button" className="sunset-lead hero-resume" data-resume-route={resumeGame.route} onClick={onResumeClick}>
            <Thumb game={resumeGame} thumbFor={thumbFor} className="sunset-lead-media" />
            <span className="sunset-lead-copy"><strong>{t.resume}</strong><small>{gameTitle(resumeGame)}</small></span>
            <span className="sunset-lead-arrow"><Icon name="next" /></span>
          </button>
        ) : (
          <button type="button" className="sunset-lead" aria-controls="games" onClick={onCtaClick}>
            <span className="sunset-lead-media sunset-play"><Icon name="play" /></span>
            <span className="sunset-lead-copy"><strong>{t.start}</strong></span>
            <span className="sunset-lead-arrow"><Icon name="next" /></span>
          </button>
        )}
        {featured.length > 0 && (
          <section className="sunset-featured" aria-labelledby="sunset-pick-title">
            <h2 id="sunset-pick-title">{t.picks}</h2>
            <div className="sunset-picks">
              {featured.map(({ game, label, position }) => (
                <a
                  href={game.route}
                  key={game.route}
                  className={`sunset-card sunset-card--${position}`}
                  aria-label={`${t[label]}：${gameTitle(game)}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onPlay(game, e);
                  }}
                >
                  <Thumb game={game} thumbFor={thumbFor} className="sunset-card-media" />
                  <span className="sunset-card-label">{t[label]}</span>
                </a>
              ))}
            </div>
          </section>
        )}
        <button type="button" className="sunset-catalog" aria-controls="games" onClick={onCtaClick}>{t.all}<Icon name="next" /></button>
      </div>
    </section>
  );
}
