// One in-memory receipt, for the immediate home → selected game → same home POP.
let receipt = null;

export function stageHomeBrowseReturn(homeKey, route, browse) {
  receipt = { homeKey, route, ...browse, gameKey: null };
}

export function observeHomeBrowseNavigation({ key, pathname }, action) {
  if (!receipt) return;
  if (key === receipt.homeKey && pathname === '/' && (action === 'POP' || !receipt.gameKey)) return;
  if (!receipt.gameKey && action === 'PUSH' && pathname === receipt.route) {
    receipt.gameKey = key;
    return;
  }
  if (key !== receipt.gameKey) receipt = null;
}

export function readHomeBrowseReturn({ key, pathname }, action) {
  return receipt?.gameKey && pathname === '/' && key === receipt.homeKey && action === 'POP' ? receipt : null;
}

export function consumeHomeBrowseReturn(value) {
  if (receipt === value) receipt = null;
}
