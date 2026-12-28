import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const app = read('App.jsx');
assert.match(app, /usePlaySession\(route, door \? null : meta\)/);
assert.match(app, /if \(door\) return;[^}]*GAME_ROUTES[\s\S]*?trackGameView/);
for (const route of ['/doubutsu-toride','/putter-golf','/asa-no-shitaku','/hamigaki-monster']) {
  const window = new EventTarget(), document = new EventTarget(), source = {};
  const origin = 'https://test.invalid';
  let now = 0, tick, plays = 0, recent = 0, rewards = 0;
  const marks = [], cleanups = [];
  Object.assign(window, { location: { origin }, setInterval(f) { tick = f; }, clearInterval() { tick = null; } });
  const context = {
    window, document, CustomEvent, Event, performance: { now: () => now },
    useEffect(f) { cleanups.push(f()); },
    trackEvent(name, p) { assert.equal(name,'play_time'); marks.push(p.engagement_seconds); },
    recordGamePlay() { plays++; }, recordRecentGame() { recent++; },
    rewardPlay(r) { assert.equal(r,route); rewards++; return true; }
  };
  runInNewContext(['utils/playSession.js','hooks/use3DGameEntry.js'].map(p =>
    read(p).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n'), context);
  context.usePlaySession(route, null);
  assert.equal(tick, undefined);
  context.usePlaySession(route, {});
  context.use3DGameEntry({ current: { contentWindow: source } }, route, path => assert.equal(path,'/nurie/'));
  const send = (s = source, o = origin, type = 'ww:3d-started') =>
    window.dispatchEvent(Object.assign(new Event('message'), { source:s, origin:o, data:{ type } }));
  const advance = ms => { now += ms; tick?.(); };
  send({}); send(source,'https://other.invalid'); send(source,origin,'wrong');
  window.dispatchEvent(new CustomEvent('ww:game-started',{detail:'/other'}));
  for(let i=0;i<60;i++) advance(1000);
  assert.deepEqual([plays,recent,rewards],[0,0,0]);
  now += 999;
  send();
  advance(1);
  for(let i=0;i<30;i++) advance(1000);
  send();
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  advance(80000);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  for(let i=0;i<29;i++) advance(1000);
  assert.deepEqual([plays,recent,rewards],[1,1,0]);
  advance(999);
  assert.equal(rewards,1);
  for(let i=0;i<100;i++) advance(1000);
  assert.deepEqual(marks,[30,60,180]);
  assert.equal(rewards,1);
  send(source,origin,'ww:3d-alternative');
  cleanups.forEach(f => f?.());
  assert.equal(tick,null);
}
console.log('play_entry.test.mjs: ok');
