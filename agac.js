import { devamEt, cingirdat, bastan } from './ses.js';
import { HARFLER, ALFABE, harfResmi } from './harf.js';
import { Agac3B, Donus, BUYUME, DONME_HIZI, EN_ALT, ISIK, ORAN, sinirla, yumusak, yuzey, yuzeyBul } from './agac3b.js';

// Süsler. boy: ağaç boyuna oranla. tutma: askının resimdeki yeri (0-1), süs buradan sallanır.
// tepe: ağacın ucuna yaklaşınca yerine oturur. duz: yassı süs, ağaç dönerken yandan incelir.
const SUSLER = [
  { ad: 'top-cicekli', boy: 0.12, tutma: [0.5, 0.03] },
  { ad: 'top-cizgili', boy: 0.125, tutma: [0.5, 0.08] },
  { ad: 'damla', boy: 0.14, tutma: [0.5, 0.02] },
  { ad: 'can', boy: 0.12, tutma: [0.49, 0.03] },
  { ad: 'yildiz', duz: true, boy: 0.15, tutma: [0.5, 0.8], rafTutma: [0.5, 0.04], tepe: true },
  { ad: 'baston', duz: true, boy: 0.13, tutma: [0.68, 0.03] },
  { ad: 'kurdele-pembe', duz: true, boy: 0.13, tutma: [0.5, 0.26], tepe: true },
  { ad: 'kurabiye', duz: true, boy: 0.115, tutma: [0.5, 0.03] },
  { ad: 'kurdele-cizgili', duz: true, boy: 0.13, tutma: [0.5, 0.24], tepe: true },
];
const BELIRME = BUYUME + 0.4; // süslemenin başlayabildiği an, saniye
const EN_FAZLA_YERDE = 45;
const EN_FAZLA_SUS = 120;

const rast = (a, b) => a + Math.random() * (b - a);
const sec = d => d[Math.floor(Math.random() * d.length)];
const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Büyük görseller her karede yeniden küçültülmesin: ekrandaki boyutlarıyla bir kez hazırlanıp saklanır
const hazirlar = new Map();
function hazir(kaynak, w, h) {
  w = Math.max(1, Math.round(w * yogunluk)); h = Math.max(1, Math.round(h * yogunluk));
  let c = hazirlar.get(kaynak);
  if (c?.width === w && c.height === h) return c;
  c = tuval(w, h);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(kaynak, 0, 0, w, h);
  hazirlar.set(kaynak, c);
  return c;
}

let yogunluk = 1, agac3b, harfBos, harfDugme, HARF_SUSLERI = [], harfAcik = false, puskul, askilik, askiGolge, dikey, yas = 0, G = 1, H = 1;
export let kagit;
export const sahne = { takili: [], yerde: [], dusen: [], donen: [], sim: [], tutulan: new Map() };
let notalar = [], parla = 0;

async function yukle(ad, uzanti) {
  const r = new Image();
  // decode() değil: sayfa arka plandaki sekmede açılınca hiç bitmiyor, zarf açılmıyordu
  await new Promise((tamam, olmadi) => { r.onload = tamam; r.onerror = () => olmadi(new Error(`${ad} yüklenemedi`)); r.src = `gorseller/${ad}.${uzanti}`; });
  return r;
}

export async function gorselleriYukle() {
  let agac, dallar;
  [kagit, agac, dallar, puskul, askilik, harfBos, dikey] = await Promise.all([yukle('kagit', 'jpg'), yukle('agac', 'webp'), yukle('dallar', 'webp'), yukle('puskul', 'webp'), yukle('askilik', 'webp'), yukle('harf', 'webp'), yukle('dikey-dolap', 'webp')]);
  await Promise.all(SUSLER.map(async s => susHazirla(s, await yukle(s.ad, 'webp'))));
  // Harf süsleri baştan hazırlanır ki dolapta hemen görünsün
  HARF_SUSLERI = await Promise.all(ALFABE.split('').map(harfSusu));
  harfDugme = HARF_SUSLERI[0];
  const pr = puskul, px = (puskul = tuval(pr.naturalWidth + 60, pr.naturalHeight + 60)).getContext('2d');
  px.shadowColor = '#0009'; px.shadowBlur = 18; px.shadowOffsetY = 7;
  px.drawImage(pr, 30, 30);
  // Askılığın gölgesi bir kez çizilir. Arkası saydam olduğu için gölge yalnızca dışına düşsün
  askiGolge = tuval(askilik.naturalWidth + 120, askilik.naturalHeight + 120);
  const g = askiGolge.getContext('2d');
  g.shadowColor = '#2a1a1290'; g.shadowBlur = 36; g.shadowOffsetY = 14;
  g.drawImage(askilik, 60, 60);
  // İçini gölgesiz yeniden çiz ki arkadaki el net görünsün
  const gw = askilik.naturalWidth, gh = askilik.naturalHeight;
  g.shadowColor = 'transparent';
  g.beginPath(); g.rect(60 + gw * 0.05, 60 + gh * 0.1, gw * 0.9, gh * 0.86); g.clip();
  g.clearRect(0, 0, gw + 120, gh + 120);
  g.drawImage(askilik, 60, 60);
  agac3b = new Agac3B(dallar, agac);
}

function susHazirla(s, r) {
  s.w = r.naturalWidth ?? r.width; s.h = r.naturalHeight ?? r.height;
  // Gölge bir kez çizilir, her karede yeniden hesaplanmaz
  s.pay = Math.round(s.h * 0.08);
  s.resim = tuval(s.w + s.pay * 2, s.h + s.pay * 2);
  const x = s.resim.getContext('2d', { willReadFrequently: true });
  x.drawImage(r, s.pay, s.pay);
  s.simler = simYerleri(x.getImageData(s.pay, s.pay, s.w, s.h));
  x.clearRect(0, 0, s.resim.width, s.resim.height);
  x.shadowColor = '#14261a8c'; x.shadowBlur = s.pay * 0.7; x.shadowOffsetX = s.pay * 0.2; x.shadowOffsetY = s.pay * 0.35;
  x.drawImage(r, s.pay, s.pay);
  return s;
}
// Harf süsleri gerektikçe hazırlanır, aynı harf bir kez
const harfler = new Map();
export function harfSusu(h) {
  if (!harfler.has(h)) harfler.set(h, harfResmi(harfBos, h).then(r => susHazirla({ ad: 'harf', harf: h, boy: 0.12, tutma: [0.5, 0.02] }, r)));
  return harfler.get(h);
}

