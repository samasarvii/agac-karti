import { AYAR } from './tutma.js';
import { izleyici, elleriIsle } from './etkilesim.js';
import { TEST, kaydet as testeYaz, testDugmesi } from './test-kaydi.js';
import { sesiAc, kayitSesi, sesiKapat, sessizMi } from './ses.js';
import { kartYap, kartiKapat, gelenKart } from './kartpostal.js';
import { acilisAgaci } from './acilis.js';
import { olay, gecen, zincirMi } from './sayac.js';
import { gorselleriYukle, kagit, sahne, tut, tasi, birak, temizle, ilerlet, ciz, ustundeMi, bolge, harfNoktasinda, harfleriAcKapa, cevirmeyeBasla, cevir, cevirmeyiBitir, ceviriyor } from './agac.js';

// El takibi dosyaları projenin içinde (MediaPipe Tasks Vision 0.10.14); worker için tam adres gerekir
const MP = new URL('mediapipe', import.meta.url).href;
const MODEL = `${MP}/hand_landmarker.task`;
const $ = id => document.getElementById(id);
const tuval = $('tuval'), x = tuval.getContext('2d'), video = $('video');
let G, H, bulucu = null, sonKare = -1, oncekiZaman = 0;
let fare = null, kartta = false, akis = null;

function boyutla() {
  const o = Math.min(devicePixelRatio || 1, 2);
  G = innerWidth; H = innerHeight;
  tuval.width = G * o; tuval.height = H * o;
  x.setTransform(o, 0, 0, o, 0, 0);
}
addEventListener('resize', boyutla);
boyutla();

// Görüntü ekranı kaplar; taşan kenarlar kesilir. El noktaları da aynı hesaptan geçer.
function kadraj(gw, gh) {
  const s = Math.max(G / gw, H / gh), w = gw * s, h = gh * s;
  return { w, h, sol: (G - w) / 2, ust: (H - h) / 2 };
}

function elleriOku(simdi) {
  if (bulucu?.mesgul && !bulucu.cpu && simdi - bulucu.gonderim > (tani.kare ? 3000 : 8000)) yedegeGec();
  if (!bulucu || bulucu.mesgul || video.readyState < 2 || video.currentTime === sonKare) return;
  sonKare = video.currentTime;
  bulucu.bak(simdi);
}

// ?tani: el takibinin durumu ekranın köşesine yazılır (tablette sorun ararken). ?cpu: ekran kartını kullanma
const ARAMA = new URLSearchParams(location.search), TANI = ARAMA.has('tani'), CPU = ARAMA.has('cpu');
const tani = { yol: '-', islemci: '-', kare: 0, el: 0, ms: 0, hatalar: 0, hata: '', basla: 0, gordu: false };
// Bazı tabletlerde ekran kartıyla el takibi hata vermeden takılıp kalıyor: işlemciyle yeniden kur
async function yedegeGec() {
  const eski = bulucu; bulucu = null; eski.kapat?.();
  tani.hata = 'ekran kartı takıldı, işlemciye geçildi';
  bulucu = await bulucuKur(true);
}
const AYARLAR = {
  baseOptions: { modelAssetPath: MODEL }, runningMode: 'VIDEO',
  numHands: 1, // iki el aranınca hızlı hareket eden el ikinci bir el sanılıyor, süs geride kalıyordu
};
// El takibini arka planda kurar; tarayıcı izin vermezse ana sayfada çalıştırır
async function bulucuKur(cpu = CPU) {
  try {
    const isci = new Worker(new URL('el-isci.js', import.meta.url));
    await new Promise((tamam, olmadi) => {
      isci.onmessage = ({ data }) => (data.hazir ? (tani.islemci = data.islemci, tamam()) : olmadi(new Error(data.hata)));
      isci.onerror = e => olmadi(new Error(e.message));
      isci.postMessage({ kur: { MP, ayar: AYARLAR, cpu } });
    }).catch(h => { isci.terminate(); throw h; });
    const b = { mesgul: false, gonderim: 0, cpu: tani.islemci === 'CPU', kapat: () => isci.terminate(), async bak(t) {
      b.mesgul = true; b.gonderim = performance.now();
      try { const resim = await createImageBitmap(video); isci.postMessage({ resim, t }, [resim]); } catch (h) { console.error(h); b.mesgul = false; }
    } };
    isci.onerror = e => { console.error(e.message); b.mesgul = false; };
    isci.onmessage = ({ data }) => {
      b.mesgul = false; Object.assign(tani, { islemci: data.islemci, hatalar: data.hatalar, hata: data.hata ?? tani.hata });
      if (data.sonuc) elleriYorumla(data.sonuc, data.t, data.sure);
    };
    tani.yol = 'worker';
    return b;
  } catch (h) { console.warn('El takibi arka planda kurulamadı:', h); }
  const { FilesetResolver, HandLandmarker } = await import(`${MP}/vision_bundle.mjs`);
  const dosyalar = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
  const kur = delegate => HandLandmarker.createFromOptions(dosyalar, { ...AYARLAR, baseOptions: { ...AYARLAR.baseOptions, delegate } });
  tani.yol = 'ana sayfa'; tani.islemci = CPU ? 'CPU' : 'GPU';
  const m = await kur(tani.islemci).catch(() => { tani.islemci = 'CPU'; return kur('CPU'); });
  return { mesgul: false, bak(t) { const bas = performance.now(), s = m.detectForVideo(video, t); elleriYorumla(s, t, performance.now() - bas); } };
}

