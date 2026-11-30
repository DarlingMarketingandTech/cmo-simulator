import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  alternates: {
    canonical: '/auth/sign-in',
  },
};

export default function SignInLayout({ children }: { children: ReactNode }) {
  return children;
}
