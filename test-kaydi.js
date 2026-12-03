// Adresin sonuna ?test eklenince el noktalarının ölçümlerini bu bilgisayardaki sunucuya yazar.
// Görüntü ve ses kaydedilmez; yalnızca konum, parmak arası ve olaylar.
export const TEST = location.hostname === 'localhost' && new URLSearchParams(location.search).has('test');
let sira = [];
export const kaydet = satir => { sira.push(satir); };
const gonder = () => {
  if (!sira.length) return Promise.resolve();
  const govde = sira.map(s => JSON.stringify(s)).join('\n') + '\n';
  sira = [];
  return fetch('/_test-kaydi', { method: 'POST', headers: { 'Content-Type': 'application/x-ndjson' }, body: govde }).catch(console.error);
};
export function testDugmesi(kap, bilgi) {
  kaydet({ basladi: new Date().toISOString(), ...bilgi });
  const zaman = setInterval(gonder, 700);
  const ekle = (yazi, is) => { const d = document.createElement('button'); d.textContent = yazi; d.onclick = () => is(d); kap.append(d); };
  ekle('Şimdi hata oldu', d => { kaydet({ isaret: 'hata', t: Math.round(performance.now()) }); d.textContent = 'İşaretlendi'; setTimeout(() => { d.textContent = 'Şimdi hata oldu'; }, 900); });
  ekle('Testi bitir', async d => { kaydet({ bitti: true }); clearInterval(zaman); await gonder(); d.textContent = 'Test gönderildi'; d.disabled = true; });
}
