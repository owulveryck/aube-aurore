// Villes (liste GeoNames embarquée, utilisable hors ligne), géolocalisation et lieu mémorisé.
const CLE = 'aube-aurore:lieu';
export const PARIS = { nom: 'Paris', lat: 48.853, lon: 2.349, fuseau: 'Europe/Paris' };

export const normalise = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, ' ').trim();

const pays = new Intl.DisplayNames('fr', { type: 'region' });

export function lireVilles(tsv) {
  const [entete, ...lignes] = tsv.trimEnd().split('\n');
  const fuseaux = entete.split('\t');
  return lignes.map((ligne) => {
    const [nom, code, dept, lat, lon, fuseau, autres = ''] = ligne.split('\t');
    return { nom, code, dept, lat: Number(lat), lon: Number(lon), fuseau: fuseaux[fuseau], cle: normalise(nom), autres: autres ? autres.split('|') : [] };
  });
}

let promesse;
/** Liste des villes, de la plus peuplée à la moins peuplée. */
export function villes() {
  promesse ??= fetch('donnees/villes.tsv').then((r) => {
    if (!r.ok) throw new Error(`villes.tsv : ${r.status}`);
    return r.text();
  }).then(lireVilles).catch((e) => { promesse = undefined; throw e; });
  return promesse;
}

export function cherche(liste, saisie, max = 30) {
  const q = normalise(saisie);
  if (!q) return liste.filter((v) => v.code === 'FR').slice(0, 10);
  const rangs = [[], [], [], []];
  for (const v of liste) {
    if (v.cle === q || v.autres.includes(q)) rangs[0].push(v);
    else if (v.cle.startsWith(q)) rangs[1].push(v);
    else if (v.cle.includes(` ${q}`)) rangs[2].push(v);
    else if (v.autres.some((a) => a.startsWith(q))) rangs[3].push(v);
  }
  return rangs.flat().slice(0, max);
}

export const region = (v) => pays.of(v.code) + (v.dept ? ` (${v.dept})` : '');

function distanceKm(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Position de l'appareil, nommée d'après la ville la plus proche. Rien ne quitte l'appareil. */
export async function maPosition() {
  if (!navigator.geolocation) throw new Error('Cet appareil ne donne pas sa position. Cherchez plutôt une ville.');
  const p = await new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, ko, { timeout: 15000, maximumAge: 6e5 }))
    .catch((e) => {
      throw new Error(e.code === 1
        ? 'Accès à la position refusé. Autorisez-le dans les réglages du navigateur, ou cherchez une ville.'
        : 'Position introuvable pour le moment. Réessayez, ou cherchez une ville.');
    });
  const ici = { lat: p.coords.latitude, lon: p.coords.longitude };
  let nom = 'Ma position';
  try {
    let min = 50;
    for (const v of await villes()) {
      const d = distanceKm(ici, v);
      if (d < min) { min = d; nom = `Près de ${v.nom}`; }
    }
  } catch { /* sans la liste, le nom générique suffit */ }
  return { ...ici, nom, fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone, auto: true };
}

export function lieuMemorise() {
  try {
    const l = JSON.parse(localStorage.getItem(CLE));
    if (!Number.isFinite(l?.lat) || !Number.isFinite(l?.lon) || !l.nom) return null;
    new Intl.DateTimeFormat('fr', { timeZone: l.fuseau }); // lève une erreur si le fuseau est inconnu
    return l;
  } catch { return null; }
}
export function memorise(lieu) {
  try { localStorage.setItem(CLE, JSON.stringify(lieu)); } catch { /* stockage indisponible */ }
}
