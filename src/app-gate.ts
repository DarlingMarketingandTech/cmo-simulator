/* The lock on this app's address. Without a pass, visitors are sent to its short demo on darlingmartech.com.
 * The owner makes passes at darlingmartech.com/account/apps; opening one stores it in a cookie on this address.
 * It only decides who gets the app: nothing the app has saved in the browser is touched.
 *
 * A pass is `app.expiry.signature` (expiry: Unix time in base 36). KEY is the public half of the site's pass key,
 * from darlingmartech.com/api/app-pass-key. It can check a pass but can't make one, so it is safe to publish. */

const APP = 'cmo';
const NAME = 'CMO Simulator';
const DEMO = 'https://darlingmartech.com/tools/cmo-simulator';
const KEY = { kty: 'EC', crv: 'P-256', x: '7F2Rn6ftDflsy-C94T2fWOQfrNNMRM3RNYRYBcFIQyI', y: 'iEtcvn6XKdi4oVfwrLBsT04fo3Yvob4nlH_nTVDK0E4' };

const COOKIE = 'dm_pass';
/** Browsers fetch these without cookies, and they give nothing away. */
const OPEN = new Set<string>(['/manifest.webmanifest', '/app-icon.svg', '/favicon.ico']);

const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
let imported: Promise<CryptoKey> | undefined;
const importKey = () => crypto.subtle.importKey('jwk', KEY, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);

/** Seconds the pass has left, or 0 when it is wrong, for another app, or out of date. */
async function secondsLeft(pass: string | null | undefined): Promise<number> {
  const [, app, expiry, signature] = pass?.trim().match(/^([a-z]{1,20})\.([0-9a-z]{1,10})\.([\w-]{86})$/) ?? [];
  if (app !== APP) return 0;
  const left = parseInt(expiry, 36) - Math.floor(Date.now() / 1000);
  if (!(left > 0)) return 0;
  try {
    const key = await (imported ??= importKey());
    const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromBase64Url(signature), new TextEncoder().encode(`dm-app-pass:${app}.${expiry}`));
    return good ? left : 0;
  } catch {
    return 0;
  }
}

const cookiePass = (request: Request) => request.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]*)`))?.[1];

/** In a browser tab this goes straight on to the demo. An app saved to a home screen keeps its own cookies, so
 * there it stays put and asks for the code instead. */
const lockedPage = (refused: boolean) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${NAME}: try the short demo</title>
<style>
body{margin:0;min-height:100vh;display:grid;align-items:center;background:#f6f3ee;color:#1f1f21;font:18px/1.5 system-ui,sans-serif}
main{box-sizing:border-box;width:100%;max-width:34rem;margin:auto;padding:2rem 1.25rem}
h1{margin:0;font-size:2rem;line-height:1.15}
a{display:inline-block;margin:.5rem 0 2rem;color:#900;font-weight:700}
label{display:block;font-weight:700}
input{box-sizing:border-box;width:100%;min-height:3rem;margin:.5rem 0 .75rem;padding:0 .75rem;border:2px solid #1f1f21;border-radius:.5rem;font:inherit}
button{min-height:3rem;padding:0 1.5rem;border:0;border-radius:2rem;background:#900;color:#fff;font:inherit;font-weight:700}
:focus-visible{outline:3px solid #1f1f21;outline-offset:3px}
</style></head><body><main>
<h1>${NAME}</h1>
<p>${refused ? 'That code didn’t work. It may be old, or for a different app.' : 'The full app is private.'}</p>
<a href="${DEMO}">Try the short demo</a>
<form method="get"><label for="pass">Have a code? Paste it here.</label>
<input id="pass" name="pass" autocomplete="off" autocapitalize="none" spellcheck="false" required>
<button>Open the app</button></form>
</main>${refused ? '' : `<script>if(matchMedia('(display-mode: browser)').matches&&!navigator.standalone)location.replace(${JSON.stringify(DEMO)})</script>`}</body></html>`;

/** The answer to send instead of the app, or null when the request may go through. */
export async function gate(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (OPEN.has(url.pathname)) return null;
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };

  const given = url.searchParams.get('pass');
  if (given !== null) {
    const left = await secondsLeft(given);
    if (left) {
      url.searchParams.delete('pass');
      const cookie = `${COOKIE}=${given.trim()}; Path=/; Max-Age=${left}; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}`;
      return new Response(null, { status: 303, headers: { ...headers, Location: url.href, 'Set-Cookie': cookie } });
    }
  }
  if (await secondsLeft(cookiePass(request))) return null;
  if (!request.headers.get('accept')?.includes('text/html')) return new Response('Private.', { status: 403, headers });
  return new Response(lockedPage(given !== null), { status: 403, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}
