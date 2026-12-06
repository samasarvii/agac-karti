// Kullanım sayaçları. Kişisel bilgi saklanmaz: ad, not, internet adresi yok; yalnızca olayın adı, süre,
// ülke/şehir (Vercel'in verdiği) ve cihaz türü sayılır. Tekil ziyaretçi, o güne özel karışık bir özetle sayılır.
import { createHmac } from 'node:crypto';
import { redis, ANAHTAR } from './_depo.js';

export const OLAYLAR = {
  giris: 'Açılış sayfasına geldi',
  'kart-geldi': 'Kart linkiyle geldi',
  zarf: 'Zarfı açtı',
  kamera: 'Kamerayla süslemeye başladı',
  fare: 'Kamerasız süslemeye başladı',
  'kamera-hata': 'Kamera açılamadı',
  nasil: '"Nasıl süslenir?" açtı',
  bitti: '"Ağacım bitti"ye bastı',
  link: 'Linki kopyaladı',
  paylas: '"Gönder"e bastı',
  kendin: 'Kartı alıp "Sen de süsle"ye bastı',
  zincir: 'Kart alıp kendi kartını yaptı',
  cikis: 'Sayfadan çıktı',
};
const SURELI = { cikis: 'sayfa', bitti: 'susleme' };
export const DILIM = [30, 60, 120, 300, 600, 1200]; // saniye; sonuncusundan uzunlar ayrı dilimde
const SAKLA = 400 * 86400, SAATLIK_SINIR = 400;
const bos = durum => new Response(null, { status: durum, headers: { 'Cache-Control': 'no-store' } });

export async function POST(istek) {
  let v;
  try { const t = await istek.text(); if (t.length > 300) throw 0; v = JSON.parse(t); } catch { return bos(400); }
  if (!(v?.o in OLAYLAR)) return bos(400);
  const h = istek.headers, gun = new Date().toISOString().slice(0, 10);
  const ua = h.get('user-agent') ?? '';
  if (/bot|crawl|spider|preview|facebookexternalhit|WhatsApp|TelegramBot|Slackbot|Discordbot|HeadlessChrome/i.test(ua)) return bos(204);
  const ulke = (h.get('x-vercel-ip-country') ?? '').slice(0, 2) || '??';
  let sehir = '?';
  try { sehir = decodeURIComponent(h.get('x-vercel-ip-city') ?? '').slice(0, 60) || '?'; } catch {}
  const cihaz = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'telefon' : 'bilgisayar';
  const kim = createHmac('sha256', ANAHTAR ?? '').update(`${h.get('x-real-ip') ?? ''}|${ua}|${gun}`).digest('base64url').slice(0, 16);
  try {
    const sinir = `ist-sinir:${kim}`;
    const [, adet] = await redis(['SET', sinir, 0, 'EX', 3600, 'NX'], ['INCR', sinir]);
    if (adet > SAATLIK_SINIR) return bos(204);
    const gunluk = `ist:gun:${gun}`, k = [['HINCRBY', 'ist:toplam', v.o, 1], ['HINCRBY', gunluk, v.o, 1], ['EXPIRE', gunluk, SAKLA]];
    if (v.o === 'giris' || v.o === 'kart-geldi') {
      k.push(['PFADD', `ist:tekil:${gun}`, kim], ['EXPIRE', `ist:tekil:${gun}`, SAKLA], ['PFADD', 'ist:tekil', kim],
        ['HINCRBY', 'ist:ulke', ulke, 1], ['HINCRBY', 'ist:sehir', `${ulke}|${sehir}`, 1], ['HINCRBY', 'ist:cihaz', cihaz, 1]);
    }
    const tur = SURELI[v.o], sn = Math.round(Number(v.sn));
    if (tur && sn >= 0 && sn <= 6 * 3600) {
      const dilim = DILIM.findIndex(d => sn < d);
      k.push(['HINCRBY', `ist:sure:${tur}`, 'sn', sn], ['HINCRBY', `ist:sure:${tur}`, 'adet', 1], ['HINCRBY', `ist:dilim:${tur}`, dilim < 0 ? DILIM.length : dilim, 1]);
    }
    const sus = Math.round(Number(v.sus));
    if (v.o === 'bitti' && sus >= 0 && sus <= 500) k.push(['HINCRBY', 'ist:sure:susleme', 'sus', sus]);
    await redis(...k);
  } catch (hata) { console.error(hata); }
  return bos(204);
}
