// /k7Qm2xPa gibi kısa linkler: sayfayı, kartın verisi ve gönderenin adını taşıyan önizlemeyle birlikte verir.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ac } from '../kart-linki.js';
import { redis } from './_depo.js';

const sayfa = readFile(path.join(process.cwd(), 'index.html'), 'utf8');
const kacir = m => m.replace(/[&<>"']/g, h => `&#${h.charCodeAt(0)};`);
const degistir = (html, ad, deger) => html.replace(new RegExp(`(<meta property="${ad}" content=")[^"]*`), (_, bas) => bas + kacir(deger));

export async function GET(istek) {
  const adres = new URL(istek.url), kod = adres.searchParams.get('kod') ?? '';
  let parca = 'yok', durum = 404, onbellek = 'no-store', html = await sayfa;
  if (/^[A-Za-z0-9]{8}$/.test(kod)) {
    try {
      const [veri] = await redis(['GET', `kart:${kod}`]);
      const kart = veri && ac(veri, 16);
      if (kart) {
        parca = veri; durum = 200; onbellek = 'public, max-age=0, s-maxage=86400';
        if (kart.kimden) html = degistir(html, 'og:title', `${kart.kimden} sana bir Noel kartı gönderdi`);
        html = html.replace(/(<meta property="og:url" content="[^"]*)/, (_, bas) => bas + kod);
      }
    } catch (h) { console.error(h); parca = 'hata'; durum = 503; }
  }
  return new Response(html.replace('<html lang="tr">', `<html lang="tr" data-kart="${parca}">`), {
    status: durum, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': onbellek, 'X-Robots-Tag': 'noindex' },
  });
}
export const HEAD = GET;
