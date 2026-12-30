import { JOUR_MS, HORIZON, hauteur, journee, phase, phaseSuivante } from './soleil.js';
import { instant, jourCivil, montre } from './temps.js';
import { bande, fondCiel, teinteSoleil, theme } from './ciel.js';
import { PHASES, dans, date, duree, ecart, heure, majuscule } from './texte.js';
import { PARIS, cherche, lieuMemorise, maPosition, memorise, region, villes } from './lieux.js';

const $ = (id) => document.getElementById(id);
const texte = (id, valeur) => { const e = $(id); if (e.textContent !== valeur) e.textContent = valeur; };

const memoire = lieuMemorise();
const etat = { lieu: memoire ?? PARIS, direct: true, jour: 0, minute: 0, mois: 0 };

/* ---------- Calculs ---------- */

const journees = new Map();
/** Lever, coucher et durée d'une date civile, arrondis à la seconde. `heureLever` et `heureCoucher` sont lues à la montre. */
function calcule(jour, lieu = etat.lieu) {
  const cle = `${lieu.lat} ${lieu.lon} ${lieu.fuseau} ${jour}`;
  let j = journees.get(cle);
  if (!j) {
    j = journee(instant(jour, 720, lieu.fuseau), lieu.lat, lieu.lon);
    const seconde = (t) => (t === null ? null : Math.round(t / 1000) * 1000);
    j.lever = seconde(j.lever);
    j.coucher = seconde(j.coucher);
    if (j.lever !== null && j.coucher !== null) j.duree = j.coucher - j.lever;
    j.heureLever = j.lever === null ? null : montre(j.lever, lieu.fuseau) - jour;
    j.heureCoucher = j.coucher === null ? null : montre(j.coucher, lieu.fuseau) - jour;
    if (journees.size > 5000) journees.clear();
    journees.set(cle, j);
  }
  return j;
}

/** Temps avant le prochain lever ou coucher, en cherchant jusqu'à un an (régions polaires). */
function avant(evenement, t, jour) {
  for (let k = -1; k <= 366; k++) {
    const e = calcule(jour + k * JOUR_MS)[evenement];
    if (e !== null && e > t) return e - t;
  }
  return null;
}

const moins = (a, b) => (a === null || b === null ? null : a - b);

/* ---------- Affichage ---------- */

const PIXELS_PAR_DEGRE = 1;
const degrades = {};
/** Ne repeint une bande que si ce dont elle dépend a changé. */
function peintBande(nom, cle, points, instantA) {
  if (degrades[nom] === cle) return;
  degrades[nom] = cle;
  const { lat, lon } = etat.lieu;
  const hauteurs = Array.from({ length: points + 1 }, (_, i) => hauteur(instantA(i / points), lat, lon));
  const [haut, horizon] = bande(hauteurs);
  const fond = document.querySelector(`.${nom} .degrade`);
  fond.style.background = haut;
  fond.firstElementChild.style.background = horizon;
  if (nom === 'heure') {
    let d = '';
    hauteurs.forEach((h, i) => { if (h > 0) d += `${d && hauteurs[i - 1] > 0 ? 'L' : 'M'}${((i * 350) / points).toFixed(1)} ${(96 - h * PIXELS_PAR_DEGRE).toFixed(1)}`; });
    $('arc').setAttribute('d', d);
  }
}

function curseur(nom, fraction, valeur, lu) {
  document.querySelector(`.${nom} .curseur`).style.left = `${fraction * 100}%`;
  const champ = $(nom);
  if (Number(champ.value) !== valeur) champ.value = valeur;
  champ.setAttribute('aria-valuetext', lu);
}

function heureEvenement(id, ms) {
  const e = $(id);
  e.textContent = ms === null ? 'Aucun' : heure(ms);
  const decale = ms === null ? 0 : Math.floor(Math.round(ms / 6e4) / 1440);
  if (decale) {
    const sup = document.createElement('sup');
    sup.textContent = decale > 0 ? ' +1 j' : ' −1 j';
    e.append(sup);
  }
}

