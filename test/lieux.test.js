import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cherche, lireVilles } from '../js/lieux.js';
import { dans, ecart, heure } from '../js/texte.js';

const liste = lireVilles(readFileSync(new URL('../donnees/villes.tsv', import.meta.url), 'utf8'));
const premier = (q) => cherche(liste, q)[0]?.nom;

test('recherche de villes', () => {
  assert.equal(premier('paris'), 'Paris');
  assert.equal(premier('Londres'), 'London');
  assert.equal(premier('Pékin'), 'Beijing');
  assert.equal(premier('saint etienne'), 'Saint-Étienne');
  assert.equal(premier('zzzz'), undefined);
  assert.equal(cherche(liste, '').length, 10);
});

test('chaque ville a une position et un fuseau valides', () => {
  const fuseaux = new Set();
  for (const v of liste) {
    assert.ok(Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180 && v.nom && v.fuseau, v.nom);
    fuseaux.add(v.fuseau);
  }
  for (const f of fuseaux) assert.doesNotThrow(() => new Intl.DateTimeFormat('fr', { timeZone: f }), f);
});

test('mise en forme', () => {
  assert.equal(ecart(-6000), '6 s perdues');
  assert.equal(ecart(118000), '1 min 58 s gagnées');
  assert.equal(ecart(120000), '2 min gagnées');
  assert.equal(ecart(2 * 36e5 + 42 * 6e4), '2 h 42 min gagnées');
  assert.equal(ecart(0), 'Inchangé');
  assert.equal(ecart(null), 'Sans objet');
  assert.equal(heure(31439e3), '08:44');
  assert.equal(heure(864e5 + 3 * 6e4), '00:03');
  assert.equal(dans(23 * 6e4), '23 min');
  assert.equal(dans(43 * 864e5), '43 jours');
});
