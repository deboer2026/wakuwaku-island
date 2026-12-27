/* 1分あそんだ時のスタンプとコイン: node scripts/play_reward_start.test.mjs
   開始の合図を待つ4本と、ほかの57本を、記録0・1・2回 × 別の2日で確かめる */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const load = (source) => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
let now = new Date('2027-01-05T10:00:00+09:00').getTime();
const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
let tick = null;
const bus = new EventTarget();
const page = { visible: true };
let elapsed = 0;
globalThis.performance = { now: () => elapsed };
globalThis.document = new EventTarget();
Object.defineProperty(document, 'hidden', { get: () => !page.visible });
function visible(value) {
  if (value === page.visible) return;
  page.visible = value;
  document.dispatchEvent(new Event('visibilitychange'));
}
globalThis.window = Object.assign(bus, { setInterval: (f) => { tick = f; return 1; }, clearInterval: () => { tick = null; } });

const routes = [...new Set([...read('src/data/games.js').matchAll(/route:\s*'(\/[^']+)'/g)].map((m) => m[1]))];
assert.equal(routes.length, 61);
const T = globalThis.__T = { marks: [], ALL_GAMES: routes.map((route) => ({ route })), landOf: () => ({ match: () => true }) };
Object.assign(T, await load(read('src/utils/playHistory.js')));
Object.assign(T, await load(read('src/utils/today.js').replace(/^import .*$/gm, '')
  .replace('const KEY =', 'const { ALL_GAMES, landOf, getPlayHistory } = globalThis.__T; const GAME_BY_ROUTE = Object.fromEntries(ALL_GAMES.map((g) => [g.route, g])); const addCoins = (n) => n;\nconst KEY =')));
const session = await load(read('src/utils/playSession.js').replace(/^import .*$/gm, '')
  .replace('const MARKS =', 'const useEffect = (f) => { globalThis.__T.leave = f(); }; const trackEvent = (n, p) => globalThis.__T.marks.push(p.engagement_seconds); const { rewardPlay } = globalThis.__T;\nconst MARKS ='));

const WAITING = ['/doubutsu-toride', '/putter-golf', '/asa-no-shitaku', '/hamigaki-monster'];
const START_ONLY = ['/doubutsu-puzzle', '/animal-block'];
const HISTORY = 'wakuwaku_play_history_v1';
const others = Object.fromEntries(routes.map((r) => [r, 3]));
/* 1回の訪問。startAt は「はじめる」を押す秒（null は押さない）。もらったコインを返す */
function visit(route, { startAt = null, seconds = 200, hide = [] } = {}) {
  const record = () => { T.recordGamePlay(route); window.dispatchEvent(Object.assign(new Event(session.GAME_STARTED_EVENT || 'none'), { detail: route })); };
  T.marks = [];
  session.usePlaySession(route, { name: route, category: 'x' });
  if (!WAITING.includes(route) && !START_ONLY.includes(route)) T.recordGamePlay(route); // 開いた時に記録
  for (let s = 0; s < seconds; s += 1) { if (s === startAt) record(); visible(!hide.includes(s)); elapsed += 1000; tick?.(); }
  visible(true);
  T.leave?.();
  const today = JSON.parse(store.get('ww_today_v1') || '{}');
  return today.d === T.todayKey() ? today.paid[route] ?? 0 : 0;
}
const nextDay = () => { now += 864e5; };
const begin = (route, count) => { store.clear(); const h = { ...others }; if (count) h[route] = count; else delete h[route]; store.set(HISTORY, JSON.stringify(h)); nextDay(); };
const twoDays = (route, count, option) => { begin(route, count); const a = visit(route, option); nextDay(); return [a, visit(route, option)]; };

for (const route of WAITING) {
  for (const count of [0, 1, 2]) {
    assert.deepEqual(twoDays(route, count), [0, 0], `${route} 記録${count}: 始めなければ付かない`);
    assert.deepEqual(T.marks, [30, 60, 180], '時間の計測は変わらない');
    assert.equal(T.getPlayHistory()[route] ?? 0, count, '始めなければ記録も増えない');
  }
  assert.deepEqual(twoDays(route, 0, { startAt: 2 }), [15, 5], `${route} 記録0: はじめての加算は1回だけ`);
  assert.deepEqual(twoDays(route, 1, { startAt: 2 }), [5, 5], `${route} 記録1`);
  assert.deepEqual(twoDays(route, 2, { startAt: 2 }), [5, 5], `${route} 記録2`);
  begin(route, 0);
  assert.equal(visit(route), 0, '1日目は開いただけ');
  nextDay();
  assert.equal(visit(route, { startAt: 2 }), 15, '2日目にはじめて遊ぶ');
  nextDay();
  assert.equal(visit(route), 0, '3日目は開いただけ');
  begin(route, 0);
  assert.equal(visit(route, { startAt: 50, seconds: 109 }), 0, '始めてから59秒');
  begin(route, 0);
  assert.equal(visit(route, { startAt: 50, seconds: 110 }), 15, '始めてから60秒');
  begin(route, 0);
  assert.equal(visit(route, { startAt: 250, seconds: 310 }), 15, '3分より後に始めても付く');
  begin(route, 0);
  assert.equal(visit(route, { startAt: 0, seconds: 69, hide: [...Array(10).keys()] }), 0, '見えていない時間は数えない');
  begin(route, 0);
  visit(route, { startAt: 2 });
  assert.equal(JSON.parse(store.get(HISTORY))[route], 1);
  assert.deepEqual([...store.keys()].sort(), ['wakuwaku_play_history_v1', 'ww_today_v1'], '保存のキーは増えない');
  assert.deepEqual(Object.keys(JSON.parse(store.get('ww_today_v1'))).sort(), ['d', 'done', 'paid', 'pend', 'picks'], '保存の形は変わらない');
}
/* ほかの57本は今までどおり、画面が見えて60秒で付く */
for (const route of routes.filter((r) => !WAITING.includes(r))) {
  const waits = START_ONLY.includes(route);
  assert.deepEqual([0, 1, 2].map((n) => twoDays(route, n)), waits ? [[15, 15], [15, 15], [5, 5]] : [[15, 5], [5, 5], [5, 5]], route);
  begin(route, 0);
  assert.equal(visit(route, { seconds: 59 }), 0);
  assert.deepEqual(T.marks, [30]);
}
console.log('play_reward_start.test.mjs: ok');
