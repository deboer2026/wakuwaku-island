import { useState } from 'react';
import { AGE_FILTERS, LAND_LIST, ageText, artFor, gameName, isNewGame, landOf } from '../../data/games';
import { sfx } from '../../island/sfx';
import { matchesGame, queryText } from '../../utils/gameSearch';
import { pageUrl } from '../../utils/urls';

const T = {
  heading:  { ja: 'ぜんぶの ゲーム', en: 'All games', zh: '所有游戏', ko: '모든 게임', es: 'Todos los juegos' },
  count:    { ja: 'この ゲームが あそべるよ', en: ' games ready to play', zh: '款游戏可以玩', ko: '개의 게임을 즐길 수 있어요', es: ' juegos disponibles' },
  empty:    { ja: 'この えらびかたでは まだ ないよ', en: 'No games match yet', zh: '这个条件下还没有游戏', ko: '이 조건에는 아직 게임이 없어요', es: 'Aún no hay juegos con esta selección' },
  roulette: { ja: 'おまかせ', en: 'Surprise me', zh: '随便选一个', ko: '아무거나', es: 'Sorpréndeme' },
  zukan:    { ja: 'スタンプ', en: 'Stamps', zh: '印章', ko: '스탬프', es: 'Sellos' },
  playBy:   { ja: 'あそびかたで えらぶ', en: 'Choose by play style', zh: '按玩法选择', ko: '놀이 방법으로 고르기', es: 'Elige por tipo de juego' },
  filterBy: { ja: '年齢・新着・あそんだゲーム', en: 'Age, new games & play history', zh: '年龄、新游戏与游玩记录', ko: '연령, 새 게임, 플레이 기록', es: 'Edad, novedades e historial' },
  search:   { ja: 'なまえで さがす', en: 'Search by name', zh: '按名称搜索', ko: '이름으로 찾기', es: 'Buscar por nombre' },
  all:      { ja: 'ぜんぶ', en: 'All', zh: '全部', ko: '전체', es: 'Todos' },
  isNew:    { ja: 'あたらしい', en: 'New', zh: '新作', ko: '새로운', es: 'Nuevo' },
  played:   { ja: 'あそんだ', en: 'Played', zh: '玩过', ko: '플레이함', es: 'Jugado' },
};
const tt = (lang, k) => T[k][lang] || T[k].ja;
/* 泳ぐ仲間: [絵, 上からの位置, 1周の秒, 遅れ, 大きさ] */
const SWIM = [['fish1', '1.5%', 34, -6, 1], ['turtle', '34%', 58, -30, 1.1], ['fish2', '62%', 40, -12, 0.9], ['fish1', '97%', 30, -9, 0.9], ['fish2', '95%', 44, -25, 1.1]];
const BUBBLES = [[6, 18, 13], [17, 10, 19], [31, 26, 16], [46, 12, 22], [58, 20, 14], [72, 9, 18], [83, 24, 20], [94, 14, 15]];

