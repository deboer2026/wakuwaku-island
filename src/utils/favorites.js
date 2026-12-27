/* おきにいり（新しい順）。遊んだ記録とは別の名前で、この端末にだけ残す */
const KEY = 'ww_favorites_v1';

export function getFavorites() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((r) => typeof r === 'string') : [];
  } catch { return []; }
}

/* 付け外しをして、新しい一覧を返す */
export function toggleFavorite(route) {
  const now = getFavorites();
  const next = now.includes(route) ? now.filter((r) => r !== route) : [route, ...now];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 保存できない時は、この画面の間だけ */ }
  return next;
}
