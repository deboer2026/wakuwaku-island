import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIframeBridge } from '../hooks/useIframeBridge';
import { useGameNav } from '../hooks/useGameNav';
import { use3DGameEntry } from '../hooks/use3DGameEntry';
import GameContent from '../seo/GameContent';
import HomeChip from '../components/HomeChip';

export default function AsaNoShitaku() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  useGameNav(navigate);
  useIframeBridge(iframeRef);
  use3DGameEntry(iframeRef, '/asa-no-shitaku', navigate);

  return (
    <div className="game-page">
      <div className="game-frame">
        <HomeChip />
        <iframe ref={iframeRef} src="/games/asa_no_shitaku_v1.html" title="あさの したく タイムアタック" allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin" />
      </div>
      <GameContent route="/asa-no-shitaku" />
    </div>
  );
}
