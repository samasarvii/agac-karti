import { devamEt, cingirdat, bastan } from './ses.js';

// Süsler. boy: ağaç boyuna oranla. tutma: askının resimdeki yeri (0-1), süs buradan sallanır.
// tepe: ağacın ucuna yaklaşınca yerine oturur.
const SUSLER = [
  { ad: 'top-cicekli', boy: 0.12, tutma: [0.5, 0.03] },
  { ad: 'top-cizgili', boy: 0.125, tutma: [0.5, 0.08] },
  { ad: 'damla', boy: 0.14, tutma: [0.5, 0.02] },
  { ad: 'can', boy: 0.12, tutma: [0.49, 0.03] },
  { ad: 'yildiz', boy: 0.15, tutma: [0.5, 0.8], rafTutma: [0.5, 0.04], tepe: true },
  { ad: 'baston', boy: 0.13, tutma: [0.68, 0.03] },
  { ad: 'kurdele-pembe', boy: 0.13, tutma: [0.5, 0.26], tepe: true },
  { ad: 'kurabiye', boy: 0.115, tutma: [0.5, 0.03] },
  { ad: 'kurdele-cizgili', boy: 0.13, tutma: [0.5, 0.24], tepe: true },
];
const BELIRME = 3.2;      // ağacın boyanma süresi, saniye
const ISIK_SAYISI = 170;
const EN_FAZLA_SUS = 120;

const rast = (a, b) => a + Math.random() * (b - a);
const sec = d => d[Math.floor(Math.random() * d.length)];
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
const yumusak = t => t * t * (3 - 2 * t);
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

let yogunluk = 1, agac, puskul, askilik, askiGolge, uc, saydamlik, isiklar = [], yas = 0, G = 1, H = 1;
export let kagit;
export const sahne = { takili: [], dusen: [], donen: [], sim: [], tutulan: new Map() };
let notalar = [], parla = 0;

async function yukle(ad, uzanti) {
  const r = new Image();
  // decode() değil: sayfa arka plandaki sekmede açılınca hiç bitmiyor, zarf açılmıyordu
  await new Promise((tamam, olmadi) => { r.onload = tamam; r.onerror = () => olmadi(new Error(`${ad} yüklenemedi`)); r.src = `gorseller/${ad}.${uzanti}`; });
  return r;
}

