// Dönen ağaç: açılış sayfası, süsleme ve kartpostal aynı ağacı kullanır. Tek resim döndürülmez: boyanmış dallar 3B bir
// koninin çevresine dizilir, her karede uzaktan yakına sırayla çizilir. Süsler ve ışıklar da aynı sıraya girer, arkaya geçince saklanır.
// Ölçüler ağaç boyuna oranladır. y: 0 tepe, 1 yer. yön: ağacın çevresindeki açı, sin > 0 öne bakar.
const EGIM = 0.3;                 // kameranın yukarıdan bakışı, radyan
const DAL = { w: 512, h: 246, sapX: 6, sapY: 44 }; // dallar.webp: alt alta dört dal, sapları solda
const TON = 6;                    // arkadan öne kaç ayrı koyulukta dal hazırlanır
const ce = Math.cos(EGIM), se = Math.sin(EGIM);
export const BUYUME = 1.5;        // ağacın belirme süresi, saniye
export const ORAN = 0.78;         // ağacın eni / boyu
export const DONME_HIZI = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.32; // radyan/saniye
export const ALTIN_ACI = Math.PI * (3 - Math.sqrt(5));
export const EN_ALT = 0.8, EN_UST = 0.07; // süs asılabilen yükseklikler

export const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
export const yumusak = t => t * t * (3 - 2 * t);
export const yeni = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Her açılışta aynı ağaç çıksın
let tohum = 7;
const rast = (a, b) => { tohum = (tohum * 16807) % 2147483647; return a + (b - a) * tohum / 2147483647; };
export const yaricap = y => 0.03 + 0.43 * y ** 1.02; // ağaç boyuna oranla

function isikResmi(duraklar, b = 64) {
  const c = yeni(b, b), x = c.getContext('2d'), g = x.createRadialGradient(b / 2, b / 2, 0, b / 2, b / 2, b / 2);
  duraklar.forEach(([k, r]) => g.addColorStop(k, r));
  x.fillStyle = g; x.fillRect(0, 0, b, b);
  return c;
}
export const ISIK = isikResmi([[0, '#fffbe6'], [0.12, '#ffedb0'], [0.25, '#ffcf6a88'], [0.55, '#ffb84a26'], [1, '#ffb04000']]);
const GOLGE = isikResmi([[0, '#3a2a1c70'], [0.45, '#3a2a1c38'], [1, '#3a2a1c00']], 256);

/** Süsün asıldığı yer. yön, ağacın o anki dönüşü eklenmiş açıdır */
export const yuzey = (y, yon, r = yaricap(y) * 0.98) => ({ x: Math.cos(yon) * r, y: y * ce + Math.sin(yon) * r * se, on: Math.sin(yon) });
/** Ekrandaki noktanın ağacın ön yüzünde denk geldiği yer; ağaçtan uzaksa null. Az dışarıdaki nokta en yakın dala gider */
export function yuzeyBul(px, py, yakin = 0.085) {
  const on = y => Math.sqrt(Math.max(0, (yaricap(y) * 0.98) ** 2 - px * px)) * se;
  let a = EN_UST, b = EN_ALT;
  if (py < -0.03 || py > EN_ALT * ce + on(EN_ALT) + yakin) return null;
  for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (m * ce + on(m) < py) a = m; else b = m; }
  const r = yaricap(a) * 0.98;
  return Math.abs(px) > r + yakin ? null : { y: a, yon: Math.acos(sinirla(px / r, -1, 1)) };
}

/** Kendi kendine dönen, tutulup çevrilebilen, bırakınca yavaşlayan açı */
export class Donus {
  aci = 0.4; hiz = DONME_HIZI; tutan = null;
  tut(id, x) { this.tutan = { id, x, t: performance.now() }; this.hiz = 0; }
  cevir(id, x, B) {
    if (this.tutan?.id !== id) return false;
    const simdi = performance.now(), d = (x - this.tutan.x) / (B * 0.3), dt = Math.max(4, simdi - this.tutan.t) / 1000;
    this.aci -= d; this.hiz = sinirla(this.hiz * 0.6 + d / dt * 0.4, -9, 9);
    this.tutan = { id, x, t: simdi };
    return true;
  }
  birak(id) { if (this.tutan?.id === id) this.tutan = null; }
  ilerlet(dt, hedef = DONME_HIZI, cabuk = 1.3) {
    if (this.tutan) { if (performance.now() - this.tutan.t > 120) this.hiz = 0; return; }
    this.hiz += (hedef - this.hiz) * Math.min(1, dt * cabuk);
    this.aci -= this.hiz * dt;
  }
}

