import { useEffect } from 'react';
import { recordRecentGame } from '../utils/recentGames';
import { recordGamePlay } from '../utils/playHistory';
import { GAME_STARTED_EVENT } from '../utils/playSession';

// Only the specific same-origin game iframe may add a play or request the 2D alternative.
export function use3DGameEntry(iframeRef, route, navigate) {
  useEffect(() => {
    let counted = false;
    const onMessage = (event) => {
      const gameWindow = iframeRef.current?.contentWindow;
      if (!gameWindow || event.source !== gameWindow || event.origin !== window.location.origin) return;
      if (event.data?.type === 'ww:3d-started' && !counted) {
        counted = true;
        window.dispatchEvent(new CustomEvent(GAME_STARTED_EVENT, { detail: route }));
        recordRecentGame(route);
        recordGamePlay(route);
      } else if (event.data?.type === 'ww:3d-alternative') {
        navigate('/nurie/');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [iframeRef, route, navigate]);
}