export async function gorselleriYukle() {
  [kagit, agac, puskul, askilik] = await Promise.all([yukle('kagit', 'jpg'), yukle('agac', 'webp'), yukle('puskul', 'webp'), yukle('askilik', 'webp')]);
  await Promise.all(SUSLER.map(async s => {
    const r = await yukle(s.ad, 'webp');
    s.w = r.naturalWidth; s.h = r.naturalHeight;
    // Gölge bir kez çizilir, her karede yeniden hesaplanmaz
    s.pay = Math.round(s.h * 0.08);
    s.resim = tuval(s.w + s.pay * 2, s.h + s.pay * 2);
    const x = s.resim.getContext('2d', { willReadFrequently: true });
    x.drawImage(r, s.pay, s.pay);
    s.simler = simYerleri(x.getImageData(s.pay, s.pay, s.w, s.h));
    x.clearRect(0, 0, s.resim.width, s.resim.height);
    x.shadowColor = '#14261a8c'; x.shadowBlur = s.pay * 0.7; x.shadowOffsetX = s.pay * 0.2; x.shadowOffsetY = s.pay * 0.35;
    x.drawImage(r, s.pay, s.pay);
  }));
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
  agaciOku();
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

function agaciOku() {
  const w = 200, h = Math.round(w * agac.naturalHeight / agac.naturalWidth);
  const x = tuval(w, h).getContext('2d', { willReadFrequently: true });
  x.drawImage(agac, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  saydamlik = { w, h, dolu: (u, v) => {
    const i = Math.floor(u * w), j = Math.floor(v * h);
    return i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 120;
  } };
  uc = { u: 0.5, v: 0 };
  bul: for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 120) { uc = { u: i / w, v: j / h }; break bul; }
  // Işıklar birbirine çok yaklaşmadan dağılır
  for (let i = 0; i < 9000 && isiklar.length < ISIK_SAYISI; i++) {
    const u = Math.random(), v = rast(0.05, 0.93), oran = h / w;
    if (!saydamlik.dolu(u, v) || !saydamlik.dolu(u - 0.02, v) || !saydamlik.dolu(u + 0.02, v)) continue;
    if (isiklar.some(l => Math.hypot(l.u - u, (l.v - v) * oran) < 0.042)) continue;
    isiklar.push({ u, v, faz: rast(0, 6.28), hiz: rast(0.5, 1.6), b: rast(0.7, 1.25) });
  }
}
// Ağacın az dışına bırakılan süs en yakın dala takılır; havada durmaz
const YAKIN = 0.085; // ağaç boyuna oranla
function enYakinDal(u, v) {
  if (saydamlik.dolu(u, v)) return { u, v };
  const oran = saydamlik.h / saydamlik.w; // u adımını boya çevirir
  for (let r = 0.01; r <= YAKIN; r += 0.01) for (let i = 0; i < 24; i++) {
    const a = i / 24 * 2 * Math.PI, p = { u: u + Math.cos(a) * r * oran, v: v + Math.sin(a) * r };
    if (saydamlik.dolu(p.u, p.v)) return p;
  }
  return null;
}

// ---- Yerleşim: yatay ekranda süsler solda, ağaç sağda; dikey ekranda süsler altta ----
const yatay = () => G > H * 1.05;
let kartta = false, gelecek = []; // kartpostalda yalnızca ağaç çizilir
function agacYeri() {
  const oran = agac.naturalWidth / agac.naturalHeight;
  if (kartta) {
    const h = Math.min(H * 0.86, G * 0.92 / oran), w = h * oran;
    return { x: (G - w) / 2, y: (H - h) * 0.72, w, h };
  }
  const h = Math.min(yatay() ? H * 0.86 : H * 0.5, G * (yatay() ? 0.5 : 0.94) / oran), w = h * oran;
  return { x: (yatay() ? Math.min(G * 0.8, G * 0.985 - w / 2) : G / 2) - w / 2, y: (yatay() ? H * 0.985 : H * 0.6) - h, w, h };
}
// Askılık resminin içindeki üç çubuğun yeri (resme oranla)
const CUBUK = [0.171, 0.416, 0.663], IC = [0.09, 0.91];
function askilikYeri() {
  const oran = askilik.naturalWidth / askilik.naturalHeight;
  const h = yatay() ? Math.min(H * 0.8, G * 0.34 / oran) : Math.min(H * 0.37, G * 0.94 / oran), w = h * oran;
  return yatay() ? { x: G * 0.025, y: (H - h) * 0.35, w, h } : { x: (G - w) / 2, y: H * 0.985 - h, w, h };
}
function rafYeri(i) {
  const a = askilikYeri(), g = (IC[1] - IC[0]) * a.w / 3;
  return { x: a.x + IC[0] * a.w + g * (i % 3 + 0.5), y: a.y + CUBUK[Math.floor(i / 3)] * a.h, h: Math.min(g, (CUBUK[1] - CUBUK[0]) * a.h) * 1.02 };
}
const rafBoyu = (s, yer) => yer.h * 0.76 * Math.min(1, s.h / s.w > 1 ? 1 : s.h / s.w);
const agacBoyu = (s, v) => agacYeri().h * s.boy * (0.82 + 0.3 * sinirla(v, 0, 1));
const ekranda = o => { const a = agacYeri(); return { x: a.x + o.u * a.w, y: a.y + o.v * a.h }; };
// Süsün gövdesinin ortası; askıdan değil süsün kendisinden de tutulabilsin
const govde = (s, p, boy, aski = s.tutma) => ({ x: p.x + (0.5 - aski[0]) * boy * s.w / s.h, y: p.y + (0.5 - aski[1]) * boy });

// ---- Tutma, taşıma, bırakma (el ve fare aynı işlevleri kullanır) ----
function altindaki(x, y, pay, agactan = true) {
  let en = null, enUzak = Infinity;
  const dene = (tur, i, s, p, boy) => {
    const g = govde(s, p, boy, tur === 'raf' ? s.rafTutma : undefined), d = Math.min(Math.hypot(x - g.x, y - g.y), Math.hypot(x - p.x, y - p.y));
    if (d < boy * 0.55 + (tur === 'agac' ? 0 : pay) && d < enUzak) { en = { tur, i }; enUzak = d; }
  };
  SUSLER.forEach((s, i) => { const yer = rafYeri(i); dene('raf', i, s, yer, rafBoyu(s, yer)); });
  sahne.donen.forEach((o, i) => dene('donen', i, o.s, o, o.boy));
  if (agactan) sahne.takili.forEach((o, i) => dene('agac', i, o.s, ekranda(o), agacBoyu(o.s, o.v) * 0.85));
  return en;
}
export function tut(id, x, y, pay = 0, agactan = true) {
  if (yas < BELIRME * 0.8) return false;
  const a = altindaki(x, y, pay, agactan);
  if (!a) return false;
  const eski = a.tur === 'agac' ? sahne.takili.splice(a.i, 1)[0] : null;
  const ucan = a.tur === 'donen' ? sahne.donen.splice(a.i, 1)[0] : null;
  const s = eski?.s ?? ucan?.s ?? SUSLER[a.i];
  const p = eski ? ekranda(eski) : ucan ?? rafYeri(a.i);
  const boy = eski ? agacBoyu(s, eski.v) : ucan?.boy ?? rafBoyu(s, p);
  sahne.tutulan.set(id, { s, x: p.x, y: p.y, hx: x, hy: y, boy, aci: 0, hiz: 0, yas: 0, eski: eski && { u: eski.u, v: eski.v } });
  cingirdat();
  return true;
}
export function tasi(id, x, y) {
  const o = sahne.tutulan.get(id);
  if (o) { o.hx = x; o.hy = y; }
}
const tepeyeYakin = (x, y) => { const a = agacYeri(); return Math.hypot(x - a.x - uc.u * a.w, y - a.y - uc.v * a.h) < a.h * 0.085; };
/** Ekrandaki nokta nerede: 'agac', 'dolap' ya da ikisinin arası 'yol' */
export function bolge(x, y) {
  const a = agacYeri(), r = askilikYeri();
  if (tepeyeYakin(x, y) || enYakinDal((x - a.x) / a.w, (y - a.y) / a.h)) return 'agac';
  return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h ? 'dolap' : 'yol';
}
export function birak(id) {
  const o = sahne.tutulan.get(id);
  if (!o) return null;
  sahne.tutulan.delete(id);
  const a = agacYeri();
  let u = (o.hx - a.x) / a.w, v = (o.hy - a.y) / a.h;
  const tepede = o.s.tepe && tepeyeYakin(o.hx, o.hy), dal = tepede ? { u: uc.u, v: uc.v + 0.012 } : enYakinDal(u, v);
  if (dal) ({ u, v } = dal);
  else {
    // Düşüp kaybolmaz: yavaşça askılığa süzülür, yolda yeniden yakalanabilir
    sahne.donen.push({ ...o, yas: 0, bx: o.x, by: o.y, bboy: o.boy });
    return 'dondu';
  }
  tak({ s: o.s, u, v, tepede, aci: o.aci, hiz: o.hiz });
  return 'takildi';
}
function tak({ s, u, v, tepede = false, aci = 0, hiz = 0 }) {
  const a = agacYeri();
  sahne.takili.push({ s, u, v, tepede, aci, hiz: hiz + rast(-1.5, 1.5), yas: 0, ortu: s.tepe ? null : dalOrtusu(u, v) });
  if (sahne.takili.length > EN_FAZLA_SUS) sahne.takili.shift();
  simSac(a.x + u * a.w, a.y + v * a.h + agacBoyu(s, v) * 0.35, a.h * 0.12);
  notalar.push(...devamEt().map(n => n + yas));
}

// ---- Kartpostal ----
export const TUR_SAYISI = SUSLER.length;
export function kartKipi(acik) {
  for (const id of [...sahne.tutulan.keys()]) birak(id); // elde kalan süs ağacın üstündeyse takılır
  kartta = acik;
  sahne.donen = []; sahne.dusen = []; sahne.sim = [];
}
export const agacVerisi = () => sahne.takili.map(o => ({ tur: SUSLER.indexOf(o.s), u: o.u, v: o.v }));
/** Ağaç yeniden belirir, süsler takıldıkları sırayla tek tek yerine gelir */
export function agaciKur(susler) {
  sahne.takili = []; yas = 0; bastan();
  const ara = Math.min(0.5, 7 / susler.length);
  gelecek = susler.map(({ tur, u, v }, i) => ({ an: BELIRME + 0.2 + i * ara, s: SUSLER[tur], u, v }));
}
export function temizle() {
  for (const o of sahne.takili) {
    const p = ekranda(o);
    sahne.dusen.push({ ...o, x: p.x, y: p.y, boy: agacBoyu(o.s, o.v), vy: rast(-120, 0), omur: 1 });
  }
  sahne.takili = [];
  bastan();
}
// Askının üstüne ağacın kendi dalından küçük bir parça konur; süs dalların arasından sarkıyor görünür
function dalOrtusu(u, v) {
  const B = 96, c = tuval(B, B), x = c.getContext('2d'), k = agac.naturalWidth * 0.075;
  const g = x.createRadialGradient(B / 2, B * 0.42, B * 0.08, B / 2, B * 0.42, B * 0.4);
  g.addColorStop(0, '#000'); g.addColorStop(0.5, '#000c'); g.addColorStop(1, '#0000');
  x.drawImage(agac, u * agac.naturalWidth - k / 2, v * agac.naturalHeight - k / 2, k, k, 0, 0, B, B);
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = g; x.fillRect(0, 0, B, B);
  return c;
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
  while (gelecek.length && gelecek[0].an <= yas) tak(gelecek.shift());
  while (notalar.length && notalar[0] <= yas) { notalar.shift(); parla = 1; }
  parla = Math.max(0, parla - dt * 2.8);
  for (const o of sahne.tutulan.values()) {
    const ex = o.x, a = agacYeri();
    o.yas += dt;
    if (Math.random() < dt * 26) sahne.sim.push({ x: o.x + rast(-0.3, 0.3) * o.boy, y: o.y + rast(0.1, 0.9) * o.boy, vx: rast(-12, 12), vy: rast(0, 30), omur: rast(0.5, 1), b: rast(0.8, 2.1), faz: rast(0, 6), renk: sec(SIM_RENK) });
    o.x += (o.hx - o.x) * Math.min(1, dt * 22);
    o.y += (o.hy - o.y) * Math.min(1, dt * 22);
    o.boy += (agacBoyu(o.s, (o.y - a.y) / a.h) * 1.22 - o.boy) * Math.min(1, dt * 8);
    // Elde taşınırken sarkaç gibi geride kalır
    o.hiz += (-o.aci * 70 - o.hiz * 6 + (o.x - ex) / Math.max(dt, 0.004) * 0.05) * dt;
    o.aci = sinirla(o.aci + o.hiz * dt, -0.9, 0.9);
  }
  for (const o of sahne.donen) {
    o.yas += dt;
    const p = rafYeri(SUSLER.indexOf(o.s)), k = yumusak(sinirla((o.yas - 0.7) / 1.5, 0, 1));
    o.x = o.bx + (p.x - o.bx) * k; o.y = o.by + (p.y - o.by) * k - Math.sin(k * Math.PI) * H * 0.04;
    o.boy = o.bboy + (rafBoyu(o.s, p) - o.bboy) * k;
    o.aci = Math.sin(o.yas * 5) * 0.12 * (1 - k);
  }
  sahne.donen = sahne.donen.filter(o => o.yas < 2.2);
  for (const o of sahne.takili) {
    o.yas += dt;
    o.hiz += (-o.aci * 45 - o.hiz * 2.6) * dt;
    o.aci += o.hiz * dt;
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
const ISIK = (() => {
  const c = tuval(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fffbe6'); g.addColorStop(0.1, '#ffedb0'); g.addColorStop(0.22, '#ffcf6a88'); g.addColorStop(0.55, '#ffb84a26'); g.addColorStop(1, '#ffb04000');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return c;
})();

function susCiz(x, s, px, py, boy, aci, t, alfa = 1, aski = s.tutma) {
  const k = boy / s.h;
  x.save(); x.translate(px, py); x.rotate(aci); x.globalAlpha = alfa;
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

// Ağaç, kâğıda yayılan boya lekeleri gibi aşağıdan yukarı belirir
const lekeler = Array.from({ length: 70 }, (_, i) => ({ u: rast(0, 1), v: 1 - i / 69, b: rast(0.32, 0.48), gec: rast(0, 0.05) }));
let maske;
function agacCiz(x, a) {
  if (yas >= BELIRME) { x.drawImage(hazir(agac, a.w, a.h), a.x, a.y, a.w, a.h); return; }
  const w = 500, h = Math.round(w * a.h / a.w);
  maske ??= tuval(w, h);
  const m = maske.getContext('2d'), p = yas / BELIRME;
  m.globalCompositeOperation = 'source-over';
  m.clearRect(0, 0, w, h);
  for (const l of lekeler) {
    const s = yumusak(sinirla((p - (1 - l.v) * 0.6 - l.gec) / 0.28, 0, 1)), r = l.b * w * s * 1.3;
    if (r < 1) continue;
    const g = m.createRadialGradient(l.u * w, l.v * h, r * 0.45, l.u * w, l.v * h, r);
    g.addColorStop(0, '#000'); g.addColorStop(1, '#0000');
    m.fillStyle = g; m.fillRect(0, 0, w, h);
  }
  m.globalCompositeOperation = 'source-in';
  m.drawImage(agac, 0, 0, w, h);
  x.drawImage(maske, a.x, a.y, a.w, a.h);
  x.globalAlpha = yumusak(sinirla((p - 0.8) / 0.2, 0, 1)); // son anda keskin hâline geçer
  x.drawImage(agac, a.x, a.y, a.w, a.h);
  x.globalAlpha = 1;
}

function rafCiz(x, t, imlecler) {
  const gel = yumusak(sinirla((yas - BELIRME * 0.6) / 1, 0, 1));
  if (!gel) return;
  x.globalAlpha = gel;
  const r = askilikYeri();
  const o = r.w / askilik.naturalWidth;
  const gw = askiGolge.width * o, gh = askiGolge.height * o;
  x.drawImage(hazir(askiGolge, gw, gh), r.x - 60 * o, r.y - 60 * o, gw, gh);
  SUSLER.forEach((s, i) => {
    const yer = rafYeri(i), boy = rafBoyu(s, yer), g = govde(s, yer, boy, s.rafTutma);
    const yakin = imlecler.some(e => Math.hypot(e.x - g.x, e.y - g.y) < yer.h * 0.5);
    s.vurgu = (s.vurgu ?? 0) + ((yakin ? 1 : 0) - (s.vurgu ?? 0)) * 0.18;
    susCiz(x, s, yer.x, yer.y, boy * (1 + s.vurgu * 0.14), Math.sin(t * 1.1 + i * 1.7) * 0.035 + Math.sin(t * 7) * 0.05 * s.vurgu, t, gel, s.rafTutma);
  });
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
  const a = agacYeri();
  yogunluk = x.getTransform().a;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'low'; // görseller zaten ekran boyutunda hazır
  agacCiz(x, a);
  for (const l of isiklar) {
    const yan = sinirla((yas - BELIRME * 0.75 - (1 - l.v) * 1.4) * 2, 0, 1);
    if (!yan) continue;
    const b = a.h * 0.042 * l.b * (1 + parla * 0.5);
    x.globalAlpha = yan * Math.min(1, 0.5 + 0.28 * Math.sin(t * l.hiz + l.faz) + parla * 0.4);
    x.drawImage(ISIK, a.x + l.u * a.w - b / 2, a.y + l.v * a.h - b / 2, b, b);
  }
  x.globalAlpha = 1;
  for (const o of sahne.takili) {
    const p = ekranda(o), boy = agacBoyu(o.s, o.v) * (1 + 0.12 * Math.exp(-o.yas * 5) * Math.cos(o.yas * 18));
    susCiz(x, o.s, p.x, p.y, boy, o.aci, t);
    if (o.ortu) { const b = a.w * 0.075; x.drawImage(o.ortu, p.x - b / 2, p.y - b / 2, b, b); }
  }
  if (!kartta) rafCiz(x, t, imlecler);
  for (const o of sahne.dusen) susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t, sinirla(o.omur * 1.5, 0, 1));
  for (const o of sahne.donen) susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t);
  for (const [id, o] of sahne.tutulan) {
    // Tutulan süsün arkasında altın hale: bırakınca takılacaksa parlak, değilse soluk
    const kayip = imlecler.some(e => e.id === id && e.kayip);
    const takilir = enYakinDal((o.hx - a.x) / a.w, (o.hy - a.y) / a.h) || (o.s.tepe && tepeyeYakin(o.hx, o.hy));
    o.hale = (o.hale ?? 0) + ((takilir ? 1 : 0.5) - (o.hale ?? 0)) * 0.15;
    const g = govde(o.s, o, o.boy), b = o.boy * (1.75 + 0.1 * Math.sin(t * 5));
    x.globalAlpha = o.hale * (kayip ? 0.5 + 0.4 * Math.sin(t * 9) : 1);
    x.drawImage(HALE, g.x - b / 2, g.y - b / 2, b, b);
    x.globalAlpha = 1;
    susCiz(x, o.s, o.x, o.y, o.boy, o.aci, t);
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
