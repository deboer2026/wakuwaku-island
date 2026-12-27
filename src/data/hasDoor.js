import { GAME_BY_ROUTE } from './games';

/* 「とびら」（遊ぶ前の紹介の画面）は全部のゲームにある。
   文は doors.js にあり、とびらを開く時だけ読みこむ（ホームを重くしない）。 */
export const hasDoor = (route) => Object.hasOwn(GAME_BY_ROUTE, route);
