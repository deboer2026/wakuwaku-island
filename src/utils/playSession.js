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
    let played = 0;
    let started = !REWARD_AFTER_START.has(route);
    const onStarted = (event) => { if (event.detail === route) started = true; };
    window.addEventListener(GAME_STARTED_EVENT, onStarted);
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      secs += 1;
      if (MARKS.includes(secs)) {
        trackEvent('play_time', { game_id: route, game_name: meta.name, game_category: meta.category, engagement_seconds: secs }, { dedupeKey: `play_time:${route}:${secs}`, dedupeMs: 5000 });
      }
      if (started) played += 1;
      if (played === 60 && rewardPlay(route)) window.dispatchEvent(new Event(REWARD_EVENT));
      if (secs >= 180 && played >= 60) window.clearInterval(timer);
    }, 1000);
    return () => { window.clearInterval(timer); window.removeEventListener(GAME_STARTED_EVENT, onStarted); };
  }, [route, meta]);
}
