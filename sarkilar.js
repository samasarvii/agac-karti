// Telifsiz, geleneksel şarkılar. Her tırnak içi bir parça; takılan her süs sıradaki parçaları çalar.
// "E5/1" = nota/vuruş sayısı, "|C" = o anda başlayan akor.
export const SARKILAR = [
  { ad: 'Jingle Bells', hiz: 190, parcalar: [
    '|C E5/1 E5/1 E5/2', '|C E5/1 E5/1 E5/2', '|C E5/1 G5/1 C5/1.5 D5/.5 |C E5/4',
    '|F F5/1 F5/1 F5/1.5 F5/.5', '|C F5/1 E5/1 E5/1 E5/.5 E5/.5', '|D E5/1 D5/1 D5/1 E5/1', '|G D5/2 G5/2',
    '|C E5/1 E5/1 E5/2', '|C E5/1 E5/1 E5/2', '|C E5/1 G5/1 C5/1.5 D5/.5 |C E5/4',
    '|F F5/1 F5/1 F5/1.5 F5/.5', '|C F5/1 E5/1 E5/1 E5/.5 E5/.5', '|G G5/1 G5/1 F5/1 D5/1', '|C C5/4',
  ] },
  { ad: 'We Wish You a Merry Christmas', hiz: 165, parcalar: [
    'G4/1 |C C5/1 C5/.5 D5/.5 C5/.5 B4/.5', '|F A4/1 A4/1 A4/1', '|D D5/1 D5/.5 E5/.5 D5/.5 C5/.5', '|G B4/1 G4/1 G4/1',
    '|E E5/1 E5/.5 F5/.5 E5/.5 D5/.5', '|Am C5/1 A4/1 G4/.5 G4/.5', '|F A4/1 D5/1 |G B4/1', '|C C5/3',
  ] },
  { ad: 'Deck the Halls', hiz: 170, parcalar: [
    '|C G5/1.5 F5/.5 E5/1 D5/1', '|C C5/1 D5/1 E5/1 C5/1', '|G D5/.5 E5/.5 F5/.5 D5/.5 |C E5/1.5 D5/.5', '|C C5/1 |G B4/1 |C C5/2',
    '|G D5/1.5 E5/.5 F5/1 D5/1', '|C E5/1.5 F5/.5 G5/1 |G D5/1', '|C E5/.5 F#5/.5 G5/1 A5/.5 B5/.5 C6/1', '|G B5/1 |D A5/1 |G G5/2',
    '|C G5/1.5 F5/.5 E5/1 D5/1', '|C C5/1 D5/1 E5/1 C5/1', '|F A5/.5 A5/.5 A5/.5 A5/.5 |C G5/1.5 F5/.5', '|C E5/1 |G D5/1 |C C5/2',
  ] },
];
const YARI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const AKOR = { C: [48, 55, 64], D: [50, 57, 66], E: [52, 56, 59], F: [53, 57, 60], G: [43, 55, 59], Am: [45, 57, 60] };

/** Parçayı { notalar: [{an, midi, sure}], akorlar: [{an, midiler}], vurus } olarak verir; süreler vuruş cinsinden */
export function coz(metin) {
  let an = 0;
  const notalar = [], akorlar = [];
  for (const s of metin.split(' ')) {
    if (s[0] === '|') { akorlar.push({ an, midiler: AKOR[s.slice(1)] }); continue; }
    const [, harf, diyez, oktav, sure] = s.match(/^([A-G])(#?)(\d)\/([\d.]+)$/);
    notalar.push({ an, sure: +sure, midi: 12 * (+oktav + 1) + YARI[harf] + (diyez ? 1 : 0) });
    an += +sure;
  }
  return { notalar, akorlar, vurus: an };
}
