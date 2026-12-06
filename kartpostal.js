// Kartpostal ekranı: gönderen ağacını ve notunu görür, linkini alır; alıcı zarfı açıp ağacın süslenişini izler.
import { paketle, ac, SINIR } from './kart-linki.js';
import { sahne, kartKipi, agacVerisi, agaciKur, ilerlet, ciz, cevirmeyeBasla, cevir, cevirmeyiBitir, TUR_SAYISI } from './agac.js';
import { sesiAc } from './ses.js';
import { olay, alicidanGeldi } from './sayac.js';

const $ = id => document.getElementById(id);
const tuval = $('kartTuval'), x = tuval.getContext('2d');
const alan = { kime: $('kime'), not: $('not'), kimden: $('kimden') };
for (const k in alan) alan[k].maxLength = SINIR[k];
const YEREL = ['localhost', '127.0.0.1'].includes(location.hostname);
let acik = false, onceki = 0, G = 1, H = 1, tarih = new Date();

function boyutla() {
  const o = Math.min(devicePixelRatio || 1, 2), k = tuval.parentElement;
  G = k.clientWidth; H = k.clientHeight;
  tuval.width = G * o; tuval.height = H * o;
  x.setTransform(o, 0, 0, o, 0, 0);
  for (const a in alan) sigdir(alan[a]);
}
new ResizeObserver(() => { if (acik) boyutla(); }).observe(tuval.parentElement);
// El yazısı tipi yüklenmeden ölçülen yazı yanlış boyda kalır
const yaziTipi = document.fonts.load('500 20px Caveat', 'ağ').catch(() => {});
yaziTipi.then(() => { if (acik) boyutla(); });

// Karttaki ağaç da tutulup çevrilebilir
tuval.onpointerdown = e => { cevirmeyeBasla(e.pointerId, e.clientX); try { tuval.setPointerCapture(e.pointerId); } catch {} };
tuval.onpointermove = e => cevir(e.pointerId, e.clientX);
tuval.onpointerup = tuval.onpointercancel = e => cevirmeyiBitir(e.pointerId);

// Uzun not kutuya sığana kadar yazı küçülür
function sigdir(kutu) {
  kutu.style.fontSize = '';
  for (let p = parseFloat(getComputedStyle(kutu).fontSize); p > 8 && (kutu.scrollHeight > kutu.clientHeight + 1 || kutu.scrollWidth > kutu.clientWidth); p -= 1) kutu.style.fontSize = `${p}px`;
}

function kare(t) {
  if (!acik) return;
  const dt = Math.min(0.05, Math.max(0.001, (t - onceki) / 1000));
  onceki = t;
  ilerlet(dt, G, H);
  x.clearRect(0, 0, G, H);
  ciz(x, t / 1000, []);
  requestAnimationFrame(kare);
}
function goster() {
  $('damgaGun').textContent = tarih.getDate();
  $('damgaAy').textContent = tarih.toLocaleDateString('tr-TR', { month: 'long' }).toLocaleUpperCase('tr-TR');
  $('damgaYil').textContent = tarih.getFullYear();
  kartKipi(true);
  $('kartpostal').hidden = false;
  acik = true;
  boyutla();
  requestAnimationFrame(t => { onceki = t; kare(t); });
}