function rendre() {
  const { lieu } = etat, { lat, lon, fuseau } = lieu;
  const maintenant = Date.now(), aujourdhui = jourCivil(maintenant, fuseau);
  if (etat.direct) {
    etat.jour = aujourdhui;
    etat.minute = Math.floor((montre(maintenant, fuseau) - aujourdhui) / 6e4);
  }
  const { jour, minute } = etat;
  const t = etat.direct ? maintenant : instant(jour, minute, fuseau);
  const h = hauteur(t, lat, lon), autre = jour !== aujourdhui;
  const [j, hier, demain, ref] = [jour, jour - JOUR_MS, jour + JOUR_MS, aujourdhui].map((d) => calcule(d));

  // Couleurs
  const couleurs = theme(h, h > HORIZON);
  for (const [nom, c] of Object.entries(couleurs)) document.documentElement.style.setProperty(`--${nom}`, c);
  document.querySelector('meta[name=theme-color]').content = couleurs.zenith;
  const y = h * PIXELS_PAR_DEGRE;
  $('ciel').style.background = fondCiel(h, minute / 1440, y);
  Object.assign($('soleil').style, { left: `${(minute / 1440) * 100}%`, bottom: `${y}px`, background: teinteSoleil(h), visibility: h > HORIZON ? 'visible' : 'hidden' });

  // Lieu, date et phase
  $('ecran').classList.toggle('aujourdhui', !autre);
  texte('lieu', lieu.nom);
  $('maintenant').hidden = etat.direct;
  texte('semaine', majuscule(date(jour, { weekday: 'long' })) + (autre ? '' : ', aujourd’hui'));
  texte('date', date(jour, { day: 'numeric', month: 'long', year: 'numeric' }));
  const nom = phase(t, lat, lon), [titre, detail] = PHASES[nom], suite = phaseSuivante(t, lat, lon);
  texte('instant', `${etat.direct ? 'Maintenant, ' : 'À '}${heure(minute * 6e4)}`);
  texte('phase', titre);
  texte('suite', suite
    ? `Jusqu’à ${heure(montre(suite.fin, fuseau) - jour)}, puis ${PHASES[suite.phase][0].toLowerCase()}`
    : nom === 'jour' ? 'Le soleil ne se couche pas' : 'Le soleil ne se lève pas');
  texte('detail', nom !== 'jour' ? detail
    : h < 6 ? 'Heure dorée : lumière chaude et rasante.' : `Le soleil est à ${Math.round(h)}° au-dessus de l’horizon.`);
  texte('lever-dans', dans(avant('lever', t, jour)));
  texte('coucher-dans', dans(avant('coucher', t, jour)));

  // Bandes
  const annee = new Date(jour).getUTCFullYear(), janvier = Date.UTC(annee, 0, 1);
  const dernier = (Date.UTC(annee + 1, 0, 1) - janvier) / JOUR_MS - 1, rang = (jour - janvier) / JOUR_MS;
  const ici = `${lat} ${lon} ${fuseau}`;
  peintBande('heure', `${ici} ${jour}`, 96, (x) => instant(jour, x * 1440, fuseau));
  peintBande('saison', `${ici} ${annee} ${minute}`, 73, (x) => instant(janvier + Math.round(x * dernier) * JOUR_MS, minute, fuseau));
  $('saison').max = dernier;
  curseur('heure', minute / 1440, minute, `${heure(minute * 6e4)}, ${titre}`);
  curseur('saison', rang / dernier, rang, date(jour, { day: 'numeric', month: 'long' }));

  // Durée, lever et coucher. Un lever plus tôt ou un coucher plus tard fait gagner de la lumière.
  texte('duree', duree(j.duree));
  texte('total-veille', ecart(j.duree - hier.duree));
  texte('total-ref', ecart(j.duree - ref.duree));
  heureEvenement('lever', j.heureLever);
  heureEvenement('coucher', j.heureCoucher);
  const court = (ms) => (ms === null ? 'aucun' : heure(ms));
  texte('lever-veille', court(hier.heureLever));
  texte('lever-demain', court(demain.heureLever));
  texte('coucher-veille', court(hier.heureCoucher));
  texte('coucher-demain', court(demain.heureCoucher));
  texte('matin-veille', ecart(moins(hier.heureLever, j.heureLever)));
  texte('matin-demain', ecart(moins(j.heureLever, demain.heureLever)));
  texte('matin-ref', ecart(moins(ref.heureLever, j.heureLever)));
  texte('soir-veille', ecart(moins(j.heureCoucher, hier.heureCoucher)));
  texte('soir-demain', ecart(moins(demain.heureCoucher, j.heureCoucher)));
  texte('soir-ref', ecart(moins(j.heureCoucher, ref.heureCoucher)));
}

