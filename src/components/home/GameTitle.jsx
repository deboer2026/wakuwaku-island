import { Fragment, createElement } from 'react';

/* 大きく見せるゲームの名前。ことばの途中で行が変わらないように、切ってよい所だけに <wbr> を置き、
   一番長いかたまりが1行に入る字の大きさ（--n = その幅が何文字分か）を CSS に渡す */
const em = (s) => [...s].reduce((w, c) => w + (c.charCodeAt(0) >= 0x250 ? 1 : /[A-Z0-9]/.test(c) ? 0.71 : 0.62), 0);
const LONG = 11;

export default function GameTitle({ as, name }) {
  const words = name.split(/\s+/);
  // 「わくわくバイク GP」の GP だけが次の行に残らないように、短い最後は前とつなぐ
  if (words.length > 1 && words.at(-1).length <= 2 && em(words.slice(-2).join(' ')) <= LONG) words.push(words.splice(-2).join('\u00a0'));
  const parts = words.map((w) => (em(w) > LONG ? w.replace(/([ぁ-ん！])([ァ-ヶ])/g, '$1\n$2').split('\n') : [w]));
  const n = Math.max(...parts.flat().map(em));
  return createElement(as, { className: 'game-title', style: { '--n': n.toFixed(2) } },
    parts.map((ps, i) => <Fragment key={i}>{i > 0 && ' '}{ps.map((p, k) => <Fragment key={k}>{k > 0 && <wbr />}{p}</Fragment>)}</Fragment>));
}
