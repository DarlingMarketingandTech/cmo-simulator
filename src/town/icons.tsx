import type { MoveId } from '@/game/model';

/* One drawing per choice, all from the same few flat shapes and colours as the town. */
const DRAW: Record<MoveId | 'price' | 'coin' | 'star' | 'people' | 'heart', React.ReactNode> = {
  phones: <><path d="M9 24v-3a15 15 0 0 1 30 0v3" fill="none" stroke="#3a2f5c" strokeWidth="5" strokeLinecap="round" /><rect x="5" y="22" width="10" height="16" rx="5" fill="#e5533d" /><rect x="33" y="22" width="10" height="16" rx="5" fill="#e5533d" /><path d="M38 38c0 4-5 5-11 5" fill="none" stroke="#3a2f5c" strokeWidth="4" strokeLinecap="round" /></>,
  website: <><rect x="12" y="4" width="24" height="40" rx="6" fill="#3a2f5c" /><rect x="15" y="9" width="18" height="28" rx="2" fill="#fff" /><rect x="15" y="9" width="18" height="11" rx="2" fill="#ffc928" /><rect x="18" y="29" width="12" height="5" rx="2.5" fill="#22a565" /><path d="M18 24h12" stroke="#bdb6d6" strokeWidth="2.5" /></>,
  reviews: <><path d="M6 10a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H24l-10 9v-9h-3a5 5 0 0 1-5-5z" fill="#fff" stroke="#3a2f5c" strokeWidth="3" /><path d="m24 9 3.2 6.6 7.2 1-5.2 5 1.2 7.2-6.4-3.4-6.4 3.4 1.2-7.2-5.2-5 7.2-1z" fill="#ffb81f" /></>,
  reminders: <><rect x="4" y="12" width="40" height="28" rx="5" fill="#fff" stroke="#3a2f5c" strokeWidth="3" /><path d="m6 15 18 13 18-13" fill="none" stroke="#3a2f5c" strokeWidth="3" /><path d="M34 21c-9-6-6-13-1.500-13 1.500 0 1.500 1.500 1.500 1.500s0-1.500 1.500-1.500C40 8 43 15 34 21z" fill="#f0476b" /></>,
  search: <><circle cx="21" cy="20" r="13" fill="#cdeaff" stroke="#3a2f5c" strokeWidth="5" /><path d="m31 30 10 11" stroke="#3a2f5c" strokeWidth="7" strokeLinecap="round" /><path d="m21 13 7 6v7h-14v-7z" fill="#e5533d" /></>,
  local: <><path d="M24 45C13 32 9 26 9 19a15 15 0 0 1 30 0c0 7-4 13-15 26z" fill="#e8344e" /><circle cx="24" cy="19" r="6.500" fill="#fff" /></>,
  mail: <><rect x="10" y="7" width="33" height="23" rx="3" fill="#9be0c5" stroke="#3a2f5c" strokeWidth="3" transform="rotate(7 26 18)" /><rect x="5" y="16" width="35" height="24" rx="3" fill="#fff" stroke="#3a2f5c" strokeWidth="3" /><rect x="29" y="20" width="7" height="8" fill="#e5533d" /><path d="M10 24h13M10 30h17" stroke="#bdb6d6" strokeWidth="3" strokeLinecap="round" /></>,
  social: <><rect x="5" y="7" width="38" height="34" rx="7" fill="#ff6f91" /><circle cx="35" cy="15" r="3" fill="#ffe28a" /><path d="m9 37 10-14 7 8 5-6 9 12z" fill="#fff" /></>,
  trucks: <><path d="M4 14a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v3h5l7 8v9H4z" fill="#ffc21a" stroke="#3a2f5c" strokeWidth="3" strokeLinejoin="round" /><path d="M9 20h18" stroke="#e5533d" strokeWidth="6" /><circle cx="14" cy="35" r="5" fill="#3a2f5c" /><circle cx="35" cy="35" r="5" fill="#3a2f5c" /></>,
  crew: <><circle cx="17" cy="20" r="8" fill="#ffd9a8" /><circle cx="33" cy="22" r="7" fill="#c98a5e" /><path d="M8 18a9 9 0 0 1 18 0z" fill="#ffc21a" stroke="#3a2f5c" strokeWidth="2" /><path d="M25.500 20a8 8 0 0 1 15 0z" fill="#e5533d" stroke="#3a2f5c" strokeWidth="2" /><path d="M24 43c0-8 3-12 9-12s9 4 9 12z" fill="#2f8f86" /><path d="M5 43c0-9 4-13 12-13s12 4 12 13z" fill="#3d7be0" /></>,
  price: <><path d="M5 23V8a4 4 0 0 1 4-4h15l19 19a4 4 0 0 1 0 6L30 42a4 4 0 0 1-6 0z" fill="#22a565" /><circle cx="14" cy="13" r="3.500" fill="#fff" /><path d="M29 20c-6-4-10 2-5 5s1 9-5 4M28 18l-8 13" fill="none" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" /></>,
  coin: <><circle cx="24" cy="25" r="19" fill="#d98a00" /><circle cx="24" cy="23" r="19" fill="#ffc928" /><circle cx="24" cy="23" r="13.500" fill="none" stroke="#e8a200" strokeWidth="2.500" /><path d="M29 18c-3-3-10-2.500-10 1.500 0 5 10 2 10 7 0 4-7 4.500-10 1.500M24 13v20" fill="none" stroke="#8a4f00" strokeWidth="3" strokeLinecap="round" /></>,
  star: <path d="m24 4 6 12.500 13.700 1.800-10 9.500 2.500 13.600L24 34.800 11.800 41.400l2.500-13.600-10-9.500L18 16.500z" fill="currentColor" strokeLinejoin="round" />,
  people: <><circle cx="24" cy="15" r="10" fill="#3d7be0" /><path d="M5 43c0-11 7-16 19-16s19 5 19 16z" fill="#3d7be0" /></>,
  heart: <path d="M24 42C2 27 8 8 18 8c4 0 6 4 6 4s2-4 6-4c10 0 16 19-6 34z" fill="#f0476b" />,
};
export const Icon = ({ id, size = 40 }: { id: keyof typeof DRAW; size?: number }) => <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">{DRAW[id]}</svg>;

