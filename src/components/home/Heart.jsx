export default function Heart({ on, size = 28 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M12 20.6C5.2 15.8 2.4 12.3 2.4 8.7a5 5 0 0 1 9.6-2 5 5 0 0 1 9.600 2c0 3.600-2.800 7.100-9.600 11.900z" fill={on ? '#f0283f' : 'none'} stroke={on ? '#f0283f' : 'currentColor'} strokeWidth="2.6" strokeLinejoin="round" /></svg>;
}
