import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIframeBridge } from '../hooks/useIframeBridge';
import { useGameNav } from '../hooks/useGameNav';
import { use3DGameEntry } from '../hooks/use3DGameEntry';
import GameContent from '../seo/GameContent';
import HomeChip from '../components/HomeChip';

export default function DoubutsuToride() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  useGameNav(navigate);
  useIframeBridge(iframeRef);
  use3DGameEntry(iframeRef, '/doubutsu-toride', navigate);

  return (
    <div className="game-page">
      <div className="game-frame">
        <HomeChip />
        <iframe ref={iframeRef} src="/games/doubutsu_toride_3d_v4c.html" title="どうぶつのとりで 3D" allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin" />
      </div>
      <GameContent route="/doubutsu-toride" />
    </div>
  );
}
