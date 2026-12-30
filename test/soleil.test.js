import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOUR_MS, SEUIL, hauteur, journee, phase, phaseSuivante } from '../js/soleil.js';
import { instant, jourCivil, montre } from '../js/temps.js';

const ref = JSON.parse(readFileSync(new URL('references.json', import.meta.url)));
const jourDe = (date) => Date.parse(date);
const calcule = (date, lat, lon, fuseau) => journee(instant(jourDe(date), 720, fuseau), lat, lon);
const enMinutes = (t, fuseau) => Math.round((montre(t, fuseau) % JOUR_MS) / 6e4);
const lue = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

test('lever et coucher à moins de 10 s des éphémérides JPL DE421 (Skyfield)', () => {
  for (const [nom, lat, lon, fuseau, date, lever, coucher] of ref.skyfield) {
    const j = calcule(date, lat, lon, fuseau);
    for (const [quoi, attendu] of [['lever', lever], ['coucher', coucher]]) {
      if (attendu === null) assert.equal(j[quoi], null, `${nom} ${date} : pas de ${quoi}`);
      else assert.ok(Math.abs(j[quoi] - Date.parse(attendu)) < 10e3, `${nom} ${date} ${quoi} : ${new Date(j[quoi]).toISOString()} au lieu de ${attendu}`);
    }
  }
});

test('lever, coucher et crépuscule civil à la minute près de l’US Naval Observatory', () => {
  for (const [nom, lat, lon, fuseau, date, aube, lever, coucher, crepuscule] of ref.usno) {
    const j = calcule(date, lat, lon, fuseau);
    const proche = (t, attendu, quoi) => assert.ok(Math.abs(enMinutes(t, fuseau) - lue(attendu)) <= 1, `${nom} ${date} ${quoi} : ${enMinutes(t, fuseau)} au lieu de ${lue(attendu)}`);
    proche(j.lever, lever, 'lever');
    proche(j.coucher, coucher, 'coucher');
    const jour = jourDe(date);
    assert.ok(Math.abs(hauteur(instant(jour, lue(aube), fuseau), lat, lon) - SEUIL.civil) < 0.2, `${nom} aube civile`);
    assert.ok(Math.abs(hauteur(instant(jour, lue(crepuscule), fuseau), lat, lon) - SEUIL.civil) < 0.2, `${nom} crépuscule civil`);
  }
});

test('exemple publié de l’algorithme SPA du NREL : hauteur du 17 octobre 2003, Golden', () => {
  // Hauteur topocentrique sans réfraction : 39,872046° (NREL/TP-560-34302, annexe A.5).
  assert.ok(Math.abs(hauteur(Date.UTC(2003, 9, 17, 19, 30, 30), 39.742476, -105.1786) - 39.872046) < 0.01);
});

test('soleil de minuit et nuit polaire à Tromsø', () => {
  const ete = calcule('2026-06-21', 69.65, 18.96, 'Europe/Oslo');
  assert.deepEqual([ete.lever, ete.coucher, ete.duree], [null, null, JOUR_MS]);
  const hiver = calcule('2026-12-21', 69.65, 18.96, 'Europe/Oslo');
  assert.deepEqual([hiver.lever, hiver.coucher, hiver.duree], [null, null, 0]);
  assert.equal(phaseSuivante(ete.midi, 69.65, 18.96), null);
});

test('le lever et le coucher appartiennent à la bonne date, partout', () => {
  for (const [lat, lon, fuseau] of [[1.87, -157.4, 'Pacific/Kiritimati'], [43.8, 87.6, 'Asia/Shanghai'], [-13.8, -171.8, 'Pacific/Apia'], [64.15, -21.94, 'Atlantic/Reykjavik']]) {
    for (let jour = Date.UTC(2026, 0, 1); jour < Date.UTC(2027, 0, 1); jour += JOUR_MS) {
      const j = journee(instant(jour, 720, fuseau), lat, lon);
      assert.equal(jourCivil(j.midi, fuseau), jour);
      assert.ok(j.lever < j.midi && j.midi < j.coucher);
    }
  }
});

test('phases dans l’ordre sur une journée à Paris, bornées par le lever et le coucher', () => {
  const [lat, lon] = [48.8566, 2.3522];
  let t = instant(Date.UTC(2026, 11, 30), 120, 'Europe/Paris');
  const j = calcule('2026-12-30', lat, lon, 'Europe/Paris'), vues = [phase(t, lat, lon)];
  for (let i = 0; i < 8; i++) {
    const s = phaseSuivante(t, lat, lon);
    if (s.phase === 'jour') assert.ok(Math.abs(s.fin - j.lever) < 1000);
    if (s.phase === 'crepuscule-civil') assert.ok(Math.abs(s.fin - j.coucher) < 1000);
    vues.push(s.phase);
    t = s.fin;
  }
  assert.deepEqual(vues, ['nuit', 'aube-astronomique', 'aube-nautique', 'aube-civil', 'jour', 'crepuscule-civil', 'crepuscule-nautique', 'crepuscule-astronomique', 'nuit']);
});

test('heure légale et changements d’heure', () => {
  const f = 'Europe/Paris', avant = Date.UTC(2027, 2, 27), apres = Date.UTC(2027, 2, 28);
  assert.equal(instant(avant, 720, f), Date.UTC(2027, 2, 27, 11));
  assert.equal(instant(apres, 720, f), Date.UTC(2027, 2, 28, 10));
  assert.equal(instant(apres, 60, f), Date.UTC(2027, 2, 28, 0));
  assert.equal(instant(apres, 180, f), Date.UTC(2027, 2, 28, 1));
  const [a, b] = ['2027-03-27', '2027-03-28'].map((d) => calcule(d, 48.8566, 2.3522, f));
  const ecartMatin = (montre(a.lever, f) - avant) - (montre(b.lever, f) - apres);
  assert.ok(ecartMatin < -57 * 6e4 && ecartMatin > -60 * 6e4, 'le matin perd près d’une heure à la montre');
  assert.ok(b.duree - a.duree > 3 * 6e4, 'mais la journée continue de s’allonger');
});
