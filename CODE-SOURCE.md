# Code source de TexLib

TexLib est un logiciel libre sous licence **GNU Affero General Public License v3** (fichier `LICENSE`).

Le service https://texlib.fr est composé de :

1. **Ce dépôt** (module `module/texlib`, modèles, image, déploiement, tests), publié sur
   https://github.com/alamainelsuramar/texlib-source ; l'archive
   https://texlib.fr/code-source/texlib-source.tar.gz est exactement le commit en service.
2. **Le socle**, non modifié dans ses sources : Overleaf Extended Community Edition,
   image `overleafcep/sharelatex:6.3.4-ext-v5.2`, code source sur https://github.com/yu-i-i/overleaf-cep,
   lui-même fondé sur Overleaf Community Edition (https://github.com/overleaf/overleaf), AGPL v3.
   Les seules retouches appliquées au socle à la construction de l'image (traductions françaises,
   titre de l'onglet, mot « Aucun ») sont faites par `image/appliquer-traductions.js`, inclus ici.

Overleaf® est une marque de Digital Science UK Ltd. TexLib est un projet indépendant :
il n'est ni affilié à Overleaf, ni soutenu, ni approuvé par Overleaf. Le nom est cité uniquement
pour créditer le logiciel d'origine. TeX est une marque de l'American Mathematical Society.

Polices : IBM Plex Sans, IBM Plex Mono, Old Standard TT, licence SIL Open Font License 1.1
(`module/texlib/pages/static/polices/LICENCE-*.txt`).
