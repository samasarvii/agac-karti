// El takibi arka planda çalışır; böylece hesap sürerken çizim durmaz. (Klasik worker: MediaPipe importScripts ister)
let bulucu, kur, islemci = 'GPU', hatalar = 0;
onmessage = async ({ data }) => {
  if (data.kur) {
    try {
      const { FilesetResolver, HandLandmarker } = await import(`${data.kur.MP}/vision_bundle.mjs`);
      const dosyalar = await FilesetResolver.forVisionTasks(`${data.kur.MP}/wasm`);
      kur = delegate => HandLandmarker.createFromOptions(dosyalar, { ...data.kur.ayar, baseOptions: { ...data.kur.ayar.baseOptions, delegate } });
      if (data.kur.cpu) islemci = 'CPU';
      bulucu = await kur(islemci).catch(() => { islemci = 'CPU'; return kur('CPU'); });
      postMessage({ hazir: true, islemci });
    } catch (h) { postMessage({ hata: String(h) }); }
    return;
  }
  const bas = performance.now();
  let sonuc = null, hata;
  try {
    const { landmarks, worldLandmarks, handednesses } = bulucu.detectForVideo(data.resim, data.t);
    sonuc = { landmarks, worldLandmarks, handednesses };
  } catch (h) {
    hata = String(h?.message ?? h).slice(0, 120); hatalar++;
    // Bazı tablet ekran kartlarında kurulum geçer ama her karede hata verir: işlemciye geç
    if (islemci === 'GPU' && hatalar >= 3) { islemci = 'CPU'; try { bulucu.close(); } catch {} bulucu = await kur('CPU').catch(() => bulucu); }
  }
  data.resim.close();
  postMessage({ sonuc, t: data.t, sure: performance.now() - bas, islemci, hata, hatalar });
};
