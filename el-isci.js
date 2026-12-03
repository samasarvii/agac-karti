// El takibi arka planda çalışır; böylece hesap sürerken çizim durmaz. (Klasik worker: MediaPipe importScripts ister)
let bulucu;
onmessage = async ({ data }) => {
  if (data.kur) {
    try {
      const { FilesetResolver, HandLandmarker } = await import(`${data.kur.MP}/vision_bundle.mjs`);
      const dosyalar = await FilesetResolver.forVisionTasks(`${data.kur.MP}/wasm`);
      const kur = delegate => HandLandmarker.createFromOptions(dosyalar, { ...data.kur.ayar, baseOptions: { ...data.kur.ayar.baseOptions, delegate } });
      bulucu = await kur('GPU').catch(() => kur('CPU'));
      postMessage({ hazir: true });
    } catch (h) { postMessage({ hata: String(h) }); }
    return;
  }
  const bas = performance.now();
  let sonuc = null;
  try {
    const { landmarks, worldLandmarks, handednesses } = bulucu.detectForVideo(data.resim, data.t);
    sonuc = { landmarks, worldLandmarks, handednesses };
  } catch (h) { console.error(h); }
  data.resim.close();
  postMessage({ sonuc, t: data.t, sure: performance.now() - bas });
};
