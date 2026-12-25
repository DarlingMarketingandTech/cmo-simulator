import type { Metadata } from 'next';
import { Figtree, Lilita_One } from 'next/font/google';
import { Play } from '@/town/play';
import { GAME_NAME } from '@/game/copy';
import '@/town/town.css';

const display = Lilita_One({ subsets: ['latin'], weight: '400', variable: '--font-display' });
const body = Figtree({ subsets: ['latin'], variable: '--font-body' });
/** The new look, first quarter only. It replaces /simulate once the owner has approved it. */
export const metadata: Metadata = { title: GAME_NAME, robots: { index: false, follow: false }, alternates: { canonical: '/new' } };
export default function Page() { return <div className={`${display.variable} ${body.variable}`}><Play /></div>; }