// Simler süsün açık ve sıcak renkli (altın, krem) yerlerinde parlasın
function simYerleri({ data, width: w, height: h }) {
  const yerler = [];
  for (let i = 0; i < 4000 && yerler.length < 26; i++) {
    const px = Math.floor(Math.random() * w), py = Math.floor(Math.random() * h), k = (py * w + px) * 4;
    const parlak = data[k] * 0.5 + data[k + 1] * 0.5;
    if (data[k + 3] < 250 || Math.random() > (parlak / 255) ** 3) continue;
    yerler.push({ u: px / w, v: py / h, hiz: rast(1.2, 3.4), faz: rast(0, 6.28), b: rast(0.5, 1.25) });
  }
  return yerler;
}

// ---- Yerleşim: yatay ekranda süsler solda, ağaç sağda; dikey ekranda süsler sağ kenarda ince bir dolapta ----
const yatay = () => G > H * 1.05;
let kartta = false, gelecek = []; // kartpostalda yalnızca ağaç çizilir
function agacYeri() {
  const oran = ORAN;
  if (kartta) {
    const h = Math.min(H * 0.86, G * 0.92 / oran), w = h * oran;
    return { x: (G - w) / 2, y: (H - h) * 0.72, w, h };
  }
  if (!yatay()) { // dolabın solunda, ekranın alt yarısında: yüz üstte açık kalır
    const bos = G - dikeyEn() - G * 0.05, h = Math.min(H * 0.62, bos * 1.02 / oran), w = h * oran;
    return { x: bos / 2 - w / 2, y: H * 0.93 - h, w, h };
  }
  const h = Math.min(H * 0.86, G * 0.5 / oran), w = h * oran;
  return { x: Math.min(G * 0.8, G * 0.985 - w / 2) - w / 2, y: H * 0.985 - h, w, h };
}
// Dikey dolap resmi (gorseller/dikey-dolap.webp): köşeler olduğu gibi, kenarlar uzatılarak çizilir
const DIKEY = { w: 369, h: 1521, yan: 0.24, ust: 0.13, alt: 0.075, kenar: 40, icUst: 152, icAlt: 38 };
const dikeyEn = () => Math.min(G * 0.22, H * 0.12); // süsler açıkken; harfler açıkken iki katı
const dikeyOlcek = () => dikeyEn() / DIKEY.w;
function dolapIci() {
  const r = askilikYeri(), k = dikeyOlcek();
  const ix = r.x + DIKEY.kenar * k, iy = r.y + DIKEY.icUst * k;
  return { ix, iy, iw: r.w - 2 * DIKEY.kenar * k, ih: r.y + r.h - DIKEY.icAlt * k - iy };
}
// Askılık resminin içindeki üç çubuğun yeri (resme oranla)
const CUBUK = [0.171, 0.416, 0.663], IC = [0.09, 0.91];
function askilikYeri() {
  if (!yatay()) { // telefonda sağ kenarda, yüksekliğin ortasında: el kadrajın altına inmesin
    const w = dikeyEn() * (harfAcik ? 2 : 1), h = H * 0.6;
    return { x: G - G * 0.025 - w, y: H * 0.14, w, h };
  }
  const oran = askilik.naturalWidth / askilik.naturalHeight;
  const h = Math.min(H * 0.76, G * 0.34 / oran), w = h * oran;
  return { x: G * 0.025, y: H * 0.12 + (H * 0.76 - h) / 2, w, h };
}
/** Dolabın yanında asılı madalyon: basınca dolapta harfler belirir, yine basınca süsler geri gelir */
export function harfNoktasi() {
  const a = askilikYeri();
  if (!yatay()) { // telefonda dolabın altına asılı
    const h = Math.min(dikeyEn() * 0.85, H * 0.09), w = h * 354 / 440;
    return { x: a.x + a.w - dikeyEn() / 2, y: a.y + a.h + h * 0.18, w, h, alt: true };
  }
  const bos = G - a.x - a.w, h = Math.min(a.h * 0.2, G * 0.07), w = h * 354 / 440;
  return { x: a.x + a.w + w * 0.62, y: a.y + a.h * 0.2, w, h, yan: bos > w * 1.25 };
}
// Harfler açıkken dolabın içi kâğıtla örtülür, harfler sıra sıra ipe asılır
const HARF_IC = [0.075, 0.105, 0.925, 0.95];
function harfDuzeni() {
  if (!yatay()) return { ...dolapIci(), sutun: 3, sira: Math.ceil(ALFABE.length / 3) };
  const a = askilikYeri(), [x0, y0, x1, y1] = HARF_IC;
  return { ix: a.x + x0 * a.w, iy: a.y + y0 * a.h, iw: (x1 - x0) * a.w, ih: (y1 - y0) * a.h, sutun: 6, sira: 5 };
}
export function harfYeri(i) {
  const { ix, iy, iw, ih, sutun, sira } = harfDuzeni(), g = iw / sutun, s = ih / sira;
  return { x: ix + g * (i % sutun + 0.5), y: iy + Math.floor(i / sutun) * s + s * 0.1, h: Math.min(s * 0.86, g * 1.2) };
}
export function harfleriAcKapa() { harfAcik = !harfAcik; cingirdat(); }
export const harfleriGosteriyor = () => harfAcik;
export const harfNoktasinda = (x, y) => { if (!harfDugme || yas < BELIRME) return false; const n = harfNoktasi(); return Math.hypot(x - n.x, y - n.y - n.h * 0.5) < n.h * 0.62; };
function rafYeri(i) {
  if (!yatay()) { // tek sütun: her süs kendi çubuğuna asılı
    const { ix, iy, iw, ih } = dolapIci(), s = ih / SUSLER.length;
    return { x: ix + iw / 2, y: iy + i * s + s * 0.08, h: Math.min(iw * 1.1, s * 1.15), cubuk: iy + i * s };
  }
  const a = askilikYeri(), g = (IC[1] - IC[0]) * a.w / 3;
  return { x: a.x + IC[0] * a.w + g * (i % 3 + 0.5), y: a.y + CUBUK[Math.floor(i / 3)] * a.h, h: Math.min(g, (CUBUK[1] - CUBUK[0]) * a.h) * 1.02 };
}
const rafBoyu = (s, yer) => yer.h * 0.76 * Math.min(1, s.h / s.w > 1 ? 1 : s.h / s.w);
const agacBoyu = (s, y) => agacYeri().h * s.boy * (0.82 + 0.36 * sinirla(y, 0, 1));
const merkez = () => { const a = agacYeri(); return { ox: a.x + a.w / 2, oy: a.y, B: a.h }; };
const UC = 0.035; // yıldızın oturduğu tepe noktası
const donus = new Donus();
// Ağaç süslerken ve kartta hep aynı açıda durur; süsler astığın yerde kalır.
// Yalnızca dönen ağaçta süslenmiş eski kartlarda, arkadaki süsler görünsün diye döner.
const SABIT_ACI = donus.aci;
const gorunur = o => o.tepede || Math.sin(o.yon + SABIT_ACI) > -0.05;
const sabitMi = () => !kartta || (sahne.takili.every(gorunur) && gelecek.every(gorunur));
const ekranda = o => {
  const { ox, oy, B } = merkez(), q = o.tepede ? { x: 0, y: UC, on: 1 } : yuzey(o.y, o.yon + donus.aci);
  return { x: ox + q.x * B, y: oy + q.y * B, on: q.on };
};
/** Ekrandaki noktaya en yakın dal; ağaçtan uzaksa null */
const dalBul = (x, y) => { const { ox, oy, B } = merkez(); return yuzeyBul((x - ox) / B, (y - oy) / B); };
// Süsün gövdesinin ortası; askıdan değil süsün kendisinden de tutulabilsin
const govde = (s, p, boy, aski = s.tutma) => ({ x: p.x + (0.5 - aski[0]) * boy * s.w / s.h, y: p.y + (0.5 - aski[1]) * boy });

