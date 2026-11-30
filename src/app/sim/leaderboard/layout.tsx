import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  alternates: {
    canonical: '/sim/leaderboard',
  },
};

export default function LeaderboardLayout({ children }: { children: ReactNode }) {
  return children;
}
