import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  alternates: {
    canonical: '/sim/simulations',
  },
};

export default function SimulationsLayout({ children }: { children: ReactNode }) {
  return children;
}
