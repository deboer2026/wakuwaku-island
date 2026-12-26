/* ゲームの名前さがし。ひらがな・カタカナ・全角/半角・空白のちがいを気にせず、よく使う漢字でも見つける。 */
import GAME_META from '../seo/gameMeta';

const KANJI = [
  ['お絵描き', 'おえかき'], ['お絵かき', 'おえかき'], ['塗り絵', 'ぬりえ'], ['色塗り', 'ぬりえ'], ['着替え', 'きがえ'], ['歯磨き', 'はみがき'], ['歯みがき', 'はみがき'],
  ['駐車場', 'ちゅうしゃじょう'], ['駐車', 'ちゅうしゃ'], ['動物園', 'どうぶつえん'], ['動物', 'どうぶつ'], ['迷路', 'めいろ'], ['魔法', 'まほう'], ['宝石', 'じゅえりー'],
  ['寿司', 'すし'], ['果物', 'くだもの'], ['算数', 'さんすう'], ['足し算', 'さんすう'], ['引き算', 'さんすう'], ['掛け算', 'さんすう'], ['計算', 'さんすう'], ['数字', 'かず'], ['数', 'かず'], ['隠れん坊', 'かくれんぼ'], ['文字', 'もじ'], ['時計', 'とけい'], ['国旗', 'こっき'],
  ['交通', 'こうつう'], ['安全', 'あんぜん'], ['救急', 'れすきゅー'], ['救助', 'れすきゅー'], ['公園', 'こうえん'], ['風呂', 'ふろ'], ['電車', 'とれいん'], ['車', 'くるま'], ['街', 'まち'], ['町', 'まち'], ['村', 'むら'],
  ['森', 'もり'], ['空', 'そら'], ['星', 'ほし'], ['島', 'しま'], ['城', 'しろ'], ['猫', 'ねこ'], ['蝶', 'ちょうちょ'], ['色', 'いろ'], ['形', 'かたち'], ['宝', 'たから'], ['教室', 'きょうしつ'], ['朝', 'あさ'], ['虹', 'にじ'], ['泡', 'あわ'], ['苺', 'いちご'], ['箒', 'ほうき'],
];

export function foldText(text) {
  let s = String(text || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  for (const [kanji, kana] of KANJI) s = s.replaceAll(kanji, kana);
  return s.replace(/[\s・･、。,.!?'"~〜「」()&-]/g, '');
}

/* 変換中は「さっk」のように打ちかけのローマ字が付くので、その分は待つ */
export function queryText(text, composing) {
  const q = foldText(text);
  return composing ? q.replace(/[a-z]+$/, '') : q;
}

/* 改名しても旧名で見つかるよう、検索専用の別名を保持する（表示名は現行版）。 */
const LEGACY_NAMES = {
  '/katakana-asobi': ["しりとりブリッジ3D","Shiritori Bridge 3D","接龙桥3D","끝말잇기 다리 3D","Puente de Palabras 3D"],
};

const words = new WeakMap();
export function matchesGame(game, query) {
  if (!query) return true;
  if (!words.has(game)) {
    words.set(game, ['ja', 'en', 'zh', 'ko', 'es'].flatMap((l) => (game[l] ? [game[l].name, game[l].desc] : [])).concat(game.category, GAME_META[game.route]?.name, GAME_META[game.route]?.desc).concat(LEGACY_NAMES[game.route] || []).map(foldText));
  }
  return words.get(game).some((w) => w.includes(query));
}