export default function Library({ lang, games, playHist, ready, initial, onSelection, onPlay, onRoulette, onZukan }) {
  const [cat, setCat] = useState(initial?.catKey ?? 'all');
  const [sub, setSub] = useState(initial?.subKey ?? 'all');
  /* 日本語入力の変換中も、かなになった所までで絞りこむ */
  const [word, setWord] = useState({ text: initial?.text ?? '', composing: false });
  const query = queryText(word.text, word.composing);
  const subs = [
    { key: 'all', label: T.all, match: () => true },
    { key: 'new', label: T.isNew, match: (g) => isNewGame(g) },
    { key: 'played', label: T.played, match: (g) => !!playHist[g.route] },
    ...AGE_FILTERS,
  ];
  const cats = [{ key: 'all', label: T.all, match: () => true }, ...LAND_LIST];
  const inCat = cats.find((x) => x.key === cat) || cats[0], inSub = subs.find((x) => x.key === sub) || subs[0];
  const list = games.filter((g) => inCat.match(g) && inSub.match(g) && matchesGame(g, query));
  const pick = (c, s) => { setCat(c); setSub(s); onSelection?.(c, s); sfx('tick', 3); };

  return (
    <section className="deep" id="games" tabIndex={-1} aria-labelledby="lib-title">
      <div className="rays" aria-hidden="true" />
      {BUBBLES.map(([x, s, t], i) => <i key={x} className="bub" aria-hidden="true" style={{ left: `${x}%`, width: s, height: s, animationDuration: `${t}s`, animationDelay: `${-i * 3.1}s` }} />)}
      {SWIM.map(([n, y, t, d, k]) => <img key={n + y} className="swim" src={`/home/sea/${n}.webp`} width="170" height="120" alt="" loading="lazy" style={{ top: y, width: Math.round(96 * k), animationDuration: `${t}s`, animationDelay: `${d}s` }} />)}
      <div className="deep-in">
        <h2 id="lib-title">{tt(lang, 'heading')}<small aria-live="polite">{list.length}{tt(lang, 'count')}</small></h2>
        <div className="lib-row" role="group" aria-label={tt(lang, 'playBy')}>
          {cats.map((c) => (
            <button key={c.key} type="button" className="lib-cat" style={{ '--c1': c.c1, '--c2': c.c2 }} aria-pressed={cat === c.key} onClick={() => pick(c.key, sub)}>
              <img src={`/home/ui/${c.key === 'all' ? 'today' : c.key}.webp`} width="42" height="42" alt="" loading="lazy" /><span>{c.label[lang] || c.label.ja}</span>
            </button>
          ))}
        </div>
        <div className="lib-row" role="group" aria-label={tt(lang, 'filterBy')}>
          {subs.map((s) => <button key={s.key} type="button" className="lib-chip" aria-pressed={sub === s.key} onClick={() => pick(cat, s.key)}>{s.label[lang] || s.label.ja}</button>)}
        </div>
        <input
          type="search" className="lib-search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck="false" maxLength={30}
          aria-label={tt(lang, 'search')} placeholder={tt(lang, 'search')} value={word.text}
          onChange={(e) => setWord({ text: e.target.value, composing: Boolean(e.nativeEvent.isComposing) })}
          onCompositionEnd={(e) => setWord({ text: e.currentTarget.value, composing: false })}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) e.currentTarget.blur(); }}
        />
        <div className="lib-fun">
          <button type="button" onClick={onRoulette}><img src="/home/ui/dice.webp" width="46" height="46" alt="" loading="lazy" />{tt(lang, 'roulette')}</button>
          <button type="button" onClick={onZukan}><img src="/home/ui/book.webp" width="46" height="46" alt="" loading="lazy" />{tt(lang, 'zukan')}</button>
        </div>
        {list.length === 0 ? <p className="lib-empty">{tt(lang, 'empty')}</p> : (
          <div className="lib-grid">
            {list.map((g) => { const land = landOf(g); return (
              <a key={g.route} href={pageUrl(g.route)} className="card" style={{ '--c1': land.c1, '--c2': land.c2 }} onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onPlay(g, e.currentTarget.querySelector('.tile-art'), { catKey: cat, subKey: sub, text: word.text, y: window.scrollY, cardTop: e.currentTarget.getBoundingClientRect().top });
              }}>
                <span className="tile-art">
                  <img src={artFor(g, true)} width="288" height="288" alt="" loading="lazy" decoding="async" />
                  <i className="tile-gloss" />
                  {ready && isNewGame(g) && !playHist[g.route] && <em className="tile-badge">NEW</em>}
                  {playHist[g.route] ? <u className="tile-played"><svg viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor"><ellipse cx="24" cy="32" rx="11.5" ry="9.5" /><ellipse cx="9.5" cy="21.5" rx="4.8" ry="6" /><ellipse cx="18.5" cy="12.5" rx="4.9" ry="6.4" /><ellipse cx="29.5" cy="12.5" rx="4.9" ry="6.4" /><ellipse cx="38.5" cy="21.5" rx="4.8" ry="6" /></g></svg></u> : null}
                </span>
                <b>{gameName(g, lang)}</b>
                <small>{ageText(g, lang)}</small>
              </a>); })}
          </div>
        )}
      </div>
    </section>
  );
}
