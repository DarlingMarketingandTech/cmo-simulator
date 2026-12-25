import type { Metadata, Viewport } from "next";
import { Figtree, Lilita_One } from "next/font/google";
import "./globals.css";
import "@/town/town.css";
import { PwaRegistrar } from '@/components/PwaRegistrar';
import { GAME_NAME, TAGLINE } from '@/game/copy';

const title = `${GAME_NAME}: ${TAGLINE[0].toLowerCase()}${TAGLINE.slice(1)}`;
const description = "Run a made-up home services company or restaurant for a year, decide where the marketing money goes, and see why it paid off or didn't. A free educational simulation, no account.";
const url = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3002';

export const metadata: Metadata = {
  title, description,
  manifest: '/manifest.webmanifest',
  icons: { icon: '/app-icon.svg', apple: '/app-icon.svg' },
  formatDetection: { email: false, address: false, telephone: false },
  metadataBase: new URL(url),
  alternates: { canonical: '/' },
  openGraph: { title, description, url, siteName: GAME_NAME, locale: 'en_US', type: 'website' },
  twitter: { card: 'summary_large_image', title, description },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: GAME_NAME },
};

const display = Lilita_One({ subsets: ["latin"], weight: "400", variable: "--font-display" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const viewport: Viewport = { themeColor: '#a9d3f5', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable}`}><PwaRegistrar />{children}</body>
    </html>
  );
}
