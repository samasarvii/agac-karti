import { SARKILAR, coz } from './sarkilar.js';

let ctx, cikis, hisirti;
let sarki = 0, parca = 0, bitis = 0;
const SES = 0.5;
let sessiz = localStorage.getItem('agac-karti-sessiz') === '1';
export const sessizMi = () => sessiz;
/** Müziği ve sesleri kapatır ya da açar; seçim tarayıcıda hatırlanır */
export function sesiKapat(k) {
  sessiz = k;
  try { localStorage.setItem('agac-karti-sessiz', k ? '1' : '0'); } catch {}
  cikis?.gain.setTargetAtTime(k ? 0 : SES, ctx.currentTime, 0.05);
}
export let kayitSesi = null;

export function sesiAc() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  cikis = ctx.createGain();
  cikis.gain.value = sessiz ? 0 : SES;
  const sinir = ctx.createDynamicsCompressor();
  const yanki = ctx.createDelay(1), geri = ctx.createGain(), islak = ctx.createGain();
  yanki.delayTime.value = 0.16; geri.gain.value = 0.3; islak.gain.value = 0.16;
  cikis.connect(sinir);
  cikis.connect(yanki); yanki.connect(geri).connect(yanki); yanki.connect(islak).connect(sinir);
  sinir.connect(ctx.destination);
  kayitSesi = ctx.createMediaStreamDestination();
  sinir.connect(kayitSesi);
  hisirti = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate);
  const v = hisirti.getChannelData(0);
  for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
}

function ton(f, t, ses, sure, tip = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tip; o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(ses, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  o.connect(g).connect(cikis);
  o.start(t); o.stop(t + sure);
}
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
function can(midi, t) {
  const f = hz(midi);
  ton(f, t, 0.3, 1.3); ton(f * 2, t, 0.1, 0.9); ton(f * 4.07, t, 0.07, 0.35);
}
// Kızak çıngırağı: ince bir hışırtı ve birkaç metalik ton
function cingirak(t, ses) {
  const k = ctx.createBufferSource(), suz = ctx.createBiquadFilter(), g = ctx.createGain();
  k.buffer = hisirti; suz.type = 'highpass'; suz.frequency.value = 6500;
  g.gain.setValueAtTime(ses, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  k.connect(suz).connect(g).connect(cikis); k.start(t);
  [4210, 5380, 6770].forEach(f => ton(f, t, ses * 0.18, 0.16));
}
export const cingirdat = () => { if (ctx) cingirak(ctx.currentTime, 0.1); };

const SUS_BASINA = 2; // her süs şarkının kaç parçasını çalsın

/**
 * Müziği devam ettirir. Önceki parça sürüyorsa tam bitişine ekler, ritim bozulmaz.
 * Işıklar notalarla parlasın diye notaların kaç saniye sonra çalacağını döndürür.
 */
export function devamEt() {
  if (!ctx) return [];
  const simdi = ctx.currentTime, anlar = [];
  cingirak(simdi, 0.15);
  for (let k = 0; k < SUS_BASINA && bitis - simdi < 6; k++) {
    const s = SARKILAR[sarki], p = coz(s.parcalar[parca]), v = 60 / s.hiz;
    const bas = Math.max(simdi + 0.01, bitis);
    p.notalar.forEach(n => { can(n.midi, bas + n.an * v); anlar.push(bas - simdi + n.an * v); });
    p.akorlar.forEach(a => a.midiler.forEach(m => ton(hz(m), bas + a.an * v, 0.07, 1.2, 'triangle')));
    for (let i = 0; i < p.vurus; i++) cingirak(bas + i * v, i % 2 ? 0.05 : 0.09);
    bitis = bas + p.vurus * v;
    if (++parca === s.parcalar.length) {
      parca = 0;
      sarki = (sarki + 1) % SARKILAR.length;
      bitis += v * 2; // şarkılar arasında kısa bir nefes
    }
  }
  return anlar;
}
export function bastan() { sarki = parca = 0; }
