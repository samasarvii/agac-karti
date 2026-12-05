// El olaylarını süs alma ve takmaya bağlar. Kamera olmadan, kayıtlı ölçümlerle de denenebilir.
import { ElIzleyici, AYAR } from './tutma.js';
import { sahne, tut, tasi, birak, bolge, harfNoktasinda, harfleriAcKapa, cevirmeyeBasla, cevir, cevirmeyiBitir, ceviriyor } from './agac.js';

export const izleyici = new ElIzleyici();
// Yolda yanlışlıkla düşmesin: ağaçta ve dolapta çabuk, ikisinin arasında geç bırakır.
// [parmaklar belirgin açık, az açık] iken beklenen süre, ms
const SURE = { agac: [AYAR.BIRAKMA_MS, 330], dolap: [200, 330], yol: [400, 1300] };

let ceviren = null;
const CEVIRME_BEKLE = 140; // ms: parmaklar kapanırken yakındaki süse öncelik verilsin

export function elleriIsle(bulunan, simdi, H) {
  const olaylar = [];
  const olaylarHam = izleyici.guncelle(bulunan, simdi, H, id => sahne.tutulan.has(id), (el, belirgin) => SURE[bolge(el.x, el.y)][belirgin ? 0 : 1]);
  for (const { tur, el } of olaylarHam) {
    const tasiyor = sahne.tutulan.has(el.id);
    if (tur === 'tut' || tur === 'dur') {
      if (ceviriyor(el.id)) continue;
      if (!tasiyor && tur === 'tut' && harfNoktasinda(el.x, el.y)) { el.kapandi = -Infinity; harfleriAcKapa(); olaylar.push(['harfler', el.id]); continue; }
      // Takılmış süsü sökmek için parmakların önce belirgin açılmış olması gerekir; yeni takılan hemen geri gelmesin
      const agactan = tur === 'tut' && el.acildi > 250 && simdi - (el.birakti ?? -1e9) > 700;
      if (!tasiyor && tut(el.id, el.x, el.y, H * 0.035, agactan)) {
        el.kapandi = -Infinity; // bir birleştirmeyle tek süs
        el.durma = 0;
        olaylar.push(['tuttu', el.id, sahne.tutulan.get(el.id).s.ad]);
      } else if (!tasiyor && tur === 'tut' && simdi - el.kapandi > CEVIRME_BEKLE && bolge(el.x, el.y) === 'agac') {
        cevirmeyeBasla(el.id, el.x); // boş dalı tutan el ağacı çevirir
        olaylar.push(['cevirdi', el.id]);
      }
    } else if (tasiyor) {
      el.birakti = simdi;
      olaylar.push([tur, el.id, birak(el.id)]);
    }
  }
  for (const el of izleyici.eller) {
    tasi(el.id, el.x, el.y);
    if (ceviriyor(el.id)) { if (el.kapali) cevir(el.id, el.x); else cevirmeyiBitir(el.id); }
  }
  if (ceviren !== null && !izleyici.eller.some(el => el.id === ceviren)) cevirmeyiBitir(ceviren); // el görüntüden çıktı
  ceviren = izleyici.eller.find(el => ceviriyor(el.id))?.id ?? null;
  return olaylar;
}
