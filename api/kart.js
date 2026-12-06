// Kartı saklar, 8 harflik kodunu döner. Kart bir yıl sonra kendiliğinden silinir.
import { createHmac, randomInt } from 'node:crypto';
import { ac } from '../kart-linki.js';
import { redis, ANAHTAR } from './_depo.js';

const YIL = 365 * 86400, SAATLIK_SINIR = 60; // mobil ağlarda çok kişi aynı adresi paylaşır, sınır o yüzden geniş
const HARFLER = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // karışan l, I, o, O, 0, 1 yok
const yeniKod = () => Array.from({ length: 8 }, () => HARFLER[randomInt(HARFLER.length)]).join('');
const yanit = (durum, veri) => Response.json(veri, { status: durum, headers: { 'Cache-Control': 'no-store' } });

export async function POST(istek) {
  const parca = await istek.text();
  if (parca.length > 2000 || !/^[\w-]+$/.test(parca) || !ac(parca, 16)) return yanit(400, { hata: 'Geçersiz kart' });
  try {
    // İnternet adresi açık hâliyle saklanmaz; yalnızca sayaç için karışık bir özeti bir saat durur
    const kim = createHmac('sha256', ANAHTAR ?? '').update(istek.headers.get('x-real-ip') ?? '').digest('base64url').slice(0, 22);
    const sayac = `sinir:${kim}`;
    const [, adet] = await redis(['SET', sayac, 0, 'EX', 3600, 'NX'], ['INCR', sayac]);
    if (adet > SAATLIK_SINIR) return yanit(429, { hata: 'Çok fazla kart' });
    for (let i = 0; i < 3; i++) {
      const kod = yeniKod();
      const [oldu] = await redis(['SET', `kart:${kod}`, parca, 'EX', YIL, 'NX']);
      if (oldu) {
        const gunluk = `ist:gun:${new Date().toISOString().slice(0, 10)}`; // istatistik sayacı
        await redis(['HINCRBY', 'ist:toplam', 'kart', 1], ['HINCRBY', gunluk, 'kart', 1], ['EXPIRE', gunluk, 400 * 86400]).catch(h => console.error(h));
        return yanit(201, { kod });
      }
    }
    throw new Error('Boş kod bulunamadı');
  } catch (h) { console.error(h); return yanit(503, { hata: 'Şu an saklanamadı' }); }
}
