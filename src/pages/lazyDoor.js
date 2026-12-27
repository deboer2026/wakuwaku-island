import { lazy } from 'react';

// とびらは1つのゲームの住所を持たない画面なので、App の Route 一覧とは分けて読みこむ
export const GameDoor = lazy(() => import('./GameDoor'));
