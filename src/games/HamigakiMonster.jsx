import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIframeBridge } from '../hooks/useIframeBridge';
import { useGameNav } from '../hooks/useGameNav';
import { use3DGameEntry } from '../hooks/use3DGameEntry';
import GameContent from '../seo/GameContent';
import HomeChip from '../components/HomeChip';

export default function HamigakiMonster() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  useGameNav(navigate);
  useIframeBridge(iframeRef);
  use3DGameEntry(iframeRef, '/hamigaki-monster', navigate);

  return (
    <div className="game-page">
      <div className="game-frame">
        {!import.meta.env.SSR && <HomeChip />}
        {import.meta.env.SSR ? (
          <div lang="ja" data-hamigaki-retry style={{ padding: '20px', lineHeight: 1.6, color: '#3d3346' }}>
            <p>ゲームを読み込んでいます。始まらないときは、もう一度ひらいてね。</p>
            <a href="" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', textDecoration: 'underline' }}>ゲームをもう一度ひらく</a>
            <br />
            <a href="/" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', textDecoration: 'underline' }}>ホームへもどる</a>
          </div>
        ) : (
          <iframe ref={iframeRef} src="/games/hamigaki_monster_v1.html" title="はみがき モンスターたいじ（日本語）" allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin" />
        )}
      </div>
      <GameContent route="/hamigaki-monster" />
    </div>
  );
}