// ---- Tutma, taşıma, bırakma (el ve fare aynı işlevleri kullanır) ----
function altindaki(x, y, pay, agactan = true) {
  let en = null, enUzak = Infinity;
  const dene = (tur, i, s, p, boy) => {
    const g = tur === 'yerde' ? p : govde(s, p, boy, tur === 'raf' ? s.rafTutma : undefined), d = Math.min(Math.hypot(x - g.x, y - g.y), Math.hypot(x - p.x, y - p.y));
    if (d < boy * 0.55 + (tur === 'agac' ? 0 : pay) && d < enUzak) { en = { tur, i }; enUzak = d; }
  };
  if (harfAcik) HARF_SUSLERI.forEach((s, i) => { const yer = harfYeri(i); dene('harf', i, s, yer, yer.h); });
  else SUSLER.forEach((s, i) => { const yer = rafYeri(i); dene('raf', i, s, yer, rafBoyu(s, yer)); });
  sahne.donen.forEach((o, i) => dene('donen', i, o.s, o, o.boy));
  sahne.yerde.forEach((o, i) => dene('yerde', i, o.s, o, o.boy * 0.9));
  if (agactan) sahne.takili.forEach((o, i) => { const p = ekranda(o); if (p.on > -0.05) dene('agac', i, o.s, p, agacBoyu(o.s, o.y) * 0.85); });
  return en;
}
export function tut(id, x, y, pay = 0, agactan = true) {
  if (yas < BELIRME * 0.8) return false;
  const a = altindaki(x, y, pay, agactan);
  if (!a) return false;
  const eski = a.tur === 'agac' ? sahne.takili.splice(a.i, 1)[0] : null;
  const ucan = a.tur === 'donen' || a.tur === 'yerde' ? sahne[a.tur].splice(a.i, 1)[0] : null;
  const s = eski?.s ?? ucan?.s ?? (a.tur === 'harf' ? HARF_SUSLERI : SUSLER)[a.i];
  const p = eski ? ekranda(eski) : ucan ?? (a.tur === 'harf' ? harfYeri(a.i) : rafYeri(a.i));
  const boy = eski ? agacBoyu(s, eski.y) : ucan?.boy ?? (a.tur === 'harf' ? p.h : rafBoyu(s, p));
  sahne.tutulan.set(id, { s, x: p.x, y: p.y, hx: x, hy: y, boy, aci: 0, hiz: 0, yas: 0 });
  cingirdat();
  return true;
}
export function tasi(id, x, y) {
  const o = sahne.tutulan.get(id);
  if (o) { o.hx = x; o.hy = y; }
}
const tepeyeYakin = (x, y) => { const { ox, oy, B } = merkez(); return Math.hypot(x - ox, y - oy - UC * B) < B * 0.085; };
/** Ekrandaki nokta nerede: 'agac', 'dolap' ya da ikisinin arası 'yol' */
export function bolge(x, y) {
  const r = askilikYeri();
  if (tepeyeYakin(x, y) || dalBul(x, y)) return 'agac';
  return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h ? 'dolap' : 'yol';
}
export function birak(id) {
  const o = sahne.tutulan.get(id);
  if (!o) return null;
  sahne.tutulan.delete(id);
  const tepede = o.s.tepe && tepeyeYakin(o.hx, o.hy), dal = tepede ? { y: 0, yon: 0 } : dalBul(o.hx, o.hy);
  if (dal) {
    tak({ s: o.s, y: dal.y, yon: dal.yon - donus.aci, tepede, aci: o.aci, hiz: o.hiz, bx: o.x, by: o.y });
    return 'takildi';
  }
  if (bolge(o.hx, o.hy) === 'dolap' && (o.s.harf ? harfAcik : !harfAcik)) { // yavaşça askılığa süzülür
    sahne.donen.push({ ...o, yas: 0, bx: o.x, by: o.y, bboy: o.boy });
    return 'dondu';
  }
  yereBirak(o);
  return 'dustu';
}
function tak({ s, y, yon, tepede = false, aci = 0, hiz = 0, bx, by }) {
  const o = { s, y, yon, tepede, aci, hiz: hiz + rast(-1.5, 1.5), yas: 0, kx: 0, ky: 0 }, p = ekranda(o);
  if (bx !== undefined) { o.kx = bx - p.x; o.ky = by - p.y; } // bırakıldığı yerden dalına kayar
  sahne.takili.push(o);
  if (sahne.takili.length > EN_FAZLA_SUS) sahne.takili.shift();
  if (p.on > -0.2) simSac(p.x, p.y + agacBoyu(s, y) * 0.35, agacYeri().h * 0.12);
  notalar.push(...devamEt().map(n => n + yas));
}

