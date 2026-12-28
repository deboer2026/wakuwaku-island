import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIframeBridge } from '../hooks/useIframeBridge';
import { useGameNav } from '../hooks/useGameNav';
import { use3DGameEntry } from '../hooks/use3DGameEntry';
import { getLang } from '../utils/i18n';
import GameContent from '../seo/GameContent';
import HomeChip from '../components/HomeChip';

export default function PutterGolf() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  const [english] = useState(() => {
    try { return getLang() === 'en'; } catch { return false; }
  });
  useGameNav(navigate);
  useIframeBridge(iframeRef);
  use3DGameEntry(iframeRef, '/putter-golf', navigate);

  return (
    <div className="game-page">
      <div className="game-frame">
        <HomeChip />
        {!english ? (
          <iframe ref={iframeRef} src="/games/putter_golf_v1.html" title="わくわく パターゴルフ" allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin" />
        ) : (
          <iframe ref={iframeRef} src="/games/putter_golf_v1.html?lang=en" title="WakuWaku Putter Golf" allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin" />
        )}
      </div>
      <GameContent route="/putter-golf" />
    </div>
  );
}