/** Dalların ekrandaki boyuna küçültülmüş, arkaya doğru koyulaşan kopyaları. [ton][dal] */
function dallariHazirla(resim, en) {
  const w = Math.min(DAL.w, Math.ceil(en)), h = Math.round(w * DAL.h / DAL.w);
  return Array.from({ length: TON }, (_, t) => Array.from({ length: 4 }, (_, i) => {
    const c = yeni(w, h), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(resim, 0, i * resim.naturalHeight / 4, resim.naturalWidth, resim.naturalHeight / 4, 0, 0, w, h);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = `rgba(18,44,34,${0.62 * (1 - t / (TON - 1)) ** 1.2})`;
    x.fillRect(0, 0, w, h);
    return c;
  }));
}

function agaciDiz() {
  const p = [];
  const KAT = 18;
  for (let k = 0; k < KAT; k++) {
    const y = 0.075 + 0.685 * (k / (KAT - 1)) ** 0.92, adet = Math.round(6 + 9 * y), kay = k * ALTIN_ACI;
    for (let i = 0; i < adet; i++) {
      const yy = y + rast(-0.014, 0.014);
      p.push({ tur: 'dal', y: yy, yon: kay + (i + rast(-0.22, 0.22)) / adet * 2 * Math.PI, boy: yaricap(yy) * rast(0.95, 1.16), sark: 0.12 + 0.36 * yy + rast(-0.07, 0.07), dal: Math.floor(rast(0, 4)), isik: rast(-0.26, 0.2), faz: rast(0, 6.28) });
    }
  }
  // Tepe sürgünü: dik duran birkaç kısa dal
  for (let i = 0; i < 12; i++) p.push({ tur: 'dal', y: 0.066 + 0.05 * i / 11, yon: i * ALTIN_ACI, boy: 0.034 + 0.03 * i / 11, sark: -3 + 2.7 * i / 11, dal: i % 4, isik: 0.05, faz: i });
  for (let i = 0; i < 150; i++) {
    const y = 0.08 + 0.68 * Math.sqrt((i + 0.5) / 150);
    p.push({ tur: 'isik', y, yon: i * ALTIN_ACI, r: yaricap(y) * rast(0.82, 1.02), faz: rast(0, 6.28), hiz: rast(0.6, 1.8), b: rast(0.75, 1.3) });
  }
  return p;
}

