/* おまかせ・スタンプずかん・おうちの人パネル（開いた時にだけ読み込む） */
import { useEffect, useRef, useState } from 'react';
import { ALL_GAMES, LAND_LIST, artFor, gameName, landOf } from '../../data/games';
import { buzz, sfx } from '../../island/sfx';
import './overlays.css';

const T = {
  picking: { ja: 'なにが でるかな？', en: 'What will it be?', zh: '会是什么呢？', ko: '뭐가 나올까?', es: '¿Qué saldrá?' },
  got:     { ja: 'これで あそぼう！', en: "Let's play this!", zh: '就玩这个吧！', ko: '이걸로 놀자!', es: '¡Vamos a jugar!' },
  play:    { ja: 'あそぶ', en: 'Play', zh: '开始玩', ko: '놀기', es: 'Jugar' },
  again:   { ja: 'もういっかい', en: 'Again', zh: '再来一次', ko: '다시', es: 'Otra vez' },
  close:   { ja: 'とじる', en: 'Close', zh: '关闭', ko: '닫기', es: 'Cerrar' },
  book:    { ja: 'スタンプずかん', en: 'Stamp book', zh: '印章图鉴', ko: '스탬프 도감', es: 'Álbum de sellos' },
  done:    { ja: 'ぜんぶ あつまった！ すごい！', en: 'You collected them all!', zh: '全部集齐了！太棒了！', ko: '다 모았다! 대단해!', es: '¡Los tienes todos!' },
  hint:    { ja: 'あそぶと 絵に いろが つくよ', en: 'Play a game to colour its picture', zh: '玩过之后图片就会变成彩色', ko: '게임을 하면 그림에 색이 칠해져요', es: 'Juega y la imagen se llenará de color' },
  family:  { ja: 'おうちの人へ', en: 'For families', zh: '给家长', ko: '보호자님께', es: 'Para familias' },
  music:   { ja: 'おんがくと 音', en: 'Music and sounds', zh: '音乐和音效', ko: '음악과 소리', es: 'Música y sonidos' },
  on:      { ja: 'オン', en: 'On', zh: '开启', ko: '켜짐', es: 'Sí' },
  off:     { ja: 'オフ', en: 'Off', zh: '关闭', ko: '꺼짐', es: 'No' },
  lang:    { ja: 'ことば', en: 'Language', zh: '语言', ko: '언어', es: 'Idioma' },
  parents: { ja: '保護者の方へ', en: 'For parents', zh: '致家长', ko: '보호자 안내', es: 'Para familias' },
  privacy: { ja: 'プライバシーポリシー', en: 'Privacy Policy', zh: '隐私政策', ko: '개인정보 처리방침', es: 'Privacidad' },
  terms:   { ja: '利用規約', en: 'Terms of Use', zh: '使用条款', ko: '이용약관', es: 'Términos' },
};
const tt = (k, lang) => T[k][lang] || T[k].ja;
const LANGS = [['ja', '日本語'], ['en', 'English'], ['zh', '中文'], ['ko', '한국어'], ['es', 'Español']];

