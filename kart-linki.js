// Ağaç ve not tek bir metne sığdırılır. Kısa linkte bu metin sunucuda durur (api/kart.js); uzun linkte # sonrasındadır ve sunucuya hiç gitmez.
// Biçim: kontrol kodu (2 bayt), sürüm, süs sayısı, gün (2 bayt), süs başına 20 bit (tür 4, u 8, v 8), sonra kime \0 not \0 kimden.
// Sürüm 6/7: harf süsü (tür 15) 20 bitin ardından harfin HARFLER içindeki sırasını da taşır (8 bit).
// Yazı windows-1254 ile harf başına 1 bayttır (sürüm 4); emoji gibi oraya sığmayan bir şey varsa UTF-8 (sürüm 5).
// Sürüm 2 ve 3 aynı biçimin dönmeyen ağaçlı hâlidir: u ve v düz resmin üstündeki yerdir. Eski kartlar açılmaya devam etmeli.
const KISA = 6, UTF8 = 7, ESKI = { 2: KISA, 3: UTF8 }, HARFSIZ = { 4: KISA, 5: UTF8 }, HARF = 15, GUN = 864e5, ILK_GUN = Date.UTC(2020, 0, 1);
const SON = 'k'; // link hep bununla biter: hem eksik linki ele verir hem de mesaj uygulamaları sondaki - ya da _ işaretini atamaz
import { HARFLER } from './harf-listesi.js';
export const SINIR = { kime: 32, not: 220, kimden: 26, sus: 120 };

const turkce = new TextDecoder('windows-1254');
const KODLAR = new Map(Array.from({ length: 256 }, (_, i) => [turkce.decode(Uint8Array.of(i)), i]));
const kontrol = bayt => { let n = 0xffff; for (const b of bayt) { n ^= b << 8; for (let i = 0; i < 8; i++) n = (n & 0x8000 ? (n << 1) ^ 0x1021 : n << 1) & 0xffff; } return n; };

/** kart: { susler: [{ tur, u, v }], tarih: Date, kime, not, kimden } → link parçası */
export function paketle({ susler, tarih, kime, not, kimden }) {
  const s = susler.slice(-SINIR.sus), gun = Math.floor((Date.UTC(tarih.getFullYear(), tarih.getMonth(), tarih.getDate()) - ILK_GUN) / GUN);
  const sekiz = x => Math.min(255, Math.max(0, Math.round(x * 255))).toString(16).padStart(2, '0');
  let onalti = s.map(({ tur, u, v, harf }) => tur.toString(16) + sekiz(u) + sekiz(v) + (tur === HARF ? HARFLER.indexOf(harf).toString(16).padStart(2, '0') : '')).join('');
  if (onalti.length % 2) onalti += '0';
  const yazi = [kime, not, kimden].map(m => m.replaceAll('\0', '').trim().normalize('NFC')).join('\0');
  const kisa = [...yazi].map(h => KODLAR.get(h)), sigar = !kisa.includes(undefined);
  const govde = [sigar ? KISA : UTF8, s.length, gun >> 8, gun & 255, ...(onalti.match(/../g) ?? []).map(h => parseInt(h, 16)), ...(sigar ? kisa : new TextEncoder().encode(yazi))];
  const k = kontrol(govde);
  return btoa(String.fromCharCode(k >> 8, k & 255, ...govde)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') + SON;
}

/** Eksik, bozuk ya da yabancı linkte null döner */
export function ac(parca, turSayisi) {
  try {
    const temiz = parca.match(/^[\w-]+/)[0]; // linkin ardına yapışan nokta ya da parantez atılır
    if (!temiz.endsWith(SON) || temiz.length > 4000) return null;
    const b = Uint8Array.from(atob(temiz.slice(0, -1).replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    const g = b.subarray(2), adet = g[1], tur = ESKI[g[0]] ?? HARFSIZ[g[0]] ?? g[0];
    if (kontrol(g) !== ((b[0] << 8) | b[1]) || ![KISA, UTF8].includes(tur) || !adet || adet > SINIR.sus) return null;
    const onalti = Array.from(g.subarray(4), n => n.toString(16).padStart(2, '0')).join('');
    let i = 0;
    const susler = Array.from({ length: adet }, () => {
      const n = parseInt(onalti.slice(i, i += 5), 16), s = { tur: n >> 16, u: ((n >> 8) & 255) / 255, v: (n & 255) / 255 };
      if (s.tur === HARF && g[0] >= KISA) s.harf = HARFLER[parseInt(onalti.slice(i, i += 2), 16)];
      return s;
    });
    const son = 4 + Math.ceil(i / 2);
    if (g.length < son || susler.some(s => (s.tur === HARF ? !s.harf : s.tur >= turSayisi))) return null;
    const cozucu = tur === KISA ? turkce : new TextDecoder('utf-8', { fatal: true });
    const [kime = '', not = '', kimden = ''] = cozucu.decode(g.subarray(son)).split('\0');
    const t = new Date(ILK_GUN + ((g[2] << 8) | g[3]) * GUN);
    return { susler, eski: g[0] in ESKI, tarih: new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()), kime: kime.slice(0, SINIR.kime), not: not.slice(0, SINIR.not), kimden: kimden.slice(0, SINIR.kimden) };
  } catch { return null; }
}