// ---- Ağacı çevirme: boş dala basıp sürükleyince (fare, parmak ya da kameradaki el) ----
export const cevirmeyeBasla = (id, x) => { if (!sabitMi()) donus.tut(id, x); };
export const cevir = (id, x) => donus.cevir(id, x, agacYeri().h);
export const cevirmeyiBitir = id => donus.birak(id);
export const ceviriyor = id => donus.tutan?.id === id;
export const donusAcisi = () => donus.aci;

// ---- Boşluğa bırakılan süsler düşer, ekranın altında üst üste birikir; oradan geri alınabilir ----
const yerCapi = o => o.boy * 0.43 * Math.min(1, Math.sqrt(o.s.w / o.s.h)); // çarpışmada her süs bir top sayılır
function yereBirak(o) {
  const g = govde(o.s, o, o.boy);
  sahne.yerde.push({ s: o.s, x: g.x, y: g.y, vx: sinirla(o.hvx ?? 0, -900, 900) * 0.25, vy: sinirla(o.hvy ?? 0, -500, 500) * 0.4, boy: o.boy, aci: o.aci, yas: 0, carpti: false });
  if (sahne.yerde.length > EN_FAZLA_YERDE) { const e = sahne.yerde.shift(); sahne.dusen.push({ ...e, aski: ORTA, vy: 0, omur: 0.6 }); }
}
const ORTA = [0.5, 0.5];
function yigilt(dt) {
  const L = sahne.yerde, N = 4, h = dt / N, zemin = H - 4;
  for (const o of L) { o.yas += dt; o.boy += (agacBoyu(o.s, 0.6) - o.boy) * Math.min(1, dt * 5); o.r = yerCapi(o); }
  for (let k = 0; k < N; k++) {
    for (const o of L) { o.vy += 1900 * h; o.x += o.vx * h; o.y += o.vy * h; o.degdi = false; }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, u = Math.hypot(dx, dy) || 0.01, ic = a.r + b.r - u;
      if (ic <= 0) continue;
      const nx = u > 0.02 ? dx / u : 0.6, ny = u > 0.02 ? dy / u : 0.8, it = Math.max(0, ic - 0.4) * 0.42;
      a.x -= nx * it; a.y -= ny * it; b.x += nx * it; b.y += ny * it;
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (v < 0) { const g = -v * (v < -90 ? 0.62 : 0.5); a.vx -= nx * g; a.vy -= ny * g; b.vx += nx * g; b.vy += ny * g; carp(a, -v); }
      a.degdi = b.degdi = true;
    }
    for (const o of L) {
      if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx) * 0.4; } else if (o.x > G - o.r) { o.x = G - o.r; o.vx = -Math.abs(o.vx) * 0.4; }
      const alt = zemin - Math.max(o.r, o.boy * 0.45); // uzun süs ekranın altından taşmasın
      if (o.y > alt) { o.y = alt; carp(o, o.vy); o.vy = o.vy > 110 ? -o.vy * 0.34 : 0; o.degdi = true; }
      if (o.degdi) { // yuvarlanır, sürtünmeyle durur
        o.vx *= 1 - h * 2.6;
        if (Math.abs(o.vx) < 5) o.vx = 0;
        o.aci += o.vx / o.r * h;
      }
    }
  }
}
function carp(o, hiz) {
  if (hiz < 260 || o.yas - (o.carpti || -1) < 0.15) return;
  o.carpti = o.yas;
  cingirdat();
  for (let i = 0; i < 7; i++) sahne.sim.push({ x: o.x + rast(-0.5, 0.5) * o.boy, y: o.y + o.r, vx: rast(-70, 70), vy: rast(-110, -20), omur: rast(0.4, 0.9), b: rast(0.8, 2), faz: rast(0, 6), renk: sec(SIM_RENK) });
}

