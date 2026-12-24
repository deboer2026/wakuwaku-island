import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { REWARD_EVENT } from '../utils/playSession';
import { returnHome } from '../utils/transition';
import './HomeChip.css';

/* 島へ帰るボタン。スタンプやコインが用意できたら、しるしが付く */
export default function HomeChip() {
  const navigate = useNavigate();
  const [gift, setGift] = useState(false);
  useEffect(() => {
    const on = () => setGift(true);
    window.addEventListener(REWARD_EVENT, on);
    return () => window.removeEventListener(REWARD_EVENT, on);
  }, []);
  return (
    <button className={`home-chip${gift ? ' has-gift' : ''}`} aria-label="ホームにもどる" onClick={() => returnHome(navigate)}>
      <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><path d="M2 25c4-3 7-3 10-1s7 2 10 0 5-2 8 0v5H2z" fill="#22a8e6" /><path d="M5 23.5c1-4.5 6-6.5 11-6.5s10 2 11 6.5c-4 2.3-18 2.3-22 0z" fill="#5cc653" /><path d="M9 20.5V12l7-6 7 6v8.5z" fill="#fff" stroke="#17306b" strokeWidth="1.6" strokeLinejoin="round" /><path d="M6.5 13.5L16 5l9.5 8.5" fill="none" stroke="#ff5a4d" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /><path d="M13.7 20.5v-5h4.6v5z" fill="#ffb52e" /></svg>
      ホーム
      {gift && <img src="/assets/ui/coin.webp" width="26" height="26" alt="" />}
    </button>
  );
}
