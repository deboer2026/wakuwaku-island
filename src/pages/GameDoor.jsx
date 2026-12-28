import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import GAME_META from '../seo/gameMeta';
import LASTMOD from '../data/lastmod.json';
import { ALL_GAMES, GAME_BY_ROUTE, ageText, artFor, gameName, landOf } from '../data/games';
import { DOORS } from '../data/doors';
import World from '../components/home/World';
import { sfx, unlockSfx } from '../island/sfx';
import { getFavorites, toggleFavorite } from '../utils/favorites';
import { trackEvent } from '../utils/analytics';
import { launchGame } from '../utils/transition';
import { pageUrl } from '../utils/urls';
import Heart from '../components/home/Heart';
import GameTitle from '../components/home/GameTitle';
import './GameDoor.css';

const T = {
  play:  { ja: 'あそぶ', en: 'Play', zh: '开始玩', ko: '놀기', es: 'Jugar' },
  fav:   { ja: 'おきにいり', en: 'Favorite', zh: '收藏', ko: '즐겨찾기', es: 'Favorito' },
  home:  { ja: 'ほかの ゲーム', en: 'More games', zh: '其他游戏', ko: '다른 게임', es: 'Más juegos' },
};
const readLang = () => { try { return localStorage.getItem('wakuwaku_lang') || 'ja'; } catch { return 'ja'; } };
const jaDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${y}年${m}月${day}日`; };

/* 検索などで直接来た人の最初の画面。ゲーム本体は「あそぶ」を押してから読む */
export default function GameDoor({ route }) {
  const navigate = useNavigate();
  const game = GAME_BY_ROUTE[route], meta = GAME_META[route], door = DOORS[route] || { summary: meta.intro }, land = landOf(game);
  const [lang] = useState(() => (typeof window === 'undefined' ? 'ja' : readLang()));
  const [fav, setFav] = useState(() => typeof window !== 'undefined' && getFavorites().includes(route));
  useEffect(() => { trackEvent('door_view', { game_id: route, game_name: meta.name, game_category: meta.category }, { dedupeKey: `door_view:${route}`, dedupeMs: 5000 }); }, [route, meta]);
  const t = (k) => T[k][lang] || T[k].ja;
  const plain = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
  const start = () => {
    trackEvent('game_select', { game_id: route, game_name: meta.name, game_category: meta.category, source_context: 'door' });
    unlockSfx(); sfx('launch');
    navigate(pageUrl(route), { state: { play: true } });
  };
  const related = ALL_GAMES.filter((g) => g.route !== route && landOf(g).key === land.key).slice(0, 6);
  const facts = [
    ['対象年齢', `${meta.ageMin}〜${meta.ageMax}歳くらい`],
    ['料金', '無料。登録もインストールも不要です。'],
    door.controls && ['操作', door.controls],
    ['遊べる端末', 'スマホ、タブレット、パソコンのブラウザ'],
    door.save && ['保存', `${door.save}保存先は、この端末のブラウザです。`],
    door.calm && ['内容', door.calm],
  ].filter(Boolean);

  return (
    <div className="door" style={{ '--c1': land.c1, '--c2': land.c2 }}>
      <section className="door-hero">
        <World game={game} eager />
        <header className="door-top">
          <a href="/" aria-label="わくわくアイランド" onClick={(e) => { if (plain(e)) { e.preventDefault(); navigate('/'); } }}><img src="/home/ui/logo.webp" width="960" height="175" alt="わくわくアイランド" /></a>
        </header>
        <div className="door-in">
          <GameTitle as="h1" name={gameName(game, lang)} />
          <p className="door-desc">{(game[lang] || game.ja).desc.replace(/\n/g, ' ')}</p>
          <ul className="chips"><li>{ageText(game, lang)}</li><li>{lang === 'ja' ? 'むりょう' : 'Free'}</li></ul>
          <div className="door-acts">
            <button type="button" className="big-go" onClick={start}><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M7.5 4.6c0-1.3 1.4-2 2.5-1.4l11 6.9c1 .7 1 2.1 0 2.8l-11 6.9c-1.1.7-2.5-.1-2.5-1.4z" fill="currentColor" /></svg>{t('play')}</button>
            <button type="button" className="round-btn" aria-pressed={fav} aria-label={t('fav')} onClick={() => { unlockSfx(); sfx('stamp'); setFav(toggleFavorite(route).includes(route)); }}><Heart on={fav} /></button>
          </div>
        </div>
        <a className="door-more" href="#about" aria-label="ゲームの説明へ"><svg viewBox="0 0 24 12" width="30" height="15" aria-hidden="true"><path d="M3 2l9 8 9-8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg></a>
      </section>

      <div className="door-page">
        <nav className="door-crumb" aria-label="パンくず"><a href="/">わくわくアイランド</a><span aria-hidden="true">›</span><span>{meta.name}</span></nav>
        <div className="door-two">
          <section id="about">
            <h2><small>おうちの方へ</small>{meta.name}は、どんなゲーム？</h2>
            <p>{door.summary}</p>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </section>
          <section>
            <h2>あそびかた</h2>
            <ol>{meta.howto.map((s) => <li key={s}><span>{s}</span></li>)}</ol>
          </section>
        </div>
        {meta.faq?.length > 0 && <section>
          <h2>よくある しつもん</h2>
          {meta.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>}
        <section>
          <h2>つぎは これも</h2>
          <ul className="door-games">
            {related.map((g) => <li key={g.route}><a href={pageUrl(g.route)} onClick={(e) => { if (!plain(e)) return; e.preventDefault(); launchGame(navigate, g, e.currentTarget.querySelector('span'), { lang, context: 'door' }); }}><span><img src={artFor(g, true)} width="288" height="288" alt="" loading="lazy" decoding="async" /></span><b>{gameName(g, lang)}</b><small>{ageText(g, lang)}</small></a></li>)}
          </ul>
          <p className="door-all"><a href="/" onClick={(e) => { if (plain(e)) { e.preventDefault(); navigate('/'); } }}>{t('home')}</a></p>
        </section>
        <p className="door-by">作成と運営: わくわくアイランド（RoboBella）／ <a href="/parents/">おうちの方へ</a><br />このゲームの更新日: <time dateTime={LASTMOD[route]}>{jaDate(LASTMOD[route])}</time></p>
      </div>
    </div>
  );
}