// ---- Kartpostal ----
export const TUR_SAYISI = SUSLER.length;
export function kartKipi(acik) {
  for (const id of [...sahne.tutulan.keys()]) birak(id); // elde kalan süs ağacın üstündeyse takılır
  donus.tutan = null;
  kartta = acik;
  sahne.donen = []; sahne.dusen = []; sahne.sim = [];
}
// Linkte u: çevredeki yeri (tur), v: yüksekliği; v = 0 ağacın tepesi demek
const TAM = 2 * Math.PI;
export const HARF_TURU = 15;
export const agacVerisi = () => sahne.takili.map(o => ({ tur: o.s.harf ? HARF_TURU : SUSLER.indexOf(o.s), harf: o.s.harf, u: ((o.yon / TAM) % 1 + 1) % 1, v: o.tepede ? 0 : o.y / EN_ALT }));
// Ağaç dönmeden önce gönderilen kartlarda u ve v düz resmin üstündeki yerdi; süsler dönen ağacın ön yüzüne konur
function yerine({ tur, u, v, s }, eski) {
  if (!eski) return v ? { s, y: v * EN_ALT, yon: u * TAM } : { s, y: 0, yon: 0, tepede: true };
  if (s.tepe && v < 0.04) return { s, y: 0, yon: 0, tepede: true };
  return { s, ...(yuzeyBul((u - 0.5) * 0.684, sinirla(v, 0.06, 0.92), 1) ?? { y: EN_ALT, yon: 1.57 }) };
}
/** Ağaç yeniden belirir, süsler takıldıkları sırayla tek tek yerine gelir */
export async function agaciKur(susler, eski) {
  susler = await Promise.all(susler.map(async k => ({ ...k, s: k.tur === HARF_TURU ? await harfSusu(k.harf) : SUSLER[k.tur] })));
  sahne.takili = []; yas = 0; bastan();
  const ara = Math.min(0.5, 7 / susler.length);
  gelecek = susler.map((k, i) => ({ an: BELIRME + 0.2 + i * ara, ...yerine(k, eski) }));
  donus.aci = sabitMi() ? SABIT_ACI : Math.PI / 2 - (gelecek.find(o => !o.tepede)?.yon ?? 0) + 0.5;
}
export function temizle() {
  for (const o of sahne.takili) {
    const p = ekranda(o);
    sahne.dusen.push({ ...o, x: p.x, y: p.y, boy: agacBoyu(o.s, o.y), vy: rast(-120, 0), omur: 1 });
  }
  for (const o of sahne.yerde) sahne.dusen.push({ ...o, aski: ORTA, vy: rast(-420, -200), omur: 1 });
  sahne.takili = []; sahne.yerde = [];
  bastan();
}
const SIM_RENK = ['#ffe9a8', '#f3c65a', '#fff8e4', '#e9a3b0'];
function simSac(x, y, yaricap) {
  for (let i = 0; i < 46; i++) {
    const a = rast(0, 6.28), v = rast(0.2, 1) * yaricap * 2.4;
    sahne.sim.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - yaricap * 0.8, omur: rast(0.7, 1.6), b: rast(1, 2.6), faz: rast(0, 6), renk: SIM_RENK[i % 4] });
  }
}

// ---- Zaman ----
export function ilerlet(dt, g, h) {
  G = g; H = h; yas += dt;
  // Süs ağacın üstüne gelince ağaç yavaşlar ki istenen dala asılabilsin. Kart açılırken sıradaki süs öne gelsin diye hızlanır
  const siradaki = gelecek.find(o => !o.tepede);
  if (sabitMi()) { donus.aci = SABIT_ACI; donus.hiz = DONME_HIZI; } // hiz: süsler dönüyormuş gibi savrulmasın diye dengede
  else if (siradaki && DONME_HIZI) { const f = Math.PI / 2 - siradaki.yon - donus.aci, k = f - TAM * Math.round(f / TAM); donus.ilerlet(dt, sinirla(-k * 2.2, -2.2, 2.2), 5); }
  else donus.ilerlet(dt, DONME_HIZI * 0.8);
  if (!kartta) yigilt(dt);
  while (gelecek.length && gelecek[0].an <= yas) tak(gelecek.shift());
  while (notalar.length && notalar[0] <= yas) { notalar.shift(); parla = 1; }
  parla = Math.max(0, parla - dt * 2.8);
  for (const o of sahne.tutulan.values()) {
    const ex = o.x, ey = o.y, a = agacYeri();
    o.yas += dt;
    if (Math.random() < dt * 26) sahne.sim.push({ x: o.x + rast(-0.3, 0.3) * o.boy, y: o.y + rast(0.1, 0.9) * o.boy, vx: rast(-12, 12), vy: rast(0, 30), omur: rast(0.5, 1), b: rast(0.8, 2.1), faz: rast(0, 6), renk: sec(SIM_RENK) });
    o.x += (o.hx - o.x) * Math.min(1, dt * 22);
    o.y += (o.hy - o.y) * Math.min(1, dt * 22);
    o.hvx = (o.hvx ?? 0) * 0.7 + (o.x - ex) / dt * 0.3; o.hvy = (o.hvy ?? 0) * 0.7 + (o.y - ey) / dt * 0.3; // bırakınca bu hızla savrulur
    o.boy += (agacBoyu(o.s, (o.y - a.y) / a.h) * 1.22 - o.boy) * Math.min(1, dt * 8);
    // Elde taşınırken sarkaç gibi geride kalır
    o.hiz += (-o.aci * 70 - o.hiz * 6 + (o.x - ex) / Math.max(dt, 0.004) * 0.05) * dt;
    o.aci = sinirla(o.aci + o.hiz * dt, -0.9, 0.9);
  }
  for (const o of sahne.donen) {
    o.yas += dt;
    const p = o.s.harf ? harfYeri(ALFABE.indexOf(o.s.harf)) : rafYeri(SUSLER.indexOf(o.s)), k = yumusak(sinirla((o.yas - 0.7) / 1.5, 0, 1));
    o.x = o.bx + (p.x - o.bx) * k; o.y = o.by + (p.y - o.by) * k - Math.sin(k * Math.PI) * H * 0.04;
    o.boy = o.bboy + ((o.s.harf ? p.h : rafBoyu(o.s, p)) - o.bboy) * k;
    o.aci = Math.sin(o.yas * 5) * 0.12 * (1 - k);
  }
  sahne.donen = sahne.donen.filter(o => o.yas < 2.2);
  for (const o of sahne.takili) {
    o.yas += dt;
    const yatik = sinirla(DONME_HIZI - donus.hiz, -4, 4) * 0.09 * Math.max(0, Math.sin(o.yon + donus.aci)); // hızlı dönerken savrulur
    o.hiz += ((yatik - o.aci) * 45 - o.hiz * 2.6) * dt;
    o.aci += o.hiz * dt;
    const k = Math.exp(-dt * 12); o.kx *= k; o.ky *= k;
  }
  for (const o of sahne.dusen) { o.vy += 1500 * dt; o.y += o.vy * dt; o.aci += dt * 1.5; o.omur -= dt * 1.3; }
  sahne.dusen = sahne.dusen.filter(o => o.omur > 0);
  for (const p of sahne.sim) { p.omur -= dt; p.vy += 130 * dt; p.vx *= 1 - dt * 1.8; p.vy *= 1 - dt * 1.2; p.x += p.vx * dt; p.y += p.vy * dt; }
  sahne.sim = sahne.sim.filter(p => p.omur > 0);
}

