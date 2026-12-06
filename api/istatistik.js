// /istatistik sayfasının verisi. Şifre Vercel'deki ISTATISTIK_SIFRE ortam değişkenidir.
import { timingSafeEqual, createHash } from 'node:crypto';
import { redis } from './_depo.js';
import { OLAYLAR, DILIM } from './olay.js';

const yanit = (durum, veri) => Response.json(veri, { status: durum, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
const ozet = m => createHash('sha256').update(m).digest();
const nesne = d => { const o = {}; for (let i = 0; i + 1 < (d?.length ?? 0); i += 2) o[d[i]] = Number(d[i + 1]); return o; };

export async function GET(istek) {
  const sifre = process.env.ISTATISTIK_SIFRE, gelen = (istek.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  if (!sifre || !timingSafeEqual(ozet(sifre), ozet(gelen))) return yanit(401, { hata: 'Şifre yanlış' });
  const gunler = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * 86400e3).toISOString().slice(0, 10));
  try {
    const s = await redis(
      ['HGETALL', 'ist:toplam'], ['PFCOUNT', 'ist:tekil'], ['HGETALL', 'ist:ulke'], ['HGETALL', 'ist:sehir'], ['HGETALL', 'ist:cihaz'],
      ['HGETALL', 'ist:sure:sayfa'], ['HGETALL', 'ist:sure:susleme'], ['HGETALL', 'ist:dilim:sayfa'], ['HGETALL', 'ist:dilim:susleme'],
      ...gunler.flatMap(g => [['HGETALL', `ist:gun:${g}`], ['PFCOUNT', `ist:tekil:${g}`]]),
    );
    const [toplam, tekil, ulke, sehir, cihaz, sureSayfa, sureSusleme, dilimSayfa, dilimSusleme] = s;
    return yanit(200, {
      olaylar: { ...OLAYLAR, kart: 'Kart kaydedildi (kısa link)' }, dilim: DILIM,
      toplam: nesne(toplam), tekil, ulke: nesne(ulke), sehir: nesne(sehir), cihaz: nesne(cihaz),
      sure: { sayfa: nesne(sureSayfa), susleme: nesne(sureSusleme) },
      dilimler: { sayfa: nesne(dilimSayfa), susleme: nesne(dilimSusleme) },
      gunler: gunler.map((g, i) => ({ gun: g, ...nesne(s[9 + i * 2]), tekil: s[10 + i * 2] })),
    });
  } catch (h) { console.error(h); return yanit(503, { hata: 'Veritabanına ulaşılamadı' }); }
}
