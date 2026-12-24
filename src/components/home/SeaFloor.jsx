import { trackEvent } from '../../utils/analytics';

const T = {
  title: { ja: 'おうちの方へ', en: 'For families', zh: '致家长', ko: '보호자님께', es: 'Para familias' },
  lead: { ja: 'お子さんが ひとりで選んで、安心して遊べる場所を目指しています。', en: 'A place where children can choose for themselves and play safely.', zh: '我们希望孩子能自己选择、安心玩耍。', ko: '아이가 스스로 고르고 안심하고 놀 수 있는 곳을 만들고 있습니다.', es: 'Un lugar donde los niños eligen por sí mismos y juegan tranquilos.' },
  rb: { ja: 'RoboBella公式サイト｜親子で楽しめる動画', en: 'RoboBella official site | Family videos', zh: 'RoboBella 官网｜亲子共赏视频', ko: 'RoboBella 공식 사이트 | 가족 영상', es: 'Sitio oficial de RoboBella | Vídeos en familia' },
  parents: { ja: '保護者の方へ', en: 'For parents', zh: '致家长', ko: '보호자 안내', es: 'Para familias' },
  privacy: { ja: 'プライバシーポリシー', en: 'Privacy Policy', zh: '隐私政策', ko: '개인정보 처리방침', es: 'Privacidad' },
  terms: { ja: '利用規約', en: 'Terms of Use', zh: '使用条款', ko: '이용약관', es: 'Términos' },
};
const PROMISE = [
  ['M17 5a12 12 0 1 0 0 24 12 12 0 0 0 0-24zM11 12l6 7 6-7M17 19v7M12 21h10', { ja: 'ずっと無料', en: 'Always free', zh: '完全免费', ko: '완전 무료', es: 'Siempre gratis' }, { ja: '課金要素はありません', en: 'No in-app payments', zh: '无付费项目', ko: '과금 요소 없음', es: 'Sin compras' }],
  ['M8 5h18v24H8zM13 13h8M13 19h5', { ja: '登録なし', en: 'No sign-up', zh: '无需注册', ko: '가입 없음', es: 'Sin registro' }, { ja: '氏名・連絡先の入力なし', en: 'No name or contact details required', zh: '无需提供姓名或联系方式', ko: '이름·연락처 입력 없음', es: 'No pedimos nombre ni datos de contacto' }],
  ['M10 4h14v26H10zM15 25h4', { ja: 'インストール不要', en: 'No install', zh: '无需安装', ko: '설치 불필요', es: 'Sin instalación' }, { ja: 'ブラウザだけで動きます', en: 'Runs in the browser', zh: '仅需浏览器', ko: '브라우저만으로 OK', es: 'Solo navegador' }],
  ['M17 28C7 21 5 16 7 12c2-4 7-4 10 0 3-4 8-4 10 0 2 4 0 9-10 16z', { ja: 'こわい表現なし', en: 'No scary content', zh: '无恐怖内容', ko: '무서운 표현 없음', es: 'Sin contenido de miedo' }, { ja: 'ゲームオーバーもありません', en: 'No game-overs', zh: '没有游戏结束', ko: '게임 오버도 없음', es: 'Sin fin de partida' }],
];
const p = (o, lang) => o[lang] || o.ja;

export default function SeaFloor({ lang, onGo }) {
  return (
    <section className="floor" aria-labelledby="floor-title">
      <img className="floor-reef" src="/assets/sea/reef.webp" width="240" height="200" alt="" loading="lazy" />
      <img className="floor-chest" src="/assets/sea/chest.webp" width="240" height="200" alt="" loading="lazy" />
      <div className="floor-in">
        <h2 id="floor-title">{p(T.title, lang)}</h2>
        <p className="lead">{p(T.lead, lang)}</p>
        <ul className="promise">
          {PROMISE.map(([d, a, b]) => <li key={d}><svg viewBox="0 0 34 34" aria-hidden="true"><path d={d} fill="none" stroke="#e8574a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg><b>{p(a, lang)}</b><small>{p(b, lang)}</small></li>)}
        </ul>
        <a className="rb" href="https://robobella.wakuwakuislands.com" target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('robobella_portal_click', { source_context: 'footer', source_page: '/' })}>{p(T.rb, lang)}</a>
        <nav className="floor-links" aria-label={p(T.title, lang)}>
          {[['parents', '/parents'], ['privacy', '/privacy'], ['terms', '/terms']].map(([k, to]) => <a key={k} href={to} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onGo(to); }}>{p(T[k], lang)}</a>)}
        </nav>
        <p className="floor-meta">© 2026 Wakuwaku Island &nbsp; v{__APP_VERSION__}</p>
      </div>
    </section>
  );
}