/** Her ekran kendi ağacını kurar; dalların hazır kopyaları ekran boyuna göre saklanır */
export class Agac3B {
  parcalar = agaciDiz(); en = 0;
  constructor(dalResmi, agacResmi) { this.dalResmi = dalResmi; this.agacResmi = agacResmi; }
  /** yer: { ox, oy, B } tepe noktası ve boy, piksel. ekler: [{ y, yon, r?, one?, ciz(q) }] süsler; q ekrandaki yer, q.on öne bakış */
  ciz(x, t, { ox, oy, B }, donus, yas, ekler, parla = 0) {
    const en = B * 0.43 * x.getTransform().a;
    if (!this.en || Math.abs(Math.min(en, DAL.w) / Math.min(this.en, DAL.w) - 1) > 0.12) { this.dallar = dallariHazirla(this.dalResmi, en); this.en = en; }
    const buyu = yumusak(sinirla(yas / BUYUME, 0, 1)), gw = B * 0.82 * buyu, A = this.agacResmi;
    x.drawImage(GOLGE, ox - gw / 2, oy + B * 0.985 - gw * 0.065, gw, gw * 0.13);
    const bw = B * 0.085, bh = B * 0.1; // gövde
    x.globalAlpha = buyu;
    x.drawImage(A, A.naturalWidth * 0.45, A.naturalHeight * 0.93, A.naturalWidth * 0.1, A.naturalHeight * 0.07, ox - bw / 2, oy + B * 1.005 - bh, bw, bh);
    // Tepe sürgünü de boyanmış ağaçtan; dibini dallar örter
    x.drawImage(A, A.naturalWidth * 0.44, 0, A.naturalWidth * 0.12, A.naturalHeight * 0.085, ox - B * 0.044, oy - B * 0.018, B * 0.088, B * 0.095);
    x.globalAlpha = 1;
    const sira = this.parcalar.concat(ekler);
    for (const p of sira) {
      p.on = Math.sin(p.yon + donus);
      // Dalın sırası ortasına göre; süs ve ışık dalın ucunda durduğu için bir parça öne alınır
      p.z = p.tur === 'dal' ? p.on * p.boy * 0.62 * ce - p.y * se : p.on * (p.r ?? yaricap(p.y) * 0.98) * ce - p.y * se * 0.94 + (p.one ?? 0.028);
    }
    sira.sort((a, b) => a.z - b.z);
    for (const p of sira) {
      const a = p.yon + donus;
      if (p.tur === 'dal' && p.on < -0.6 && p.y > 0.15 && yas > BUYUME) continue; // tam arkadaki dal öndekilerin altında kalır
      if (p.tur === 'dal') this.dalCiz(x, t, p, a, ox, oy, B, yas);
      else {
        const q = yuzey(p.y, a, p.r);
        q.x = ox + q.x * B; q.y = oy + q.y * B;
        if (p.ciz) { if (p.on > -0.6) p.ciz(q); continue; }
        const yan = sinirla((yas - BUYUME * 0.8 - (1 - p.y) * 0.9) * 2, 0, 1) * sinirla(p.on * 1.6 + 0.75, 0, 1), b = B * 0.044 * p.b * (1 + parla * 0.5);
        if (!yan) continue;
        x.globalAlpha = Math.min(1, yan * (0.62 + 0.38 * Math.sin(t * p.hiz + p.faz) + parla * 0.4));
        x.drawImage(ISIK, q.x - b / 2, q.y - b / 2, b, b);
        x.globalAlpha = 1;
      }
    }
  }
  dalCiz(x, t, p, a, ox, oy, B, yas) {
    const k = yumusak(sinirla((yas / BUYUME - (1 - p.y) * 0.6) / 0.4, 0, 1));
    if (!k) return;
    // Dalın yönü ekrana izdüşürülür: öne bakan dal kısalıp aşağı, yandaki dal uzayıp dışa bakar
    const n = Math.hypot(1, p.sark), c = Math.cos(a) / n, d = p.sark / n, s = p.on / n;
    const vx = c, vy = d * ce + s * se, uzun = Math.max(0.5, Math.hypot(vx, vy)) * p.boy * B * k * 1.06;
    const aci = Math.atan2(vy, vx) + Math.sin(t * 0.9 + p.faz) * 0.012;
    const on = (p.on + 1) / 2, ton = sinirla(Math.round((0.18 + on * 0.82 + p.isik) * (TON - 1)), 0, TON - 1);
    const resim = this.dallar[ton][p.dal], kalin = p.boy * B * k * DAL.h / DAL.w * (1.1 + 0.35 * Math.max(0, p.on));
    const by = p.y - 0.035 * (p.sark > 0 ? 1 : 0);
    x.save();
    x.translate(ox, oy + by * ce * B);
    x.rotate(aci);
    // Sağa bakan dal düz, sola bakan ters çizilir; tam öndeyken ikisi birbirine karışarak değişir
    const yon = sinirla(Math.cos(a) / 0.3, -1, 1);
    for (const [isaret, alfa] of yon >= 0 ? [[1, 1], [-1, 1 - yon]] : [[-1, 1], [1, 1 + yon]]) {
      if (alfa <= 0.02) continue;
      x.globalAlpha = alfa;
      x.save(); x.scale(1, isaret);
      x.drawImage(resim, -DAL.sapX / DAL.w * uzun, -DAL.sapY / DAL.h * kalin, uzun, kalin);
      x.restore();
    }
    x.restore();
  }
}
