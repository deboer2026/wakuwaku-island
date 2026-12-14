import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIframeBridge } from '../hooks/useIframeBridge';
import { useGameNav } from '../hooks/useGameNav';
import { use3DGameEntry } from '../hooks/use3DGameEntry';
import GameContent from '../seo/GameContent';
import HomeChip from '../components/HomeChip';

export default function DoubutsuBlock() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  useGameNav(navigate);
  useIframeBridge(iframeRef);
  use3DGameEntry(iframeRef, '/animal-block', navigate);

  return (
    <div className="game-page">
      <div className="game-frame">
        <HomeChip />
        <iframe
          ref={iframeRef}
          src="/games/doubutsu_block_v4.html"
          title="どうぶつブロック 3D"
          allow="autoplay; fullscreen"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock"
        />
      </div>
      <GameContent route="/animal-block" />
    </div>
  );
}
