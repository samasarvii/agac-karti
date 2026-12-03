// El takibinden gelen titrek ölçümleri "tuttu / bıraktı" kararına çevirir.
export const AYAR = {
  // Gerçek kamera kayıtlarından: değen parmaklar 0.05-0.30, arası görünür açık olanlar 0.36 ve üstü
  TUTTU: 0.34,        // parmak arası / el boyu. Büyütürsen daha kolay tutar
  BIRAKTI: 0.5,       // süs taşırken. Büyütürsen süs elden daha zor çıkar
  BIRAKTI_IKI: 0.38,  // el ileri uzanınca 3B ölçüm şaşar (kayıtta 0.9'a çıktı); görüntüdeki aralık da bunu geçmeli
  BOS_ACIK: 0.42,     // boş elde: azıcık açıp yeniden kapatmak da yeni bir tutma sayılır
  BIRAKMA_MS: 165,    // parmaklar en az bu kadar ayrık kalmalı (bölgeye göre birakmaSuresi ile uzar)
  HIZLI: 0.35,        // el saniyede ekranın bu kadarını geçiyorsa "yolda" sayılır...
  HIZLI_BIRAKMA_MS: 550, // ...ve parmaklar az açık görünüyorsa bırakmak için bu kadar beklenir
  BELIRGIN: 0.7,      // gerçek bırakmalarda aralık buna çıkar; o zaman hareket ederken de çabuk bırakır
  TUTMA_HIZI: 0.75,   // bundan hızlı geçen el süs almaz; yavaşladığı yerdekini alır
  TUTMA_MS: 600,      // parmaklar birleştikten sonra süs aranan süre
  DURMA_MS: 280,      // kapalı el bir süsün üstünde bu kadar durursa da alır
  KAYIP_MS: 2200,     // el görünmezse süs bu kadar bekler
  ACIK_KAYIP_MS: 450, // en son parmakları açık görüldüyse bu kadar
  ESLESME: 0.45,      // yeni görülen el, ekranın bu kadarı yakınındaki eski elin devamı sayılır
};
const uz = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

// İki boyutlu ölçüm el eğilince, 3B ölçüm el ileri uzanınca ve bulanıkta şaşar; ikisine birlikte bakılır.
function aciklik(n, d) {
  const iki = uz(n[4], n[8]) / Math.max(uz(n[0], n[9]), uz(n[5], n[17]) * 1.25, 1);
  const uc = d ? uz(d[4], d[8]) / Math.max(uz(d[0], d[9]), 0.01) : iki;
  return { iki, uc, oran: (iki + uc) / 2 };
}

