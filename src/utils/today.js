/* 「きょうの 3つ」とスタンプ・コイン
   ・1分あそぶとコイン5、はじめてのゲームなら +10（1日3本まで）
   ・日付が変わると3本が入れ替わる。休んでも何も失わない */
import { addCoins } from './coins';
import { getPlayHistory } from './playHistory';
import { ALL_GAMES, GAME_BY_ROUTE, landOf } from '../data/games';

const KEY = 'ww_today_v1';
const DAILY = 3;
const CLASSICS = ['/animal-soccer', '/machi', '/katakana-asobi', '/kart', '/shabondama', '/ball-pool', '/freethrow', '/nijiiro-oukoku', '/ofuro', '/kudamono-catch', '/pokopoko-island', '/doubutsu-puzzle'];
let memory = null; // 保存できないブラウザ用

const pad = (n) => String(n).padStart(2, '0');
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function rng(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v === 'object') return v;
  } catch { /* 保存が使えなくても遊べる */ }
  return memory;
}
function write(v) {
  memory = v;
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 上と同じ */ }
}

/* 定番・まだのもの・前にあそんだものの仲間から1本ずつ */
export function choosePicks(day, hist) {
  const r = rng(day);
  const any = (list, used) => { const l = list.filter((x) => GAME_BY_ROUTE[x] && !used.includes(x)); return l.length ? l[Math.floor(r() * l.length)] : null; };
  const all = ALL_GAMES.map((g) => g.route);
  const played = all.filter((x) => hist[x]);
  const a = any(CLASSICS, []) || all[0];
  const b = any(all.filter((x) => !hist[x]), [a]) || any(all, [a]);
  const like = played.length ? landOf(GAME_BY_ROUTE[played[Math.floor(r() * played.length)]]) : null;
  const c = any(like ? ALL_GAMES.filter(like.match).map((g) => g.route) : all, [a, b]) || any(all, [a, b]);
  return [a, b, c];
}

export function getToday() {
  const day = todayKey();
  const v = read();
  if (v && v.d === day && Array.isArray(v.picks) && v.picks.length === 3 && v.picks.every((x) => GAME_BY_ROUTE[x])) return v;
  const next = { d: day, picks: choosePicks(day, getPlayHistory()), done: {}, paid: {}, pend: v?.pend || null };
  write(next);
  return next;
}

/* 1分あそんだ時に1回だけ呼ぶ。もらえるものが増えたら true */
export function rewardPlay(route) {
  const v = getToday();
  if (v.paid[route]) return false;
  const pick = v.picks.includes(route);
  const pay = Object.values(v.paid).filter(Boolean).length < DAILY;
  if (!pick && !pay) return false;
  const first = (getPlayHistory()[route] || 0) <= 1;
  const coins = pay ? 5 + (first ? 10 : 0) : 0;
  v.paid = { ...v.paid, [route]: coins };
  if (pick) v.done = { ...v.done, [route]: 1 };
  const p = v.pend || { coins: 0, stamps: [] };
  v.pend = { coins: p.coins + coins, stamps: pick ? [...p.stamps, route] : p.stamps, route };
  write(v);
  return true;
}

/* 島に帰った時に受け取る */
export function claimPending() {
  const v = getToday();
  if (!v.pend) return null;
  const got = { ...v.pend, total: null, complete: v.picks.every((r) => v.done[r]) && v.pend.stamps.length > 0 };
  v.pend = null;
  write(v);
  try { if (got.coins) got.total = addCoins(got.coins); } catch { /* 保存できない時は演出だけ */ }
  return got;
}