// ---- Gönderen ----
export function kartYap() {
  tarih = new Date();
  $('kartpostal').dataset.kim = 'gonderen';
  goster();
  linkiGizle();
}
export function kartiKapat() {
  acik = false;
  $('kartpostal').hidden = true;
  kartKipi(false);
}
const linkiGizle = () => { $('linkKutusu').hidden = true; };
const KOK = new URL('./', location.href.split(/[?#]/)[0]).href;
// Kart sunucuda saklanır ve kısa linki alınır. Sunucuya ulaşılamazsa kartın tamamını taşıyan uzun link kullanılır.
let sonLink = {};
function linkYap() {
  const parca = paketle({ susler: agacVerisi(), tarih, kime: alan.kime.value, not: alan.not.value, kimden: alan.kimden.value });
  if (sonLink.parca === parca) return sonLink.soz;
  const buLink = sonLink = { parca };
  buLink.soz = (YEREL ? Promise.reject() : fetch('api/kart', { method: 'POST', body: parca, signal: AbortSignal.timeout(6000) }).then(y => (y.ok ? y.json() : Promise.reject(y.status))))
    .then(({ kod }) => KOK + kod)
    .catch(h => { if (!YEREL) console.warn('Kısa link alınamadı:', h); if (sonLink === buLink) sonLink = {}; return `${KOK}#${parca}`; });
  return buLink.soz;
}
for (const a of Object.values(alan)) a.addEventListener('input', () => { sigdir(a); linkiGizle(); });

$('linkAl').onclick = async () => {
  olay('link');
  const soz = linkYap();
  const bekliyor = b => { $('linkAl').disabled = b; for (const a of Object.values(alan)) a.readOnly = b; };
  bekliyor(true);
  // Safari, kopyalamanın tıklamayla aynı anda başlamasını ister; link sonradan gelir
  let kopya;
  try { kopya = navigator.clipboard.write([new ClipboardItem({ 'text/plain': soz.then(l => new Blob([l], { type: 'text/plain' })) })]); } catch (h) { kopya = Promise.reject(h); }
  const kopyalandi = await kopya.then(() => true, () => false), link = await soz;
  bekliyor(false);
  $('link').value = link;
  $('linkKutusu').hidden = false;
  if (!kopyalandi) { $('link').focus(); $('link').select(); }
  $('linkDurumu').textContent = (kopyalandi ? 'Link kopyalandı. Arkadaşına yapıştırıp gönderebilirsin.' : 'Linki buradan kopyala.')
    + (YEREL ? ' Bu link yalnızca bu bilgisayarda açılır.' : '');
  $('gizlilik').textContent = 'Linki alan herkes kartı okuyabilir.' + (link.includes('#') ? '' : ' Kart bir yıl sonra silinir.');
};
$('paylas').hidden = !navigator.share;
$('paylas').onclick = async () => {
  olay('paylas');
  try { await navigator.share({ title: 'Sana bir Noel kartı', text: 'Senin için bir Noel ağacı süsledim.', url: await linkYap() }); }
  catch (h) { if (h.name !== 'AbortError') $('linkAl').click(); }
};

// ---- Alıcı ----
/** Linkte kart varsa zarfı gösterir ve true döner */
export function gelenKart(gorseller) {
  // Kısa linkte kart sayfanın içinde gelir, uzun linkte # sonrasındadır
  const parca = document.documentElement.dataset.kart ?? location.hash.slice(1);
  if (!parca) return false;
  const kart = ac(parca, TUR_SAYISI);
  if (!kart) { $('durum').textContent = { yok: 'Bu kart bulunamadı. Linki eksik olabilir ya da kartın süresi dolmuştur. İstersen kendi ağacını süsle.', hata: 'Kart şu an açılamadı. Birazdan sayfayı yenile.' }[parca] ?? 'Bu kartın linki eksik ya da bozuk. Gönderenden yeniden iste; istersen kendi ağacını süsle.'; return false; }
  $('zarfYazi').textContent = kart.kimden ? `${kart.kimden} sana bir Noel kartı gönderdi` : 'Sana bir Noel kartı var';
  document.title = $('zarfYazi').textContent;
  $('zarfEkrani').hidden = false;
  $('zarf').onclick = async () => {
    olay('zarf');
    sesiAc();
    $('zarf').disabled = true;
    try { await gorseller; await yaziTipi; } catch { $('zarfYazi').textContent = 'Kart yüklenemedi. Sayfayı yenileyip tekrar dene.'; return; }
    $('zarfEkrani').classList.add('aciliyor');
    setTimeout(() => {
      $('zarfEkrani').hidden = true;
      tarih = kart.tarih;
      $('kartpostal').dataset.kim = 'alici';
      for (const a in alan) { alan[a].value = kart[a]; alan[a].readOnly = true; alan[a].placeholder = ''; alan[a].closest('label').classList.toggle('bos', !kart[a]); }
      agaciKur(kart.susler, kart.eski);
      goster();
      $('kendin').focus({ preventScroll: true });
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750);
  };
  return true;
}
$('kendin').onclick = () => { olay('kendin'); alicidanGeldi(); location.href = KOK; };
addEventListener('hashchange', () => location.reload());
