// Couleurs du ciel selon la hauteur du soleil, du zénith (première teinte) à l'horizon (dernière).
// Palette skygrad, © 2026 Christophe Pettus, licence MIT : voir TIERS.md.
const lire = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

const CIEL = [
  [-18, '050a14 060c18 08101f 0a1527 0d1a30 0f1e37 11213c'],
  [-12, '070d1a 091020 0c152a 101c36 162543 1d2e51 22355b'],
  [-6, '0b1430 101a3d 16224d 202c5f 303a6f 4f4878 7a5e6e'],
  [-3, '16224e 1d2a5b 28366c 3a477e 5c5a86 9a7376 c98a52'],
  [0, '1d3261 28406f 3a5380 587091 8f8e9b d3a276 f2b04e'],
  [5, '2a4d86 356093 4a78a4 6b95b4 9fb4bb d8c08f f0cb6f'],
  [15, '2f62ad 3a70b8 4f86c4 6fa1cf 97bcd9 c3d4dd dfdfd2'],
  [40, '2a66c4 3672cb 4c86d3 6c9edb 94b9e2 bdd3e8 d8e2ea'],
  [90, '2361c6 2f6ecd 4583d6 669cde 90b8e5 bad3ec d7e3f0'],
].map(([h, teintes]) => [h, teintes.split(' ').map(lire)]);

// Halo autour du soleil : opacité et teinte.
const LUEUR = [
  [-18, 0, '11213c'], [-12, 0.12, '3a4a78'], [-6, 0.45, 'b86a4e'], [-3, 0.7, 'e88a3c'], [0, 0.85, 'ffb24a'],
  [5, 0.6, 'ffd27a'], [15, 0.3, 'f4e3b2'], [40, 0.14, 'e8eef5'], [90, 0.06, 'eef3f8'],
].map(([h, force, teinte]) => [h, [[force], lire(teinte)]]);

const BLANC = [255, 255, 255];
const melange = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const css = (c, alpha = 1) => `rgba(${c.map(Math.round).join(', ')}, ${alpha})`;

function interpole(table, h) {
  let i = 0;
  while (i < table.length - 2 && h > table[i + 1][0]) i++;
  const [bas, haut] = [table[i], table[i + 1]];
  const k = Math.min(1, Math.max(0, (h - bas[0]) / (haut[0] - bas[0])));
  return bas[1].map((c, n) => melange(c, haut[1][n], k));
}

const POSITIONS = [0, 45, 78, 84, 90, 95, 100];

/** Fond du grand ciel. x : fraction de la journée ; y : pixels au-dessus de l'horizon. */
export function fondCiel(h, x, y) {
  const teintes = interpole(CIEL, h);
  const [[force], lueur] = interpole(LUEUR, h);
  const centre = `calc(20px + (100% - 40px) * ${x.toFixed(4)}) calc(100% - ${Math.max(0, y).toFixed(1)}px)`;
  return [
    'linear-gradient(to bottom, rgba(6, 18, 50, 0.2) 80%, rgba(6, 18, 50, 0) 100%)', // garde le texte blanc lisible
    `radial-gradient(ellipse 170px 76px at ${centre}, ${css(lueur, force.toFixed(2))}, ${css(lueur, 0)})`,
    `linear-gradient(to bottom, ${teintes.map((c, i) => `${css(c)} ${POSITIONS[i]}%`).join(', ')})`,
  ].join(', ');
}

/** Dégradés horizontaux d'une bande : haut du ciel et horizon. */
export function bande(hauteurs) {
  const teintes = hauteurs.map((h) => interpole(CIEL, h));
  return [2, 6].map((n) => `linear-gradient(to right, ${teintes.map((t) => css(t[n])).join(', ')})`);
}

export const teinteSoleil = (h) => css(melange([255, 190, 90], [255, 250, 235], Math.min(1, Math.max(0, h / 25))));

/** Couleurs de l'interface : claires quand le soleil est levé, sombres sinon. */
export function theme(h, leve) {
  const c = interpole(CIEL, h);
  return leve
    ? { zenith: css(c[0]), fond: css(melange(BLANC, c[3], 0.16)), encre: '#14203a', doux: '#46516a', carte: '#ffffff', trait: '#d5dbe6', accent: '#1f4f9e', 'sur-accent': '#ffffff' }
    : { zenith: css(c[0]), fond: css(c[0]), encre: '#f2f5fb', doux: '#bcc7dc', carte: css(melange(c[0], BLANC, 0.09)), trait: 'rgba(255, 255, 255, 0.2)', accent: '#ffd27a', 'sur-accent': '#14203a' };
}
