// Kullanım sayacı (api/olay.js): yalnızca olayın adı ve süre gider; ad, not, görüntü gitmez.
// Yerelde ve otomatik testlerde hiçbir şey gönderilmez.
const KAPALI = ['localhost', '127.0.0.1'].includes(location.hostname) || navigator.webdriver;
const acilis = performance.now();
export const gecen = (bas = acilis) => Math.round((performance.now() - bas) / 1000);

export function olay(o, veri = {}) {
  if (KAPALI) return;
  const govde = JSON.stringify({ o, ...veri });
  try { if (!navigator.sendBeacon('api/olay', govde)) fetch('api/olay', { method: 'POST', body: govde, keepalive: true }).catch(() => {}); } catch {}
}

// Sayfada kalma süresi: sayfa ilk kez gizlenince ya da kapanınca bir kez gönderilir
let cikti = false;
const cik = () => { if (!cikti) { cikti = true; olay('cikis', { sn: gecen() }); } };
addEventListener('pagehide', cik);
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cik(); });

// Kartı alıp "Sen de süsle"ye basan kişi kendi kartını yaparsa zincir sayılır
const ZINCIR = 'agac-karti-alicidan';
export const alicidanGeldi = () => { try { sessionStorage.setItem(ZINCIR, '1'); } catch {} };
export const zincirMi = () => { try { return sessionStorage.getItem(ZINCIR) === '1'; } catch { return false; } };
