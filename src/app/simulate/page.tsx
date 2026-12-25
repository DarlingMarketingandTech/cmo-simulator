import type { Metadata } from 'next';
import { Game } from '@/components/game/game';
import { GAME_NAME } from '@/game/copy';

export const metadata: Metadata = { title: `Run your year: ${GAME_NAME}`, alternates: { canonical: '/simulate' } };
export default function Page() { return <Game />; }
