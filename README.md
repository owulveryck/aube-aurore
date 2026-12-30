# Aube Aurore

PWA qui affiche le lever et le coucher du soleil, la phase en cours (nuit, aubes, jour, crépuscules)
et la lumière gagnée ou perdue chaque jour, pour une date et un lieu donnés.

Sans dépendance ni étape de compilation. Tout est calculé sur l'appareil : ni la position ni les recherches n'en sortent,
et l'application fonctionne hors ligne après la première visite.

**Application : https://owulveryck.github.io/aube-aurore/**

## Lancer

```sh
npm start   # http://localhost:8000
npm test    # testé avec Node 24
```

Pour l'installer sur un téléphone, servez le dossier en **HTTPS** : la géolocalisation, l'installation
et le mode hors ligne l'exigent (sauf sur `localhost`). Les chemins sont relatifs, un sous-dossier convient.

Si vous ajoutez un fichier, inscrivez-le dans `FICHIERS` (`sw.js`) et changez le numéro de `CACHE`.
Une modification déployée apparaît au deuxième chargement : le premier sert encore le cache.

## Calcul

`js/soleil.js` : position du soleil selon Meeus (formules du calculateur de la NOAA), puis recherche par dichotomie
du passage à −0,833° (réfraction de 34′ et demi-diamètre de 16′). Phases : −6°, −12° et −18°.

Comparé aux éphémérides JPL DE421 (via Skyfield) sur 8 lieux et 4 années entre 2010 et 2045 :

| | Écart maximal |
| --- | --- |
| Lever et coucher, hors régions polaires | 5 s |
| Écart d'un jour à l'autre, hors régions polaires | 0,4 s |
| Régions polaires, quand le soleil rase l'horizon | 44 s |

Ces heures valent pour un horizon dégagé au niveau de la mer et une atmosphère moyenne. Le relief et la météo
peuvent décaler le lever observé d'une minute ou plus.

Les gains du matin et du soir se lisent à la montre : le jour d'un changement d'heure, ils incluent l'heure de décalage.
La durée du jour n'en dépend pas.

## Licence

Code sous licence [MIT](LICENSE). La palette du ciel (MIT), la liste des villes (GeoNames, CC BY 4.0)
et la police Inter (OFL 1.1) gardent leur propre licence : voir [TIERS.md](TIERS.md).