/** The guide: your first truck, seen from the front. Its headlights are its eyes. */
export const Truck = ({ mood = 'calm' }: { mood?: 'calm' | 'glad' | 'worried' }) => <svg className="truck-face" viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="111" rx="46" ry="7" fill="#3a2f5c" opacity=".22" /><rect x="17" y="88" width="20" height="22" rx="7" fill="#3a2f5c" /><rect x="83" y="88" width="20" height="22" rx="7" fill="#3a2f5c" />
  <rect x="24" y="14" width="72" height="50" rx="17" fill="#ffc21a" /><rect x="12" y="50" width="96" height="49" rx="19" fill="#ffc21a" /><path d="M12 79h96v2a19 19 0 0 1-19 18H31a19 19 0 0 1-19-18z" fill="#f2a900" />
  <rect x="32" y="23" width="56" height="30" rx="10" fill="#cdeaff" /><path d="m38 50 13-24h10L48 50z" fill="#fff" opacity=".7" /><rect x="40" y="7" width="40" height="8" rx="4" fill="#e5533d" />
  <g className="blink"><circle cx="34" cy="70" r="13" fill="#fff" /><circle cx="86" cy="70" r="13" fill="#fff" /><circle cx="36" cy="71" r="7" fill="#3a2f5c" /><circle cx="84" cy="71" r="7" fill="#3a2f5c" /><circle cx="38.500" cy="68" r="2.500" fill="#fff" /><circle cx="86.500" cy="68" r="2.500" fill="#fff" /></g>
  <path d={mood === 'worried' ? 'M50 88q10-9 20 0' : mood === 'glad' ? 'M46 80q14 16 28 0z' : 'M50 82q10 8 20 0'} fill={mood === 'glad' ? '#3a2f5c' : 'none'} stroke="#3a2f5c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
</svg>;
