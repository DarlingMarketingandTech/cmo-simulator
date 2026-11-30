import fs from 'fs';
import path from 'path';

function walkTsxAndCss(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsxAndCss(full));
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 0 accessibility, PWA, and cleanup invariants', () => {
  it('enforces a minimum 12px text size across src/', () => {
    const files = walkTsxAndCss(path.join(process.cwd(), 'src'));
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/text-\[(?:[0-9]|10|11)(?:\.[0-9]+)?px\]/.test(content)) {
        violations.push(path.relative(process.cwd(), file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('provides prefers-reduced-motion rules in globals.css and MotionConfig in ThemeProvider', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('animation-duration: 0.01ms !important');

    const provider = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ui/ThemeProvider.tsx'),
      'utf8',
    );
    expect(provider).toContain('MotionConfig');
    expect(provider).toContain('reducedMotion="user"');
  });

  it('ships valid 192px, 512px, maskable PNG icons and clean description in manifest.webmanifest', () => {
    const manifestPath = path.join(process.cwd(), 'public/manifest.webmanifest');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      description: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
    };

    expect(manifest.description).not.toMatch(/CRM/i);
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }),
        expect.objectContaining({ src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }),
        expect.objectContaining({
          src: '/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        }),
      ]),
    );

    for (const file of [
      'public/icon-192.png',
      'public/icon-512.png',
      'public/icon-maskable-512.png',
      'public/apple-touch-icon.png',
      'public/og-image.png',
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), file))).toBe(true);
    }
  });
});