// ---- Çizim ----
const PIRILTI = (() => { // dört kollu küçük ışık
  const c = tuval(64, 64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 14);
  g.addColorStop(0, '#fffdf2'); g.addColorStop(0.3, '#ffeeb4b0'); g.addColorStop(1, '#ffe08a00');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#fffbe8';
  for (let i = 0; i < 2; i++) {
    x.beginPath(); x.moveTo(32, 3); x.quadraticCurveTo(33, 31, 61, 32); x.quadraticCurveTo(33, 33, 32, 61);
    x.quadraticCurveTo(31, 33, 3, 32); x.quadraticCurveTo(31, 31, 32, 3); x.globalAlpha = 0.6; x.fill();
  }
  return c;
})();
const HALE = (() => {
  const c = tuval(256, 256), x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 30, 128, 128, 128);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.45, '#ffe08ac8'); g.addColorStop(0.7, '#f6c55a55'); g.addColorStop(1, '#f6c55a00');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return c;
})();
function susCiz(x, s, px, py, boy, aci, t, alfa = 1, aski = s.tutma, en = 1) {
  const k = boy / s.h;
  x.save(); x.translate(px, py); x.rotate(aci); x.scale(en, 1); x.globalAlpha = alfa;
  const enBuyuk = agacYeri().h * s.boy * 1.4 / s.h; // ağaçta, elde ve dolapta aynı hazır resim kullanılır
  x.drawImage(hazir(s.resim, s.resim.width * enBuyuk, s.resim.height * enBuyuk), (-aski[0] * s.w - s.pay) * k, (-aski[1] * s.h - s.pay) * k, s.resim.width * k, s.resim.height * k);
  for (const p of s.simler) { // ışık, süs sallandıkça yer değiştirir
    const g = Math.max(0, Math.sin(t * p.hiz + p.faz + aci * 14 + px * 0.02)) ** 10;
    if (g < 0.03) continue;
    const b = boy * 0.17 * p.b * (0.5 + 0.5 * g);
    x.globalAlpha = alfa * g;
    x.drawImage(PIRILTI, (p.u - aski[0]) * s.w * k - b / 2, (p.v - aski[1]) * boy - b / 2, b, b);
  }
  x.restore();
}

