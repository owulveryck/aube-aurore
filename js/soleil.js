// Position du soleil, lever, coucher et phases du jour.
// Formules : Jean Meeus, « Astronomical Algorithms », chap. 25 (basse précision, ~0,01°),
// les mêmes que le calculateur solaire de la NOAA.
//
// Conventions : un « instant » est un nombre de millisecondes Unix ;
// un « jour » est minuit UTC de la date civile du lieu (Date.UTC(a, m, j)).

export const JOUR_MS = 864e5;
const MIN_MS = 6e4;
const RAD = Math.PI / 180;

// Lever et coucher : bord supérieur du disque sur l'horizon, soit 34' de réfraction + 16' de demi-diamètre.
export const HORIZON = -50 / 60;
export const SEUIL = { civil: -6, nautique: -12, astronomique: -18 };

const DELTA_T = 69.2e3; // écart entre temps terrestre et UTC, en ms (~69 s dans les années 2020)
const PARALLAXE = 8.794 / 3600; // en degrés

/** Déclinaison (radians) et équation du temps (minutes) à un instant. */
export function astre(t) {
  const T = ((t + DELTA_T) / JOUR_MS + 2440587.5 - 2451545) / 36525; // siècles juliens depuis J2000
  const L = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360; // longitude moyenne
  const M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD; // anomalie moyenne
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T); // excentricité
  const C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * M) * (0.019993 - 0.000101 * T)
    + Math.sin(3 * M) * 0.000289; // équation du centre
  const omega = (125.04 - 1934.136 * T) * RAD;
  const lambda = (L + C - 0.00569 - 0.00478 * Math.sin(omega)) * RAD; // longitude apparente
  const eps = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(omega)) * RAD; // obliquité
  const y = Math.tan(eps / 2) ** 2;
  const L2 = 2 * L * RAD;
  const equation = y * Math.sin(L2) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(L2)
    - 0.5 * y * y * Math.sin(2 * L2) - 1.25 * e * e * Math.sin(2 * M);
  return { declinaison: Math.asin(Math.sin(eps) * Math.sin(lambda)), equation: (4 * equation) / RAD };
}

/** Angle horaire en minutes, dans [-720, 720[ : 0 au midi solaire. */
function angleHoraire(t, lon, equation) {
  const minutes = (((t % JOUR_MS) + JOUR_MS) % JOUR_MS) / MIN_MS + equation + 4 * lon - 720;
  return ((((minutes + 720) % 1440) + 1440) % 1440) - 720;
}

/** Hauteur vraie (sans réfraction) du centre du soleil, en degrés. */
export function hauteur(t, lat, lon) {
  const { declinaison, equation } = astre(t);
  const H = (angleHoraire(t, lon, equation) / 4) * RAD;
  const sin = Math.sin(lat * RAD) * Math.sin(declinaison) + Math.cos(lat * RAD) * Math.cos(declinaison) * Math.cos(H);
  const h = Math.asin(Math.min(1, Math.max(-1, sin)));
  return h / RAD - PARALLAXE * Math.cos(h);
}

/** Midi solaire le plus proche d'un instant. */
function midiSolaire(t, lon) {
  for (let i = 0; i < 3; i++) t -= angleHoraire(t, lon, astre(t).equation) * MIN_MS;
  return t;
}

/** Instant, entre a et b, où la hauteur franchit le seuil. Null si elle ne le franchit pas. */
function franchissement(a, b, lat, lon, seuil) {
  const auDessus = hauteur(a, lat, lon) > seuil;
  if (hauteur(b, lat, lon) > seuil === auDessus) return null;
  while (b - a > 1) {
    const m = (a + b) / 2;
    if (hauteur(m, lat, lon) > seuil === auDessus) a = m; else b = m;
  }
  return Math.round(b);
}

/**
 * Lever et coucher autour d'un midi civil donné (instant).
 * `lever` ou `coucher` vaut null s'il n'a pas lieu ; `duree` est en millisecondes.
 */
export function journee(midiCivil, lat, lon) {
  const midi = midiSolaire(midiCivil, lon);
  const avant = midi - JOUR_MS / 2, apres = midi + JOUR_MS / 2;
  const lever = franchissement(avant, midi, lat, lon, HORIZON);
  const coucher = franchissement(midi, apres, lat, lon, HORIZON);
  const leve = hauteur(midi, lat, lon) > HORIZON;
  return { midi, lever, coucher, leve, duree: leve ? (coucher ?? apres) - (lever ?? avant) : 0 };
}

/** Phase : nuit, jour, ou aube-/crepuscule- suivi de civil, nautique, astronomique. */
export function phase(t, lat, lon) {
  const h = hauteur(t, lat, lon);
  if (h > HORIZON) return 'jour';
  if (h <= SEUIL.astronomique) return 'nuit';
  const type = h > SEUIL.civil ? 'civil' : h > SEUIL.nautique ? 'nautique' : 'astronomique';
  return (hauteur(t + MIN_MS, lat, lon) > h ? 'aube-' : 'crepuscule-') + type;
}

/** Fin de la phase en cours et phase suivante, ou null si rien ne change sous 24 h. */
export function phaseSuivante(t, lat, lon) {
  const actuelle = phase(t, lat, lon);
  for (let b = t + MIN_MS; b <= t + JOUR_MS; b += MIN_MS) {
    const suivante = phase(b, lat, lon);
    if (suivante === actuelle) continue;
    let a = b - MIN_MS, fin = b;
    while (fin - a > 500) {
      const m = (a + fin) / 2;
      if (phase(m, lat, lon) === actuelle) a = m; else fin = m;
    }
    return { fin: Math.round(fin), phase: suivante };
  }
  return null;
}