function Sheet({ label, onClose, children, className = '' }) {
  const box = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const key = (e) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab') return;
      const f = [...box.current.querySelectorAll('button:not(:disabled), a[href]')];
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box.current)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', key);
    const y = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.documentElement.style.overflow = y; if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className="ov home" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`ov-box ${className}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={box}>{children}</div>
    </div>
  );
}
const X = ({ lang, onClose }) => <button type="button" className="ov-x" onClick={onClose} aria-label={tt('close', lang)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></button>;

/* ── おまかせ: 絵が縦に回って止まる ── */
const CELL = 100; // 1コマの高さ(%)
const reel = () => { const s = [...ALL_GAMES]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s.slice(0, 16); };
export function Roulette({ lang, onClose, onPlay }) {
  const [run, setRun] = useState(() => ({ n: 0, list: reel() }));
  const [stop, setStop] = useState(false);
  const strip = useRef(null), art = useRef(null);
  const win = run.list[run.list.length - 1], land = landOf(win);
  useEffect(() => {
    const quick = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const n = run.list.length - 1, ms = quick ? 10 : 2300;
    const t0 = performance.now();
    let raf = 0, last = -1;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - (1 - p) ** 3.2;
      const over = p > 0.9 ? Math.sin(((p - 0.9) / 0.1) * Math.PI) * 0.05 : 0;
      const at = e * n + over;
      if (strip.current) strip.current.style.transform = `translateY(${-at * CELL}%)`;
      if (Math.round(at) !== last) { last = Math.round(at); if (p < 1) sfx('tick', last); }
      if (p < 1) raf = requestAnimationFrame(step); else { setStop(true); sfx('stamp'); buzz(20); }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  return (
    <Sheet label={tt('picking', lang)} onClose={onClose} className="ov-reel">
      <X lang={lang} onClose={onClose} />
      <h2 aria-live="polite">{stop ? tt('got', lang) : tt('picking', lang)}</h2>
      <div className={`reel${stop ? ' is-stop' : ''}`} ref={art} style={{ '--c1': land.c1, '--c2': land.c2 }}>
        <div className="reel-strip" ref={strip}>{run.list.map((g) => <img key={g.route} src={artFor(g, true)} alt="" width="288" height="288" decoding="async" />)}</div>
      </div>
      <p className="reel-name">{stop ? gameName(win, lang) : '？'}</p>
      <div className="ov-row">
        <button type="button" className="ov-go" disabled={!stop} onClick={() => onPlay(win, art.current)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M7.5 4.6c0-1.3 1.4-2 2.5-1.4l11 6.9c1 .7 1 2.1 0 2.8l-11 6.9c-1.1.7-2.5-.1-2.5-1.4z" fill="currentColor" /></svg>{tt('play', lang)}</button>
        <button type="button" className="ov-sub" disabled={!stop} onClick={() => { setStop(false); setRun((r) => ({ n: r.n + 1, list: reel() })); }}>{tt('again', lang)}</button>
      </div>
    </Sheet>
  );
}

/* ── スタンプずかん: 遊んだゲームの絵に色がつく ── */
export function StampBook({ lang, playHist, onClose, onPlay }) {
  const got = ALL_GAMES.filter((g) => playHist[g.route]).length;
  return (
    <Sheet label={tt('book', lang)} onClose={onClose} className="ov-book">
      <X lang={lang} onClose={onClose} />
      <h2><img src="/assets/ui/book.webp" width="52" height="52" alt="" />{tt('book', lang)}</h2>
      <div className="book-bar" role="img" aria-label={`${got} / ${ALL_GAMES.length}`}><i style={{ width: `${(got / ALL_GAMES.length) * 100}%` }} /><b>{got} / {ALL_GAMES.length}</b></div>
      <p className="book-hint">{got === ALL_GAMES.length ? tt('done', lang) : tt('hint', lang)}</p>
      {LAND_LIST.map((l) => {
        const list = ALL_GAMES.filter(l.match);
        return (
          <section key={l.key} style={{ '--c1': l.c1, '--c2': l.c2 }}>
            <h3><img src={`/assets/ui/${l.key}.webp`} width="30" height="30" alt="" />{l.label[lang] || l.label.ja}<small>{list.filter((g) => playHist[g.route]).length} / {list.length}</small></h3>
            <div className="book-grid">
              {list.map((g) => (
                <button key={g.route} type="button" className={playHist[g.route] ? 'is-got' : ''} aria-label={gameName(g, lang)} onClick={(e) => onPlay(g, e.currentTarget)}>
                  <img src={artFor(g, true)} width="288" height="288" alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </Sheet>
  );
}

export function FamilyPanel({ lang, muted, onMute, onLang, onClose, onGo }) {
  return (
    <Sheet label={tt('family', lang)} onClose={onClose} className="ov-family">
      <X lang={lang} onClose={onClose} />
      <h2><img src="/assets/ui/family.webp" width="52" height="52" alt="" />{tt('family', lang)}</h2>
      <div className="fam-row"><span>{tt('music', lang)}</span><button type="button" className="fam-sw" aria-pressed={!muted} onClick={onMute}><i />{muted ? tt('off', lang) : tt('on', lang)}</button></div>
      <div className="fam-lang" role="group" aria-label={tt('lang', lang)}><span>{tt('lang', lang)}</span><div>{LANGS.map(([k, n]) => <button key={k} type="button" lang={k} aria-pressed={lang === k} onClick={() => onLang(k)}>{n}</button>)}</div></div>
      <div className="fam-links">
        {[['parents', '/parents'], ['privacy', '/privacy'], ['terms', '/terms']].map(([k, p]) => <button key={k} type="button" onClick={() => onGo(p)}>{tt(k, lang)}<svg viewBox="0 0 12 24" width="8" height="16" aria-hidden="true"><path d="M2 3l8 9-8 9" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>)}
      </div>
    </Sheet>
  );
}