// Dikey dolap dokuz parçada çizilir: köşeler ölçekle, kenarlar uzatılarak. Gölgesiyle bir kez hazırlanıp saklanır
let dikeyKalip = null;
function dikeyCiz(x, r) {
  const d = yogunluk, p = 26, k = dikeyOlcek(), anahtar = `${r.w}|${r.h}|${d}`;
  if (dikeyKalip?.anahtar !== anahtar) {
    const W = r.w + 2 * p, Hh = r.h + 2 * p, ham = tuval(Math.round(W * d), Math.round(Hh * d)), h = ham.getContext('2d');
    h.scale(d, d); h.imageSmoothingQuality = 'high';
    const sx = [0, DIKEY.w * DIKEY.yan, DIKEY.w * (1 - DIKEY.yan), DIKEY.w], sy = [0, DIKEY.h * DIKEY.ust, DIKEY.h * (1 - DIKEY.alt), DIKEY.h];
    const dx = [p, p + sx[1] * k, p + r.w - (sx[3] - sx[2]) * k, p + r.w], dy = [p, p + sy[1] * k, p + r.h - (sy[3] - sy[2]) * k, p + r.h];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
      h.drawImage(dikey, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
    const c = tuval(ham.width, ham.height), g = c.getContext('2d');
    g.shadowColor = '#2a1a1290'; g.shadowBlur = 14 * d; g.shadowOffsetY = 6 * d;
    g.drawImage(ham, 0, 0);
    // İçini gölgesiz yeniden çiz ki arkadaki el net görünsün
    g.shadowColor = 'transparent';
    const kx = (p + DIKEY.kenar * k) * d, ky = (p + DIKEY.icUst * k * 0.7) * d;
    g.beginPath(); g.rect(kx, ky, c.width - 2 * kx, c.height - ky - (p + DIKEY.icAlt * k) * d); g.clip();
    g.clearRect(0, 0, c.width, c.height); g.drawImage(ham, 0, 0);
    dikeyKalip = { c, anahtar };
  }
  x.drawImage(dikeyKalip.c, r.x - p, r.y - p, r.w + 2 * p, r.h + 2 * p);
}
// Pirinç çubuk, askılık resminden üç parçada alınır (iki uçtaki tutamak bozulmasın)
const CUBUK_KAYNAK = { y0: 156, y1: 228, orta: 191.5, sol: [50, 96], sag: [1004, 1050] };
function cubukCiz(x, r, y) {
  const { ix, iw } = dolapIci(), k = dikeyOlcek() * 1.1, c = CUBUK_KAYNAK, h = (c.y1 - c.y0) * k, ust = y - (c.orta - c.y0) * k;
  const bw = (c.sol[1] - c.sol[0]) * k;
  x.drawImage(askilik, c.sol[0], c.y0, c.sol[1] - c.sol[0], c.y1 - c.y0, ix, ust, bw, h);
  x.drawImage(askilik, c.sol[1] + 4, c.y0, c.sag[0] - c.sol[1] - 8, c.y1 - c.y0, ix + bw, ust, iw - 2 * bw, h);
  x.drawImage(askilik, c.sag[0], c.y0, c.sag[1] - c.sag[0], c.y1 - c.y0, ix + iw - bw, ust, bw, h);
}

function rafCiz(x, t, imlecler) {
  const gel = yumusak(sinirla((yas - BELIRME * 0.6) / 1, 0, 1));
  if (!gel) return;
  x.globalAlpha = gel;
  const r = askilikYeri();
  if (yatay()) {
    const o = r.w / askilik.naturalWidth;
    const gw = askiGolge.width * o, gh = askiGolge.height * o;
    x.drawImage(hazir(askiGolge, gw, gh), r.x - 60 * o, r.y - 60 * o, gw, gh);
  } else dikeyCiz(x, r);
  const vurgula = (s, g, r) => {
    const yakin = imlecler.some(e => Math.hypot(e.x - g.x, e.y - g.y) < r);
    s.vurgu = (s.vurgu ?? 0) + ((yakin ? 1 : 0) - (s.vurgu ?? 0)) * 0.18;
  };
  if (harfAcik) {
    const { ix, iy, iw, ih, sutun, sira } = harfDuzeni();
    x.drawImage(kagit, kagit.naturalWidth * 0.3, kagit.naturalHeight * 0.3, kagit.naturalWidth * 0.4, kagit.naturalHeight * 0.4, ix, iy, iw, ih);
    x.strokeStyle = '#b08d57'; x.lineWidth = 1; x.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);
    for (let k = 0; k < sira; k++) { // her sıra ince altın bir ipe asılı
      const y = harfYeri(k * sutun).y;
      x.strokeStyle = '#c99a3f'; x.lineWidth = Math.max(1, r.h * 0.004);
      x.beginPath(); x.moveTo(ix + 3, y); x.quadraticCurveTo(ix + iw / 2, y + ih * 0.012, ix + iw - 3, y); x.stroke();
    }
    HARF_SUSLERI.forEach((s, i) => {
      const yer = harfYeri(i);
      vurgula(s, govde(s, yer, yer.h), yer.h * 0.5);
      susCiz(x, s, yer.x, yer.y, yer.h * (1 + s.vurgu * 0.16), Math.sin(t * 1.1 + i * 1.3) * 0.04 + Math.sin(t * 7) * 0.05 * s.vurgu, t, gel);
    });
  } else SUSLER.forEach((s, i) => {
    const yer = rafYeri(i);
    if (yer.cubuk) cubukCiz(x, r, yer.y - yer.h * 0.02);
    const boy = rafBoyu(s, yer), g = govde(s, yer, boy, s.rafTutma);
    vurgula(s, g, yer.h * 0.5);
    susCiz(x, s, yer.x, yer.y, boy * (1 + s.vurgu * 0.14), Math.sin(t * 1.1 + i * 1.7) * 0.035 + Math.sin(t * 7) * 0.05 * s.vurgu, t, gel, s.rafTutma);
  });
  if (harfDugme) {
    const n = harfNoktasi(), yakin = imlecler.some(e => harfNoktasinda(e.x, e.y));
    harfDugme.vurgu = (harfDugme.vurgu ?? 0) + ((yakin ? 1 : 0) - (harfDugme.vurgu ?? 0)) * 0.18;
    // Pirinç kanca ve arkasında nabız gibi atan altın nokta
    x.strokeStyle = '#9a7432'; x.lineWidth = Math.max(1.5, n.h * 0.035); x.lineCap = 'round';
    if (n.yan) { x.beginPath(); x.moveTo(n.x - n.w * 0.62, n.y); x.lineTo(n.x, n.y); x.stroke(); }
    if (n.alt) { x.beginPath(); x.moveTo(n.x, n.y - n.h * 0.2); x.lineTo(n.x, n.y + n.h * 0.05); x.stroke(); }
    const b = n.h * (1.5 + 0.18 * Math.sin(t * 3.2) + harfDugme.vurgu * 0.3);
    x.globalAlpha = gel * (0.55 + 0.25 * Math.sin(t * 3.2));
    x.drawImage(HALE, n.x - b / 2, n.y + n.h * 0.55 - b / 2, b, b);
    x.globalAlpha = gel;
    const d = harfAcik ? SUSLER[0] : harfDugme;
    susCiz(x, d, n.x, n.y, n.h * (1 + harfDugme.vurgu * 0.12), Math.sin(t * 1.4) * 0.06, t, gel);
  }
  x.globalAlpha = 1;
}

const AMPUL = ['#e0322f', '#ffd061', '#2f9e57'];

function puskulCiz(x, px, py, boy, aci) {
  x.save();
  x.translate(px, py); x.rotate(aci);
  const k = boy / (puskul.width - 60), w = puskul.width * k, h = puskul.height * k;
  x.drawImage(hazir(puskul, w, h), -w / 2, -h / 2, w, h);
  x.restore();
}

