// Açılış sayfası: süslü ağaç kendi kendine döner, fareyle ya da parmakla çevrilebilir. Ağacın kendisi agac3b.js'de.
import { Agac3B, Donus, BUYUME, DONME_HIZI, ISIK, sinirla, yaricap, yeni } from './agac3b.js';

const SUSLER = [ // y: 0 tepe, 1 etek; aci: ağacın çevresindeki yeri (tur); duz: yassı süs, yandan incelir
  ['kurdele-pembe', 0.22, 0.1, 0.115, 0.26, true], ['top-cizgili', 0.31, 0.45, 0.1, 0.08], ['damla', 0.32, 0.8, 0.12, 0.02],
  ['top-cicekli', 0.45, 0.16, 0.115, 0.03], ['baston', 0.46, 0.36, 0.125, 0.03, true], ['can', 0.48, 0.6, 0.11, 0.03], ['top-cizgili', 0.44, 0.9, 0.115, 0.08],
  ['kurabiye', 0.63, 0.04, 0.115, 0.03, true], ['damla', 0.62, 0.24, 0.135, 0.02], ['top-cicekli', 0.64, 0.46, 0.125, 0.03], ['kurdele-cizgili', 0.6, 0.66, 0.13, 0.24, true], ['can', 0.64, 0.84, 0.12, 0.03],
  ['top-cizgili', 0.82, 0.12, 0.13, 0.08], ['can', 0.8, 0.29, 0.125, 0.03], ['kurabiye', 0.83, 0.44, 0.125, 0.03, true], ['top-cicekli', 0.81, 0.6, 0.13, 0.03], ['baston', 0.8, 0.76, 0.14, 0.03, true], ['damla', 0.83, 0.93, 0.14, 0.02],
];

const zipla = t => (t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2); // yerine otururken hafif taşar
const yukle = ad => new Promise((tamam, olmadi) => { const r = new Image(); r.onload = () => tamam(r); r.onerror = () => olmadi(new Error(`${ad} yüklenemedi`)); r.src = `gorseller/${ad}`; });

const BONCUK = (() => {
  const c = yeni(32, 32), x = c.getContext('2d'), g = x.createRadialGradient(12, 10, 1, 16, 16, 15);
  g.addColorStop(0, '#fff6d2'); g.addColorStop(0.3, '#ecc25f'); g.addColorStop(0.75, '#b8822c'); g.addColorStop(1, '#7c5218');
  x.fillStyle = g; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill();
  return c;
})();

function ipiDiz(ciz) {
  const p = [];
  // Altın boncuk ipi tepeden eteğe sarmal iner, iki bağ arasında hafif sarkar
  const TUR = 4.6;
  for (let s = 0, i = 0; s < 1; i++) {
    const y = 0.13 + 0.61 * s, r = yaricap(y) * 0.95;
    p.push({ one: 0.012, y: y + 0.012 * Math.abs(Math.sin(s * TUR * Math.PI * 5)), yon: -s * TUR * 2 * Math.PI, r, s, ciz(q) { ciz(q, this.s); } });
    s += 0.0135 / Math.hypot(r * TUR * 2 * Math.PI, 0.75);
  }
  return p;
}

