import { ImageResponse } from 'next/og';
import { GAME_NAME, TAGLINE } from '@/game/copy';

export const alt = `${GAME_NAME}. ${TAGLINE}. A row of small houses at night, most of them with lit windows.`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#10233f', color: '#fff', padding: '64px 0 0' }}>
    <div style={{ display: 'flex', flexDirection: 'column', padding: '0 64px' }}><div style={{ fontSize: 100, lineHeight: 1 }}>{GAME_NAME}</div><div style={{ fontSize: 44, marginTop: 24, color: '#ffcb52' }}>{TAGLINE}</div></div>
    <div style={{ display: 'flex', borderBottom: '40px solid #1d3a66', padding: '0 32px' }}>{Array.from({ length: 11 }, (_, i) => <svg key={i} width="103" height="150" viewBox="0 0 20 24">
      <path d="M2 11 10 3l8 8v13H2z" fill={[1, 4, 5, 8].includes(i) ? '#ffcb52' : i === 9 ? '#1a3052' : '#37568a'} /><rect x="6.5" y="13" width="7" height="6" fill={i === 9 ? '#10233f' : [1, 4, 5, 8].includes(i) ? '#fff7de' : '#ffcb52'} /></svg>)}</div>
  </div>, size);
}