let prevu = 0;
function change(modif) {
  Object.assign(etat, modif);
  if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; rendre(); });
}

/* ---------- Navigation entre les jours ---------- */

const MIN_JOUR = Date.UTC(1950, 0, 1), MAX_JOUR = Date.UTC(2100, 11, 31);
const va = (jour) => change({ direct: false, jour: Math.min(MAX_JOUR, Math.max(MIN_JOUR, jour)) });
const decale = (n) => va(etat.jour + n * JOUR_MS);

$('veille').onclick = () => decale(-1);
$('lendemain').onclick = () => decale(1);
$('maintenant').onclick = () => change({ direct: true });
$('heure').oninput = (e) => change({ direct: false, minute: Number(e.target.value) });
$('saison').oninput = (e) => va(Date.UTC(new Date(etat.jour).getUTCFullYear(), 0, 1) + Number(e.target.value) * JOUR_MS);

const ecran = $('ecran'), calme = matchMedia('(prefers-reduced-motion: reduce)');
let geste = null, finGeste = -Infinity;
const glisse = (dx) => { $('glisse').style.transform = dx ? `translateX(${dx}px)` : ''; };
ecran.addEventListener('pointerdown', (e) => {
  if (e.isPrimary && e.button === 0 && !e.target.closest('.bandes')) geste = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (geste?.id === e.pointerId && !calme.matches) glisse(Math.max(-60, Math.min(60, (e.clientX - geste.x) * 0.5)));
});
addEventListener('pointerup', (e) => {
  if (geste?.id !== e.pointerId) return;
  const dx = e.clientX - geste.x, dy = e.clientY - geste.y;
  geste = null;
  glisse(0);
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { finGeste = e.timeStamp; decale(dx < 0 ? 1 : -1); }
});
addEventListener('pointercancel', () => { geste = null; glisse(0); });
// Un balayage qui se termine sur un bouton ne doit pas l'activer.
ecran.addEventListener('click', (e) => { if (e.timeStamp - finGeste < 250) { e.preventDefault(); e.stopPropagation(); } }, true);

// Molette et pavé tactile. Le geste vertical ne change le jour que si la page n'a rien à faire défiler.
let cumul = 0, dernierCran = -Infinity, dernierSaut = -Infinity;
ecran.addEventListener('wheel', (e) => {
  if (e.ctrlKey) return;
  const defile = document.documentElement.scrollHeight > innerHeight + 1;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : defile ? 0 : e.deltaY;
  if (e.timeStamp - dernierCran > 300) cumul = 0;
  dernierCran = e.timeStamp;
  cumul += delta * (e.deltaMode === 1 ? 33 : 1);
  if (Math.abs(cumul) >= 80 && e.timeStamp - dernierSaut > 160) {
    dernierSaut = e.timeStamp;
    decale(cumul > 0 ? 1 : -1);
    cumul = 0;
  }
}, { passive: true });

