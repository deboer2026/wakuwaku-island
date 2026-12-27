import { artFor } from '../../data/games';
import { WORLDS } from '../../data/worlds';
import './world.css';

/* 選んだゲームの世界を、画面いっぱいに見せる。
   ゲーム画面から作った絵があればそれを、なければ棚の絵を大きく使う */
export default function World({ game, eager }) {
  const key = game.route.slice(1), v = WORLDS[key];
  const load = eager ? { fetchPriority: 'high' } : { decoding: 'async' };
  if (v) {
    return (
      <picture className="world world--wide">
        <source media="(max-aspect-ratio: 4/5)" srcSet={`/home/world/${key}-p.webp?v=${v}`} />
        <img src={`/home/world/${key}.webp?v=${v}`} width="1440" height="810" alt="" draggable="false" {...load} />
      </picture>
    );
  }
  return (
    <div className="world world--art">
      <img className="world-blur" src={artFor(game, true)} alt="" draggable="false" {...load} />
      <span className="world-card"><img src={artFor(game)} width="560" height="560" alt="" draggable="false" {...load} /></span>
    </div>
  );
}
