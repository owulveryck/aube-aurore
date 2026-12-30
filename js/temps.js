// Passage entre instants et heure légale d'un fuseau, heure d'été comprise (base IANA du navigateur).
import { JOUR_MS } from './soleil.js';

const formats = new Map();
function format(fuseau) {
  if (!formats.has(fuseau)) {
    formats.set(fuseau, new Intl.DateTimeFormat('en-GB', {
      timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    }));
  }
  return formats.get(fuseau);
}

const decalages = new Map();
/** Décalage du fuseau avec UTC, en ms. Mémorisé par quart d'heure : aucun fuseau ne change plus finement. */
function decalage(t, fuseau) {
  const quart = Math.floor(t / 9e5), cle = fuseau + quart;
  let d = decalages.get(cle);
  if (d === undefined) {
    const p = {};
    for (const { type, value } of format(fuseau).formatToParts(quart * 9e5)) p[type] = Number(value);
    d = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - quart * 9e5;
    if (decalages.size > 20000) decalages.clear();
    decalages.set(cle, d);
  }
  return d;
}

/** Heure légale lue sur une montre, codée comme si elle était en UTC. */
export const montre = (t, fuseau) => t + decalage(t, fuseau);

/** Date civile (minuit UTC) à un instant. */
export const jourCivil = (t, fuseau) => Math.floor(montre(t, fuseau) / JOUR_MS) * JOUR_MS;

/** Instant correspondant à une date civile et une minute de la journée. */
export function instant(jour, minute, fuseau) {
  const voulu = jour + minute * 6e4;
  const t = voulu - decalage(voulu, fuseau);
  return voulu - decalage(t, fuseau);
}
