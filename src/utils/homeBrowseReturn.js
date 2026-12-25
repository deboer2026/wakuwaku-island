// One in-memory receipt, for the immediate home → selected game → home round trip.
// 戻り方は2つ: ブラウザの「戻る」(POP。同じ履歴のホーム) と、ホームボタン (PUSH。新しい履歴のホーム)。
let receipt = null;

export function stageHomeBrowseReturn(homeKey, route, browse) {
  receipt = { homeKey, route, ...browse, gameKey: null };
}

export function observeHomeBrowseNavigation({ key, pathname }, action) {
  if (!receipt) return;
  if (!receipt.gameKey) {
    if (key === receipt.homeKey) return;
    if (action === 'PUSH' && pathname === receipt.route) receipt.gameKey = key;
    else receipt = null;
    return;
  }
  if (key === receipt.gameKey || (key === receipt.homeKey && pathname === '/')) return;
  if (action === 'PUSH' && pathname === '/') receipt.homeKey = key;
  else receipt = null;
}

export function readHomeBrowseReturn({ key, pathname }, action) {
  if (!receipt?.gameKey || pathname !== '/') return null;
  return action === 'PUSH' || (action === 'POP' && key === receipt.homeKey) ? receipt : null;
}

export function consumeHomeBrowseReturn(value) {
  if (receipt === value) receipt = null;
}