/** Parmak uçlarında çobanpüskülü, aralarında minik ışıklı altın ip; parmaklar birleşince ışıldayan tek püskül */
// Süs tutulunca yanında 🤏 baloncuğu belirir: kullanıcı süsü tuttuğunu hemen anlasın
function tutmaIsareti(x, o, g, t) {
  const gecen = t - (o.tutmaAni ??= t), r = sinirla(H * 0.028, 15, 26) * (1 + 0.45 * Math.exp(-gecen * 7) * Math.sin(gecen * 22) + (gecen < 0.12 ? gecen / 0.12 - 1 : 0));
  if (r <= 0) return;
  const bx = g.x + o.boy * 0.42 + r * 0.6, by = g.y - o.boy * 0.42 - r * 0.4;
  x.save();
  x.shadowColor = '#0005'; x.shadowBlur = 6; x.shadowOffsetY = 2;
  x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill();
  x.shadowColor = 'transparent'; x.strokeStyle = '#d9a94a'; x.lineWidth = 2; x.stroke();
  x.font = `${Math.round(r * 1.15)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🤏', bx, by + r * 0.06);
  x.restore();
}

function parmakCiz(x, e, t) {
  const boy = sinirla(H * 0.062, 30, 64);
  if (e.kapali) {
    const tasiyor = sahne.tutulan.has(e.id), b = boy * (2.5 + 0.2 * Math.sin(t * 5));
    if (!tasiyor) x.drawImage(HALE, e.x - b / 2, e.y - b / 2, b, b);
    // Süs tutarken küçülür ki süsün üstünü kapatmasın
    puskulCiz(x, e.x, e.y, boy * (tasiyor ? 0.75 : 1.1), Math.sin(t * 3) * 0.08);
    return;
  }
  const a = e.n[4], c = e.n[8], uzak = Math.hypot(a.x - c.x, a.y - c.y);
  const ox = (a.x + c.x) / 2, oy = (a.y + c.y) / 2 + uzak * 0.35 + Math.sin(t * 2) * 2;
  x.beginPath(); x.moveTo(a.x, a.y); x.quadraticCurveTo(ox, oy, c.x, c.y);
  x.strokeStyle = '#0004'; x.lineWidth = 4; x.stroke();
  x.strokeStyle = '#d9a94a'; x.lineWidth = 2; x.stroke();
  const adet = Math.min(9, Math.floor(uzak / (boy * 0.42)) - 1);
  for (let i = 1; i <= adet; i++) {
    const k = i / (adet + 1), m = 1 - k;
    const px = m * m * a.x + 2 * m * k * ox + k * k * c.x, py = m * m * a.y + 2 * m * k * oy + k * k * c.y + 4;
    const yan = 0.6 + 0.4 * Math.sin(t * 4 + i * 2.1), r = boy * 0.09;
    x.globalAlpha = yan; x.drawImage(ISIK, px - r * 4, py - r * 4, r * 8, r * 8);
    x.globalAlpha = 1; x.fillStyle = AMPUL[i % 3];
    x.beginPath(); x.ellipse(px, py, r, r * 1.35, 0, 0, 7); x.fill();
    x.fillStyle = '#fff9'; x.beginPath(); x.arc(px - r * 0.3, py - r * 0.5, r * 0.3, 0, 7); x.fill();
  }
  // Yeşil püskül yeşil ağacın üstünde kaybolmasın
  for (const u of [a, c]) x.drawImage(HALE, u.x - boy * 1.1, u.y - boy * 1.1, boy * 2.2, boy * 2.2);
  puskulCiz(x, a.x, a.y, boy, -0.25 + Math.sin(t * 2) * 0.06);
  puskulCiz(x, c.x, c.y, boy, 0.25 - Math.sin(t * 2) * 0.06);
}

/** imlecler: [{id, x, y, n, kapali, kayip}] */
export function ciz(x, t, imlecler) {
  yogunluk = x.getTransform().a;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'low'; // görseller zaten ekran boyutunda hazır
  const takiliCiz = (o, q) => {
    const boy = agacBoyu(o.s, o.y) * (1 + 0.12 * Math.exp(-o.yas * 5) * Math.cos(o.yas * 18)), c = Math.cos(donus.aci + (o.tepede ? o.tepeYon ??= -donus.aci : 0));
    susCiz(x, o.s, q.x + o.kx, q.y + o.ky, boy, o.aci, t, 1, undefined, o.tepede ? (c < 0 ? -1 : 1) * Math.max(0.28, Math.abs(c)) : o.s.duz ? 0.5 + 0.5 * Math.abs(q.on) : 1);
  };
  agac3b.ciz(x, t, merkez(), donus.aci, yas, sahne.takili.filter(o => !o.tepede).map(o => ({ y: o.y, yon: o.yon, one: 0.045, ciz: q => takiliCiz(o, q) })), parla);
  for (const o of sahne.takili) if (o.tepede) takiliCiz(o, ekranda(o));
  if (!kartta) rafCiz(x, t, imlecler);
  for (const o of sahne.dusen) susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t, sinirla(o.omur * 1.5, 0, 1), o.aski);
  if (!kartta) for (const o of sahne.yerde) susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t, 1, ORTA);
  for (const o of sahne.donen) susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t);
  for (const [id, o] of sahne.tutulan) {
    // Tutulan süsün arkasında altın hale: bırakınca takılacaksa parlak, değilse soluk
    const kayip = imlecler.some(e => e.id === id && e.kayip);
    const takilir = dalBul(o.hx, o.hy) || (o.s.tepe && tepeyeYakin(o.hx, o.hy));
    o.hale = (o.hale ?? 0) + ((takilir ? 1 : 0.5) - (o.hale ?? 0)) * 0.15;
    const g = govde(o.s, o, o.boy), b = o.boy * (1.75 + 0.1 * Math.sin(t * 5));
    x.globalAlpha = o.hale * (kayip ? 0.5 + 0.4 * Math.sin(t * 9) : 1);
    x.drawImage(HALE, g.x - b / 2, g.y - b / 2, b, b);
    x.globalAlpha = 1;
    susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t);
    tutmaIsareti(x, o, g, t);
  }
  for (const p of sahne.sim) {
    const g = 0.35 + 0.65 * Math.abs(Math.sin(p.omur * 9 + p.faz));
    x.globalAlpha = Math.min(1, p.omur * 1.6) * g; x.fillStyle = p.renk;
    x.beginPath(); x.arc(p.x, p.y, p.b, 0, 7); x.fill();
    if (p.b > 2) { const b = p.b * 8 * g; x.drawImage(PIRILTI, p.x - b / 2, p.y - b / 2, b, b); }
  }
  x.globalAlpha = 1;
  for (const e of imlecler) {
    if (!e.n || e.kayip) continue;
    parmakCiz(x, e, t);
  }
}
export const ustundeMi = (x, y) => Boolean(altindaki(x, y, 0));