addEventListener('keydown', (e) => {
  if (e.target.matches('input') || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft') decale(-1);
  if (e.key === 'ArrowRight') decale(1);
});

/* ---------- Choix du lieu ---------- */

const dialogueLieu = $('dialogue-lieu');
function choisitLieu(lieu) {
  memorise(lieu);
  dialogueLieu.close();
  change({ lieu });
}
function erreurLieu(message) {
  $('erreur-lieu').hidden = !message;
  texte('erreur-lieu', message);
}
async function listeVilles() {
  const saisie = $('ville').value;
  let liste;
  try { liste = await villes(); } catch {
    $('resultats').textContent = 'Liste des villes indisponible. Vérifiez votre connexion, puis réessayez.';
    return;
  }
  if (saisie !== $('ville').value) return; // une saisie plus récente a pris le relais
  const trouvees = cherche(liste, saisie);
  $('resultats').replaceChildren(...trouvees.map((v) => {
    const lieu = { nom: v.nom, lat: v.lat, lon: v.lon, fuseau: v.fuseau };
    const jour = etat.direct ? jourCivil(Date.now(), v.fuseau) : etat.jour, j = calcule(jour, lieu);
    const b = document.createElement('button'), g = document.createElement('span'), d = document.createElement('span'), r = document.createElement('small');
    b.type = 'button';
    r.textContent = region(v);
    g.append(v.nom, r);
    d.textContent = j.lever !== null && j.coucher !== null ? `${heure(j.heureLever)} – ${heure(j.heureCoucher)}` : j.leve ? 'Soleil de minuit' : 'Nuit polaire';
    b.append(g, d);
    b.onclick = () => choisitLieu(lieu);
    return b;
  }));
  if (!trouvees.length) $('resultats').textContent = 'Aucune ville trouvée. Vérifiez l’orthographe, essayez une ville voisine ou utilisez votre position.';
}
function ouvreLieu() {
  $('ville').value = '';
  erreurLieu('');
  dialogueLieu.showModal();
  listeVilles();
}
$('ouvrir-lieu').onclick = ouvreLieu;
$('ville').oninput = listeVilles;
$('localiser').onclick = async (e) => {
  const bouton = e.currentTarget;
  bouton.disabled = true;
  bouton.textContent = 'Recherche de votre position…';
  erreurLieu('');
  try {
    const lieu = await maPosition();
    if (dialogueLieu.open) choisitLieu(lieu);
  } catch (err) { erreurLieu(err.message); }
  bouton.disabled = false;
  bouton.textContent = 'Utiliser ma position actuelle';
};

/* ---------- Choix de la date ---------- */

const dialogueDate = $('dialogue-date');
const choisitDate = (jour) => { dialogueDate.close(); va(jour); };
function rendCalendrier() {
  const d = new Date(etat.mois), a = d.getUTCFullYear(), m = d.getUTCMonth();
  const auj = jourCivil(Date.now(), etat.lieu.fuseau);
  texte('mois', majuscule(date(etat.mois, { month: 'long', year: 'numeric' })));
  const jours = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  $('calendrier').replaceChildren(...Array.from({ length: jours }, (_, i) => {
    const jour = Date.UTC(a, m, i + 1), b = document.createElement('button');
    b.type = 'button';
    b.textContent = i + 1;
    b.setAttribute('aria-label', date(jour, { dateStyle: 'full' }));
    b.setAttribute('aria-pressed', jour === etat.jour);
    if (jour === auj) b.setAttribute('aria-current', 'date');
    if (i === 0) b.style.gridColumnStart = ((d.getUTCDay() + 6) % 7) + 1;
    b.onclick = () => choisitDate(jour);
    return b;
  }));
  $('mois-avant').disabled = etat.mois <= MIN_JOUR;
  $('mois-apres').disabled = Date.UTC(a, m + 1, 1) > MAX_JOUR;
}
function changeMois(n) {
  const d = new Date(etat.mois);
  etat.mois = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
  rendCalendrier();
}
$('ouvrir-date').onclick = () => {
  const d = new Date(etat.jour);
  etat.mois = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  $('date-precise').value = d.toISOString().slice(0, 10);
  rendCalendrier();
  dialogueDate.showModal();
};
$('mois-avant').onclick = () => changeMois(-1);
$('mois-apres').onclick = () => changeMois(1);
$('date-precise').onchange = (e) => {
  const jour = e.target.valueAsNumber;
  if (!(jour >= MIN_JOUR && jour <= MAX_JOUR)) return;
  const d = new Date(jour);
  va(jour);
  etat.mois = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  rendCalendrier();
};
$('aujourdhui').onclick = () => { dialogueDate.close(); change({ direct: true }); };

/* ---------- Démarrage ---------- */

rendre();
setInterval(() => { if (!document.hidden) rendre(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) rendre(); });

if (!memoire) ouvreLieu();
else if (memoire.auto) {
  // Position déjà autorisée : on la rafraîchit sans rien demander.
  navigator.permissions?.query({ name: 'geolocation' }).then(async (p) => {
    if (p.state !== 'granted') return;
    const lieu = await maPosition();
    if (etat.lieu === memoire) { memorise(lieu); change({ lieu }); }
  }).catch(() => {});
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