let sayac = 0;
/** Elleri sağ/sol etiketine göre değil, yerlerine göre izler; etiket karışsa da süs aynı elde kalır. */
export class ElIzleyici {
  eller = [];
  /**
   * bulunan: [{ n: 21 piksel noktası, d: 21 gerçek boyutlu nokta }], boy: ekran yüksekliği
   * tasiyor(id): bu elde süs var mı. birakmaSuresi(el, belirgin): bulunduğu yerde bırakmak için gereken süre.
   * Döner: [{ tur: 'tut'|'dur'|'birak'|'kayip', el }]. 'tut': parmaklar yeni birleşti, 'dur': kapalı el yerinde bekliyor
   */
  guncelle(bulunan, simdi, boy, tasiyor = () => false, birakmaSuresi = () => AYAR.BIRAKMA_MS) {
    const olaylar = [], adaylar = [];
    bulunan = bulunan.map(b => ({ ...b, hx: (b.n[4].x + b.n[8].x) / 2, hy: (b.n[4].y + b.n[8].y) / 2, ...aciklik(b.n, b.d) }));
    // Aynı el bazen iki kez bulunur; üst üste binenlerin ilkini tut
    bulunan = bulunan.filter((b, i) => !bulunan.slice(0, i).some(c => uz({ x: b.n[9].x, y: b.n[9].y }, { x: c.n[9].x, y: c.n[9].y }) < boy * 0.05));
    bulunan.forEach((b, i) => this.eller.forEach(el => {
      const gecen = simdi - el.zaman;
      const u = Math.hypot(b.hx - el.hx, b.hy - el.hy) / boy;
      // Görünen tek el varsa süs ondadır; hızlı harekette ne kadar sıçrarsa sıçrasın sahiplenilir
      const sinir = tasiyor(el.id) && (gecen > 250 || bulunan.length === 1) ? 3 : ElIzleyici.sinir(gecen);
      if (u < sinir) adaylar.push({ i, el, u: u - (tasiyor(el.id) ? 3 : 0) });
    }));
    adaylar.sort((a, b) => a.u - b.u);
    const eslesen = new Map(), alinan = new Set();
    for (const a of adaylar) if (!eslesen.has(a.i) && !alinan.has(a.el)) { eslesen.set(a.i, a.el); alinan.add(a.el); }

    bulunan.forEach((b, i) => {
      let el = eslesen.get(i);
      if (!el) {
        el = { id: `el${++sayac}`, x: b.hx, y: b.hy, hx: b.hx, hy: b.hy, hiz: 0, kapali: false, acikSure: 0, durma: 0, zaman: simdi - 33 };
        this.eller.push(el);
      }
      const dt = Math.max(8, simdi - el.zaman), bosluk = dt > 250, dolu = tasiyor(el.id);
      const acik = dolu ? b.oran > AYAR.BIRAKTI && b.iki > AYAR.BIRAKTI_IKI : b.oran > AYAR.BOS_ACIK;
      // Parmaklar açılırken uçların ortası kayar; o sırada süs parmak köküyle birlikte gitsin (donup geride kalmasın)
      const kok = b.n[5];
      let hx = b.hx, hy = b.hy;
      if (dolu && acik && el.kayma) { hx = kok.x + el.kayma.x; hy = kok.y + el.kayma.y; }
      else el.kayma = { x: hx - kok.x, y: hy - kok.y };
      const yol = Math.hypot(hx - el.hx, hy - el.hy) / boy;
      el.hiz = bosluk ? 0 : el.hiz * 0.6 + (yol / (dt / 1000)) * 0.4;
      // Yavaşken titremeyi süz, hızlıyken eli geciktirmeden izle. Kare hızı düşünce de aynı çabuklukta kalsın
      const k = bosluk ? 1 : 1 - (1 - Math.min(0.9, 0.35 + el.hiz * 0.45)) ** Math.max(1, dt / 33);
      el.x += (hx - el.x) * k; el.y += (hy - el.y) * k;
      Object.assign(el, { hx, hy, n: b.n, iki: b.iki, uc: b.uc, oran: b.oran, zaman: simdi });

      if (!el.kapali) {
        if (b.oran < AYAR.TUTTU) { el.kapali = true; el.kapandi = simdi; el.acildi = el.acikSure; el.acikSure = 0; el.durma = 0; }
        else el.acikSure = Math.min(1000, el.acikSure + dt);
      } else {
        // Ölçüm bir an sıçrasa bile süre sıfırlanmasın, azalsın; gerçek bırakma yine hızlı olsun
        const belirgin = acik && b.oran > AYAR.BELIRGIN && b.iki > AYAR.BELIRGIN * 0.8;
        el.acikSure = acik ? el.acikSure + Math.min(dt, 90) : Math.max(0, el.acikSure - dt * 2);
        const gerek = !dolu ? 60 : Math.max(birakmaSuresi(el, belirgin), el.hiz > AYAR.HIZLI && !belirgin ? AYAR.HIZLI_BIRAKMA_MS : 0);
        if (el.acikSure >= gerek) {
          el.kapali = false;
          if (dolu) olaylar.push({ tur: 'birak', el });
        }
      }
      // Süsleri geçerken değil, elin yavaşladığı yerde al
      el.durma = el.kapali && el.hiz < 0.3 && b.oran < AYAR.BOS_ACIK ? el.durma + dt : 0;
      if (el.kapali && !dolu && el.hiz < AYAR.TUTMA_HIZI) {
        if (simdi - el.kapandi < AYAR.TUTMA_MS) olaylar.push({ tur: 'tut', el });
        else if (el.durma > AYAR.DURMA_MS) olaylar.push({ tur: 'dur', el });
      }
    });
    this.eller = this.eller.filter(el => {
      const bekle = !tasiyor(el.id) ? 400 : el.oran > AYAR.BIRAKTI && el.iki > AYAR.BIRAKTI_IKI ? AYAR.ACIK_KAYIP_MS : AYAR.KAYIP_MS;
      if (simdi - el.zaman <= bekle) return true;
      olaylar.push({ tur: 'kayip', el });
      return false;
    });
    return olaylar;
  }
  static sinir(gecen) { return AYAR.ESLESME + Math.min(0.4, gecen / 1000); }
}
