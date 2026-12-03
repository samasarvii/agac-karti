// Kartpostal ekranı: gönderen ağacını ve notunu görür, linkini alır; alıcı zarfı açıp ağacın süslenişini izler.
import { paketle, ac, SINIR } from './kart-linki.js';
import { sahne, kartKipi, agacVerisi, agaciKur, ilerlet, ciz, TUR_SAYISI } from './agac.js';
import { sesiAc } from './ses.js';

const $ = id => document.getElementById(id);
const tuval = $('kartTuval'), x = tuval.getContext('2d');
const alan = { kime: $('kime'), not: $('not'), kimden: $('kimden') };
for (const k in alan) alan[k].maxLength = SINIR[k];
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
const linkYap = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}#${paketle({ susler: agacVerisi(), tarih, kime: alan.kime.value, not: alan.not.value, kimden: alan.kimden.value })}`;
for (const a of Object.values(alan)) a.addEventListener('input', () => { sigdir(a); linkiGizle(); });

const YEREL = ['localhost', '127.0.0.1'].includes(location.hostname);
$('linkAl').onclick = async () => {
  const link = linkYap();
  $('link').value = link;
  $('linkKutusu').hidden = false;
  let kopyalandi = true;
  try { await navigator.clipboard.writeText(link); } catch { kopyalandi = false; $('link').focus(); $('link').select(); }
  $('linkDurumu').textContent = (kopyalandi ? 'Link kopyalandı. Arkadaşına yapıştırıp gönderebilirsin.' : 'Linki buradan kopyala.')
    + (YEREL ? ' Site henüz yayında olmadığı için bu link şimdilik yalnızca bu bilgisayarda açılır.' : '');
};
$('paylas').hidden = !navigator.share;
$('paylas').onclick = () => navigator.share({ title: 'Sana bir Noel kartı', text: 'Senin için bir Noel ağacı süsledim.', url: linkYap() })
  .catch(h => { if (h.name !== 'AbortError') $('linkAl').click(); });

// ---- Alıcı ----
/** Linkte kart varsa zarfı gösterir ve true döner */
export function gelenKart(gorseller) {
  const parca = location.hash.slice(1);
  if (!parca) return false;
  const kart = ac(parca, TUR_SAYISI);
  if (!kart) { $('durum').textContent = 'Bu kartın linki eksik ya da bozuk. Gönderenden yeniden iste; istersen kendi ağacını süsle.'; return false; }
  $('zarfYazi').textContent = kart.kimden ? `${kart.kimden} sana bir Noel kartı gönderdi` : 'Sana bir Noel kartı var';
  document.title = $('zarfYazi').textContent;
  $('zarfEkrani').hidden = false;
  $('zarf').onclick = async () => {
    sesiAc();
    $('zarf').disabled = true;
    try { await gorseller; await yaziTipi; } catch { $('zarfYazi').textContent = 'Kart yüklenemedi. Sayfayı yenileyip tekrar dene.'; return; }
    $('zarfEkrani').classList.add('aciliyor');
    setTimeout(() => {
      $('zarfEkrani').hidden = true;
      tarih = kart.tarih;
      $('kartpostal').dataset.kim = 'alici';
      for (const a in alan) { alan[a].value = kart[a]; alan[a].readOnly = true; alan[a].placeholder = ''; alan[a].closest('label').classList.toggle('bos', !kart[a]); }
      agaciKur(kart.susler);
      goster();
      $('kendin').focus({ preventScroll: true });
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750);
  };
  return true;
}
$('kendin').onclick = () => { location.href = location.pathname; };
addEventListener('hashchange', () => location.reload());
