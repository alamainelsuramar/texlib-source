# Retouches du logiciel d'origine

Règle (CLAUDE.md) : ne pas modifier le cœur d'Overleaf ; si c'est inévitable, patch minimal, consigné ici.
Aucune source du fork n'est modifiée. Les retouches ci-dessous s'appliquent **dans l'image TexLib**, à la construction (`image/Dockerfile`), sur des fichiers déjà construits du fork.

## 1. Traduction française complétée (10/12/2026)

- **Pourquoi** : `services/web/locales/fr.json` du fork ne traduit que 1 433 clés sur 3 840. Le reste s'affichait en anglais dans l'éditeur (« File », « Insert », « View », « File tree », journaux de compilation…).
- **Quoi** : `image/traductions/fr.json` (2 407 clés, traduites pour TexLib : vouvoiement, variables `__x__` et balises `<0>` conservées, aucune mention d'Overleaf, remplacée par `__appName__`).
- **Comment** : `image/appliquer-traductions.js`, lancé dans le Dockerfile :
  - serveur : ajoute nos clés à `locales/fr.json` (une traduction existante du fork n'est jamais remplacée) ;
  - éditeur : réécrit le paquet compilé `public/js/fr-json-<empreinte>.js` (le fork y avait mis l'anglais pour les clés manquantes) ;
  - titre de l'onglet : remplace dans le code compilé `"Online LaTeX Editor" + appName`, écrit en dur dans `frontend/js/shared/context/editor-context.tsx`, par « TexLib, éditeur LaTeX en ligne ».
- Le script échoue (et la construction avec lui) si le paquet français est introuvable ou de format inattendu.
- **Mise à jour du fork** : relancer l'extraction des clés manquantes (comparer `locales/en.json` et `locales/fr.json` de la nouvelle version), traduire les nouvelles clés, ajouter à `image/traductions/fr.json`. Vérifier que le motif du titre existe toujours (le journal de construction indique « titre corrigé dans 1 fichier(s) »).
- **Cache** : le paquet garde son nom, servi avec `max-age` d'un an. Un navigateur qui a déjà ouvert l'éditeur garde l'ancienne version jusqu'à vidage du cache ; sans effet pour la mise en ligne, puisque personne n'a encore visité le site.

## Paquet français de l'éditeur : nouveau nom à chaque construction (10/12/2026)
- `image/appliquer-traductions.js` écrit le paquet `fr-json` complété sous un nouveau nom (empreinte du contenu) et met à jour `public/manifest.json`. Sous l'ancien nom, les navigateurs gardaient en cache la version d'origine, avec des menus restés en anglais (File, Insert, View, Undo…).
- « None », écrit en dur dans deux réglages de l'éditeur, s'affiche « Aucun » en français.

## Conversion de documents : aucune retouche, deux dépendances à revérifier (12/12/2026)
- L'import passe par l'image `texlib/pandoc` (`image/pandoc/`), pas par une modification du fork. Son enveloppe `/usr/local/sbin/pandoc` s'appuie sur deux comportements du fork, à revérifier à chaque mise à jour :
  - `services/clsi/app/js/DockerRunner.mjs` impose au conteneur un `PATH` qui commence par `/usr/local/sbin` ;
  - `services/clsi/app/js/ConversionManager.js` lance l'import par `pandoc input.docx …` ou `pandoc input.md …`, et l'export par d'autres arguments (transmis tels quels).
- `bash tests/conversion/test-image.sh` reproduit ces appels ; `bash tests/conversion/parcours.sh` les vérifie dans l'instance.