function elleriYorumla(sonuc, simdi, sure) {
  tani.kare++; tani.el = sonuc.landmarks.length; if (tani.el) tani.gordu = true; tani.ms = Math.round(sure);
  const k = kadraj(video.videoWidth, video.videoHeight);
  const bulunan = sonuc.landmarks.map((ham, i) => ({
    n: ham.map(p => ({ x: k.sol + (1 - p.x) * k.w, y: k.ust + p.y * k.h })), d: sonuc.worldLandmarks[i],
  }));
  const olaylar = elleriIsle(bulunan, simdi, H);
  if (TEST) testeYaz({
    t: Math.round(simdi), ms: Math.round(sure), ekran: [G, H], gorulen: bulunan.length, etiket: sonuc.handednesses.map(h => h[0].categoryName[0] + h[0].score.toFixed(2)),
    eller: izleyici.eller.map(e => ({ id: e.id, x: Math.round(e.x), y: Math.round(e.y), iki: +e.iki.toFixed(2), uc: +e.uc.toFixed(2), hiz: +e.hiz.toFixed(2), kapali: e.kapali, acik: Math.round(e.acikSure), kayip: Math.round(simdi - e.zaman), sus: sahne.tutulan.get(e.id)?.s.ad })),
    olaylar,
  });
}

function taniYaz() {
  const satirlar = [
    `video ${video.videoWidth}x${video.videoHeight}  ekran ${G}x${H}`,
    `el takibi: ${bulucu ? tani.yol + ' / ' + tani.islemci : 'yok'}  kare ${tani.kare}  ${tani.ms} ms`,
    `görülen el: ${tani.el}  takip: ${izleyici.eller.length}${izleyici.eller[0] ? (izleyici.eller[0].kapali ? ' (kapalı)' : ' (açık)') + ' iki ' + izleyici.eller[0].iki.toFixed(2) : ''}`,
    `hata: ${tani.hatalar} ${tani.hata}`,
    'Elini kameraya göster; bu kutunun fotoğrafını gönderirsen sorunu bulabiliriz.',
  ];
  x.save(); x.font = '13px monospace'; x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(8, H - 8 - satirlar.length * 18 - 8, Math.min(G - 16, 540), satirlar.length * 18 + 8);
  x.fillStyle = '#fff'; satirlar.forEach((s, i) => x.fillText(s, 14, H - 8 - (satirlar.length - i) * 18 + 9)); x.restore();
}

function videoCiz(c) {
  const k = kadraj(video.videoWidth, video.videoHeight);
  c.save(); c.translate(G, 0); c.scale(-1, 1);
  c.drawImage(video, k.sol, k.ust, k.w, k.h);
  c.restore();
}

