# TexLib

Éditeur LaTeX en ligne, libre et gratuit, utilisable sans compte. Fondé sur [Overleaf Extended Community Edition](https://github.com/yu-i-i/overleaf-cep) (licence AGPL v3) ; projet indépendant d'Overleaf.

État : développement terminé (phases 0 à 5), prêt pour la mise en ligne. Celle-ci, le nom de domaine, les secrets de production et la publication des textes légaux restent des décisions humaines : voir [docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md).

## Ce que fait TexLib

- **Sans compte.** « Nouveau document », un modèle (article, rapport, thèse, présentation, document vide), l'éditeur s'ouvre et compile. Les documents sont gardés 30 jours après la dernière visite, dans ce navigateur.
- **Garder mes fichiers.** Une adresse et un mot de passe : le visiteur devient un compte, avec ses projets et leur historique.
- **Avec un compte.** Inscription en une étape, tableau de bord, partage, édition à plusieurs, historique (fonctions du fork).
- **Affichage.** Deux paires de boutons dans l'en-tête de chaque page et de l'éditeur : Jour | Nuit et FR | EN (raccourcis Alt + Maj + N et Alt + Maj + L).
- **Sécurité.** Compilation cloisonnée obligatoire (conteneur jetable, sans réseau, 1 processeur, 256 processus, 1 Go, durée limitée), `\write18` bloqué, quotas et limites de débit pour les visiteurs, aucun e-mail envoyé à un visiteur, politique de sécurité (CSP) stricte sur nos pages.

## Contenu du dépôt

| Dossier | Contenu |
| --- | --- |
| `module/texlib/` | Le module TexLib, ajouté au fork sans modifier son cœur : mode visiteur, pages, habillage de l'éditeur, tests unitaires |
| `templates/` | Les modèles LaTeX de la collection TexLib (CC0), décrits dans `module/texlib/app/src/Catalogue.mjs` |
| `image/` | Image TexLib : image du fork + module, activé par `OVERLEAF_CONFIG` |
| `deploy/` | Installation, pilotage, garde-fou, proxy HTTPS, sauvegarde et restauration |
| `tests/` | Garde-fou, isolation des compilations, parcours visiteur, sauvegarde |
| `docs/` | Dossier, décisions, design, mise en ligne, brouillons des textes légaux |
| `charte/`, `maquettes/` | Charte graphique, logo, maquettes validées |
| `phase0/` | Outils du poste Windows de développement |

## Installer sur un serveur Linux

Prérequis : Linux 64 bits, Docker avec `docker compose`, `git`, `openssl`, au moins 4 processeurs, 8 Go de mémoire, 100 Go de disque. Une machine dédiée est recommandée : l'application pilote Docker par son socket.

```bash
git clone <adresse de ce dépôt> /srv/texlib-depot
sudo /srv/texlib-depot/deploy/install.sh /srv/texlib
```

Le script fige le Toolkit Overleaf (`deploy/versions.env`), construit l'image TexLib, copie la configuration d'exemple, génère les secrets (`OVERLEAF_INVITE_TOKEN_SECRET`, `OVERLEAF_SESSION_SECRET`, fichier en droits 600) et passe le garde-fou. La suite (domaine, HTTPS, sauvegardes, textes légaux) est dans [docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md).

```bash
deploy/texlib.sh /srv/texlib up       # garde-fou avant et après le démarrage
deploy/texlib.sh /srv/texlib status | logs web | stop
```

## Garde-fou

`deploy/garde-cloisonnement.sh` refuse le démarrage si la compilation n'est pas cloisonnée (`SERVER_PRO`, `SIBLING_CONTAINERS_ENABLED`, `SANDBOXED_COMPILES`, `DOCKER_RUNNER`), si `-shell-escape` est ajouté, si aucune image TeX Live n'est déclarée, si les limites de compilation manquent (`ALLOWED_COMPILE_GROUPS`, `COMPILE_GROUP_DOCKER_CONFIGS`), si un secret est vide, si un site HTTPS n'a ni cookie sécurisé ni proxy de confiance, ou si la conversion de documents est activée sans image TexLib ni limites pour le groupe `conversions`. Le module refuse aussi de démarrer en accès public sans cloisonnement, et sans secret de session stable.

## Réglages du module

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `TEXLIB_VISITOR_ENABLED` | `true` | Mode sans compte |
| `TEXLIB_VISITOR_RETENTION_DAYS` | 30 | Conservation après la dernière activité |
| `TEXLIB_VISITOR_MAX_PROJECTS` | 5 | Documents par visiteur |
| `TEXLIB_VISITOR_COMPILES_PER_HOUR` | 30 | Compilations par heure |
| `TEXLIB_VISITOR_COMPILE_TIMEOUT` | 60 | Durée maximale d'une compilation (s) |
| `TEXLIB_VISITOR_CREATIONS_PER_HOUR_PER_IP` | 5 | Sessions visiteur par IP et par heure |
| `TEXLIB_VISITOR_PURGE_HOUR` | 3 | Heure de la purge quotidienne |
| `TEXLIB_MAX_COAUTEURS` | 10 | Coauteurs en écriture par projet, pour les comptes créés ensuite (la lecture seule n'est pas comptée) |
| `TEXLIB_INVITATIONS_PAR_HEURE` | 20 | Invitations par e-mail par compte et par heure (anti-pourriel) |
| `TEXLIB_GARANTIES` | `cloisonnement,prives,source` | Garanties affichées sur l'accueil |
| `TEXLIB_SAUVEGARDE_FREQUENCE`, `TEXLIB_HEBERGEMENT_LIEU` | vides | Valeurs des garanties correspondantes |
| `TEXLIB_SOURCE_URL` | dépôt du fork | Lien « Code source » (AGPL) |
| `TEXLIB_LEGAL_DIR` | vide | Textes légaux publiés |
| `TEXLIB_IMPORT_MO_VISITEUR`, `TEXLIB_IMPORT_MO_COMPTE` | 10, 25 | Taille d'un document importé (Mo) |
| `TEXLIB_IMPORTS_PAR_HEURE_VISITEUR`, `TEXLIB_IMPORTS_PAR_HEURE_COMPTE` | 5, 20 | Conversions par heure (import et export Word, Markdown, HTML) |

## Import de documents

« Importer un document » sur `/tableau` : Word, OpenDocument, RTF, PowerPoint, Markdown ou PDF, converti en LaTeX dans le modèle choisi (article, rapport, thèse ; Beamer pour PowerPoint), avec un rapport `CONVERSION.md`. La conversion tourne dans l'image `texlib/pandoc` (`image/pandoc/`), en conteneur jetable sans réseau, comme une compilation. Activation : `ENABLE_PANDOC_CONVERSIONS`, `PANDOC_IMAGE` (voir `deploy/config/variables.env.example`). Plan et mesures : `docs/PLAN-CONVERSION.md`.

## Tests

```bash
node --test module/texlib/test/unit/*.test.mjs        # règles du module (61)
bash tests/modeles/test-modeles.sh                     # chaque modèle compile dès la première passe (24)
bash tests/deploy/test-garde-cloisonnement.sh           # garde-fou (23)
bash tests/securite/compile.sh lecture tests/securite/t-lecture.tex   # isolation, instance démarrée
bash tests/visiteur/parcours.sh [url]                   # parcours visiteur (47), instance démarrée
bash tests/deploy/test-sauvegarde.sh <toolkit>          # sauvegarde et restauration (9), données de test
bash tests/conversion/test-image.sh [image] [--compiler] # image de conversion (43 ; 47 avec --compiler), sans instance
bash tests/conversion/parcours.sh [url]                 # import et export (39), instance locale démarrée
```

## Développement sur Windows

```powershell
.\phase0\toolkit.ps1 bin/up -d
```

`bash phase0/reconstruire.sh` reconstruit l'image après une modification du module et recrée le conteneur.

## Licence

AGPL v3, comme le logiciel d'origine dont les mentions de copyright sont conservées.
