import type { Metadata } from 'next';
import { SimHomeClient } from './SimHomeClient';

export const metadata: Metadata = {
  alternates: {
    canonical: '/sim',
  },
};

export default function SimulationIndexPage() {
  return <SimHomeClient />;
}