function kare(simdi) {
  if (kartta) return;
  const dt = Math.min(0.05, Math.max(0.001, (simdi - oncekiZaman) / 1000));
  oncekiZaman = simdi;
  elleriOku(simdi);
  x.imageSmoothingEnabled = true;
  if (video.videoWidth) {
    videoCiz(x);
  } else {
    const k = kadraj(kagit.naturalWidth, kagit.naturalHeight);
    x.drawImage(kagit, k.sol, k.ust, k.w, k.h);
  }
  const imlecler = izleyici.eller.map(e => ({ id: e.id, x: e.x, y: e.y, n: e.n, kapali: e.kapali, kayip: simdi - e.zaman > 200 }));
  if (fare) imlecler.push(fare);
  ilerlet(dt, G, H);
  ciz(x, simdi / 1000, imlecler);
  $('bitti').disabled = !sahne.takili.length;
  // El takibi 10 sn içinde hiç el görmediyse durum kutusu kendiliğinden çıkar (tablette sorun ararken)
  if (TANI || (akis && tani.basla && !tani.gordu && simdi - tani.basla > 10000)) taniYaz();
  requestAnimationFrame(kare);
}

const durumYaz = m => { $('durum').textContent = m; };
// Instagram gibi uygulamaların kendi tarayıcısında kamera çoğu zaman açılmaz
const UYGULAMA_ICI = /Instagram|FBA[NV]|FB_IAB|TikTok|musical_ly|Bytedance|Snapchat|Line\/|Twitter|LinkedInApp|; wv\)/i.test(navigator.userAgent)
  || (/iPhone|iPad|iPod/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent));
const KAMERA_YOK = !navigator.mediaDevices?.getUserMedia;
const BASKA_TARAYICI = 'Kamera burada açılmadı. Menüden “Tarayıcıda aç”ı seç ya da sayfayı Chrome veya Safari’de aç. Kamerasız da süsleyebilirsin.';
if (UYGULAMA_ICI || KAMERA_YOK) {
  $('giris').classList.add('kamerasiz');
  $('fareyle').after($('baslat'));
  $('baslat').hidden = KAMERA_YOK;
  $('uygulamaIci').hidden = false;
}
const HATALAR = {
  NotAllowedError: 'Kamera izni verilmedi. Adres çubuğundaki kamera simgesinden izin verip tekrar dene.',
  NotFoundError: 'Kamera bulunamadı. Takılı olduğundan emin ol ya da fareyle dene.',
  NotReadableError: 'Kamerayı başka bir program kullanıyor. Onu kapatıp tekrar dene.',
};

function basla() {
  $('giris').hidden = true;
  $('araclar').hidden = false;
  if (TEST) testDugmesi($('araclar'), { AYAR, ekran: [G, H], video: [video.videoWidth, video.videoHeight] });
  devam();
}
const devam = () => requestAnimationFrame(t => { oncekiZaman = t; kare(t); });

async function kamerayiAc() {
  akis = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' }, audio: false });
  video.srcObject = akis;
  await video.play();
}
function kamerayiKapat() {
  akis?.getTracks().forEach(t => t.stop());
  akis = video.srcObject = null;
}

// Kart ekranında kamera kapanır, süslemeye dönünce yeniden açılır
let kameraVardi = false;
let susBas = 0, bittiSayildi = false;
$('bitti').onclick = () => {
  if (!bittiSayildi) { // sayaç: süsleme süresi ve süs sayısı, sayfa başına bir kez
    bittiSayildi = true;
    olay('bitti', { sn: gecen(susBas), sus: sahne.takili.length });
    if (zincirMi()) olay('zincir');
  }
  if (kayit) kayit.stop();
  kartta = true;
  kameraVardi = Boolean(akis);
  kamerayiKapat();
  izleyici.eller = [];
  $('araclar').hidden = true;
  kartYap();
};
$('don').onclick = async () => {
  kartiKapat();
  $('araclar').hidden = false;
  if (kameraVardi) await kamerayiAc().catch(h => { console.error(h); kamerayiKapat(); });
  sonKare = -1;
  kartta = false;
  devam();
};
const gorseller = gorselleriYukle();
gorseller.catch(() => {}); // hata, düğmeye basınca gösterilir
if (gelenKart(gorseller)) { $('giris').hidden = true; olay('kart-geldi'); }
else { olay('giris'); acilisAgaci($('donenAgac'), $('donenAgac').firstElementChild).catch(h => console.error(h)); }
const kilitle = k => { $('baslat').disabled = $('fareyle').disabled = k; };

