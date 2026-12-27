/* ゲーム画面が見えている時間を数える（全ゲーム共通）
   30秒・60秒・180秒で play_time を1回ずつ送り、60秒でスタンプとコインを用意する */
import { useEffect } from 'react';
import { trackEvent } from './analytics';
import { rewardPlay } from './today';

const MARKS = [30, 60, 180];
export const REWARD_EVENT = 'ww:reward-ready';
export const GAME_STARTED_EVENT = 'ww:game-started';

/* 開始の合図が来てから60秒を数えるゲーム。
   開いただけでスタンプやコインを渡すと、記録が増えないまま「はじめて」のコインが別の日にも付くため */
const REWARD_AFTER_START = new Set(['/doubutsu-toride', '/putter-golf', '/asa-no-shitaku', '/hamigaki-monster']);

export function usePlaySession(route, meta) {
  useEffect(() => {
    if (!meta) return undefined;
    let secs = 0;
    const gated = REWARD_AFTER_START.has(route);
    let started = false;
    let visibleSince = null;
    let elapsed = 0;
    let rewarded = false;
    const updateVisibility = () => {
      const now = performance.now();
      if (visibleSince !== null) elapsed += now - visibleSince;
      visibleSince = started && !document.hidden ? now : null;
    };
    const onStarted = (event) => {
      if (started || event.detail !== route) return;
      started = true;
      updateVisibility();
    };
    if (gated) {
      window.addEventListener(GAME_STARTED_EVENT, onStarted);
      document.addEventListener('visibilitychange', updateVisibility);
    }
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      secs += 1;
      if (MARKS.includes(secs)) {
        trackEvent('play_time', { game_id: route, game_name: meta.name, game_category: meta.category, engagement_seconds: secs }, { dedupeKey: `play_time:${route}:${secs}`, dedupeMs: 5000 });
      }
      if (gated) updateVisibility();
      if (!rewarded && (gated ? elapsed >= 60000 : secs === 60)) {
        rewarded = true;
        if (rewardPlay(route)) window.dispatchEvent(new Event(REWARD_EVENT));
      }
      if (secs >= 180 && rewarded) window.clearInterval(timer);
    }, 1000);
    return () => {
      window.clearInterval(timer);
      if (gated) {
        window.removeEventListener(GAME_STARTED_EVENT, onStarted);
        document.removeEventListener('visibilitychange', updateVisibility);
      }
    };
  }, [route, meta]);
}
