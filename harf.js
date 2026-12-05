// Harf süsleri: dolabın yanındaki madalyona basınca dolapta harfler belirir, her biri elle alınıp ağaca asılır.
// Madalyonu, yazı tipini ve renkleri ChatGPT seçti: bordo alan, fildişi-altın harf, koyu kenar, Fraunces Black.
import { HARFLER } from './harf-listesi.js';
export { HARFLER };
export const ALFABE = HARFLER.slice(0, 29); // dolapta görünenler; Q, W, X ve rakamlar eski linkler için listede kalır
const MERKEZ = 0.575, BOY = 0.38, KONTUR = 0.045; // resim boyuna, kontur harf boyuna oranla
const yaziTipi = document.fonts.load('900 100px Fraunces', 'AĞİŞ').catch(() => {});

/** Boş madalyonun ortasına harfi yazar */
export async function harfResmi(bos, harf) {
  await yaziTipi;
  const c = document.createElement('canvas');
  c.width = bos.naturalWidth; c.height = bos.naturalHeight;
  const x = c.getContext('2d'), h = c.height, boy = h * BOY;
  x.drawImage(bos, 0, 0);
  x.font = `900 ${Math.round(boy * 1.32)}px Fraunces, Georgia, serif`;
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const m = x.measureText(harf), ust = m.actualBoundingBoxAscent, alt = m.actualBoundingBoxDescent;
  const k = Math.min(boy / (ust + alt), c.width * 0.5 / m.width); // Ğ, İ, Ş gibi işaretli harfler ve geniş harfler sığsın
  x.save();
  x.translate(c.width / 2, h * MERKEZ + (ust - alt) * k / 2);
  x.scale(k, k);
  x.lineJoin = 'round';
  x.lineWidth = boy / k * KONTUR * 2; x.strokeStyle = '#350b17'; x.strokeText(harf, 0, 0);
  const g = x.createLinearGradient(0, -ust, 0, alt); // yaldız: üstte fildişi, altta altın
  g.addColorStop(0, '#fff8e2'); g.addColorStop(0.55, '#fff1ce'); g.addColorStop(1, '#e8c272');
  x.fillStyle = g; x.fillText(harf, 0, 0);
  x.restore();
  return c;
}