export async function acilisAgaci(kutu, tuval) {
  const x = tuval.getContext('2d');
  const adlar = [...new Set(SUSLER.map(s => s[0])), 'yildiz'];
  const [dalResmi, agac, ...susler] = await Promise.all(['dallar.webp', 'agac.webp', ...adlar.map(a => `${a}.webp`)].map(yukle));
  const resimler = Object.fromEntries(adlar.map((a, i) => [a, susler[i]]));
  const agac3b = new Agac3B(dalResmi, agac), donus = new Donus();
  const toz = Array.from({ length: 34 }, () => ({ u: Math.random(), v: Math.random(), hiz: 0.012 + Math.random() * 0.03, faz: Math.random() * 6.28, b: 0.6 + Math.random() * 1.5 }));
  let G = 0, H = 0, B = 0, kucuk = {}, yas = DONME_HIZI ? 0 : 99, onceki = 0;

  function boyutla() {
    const o = Math.min(devicePixelRatio || 1, 2), g = kutu.clientWidth, h = kutu.clientHeight;
    if (!g || !h || (g === G && h === H && tuval.width === Math.round(g * o))) return;
    G = g; H = h;
    tuval.width = Math.round(G * o); tuval.height = Math.round(H * o);
    x.setTransform(o, 0, 0, o, 0, 0);
    B = Math.min(H * 0.88, G * 1.12); // ağacın boyu
    kucuk = {};
    for (const [ad, r] of Object.entries(resimler)) {
      const h2 = Math.min(r.naturalHeight, Math.ceil(B * 0.15 * o)), w2 = Math.round(h2 * r.naturalWidth / r.naturalHeight), c = yeni(w2, h2), cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high'; cx.drawImage(r, 0, 0, w2, h2); kucuk[ad] = c;
    }
  }
  new ResizeObserver(boyutla).observe(kutu);
  boyutla();

  const ekler = ipiDiz((q, sira) => {
    if (yas < BUYUME * 0.75 + sira * 1.3 || q.on < -0.5) return;
    const b = B * 0.0105;
    x.drawImage(BONCUK, q.x - b / 2, q.y - b / 2, b, b);
  });
  SUSLER.forEach(([ad, y, yon, boy, tutma, duz], i) => ekler.push({ y: y * 0.84 + 0.02, yon: yon * 2 * Math.PI, one: 0.03, ciz(q) {
    const gecen = yas - BUYUME - i * 0.07;
    if (gecen < 0) return;
    const r = kucuk[ad], h = boy * 0.86 * B * zipla(sinirla(gecen / 0.45, 0, 1)) * (0.93 + 0.09 * q.on), w = h * r.width / r.height;
    x.save();
    x.translate(q.x, q.y);
    x.rotate(Math.sin(onceki / 1000 * 1.3 + i * 1.9) * 0.045 - sinirla(donus.hiz - DONME_HIZI, -4, 4) * 0.09 * Math.max(0.2, q.on));
    if (duz) x.scale(0.5 + 0.5 * Math.abs(q.on), 1);
    x.drawImage(r, -w / 2, -tutma * h, w, h);
    x.restore();
  } }));

  function ciz(t) {
    x.clearRect(0, 0, G, H);
    const ox = G / 2, oy = (H - B) * 0.72;
    agac3b.ciz(x, t, { ox, oy, B }, donus.aci, yas, ekler);
    // Tepedeki yıldız kendi ekseninde döner
    const k = zipla(sinirla((yas - BUYUME - 0.9) / 0.6, 0, 1)), yl = kucuk.yildiz;
    if (yas > BUYUME + 0.9) {
      const h = B * 0.135 * k, w = h * yl.width / yl.height, c = Math.cos(donus.aci + 1.1), ty = oy + 0.035 * B, b = B * 0.3 * (1 + 0.05 * Math.sin(t * 2));
      x.globalAlpha = 0.5; x.drawImage(ISIK, ox - b / 2, ty - h * 0.35 - b / 2, b, b); x.globalAlpha = 1;
      x.save(); x.translate(ox, ty); x.scale(Math.sign(c || 1) * Math.max(0.28, Math.abs(c)), 1);
      x.drawImage(yl, -w / 2, -h * 0.82, w, h); x.restore();
    }
    for (const p of toz) {
      const v = (p.v + t * p.hiz) % 1, u = p.u + Math.sin(t * 0.5 + p.faz) * 0.02;
      x.globalAlpha = Math.sin(v * Math.PI) * (0.35 + 0.5 * Math.abs(Math.sin(t * 1.6 + p.faz)));
      x.fillStyle = '#c99a3f';
      x.beginPath(); x.arc(u * G, v * H, p.b, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  }

  function kare(ms) {
    if (kutu.closest('[hidden]')) return; // süsleme başladı, boşuna çizme
    const dt = Math.min(0.05, (ms - onceki) / 1000 || 0.016);
    onceki = ms; yas += dt;
    donus.ilerlet(dt);
    if (G) ciz(ms / 1000);
    requestAnimationFrame(kare);
  }
  requestAnimationFrame(kare);

  tuval.onpointerdown = e => { donus.tut(e.pointerId, e.clientX); try { tuval.setPointerCapture(e.pointerId); } catch {} };
  tuval.onpointermove = e => donus.cevir(e.pointerId, e.clientX, B);
  tuval.onpointerup = tuval.onpointercancel = e => donus.birak(e.pointerId);
}
