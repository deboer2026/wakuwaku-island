import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ALL_GAMES, GAME_BY_ROUTE, ageText, artFor, gameName } from '../data/games';
import { matchesGame, queryText } from '../utils/gameSearch';
import { trackEvent } from '../utils/analytics';
import { launchGame } from '../utils/transition';
import { pageUrl } from '../utils/urls';
import './NotFoundPage.css';

const T = {
  title:  { ja: ['この ページは', 'みつからなかったよ'], en: ['We could not find', 'this page'], zh: ['没有找到', '这个页面'], ko: ['이 페이지를', '찾지 못했어요'], es: ['No encontramos', 'esta página'] },
  lead:   { ja: 'なまえで さがすか、ゲームを えらんでね。', en: 'Search by name, or pick a game.', zh: '搜索名称，或选择一个游戏。', ko: '이름으로 찾거나 게임을 골라 보세요.', es: 'Busca por nombre o elige un juego.' },
  search: { ja: 'なまえで さがす', en: 'Search by name', zh: '按名称搜索', ko: '이름으로 찾기', es: 'Buscar por nombre' },
  empty:  { ja: 'みつからなかったよ。ことばを みじかく してみてね。', en: 'No match. Try a shorter word.', zh: '没有找到。试试更短的词。', ko: '없어요. 더 짧은 말로 찾아 보세요.', es: 'Sin resultados. Prueba una palabra más corta.' },
  home:   { ja: 'しまへ いく', en: 'Go to the island', zh: '去小岛', ko: '섬으로 가기', es: 'Ir a la isla' },
};
const PICKS = ['/machi', '/animal-soccer', '/katakana-asobi'];
const readLang = () => { try { return localStorage.getItem('wakuwaku_lang') || 'ja'; } catch { return 'ja'; } };

/* 住所をまちがえた人・古い検索結果から来た人の画面。公開先では 404 といっしょに出す */
export default function NotFoundPage() {
  const navigate = useNavigate();
  const [lang] = useState(() => (typeof window === 'undefined' ? 'ja' : readLang()));
  const [word, setWord] = useState({ text: '', composing: false });
  const t = (k) => T[k][lang] || T[k].ja;
  useEffect(() => { trackEvent('not_found_view', {}, { dedupeKey: 'not_found_view', dedupeMs: 5000 }); }, []);
  const query = queryText(word.text, word.composing);
  const list = query ? ALL_GAMES.filter((g) => matchesGame(g, query)).slice(0, 6) : PICKS.map((r) => GAME_BY_ROUTE[r]);

  return (
    <main className="nf">
      <Helmet>
        <title>ページが見つかりません｜わくわくアイランド</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="nf-sheet">
        <img className="nf-logo" src="/home/ui/logo.webp" width="960" height="175" alt="わくわくアイランド" />
        <h1>{t('title').map((line) => <span key={line}>{line}</span>)}</h1>
        <p>{t('lead')}</p>
        <input
          type="search" className="nf-search" enterKeyHint="search" autoComplete="off" spellCheck="false" maxLength={30}
          aria-label={t('search')} placeholder={t('search')} value={word.text}
          onChange={(e) => setWord({ text: e.target.value, composing: Boolean(e.nativeEvent.isComposing) })}
          onCompositionEnd={(e) => setWord({ text: e.currentTarget.value, composing: false })}
        />
        <div aria-live="polite">
          {list.length === 0 ? <p className="nf-empty">{t('empty')}</p> : (
            <ul className="nf-games">
              {list.map((g) => (
                <li key={g.route}>
                  <a href={pageUrl(g.route)} onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    launchGame(navigate, g, e.currentTarget.querySelector('.nf-art'), { lang, context: 'not_found' });
                  }}>
                    <span className="nf-art"><img src={artFor(g, true)} width="288" height="288" alt="" decoding="async" /></span>
                    <b>{gameName(g, lang)}</b>
                    <small>{ageText(g, lang)}</small>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <a className="nf-home" href="/" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); navigate('/'); }}>{t('home')}</a>
      </div>
    </main>
  );
}