$('baslat').onclick = async () => {
  sesiAc();
  kilitle(true);
  try {
    await gorseller;
    durumYaz('Kamera açılıyor…');
    await kamerayiAc();
    durumYaz('El takibi yükleniyor, ilk seferde biraz sürebilir…');
    bulucu = await bulucuKur();
    tani.basla = performance.now();
    basla();
    susBas = performance.now(); olay('kamera');
  } catch (h) {
    console.error(h);
    kamerayiKapat();
    olay('kamera-hata');
    durumYaz((UYGULAMA_ICI && h.name in HATALAR ? BASKA_TARAYICI : HATALAR[h.name]) ?? 'Yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.');
    kilitle(false);
  }
};
$('fareyle').onclick = async () => {
  sesiAc();
  kilitle(true);
  try { await gorseller; basla(); susBas = performance.now(); olay('fare'); } catch (h) { console.error(h); durumYaz('Görseller yüklenemedi. Sayfayı yenileyip tekrar dene.'); kilitle(false); }
};

// Nasıl süslenir? Videolu, resimli anlatım
const nasil = $('nasil'), nasilVideo = $('nasilVideo');
$('nasilAc').onclick = () => { olay('nasil'); nasil.showModal(); nasilVideo.play().catch(() => {}); };
$('nasilKapat').onclick = $('nasilBasla').onclick = () => nasil.close();
nasil.onclose = () => nasilVideo.pause();
nasil.onclick = e => { const r = nasil.getBoundingClientRect(); if (e.target === nasil && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) nasil.close(); }; // dışına basınca kapanır

// Fare ve dokunma: süsü tut, sürükle, bırak; boş dala basıp sürükleyince ağaç döner
tuval.onpointerdown = e => {
  if (harfNoktasinda(e.clientX, e.clientY)) { harfleriAcKapa(); return; }
  if (!tut(e.pointerId, e.clientX, e.clientY)) {
    if (bolge(e.clientX, e.clientY) !== 'agac') return;
    cevirmeyeBasla(e.pointerId, e.clientX);
  }
  try { tuval.setPointerCapture(e.pointerId); } catch {}
};
tuval.onpointermove = e => {
  fare = { x: e.clientX, y: e.clientY };
  tasi(e.pointerId, e.clientX, e.clientY);
  cevir(e.pointerId, e.clientX);
  tuval.style.cursor = sahne.tutulan.has(e.pointerId) || ceviriyor(e.pointerId) ? 'grabbing' : ustundeMi(e.clientX, e.clientY) || harfNoktasinda(e.clientX, e.clientY) ? 'pointer' : bolge(e.clientX, e.clientY) === 'agac' ? 'grab' : '';
};
tuval.onpointerup = tuval.onpointercancel = e => { birak(e.pointerId); cevirmeyiBitir(e.pointerId); tuval.style.cursor = ''; };
tuval.onpointerleave = () => { fare = null; };

$('temizle').onclick = temizle;

function sesDugmesi() {
  const s = sessizMi(), b = $('sesDugme');
  b.textContent = s ? '🔇' : '🔊';
  b.title = b.ariaLabel = s ? 'Müziği aç' : 'Müziği kapat';
}
$('sesDugme').onclick = () => { sesiKapat(!sessizMi()); sesDugmesi(); };
sesDugmesi();

let kayit = null;
$('kaydet').onclick = () => {
  if (kayit) return kayit.stop();
  const akis = tuval.captureStream(30);
  kayitSesi?.stream.getAudioTracks().forEach(t => akis.addTrack(t));
  const tur = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  const parcalar = [];
  kayit = new MediaRecorder(akis, { mimeType: tur, videoBitsPerSecond: 8e6 });
  kayit.ondataavailable = e => e.data.size && parcalar.push(e.data);
  kayit.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(parcalar, { type: tur }));
    a.download = `noel-karti.${tur.includes('mp4') ? 'mp4' : 'webm'}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    akis.getVideoTracks().forEach(t => t.stop());
    kayit = null;
    $('kaydet').textContent = 'Video kaydet';
  };
  kayit.start();
  $('kaydet').textContent = 'Kaydı bitir';
};
