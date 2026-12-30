// Mise en forme des heures, durées et dates.
import { JOUR_MS } from './soleil.js';

const deux = (n) => String(n).padStart(2, '0');

/** Durée en ms → « 8 h 18 min ». */
export function duree(ms) {
  const m = Math.round(ms / 6e4);
  return `${Math.floor(m / 60)} h ${deux(m % 60)} min`;
}

/** Heure de montre, comptée en ms depuis minuit du jour affiché → « 08:44 ». */
export function heure(ms) {
  const m = ((Math.round(ms / 6e4) % 1440) + 1440) % 1440;
  return `${deux(Math.floor(m / 60))}:${deux(m % 60)}`;
}

/** Lumière gagnée (positive) ou perdue (négative), en ms. */
export function ecart(ms) {
  if (ms === null) return 'Sans objet';
  const s = Math.abs(Math.round(ms / 1000));
  if (s === 0) return 'Inchangé';
  let texte;
  if (s >= 3600) texte = duree(s * 1000);
  else if (s >= 60) texte = `${Math.floor(s / 60)} min${s % 60 ? ` ${deux(s % 60)} s` : ''}`;
  else texte = `${s} s`;
  return `${texte} ${ms > 0 ? 'gagnées' : 'perdues'}`;
}

/** Temps restant avant un évènement. */
export function dans(ms) {
  if (ms === null) return 'Pas avant un an';
  if (ms >= 2 * JOUR_MS) return `${Math.round(ms / JOUR_MS)} jours`;
  const m = Math.round(ms / 6e4);
  if (m < 1) return 'Un instant';
  return m < 60 ? `${m} min` : duree(ms);
}

const formats = new Map();
export function date(jour, options) {
  const cle = JSON.stringify(options);
  if (!formats.has(cle)) formats.set(cle, new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }));
  return formats.get(cle).format(new Date(jour));
}
export const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const PHASES = {
  nuit: ['Nuit', 'Il fait nuit noire.'],
  jour: ['Jour', ''],
  'aube-astronomique': ['Aube astronomique', 'Trop sombre pour distinguer l’horizon.'],
  'aube-nautique': ['Aube nautique', 'La ligne d’horizon se devine.'],
  'aube-civil': ['Aube civile', 'On y voit assez pour se passer d’éclairage.'],
  'crepuscule-astronomique': ['Crépuscule astronomique', 'Trop sombre pour distinguer l’horizon.'],
  'crepuscule-nautique': ['Crépuscule nautique', 'La ligne d’horizon se devine.'],
  'crepuscule-civil': ['Crépuscule civil', 'On y voit assez pour se passer d’éclairage.'],
};
