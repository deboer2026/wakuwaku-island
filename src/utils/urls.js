/* ページの住所の形をひとつにそろえる。
   公開先は「/machi」を「/machi/」へ送るので、リンク・canonical・sitemap は末尾に「/」を付けた形で書く。
   保存や計測の名前（route）は、これまでどおり「/machi」のまま使う。 */
export const pageUrl = (route) => (route.endsWith('/') ? route : `${route}/`);
export const routeOf = (pathname) => pathname.replace(/\/+$/, '') || '/';
