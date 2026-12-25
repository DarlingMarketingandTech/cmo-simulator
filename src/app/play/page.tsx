import type { Metadata } from 'next';
import { Game } from '@/components/game/game';
import { GAME_NAME } from '@/game/copy';

export const metadata: Metadata = { title: `Play ${GAME_NAME}`, alternates: { canonical: '/play' } };
export default function Page() { return <Game />; }
