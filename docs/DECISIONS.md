# TexLib — décisions et vérifications

Phase 0, 9 décembre 2026. Sources : code du fork au tag `v6.3.4-ext-v5.2` (commit `800e1e18`, 30/11/2026), wiki du fork, documentation Overleaf (variables d'environnement).

Légende : **Confirmé** (code + doc), **Code seul** (présent dans le code, pas dans la doc lue), **À vérifier** (en exécution).

## Version et licence

| Point | Statut | Détail |
| --- | --- | --- |
| Dernier tag | Confirmé | `v6.3.4-ext-v5.2`, fondé sur Overleaf 6.3.4 ; le wiki le cite aussi désormais |
| Licence | Confirmé | `LICENSE` : GNU AGPL v3 |
| Image précompilée | Confirmé (wiki) | `overleafcep/sharelatex:6.3.4-ext-v5.2` sur Docker Hub |
| Construction depuis les sources | Confirmé | `server-ce/Makefile`, cibles `build-base` puis `build-community` |

## Variables

| Variable | Statut | Où | Remarque |
| --- | --- | --- | --- |
| `OVERLEAF_APP_NAME`, `OVERLEAF_NAV_TITLE` | Confirmé | `variables.env` | `NAV_TITLE` règle le titre de l'onglet |
| `OVERLEAF_SITE_URL`, `OVERLEAF_ADMIN_EMAIL` | Confirmé | `variables.env` | |
| `OVERLEAF_ENABLE_REGISTRATION_PAGE` | Confirmé (wiki) | `variables.env` | Non défini : activé sauf si une authentification externe l'est |
| `OVERLEAF_ALLOWED_REGISTRATION_EMAIL_DOMAINS` | Confirmé (wiki) | `variables.env` | Inutile pour un accès libre |
| `OVERLEAF_ALLOW_PUBLIC_ACCESS` | Confirmé | `variables.env` | |
| `OVERLEAF_ALLOW_ANONYMOUS_READ_AND_WRITE_SHARING` | Confirmé | `variables.env` | |
| `OVERLEAF_SITE_LANGUAGE` | Code seul | `variables.env` | `server-ce/config/settings.js` ; absent de la page de doc lue |
| `OVERLEAF_TEMPLATES_USER_ID` | Code seul | `variables.env` | Module `template-gallery` ; cité dans les notes de version du wiki |
| `COMPILE_TIMEOUT` | Code seul | `variables.env` | Secondes, 180 par défaut |
| `SERVER_PRO=true`, `SIBLING_CONTAINERS_ENABLED=true` | Confirmé (wiki) | `overleaf.rc` | **Écart** : absent du dossier, nécessaire à la compilation cloisonnée via le Toolkit |
| `SANDBOXED_COMPILES`, `DOCKER_RUNNER`, `SANDBOXED_COMPILES_HOST_DIR` | Confirmé | environnement du service | Sans `SANDBOXED_COMPILES_HOST_DIR`, le service de compilation refuse de démarrer |
| `ALL_TEX_LIVE_DOCKER_IMAGES`, `ALL_TEX_LIVE_DOCKER_IMAGE_NAMES`, `TEX_LIVE_DOCKER_IMAGE` | Confirmé | `variables.env` | Exemple du wiki : `texlive/texlive:latest-full` |
| `TEX_COMPILER_EXTRA_FLAGS` | Confirmé (wiki) | `variables.env` | Le wiki suggère `-shell-escape` : **à ne pas reprendre** (voir sécurité) |
| `SANDBOXED_COMPILES_SIBLING_CONTAINERS` | Toolkit | posé par le Toolkit | Écrit par `lib/docker-compose.sibling-containers.yml` avec `SANDBOXED_COMPILES_HOST_DIR` quand `SIBLING_CONTAINERS_ENABLED=true` ; ne pas le régler à la main |
| `SERVER_PRO=false` + cloisonnement | Toolkit | `overleaf.rc` | Avec `SERVER_PRO=false`, `bin/docker-compose` **retombe sur des compilations non cloisonnées** avec un simple avertissement : d'où `SERVER_PRO=true` obligatoire pour l'image du fork |

## Sécurité de la compilation (lecture du code)

| Point | Statut | Détail |
| --- | --- | --- |
| Réseau coupé | Code | `services/clsi/app/js/DockerRunner.mjs` : `NetworkDisabled: true` ; à vérifier par un document de test |
| Mémoire | Code | 1 Go par conteneur de compilation |
| Privilèges | Code | `CapDrop: ['ALL']`, profil seccomp `services/clsi/seccomp/clsi-profile.json`, utilisateur non root |
| `shell-escape` | Code | Aucun drapeau passé à `latexmk` : réglage par défaut de TeX Live (mode restreint). Le mode restreint autorise quelques commandes ; `\write18` arbitraire à tester |
| Refus de démarrer sans cloisonnement en accès public | Absent | À écrire dans notre module (phase 3 ou 5) |

## Langue et présentations

| Point | Statut | Détail |
| --- | --- | --- |
| Français | Partiel | `fr.json` : ~1 430 clés contre ~3 840 en anglais ; le reste s'affiche en anglais. À compléter dans notre module ou en amont |
| Mode présentation | Code | `use-presentation-mode.ts` dans l'aperçu PDF ; à essayer avec Beamer |

## Pas encore confirmé en exécution

Lancement local réussi le 9/12/2026 (image précompilée `overleafcep/sharelatex:6.3.4-ext-v5.2`, Toolkit, `texlive/texlive:latest-full`, Mongo 8.0, Redis 7.4) sur http://localhost:8080.

| Point | Résultat |
| --- | --- |
| `OVERLEAF_APP_NAME=TexLib` | Confirmé : barre de navigation, titre de page, « Bienvenue dans TexLib » |
| `OVERLEAF_SITE_LANGUAGE=fr` | Confirmé : launchpad, menus et formulaires en français |
| Inscription libre | Lien « S'inscrire » présent ; parcours complet à tester |
| Marque Overleaf restante | Logo Overleaf sur le launchpad, pied de page « Powered by Overleaf », « Fork on GitHub! » vers overleaf/overleaf, mention « Overleaf Community Edition™ … » : à remplacer par notre habillage (phase 4), en gardant le crédit au logiciel d'origine |
| Compte administrateur | Créé par le launchpad (compte de test local, identifiants dans `phase0/compte-test.local.env`, hors dépôt) |
| Traduction | Le bouton de connexion affiche « Identifiant » au lieu de « Se connecter » ; la page d'après-installation reste en partie en anglais (« Start Using TexLib », « Go To Admin Panel ») |

### Tests de compilation (9/12/2026)

Documents envoyés directement au service de compilation (`http://127.0.0.1:3013` dans le conteneur), avec la même image TeX Live et le même cloisonnement que l'éditeur.

| Test | Résultat |
| --- | --- |
| Lecture de `/etc/passwd`, `/proc/1/environ` | Lisibles, **mais ce sont ceux du conteneur de compilation jetable** : environnement réduit à `PATH`, `TEXINPUTS`, `HOSTNAME`, `HOME=/tmp`, `CLSI=1`, aucun secret |
| Lecture des fichiers de l'application, des données des projets (`/var/lib/overleaf/data/...`), de `/etc/overleaf/env.sh`, du socket Docker | Illisibles : **réussi** |
| `\write18{id}` et `\write18{curl ...}` | Bloqués ; `\pdfshellescape=2` (mode restreint de TeX Live) : **réussi** |
| Réseau | `NetworkDisabled=true` sur le conteneur de compilation, aucune interface : **réussi** |
| Boucle infinie (délai demandé 20 s) | Arrêtée par délai dépassé en 26 s, conteneur détruit : **réussi** |
| Mémoire | 1 Go par compilation ; une expansion infinie échoue en 7 s |
| Privilèges | `CapDrop=ALL`, utilisateur `www-data`, seul `/compile` monté |
| **Limites manquantes** | Pas de limite de processeur (`NanoCpus`/`CpuQuota`), pas de limite de processus (`PidsLimit`), système de fichiers racine en écriture. À poser via `COMPILE_GROUP_DOCKER_CONFIGS` (clés `HostConfig.*`, vu dans `services/clsi/config/settings.defaults.cjs`) : à valider en phase 5 |
| Beamer, thème metropolis | Compile ; le mode présentation de l'aperçu reste à essayer dans l'éditeur |

Le test d'un document qui lit le dossier d'un autre projet est couvert par l'illisibilité de `/var/lib/overleaf/data/compiles` ; un test avec deux projets réels est à écrire en phase 5.

Notes de mise en œuvre :
- Le Toolkit est un ensemble de scripts bash qui exige les outils GNU (`sed -E` avec références arrière) ; BusyBox échoue sur `MONGO_VERSION`.
- Sur ce poste Windows, le Toolkit tourne dans un conteneur `docker:cli` et ses données dans la VM Docker (`/var/lib/texlib`), pour que `SANDBOXED_COMPILES_HOST_DIR` désigne un chemin visible du démon Docker. Lanceur : `phase0/toolkit.ps1`.
- La construction de notre image depuis les sources a calé sur le téléchargement de Pyodide (GitHub) ; à relancer, elle reprend depuis le cache.

## Choix de travail

- Le fork est cloné dans `overleaf-cep/` (profondeur 1, tag `v6.3.4-ext-v5.2`), en fins de ligne LF : sous Windows, `core.autocrlf=true` met des CRLF dans les scripts et casse l'image.
- `make` n'est pas installé sur le poste : les deux `docker build` du Makefile sont lancés à la main (étiquettes `texlib/sharelatex-base:dev` et `texlib/sharelatex:dev`).

## Phase 1 et 2 (9/12/2026)

| Décision | Détail |
| --- | --- |
| Organisation des dépôts | Ce dépôt (`TexLib/`) porte docs, deploy, charte, maquettes, tests. Le fork `overleaf-cep/` est un clone à part, ignoré ici ; le module `services/web/modules/texlib/` vivra sur une branche du fork (phase 3) |
| Toolkit | Figé au commit `e0525689` (18/11/2026) dans `deploy/versions.env` |
| Image | `overleafcep/sharelatex:6.3.4-ext-v5.2` jusqu'à ce que notre image (fork + module) existe |
| Partage anonyme par lien | `OVERLEAF_ALLOW_ANONYMOUS_READ_AND_WRITE_SHARING=false` dans la configuration d'exemple, en attendant la décision sur le partage pour les visiteurs |
| Écoute | `127.0.0.1:8080` ; seul le proxy HTTPS (phase 5) sera exposé |
| Garde-fou | `deploy/garde-cloisonnement.sh`, appelé par `deploy/texlib.sh up` avant et après le démarrage ; 10 tests dans `tests/deploy/`. Le refus au niveau de l'application elle-même (module) reste à écrire en phase 3 |
| Logo | Symbole « trois boîtes, colle, ligne de base » ; à valider au point d'arrêt 2 avec les écrans |
| Polices | Servies par notre serveur (`static/polices/`, licence OFL) depuis le 10/12/2026 |

## Phase 3 : mode visiteur (9/12/2026)

### Intégration sans toucher au cœur
- Le module vit dans `module/texlib/` ; l'image `image/Dockerfile` (FROM l'image du fork) le copie dans `services/web/modules/texlib/`.
- Activation : `OVERLEAF_CONFIG=/etc/overleaf/texlib-settings.js`, qui charge `/etc/overleaf/settings.js` et ajoute `texlib` à `moduleImportSequence` (vérifié dans `libraries/settings/Settings.js` et `settings.defaults.js`). Aucun patch : `docs/PATCHES.md` reste vide.
- Le service web est lancé par `/etc/service/web-overleaf/run` hors de son dossier : la détection passe par le chemin du script (`/services/web/`).
- `applyRouter` est appelé trois fois par le fork (`router.mjs`) : le routeur n'installe ses routes qu'une fois.

### Compte technique
- Un visiteur est un utilisateur normal créé par `UserCreator.createNewUser`, avec une adresse `visiteur-<32 hex>@visiteur.invalid` (domaine réservé, RFC 2606) : aucun e-mail ne peut partir. Pas de mot de passe.
- Le statut est dans une collection à part, `texlibVisitors` (userId, createdAt, lastActiveAt, expiresAt, condensé tronqué de l'IP). Le schéma User n'est pas modifié ; les champs `isVisitor`/`visitorExpiresAt` du dossier deviennent cette fiche.
- Connexion par `AuthenticationController.promises.finishLogin`, redirection vers le projet créé.
- Pendant la session visiteur, le cookie dure la durée de conservation (30 j), mis à jour au plus une fois par heure avec l'activité.

### Règles et valeurs par défaut (réglables par variables)
| Règle | Défaut | Variable |
| --- | --- | --- |
| Conservation après la dernière activité | 30 jours | `TEXLIB_VISITOR_RETENTION_DAYS` |
| Projets par visiteur | 5 | `TEXLIB_VISITOR_MAX_PROJECTS` |
| Compilations par heure | 30 | `TEXLIB_VISITOR_COMPILES_PER_HOUR` |
| Durée max d'une compilation | 60 s | `TEXLIB_VISITOR_COMPILE_TIMEOUT` |
| Sessions visiteur créées par IP et par heure | 5 | `TEXLIB_VISITOR_CREATIONS_PER_HOUR_PER_IP` |
| Heure de la purge | 3 h | `TEXLIB_VISITOR_PURGE_HOUR` |
| Mode visiteur actif | oui | `TEXLIB_VISITOR_ENABLED` |

Valeurs prudentes proposées, à revoir après les premiers usages.

- Interdit aux visiteurs (403) : invitations, partage, jetons de lien, transfert, réglages d'administration du projet, adresses e-mail, mot de passe, réglages et suppression du compte, lettre d'information.
- Anti-robots : limite par IP, champ piège invisible, jeton CSRF. Pas de CAPTCHA tiers (il faudrait accepter les conditions d'un service : réservé à l'humain).

### Conversion (« Garder mes fichiers »)
- `POST /visiteur/garder` : adresse et mot de passe (8 à 72 caractères). Même identifiant : projets et historique restent. La fiche visiteur est supprimée, les limites levées.
- Pas d'e-mail de confirmation tant qu'aucun service d'envoi n'est choisi (décision humaine).

### Purge
- Minuterie dans le processus web à l'heure choisie (une seule instance web en CE).
- Effacement réel : `UserDeleter.deleteUser` (sans e-mail), `expireDeletedUser`, puis `ProjectDeleter.expireDeletedProject` pour chaque projet : pas de délai de 90 jours pour les données d'un visiteur, historique compris.

### Vérifié sur l'instance locale (9/12/2026)
- Création d'un visiteur depuis un modèle, ouverture du projet, état à 30 jours : OK.
- Compilation : succès ; 31e compilation de l'heure refusée (429) ; 6e projet refusé (403) ; 6e création par IP refusée (429).
- Route e-mail refusée (403).
- Conversion : même identifiant, adresse et limites mises à jour, plus visiteur.
- Purge d'un visiteur expiré : compte, fiche, projets, copies supprimées et historique effacés. L'activité repousse bien l'échéance.
- Tests unitaires : 14/14 (`node --test module/texlib/test/unit/VisitorRules.test.mjs`).

### Non fait
- Interface du bandeau visiteur et de la conversion : phase 4, selon `docs/DESIGN.md`.
- Tests d'intégration automatisés (les vérifications ci-dessus sont manuelles) : à écrire sous forme de script `tests/visiteur/`.

## Phase 4 : interface (10/12/2026)

- Les écrans de la maquette validée (direction B) sont servis par le module (`module/texlib/pages/`) : `/` (accueil, sans session), `/modeles`, `/inscription` (inscription, conversion et connexion), `/tableau` (visiteur ou compte), `/conditions`, `/donnees`, `/contact`.
- Remplacements, par routes du module installées avant celles du fork : `GET /login` → `/inscription#connexion`, `GET /register` → `/inscription`, `GET /project` → `/tableau` (`/project?classique` garde la liste du fork).
- Inscription libre en une étape (`POST /inscription`), sans e-mail d'activation, limitée par IP.
- Ajout d'un cinquième modèle, « document vide ».
- Nos pages ont leur propre en-tête CSP (scripts par nonce, `frame-ancestors 'none'`) : celle du fork (`default-src 'none'` hors de ses vues) bloquait nos styles et scripts.
- Éditeur : le module ajoute une feuille de style à la page rendue (enveloppe de `res.render` sur `GET /project/:id`) : symbole TexLib à la place du logo et du filigrane, bouton « Partager » masqué pour les visiteurs (le serveur le refuse de toute façon). Aucun fichier du fork modifié, aucune recompilation du frontal.
- Garanties de l'accueil : seules celles qui sont vraies s'affichent (`TEXLIB_GARANTIES`, valeurs obligatoires pour sauvegardes et hébergement).
- **Polices (10/12/2026)** : IBM Plex Sans, IBM Plex Mono et Old Standard TT hébergées par TexLib (`module/texlib/pages/static/polices/`, version latine woff2 de Fontsource, licence SIL OFL 1.1 jointe). Google retiré des pages et de la CSP (`font-src 'self'`) ; test automatique : aucune ressource hors de TexLib.
- Les pages du fork restantes (réglages du compte, erreurs) gardent leur style et la mention « Powered by Overleaf » en pied, qui crédite le logiciel d'origine.

## Phase 5 : sécurité et exploitation (10/12/2026)

### Écarts trouvés et corrigés
- **Secret de session** : sans `OVERLEAF_SESSION_SECRET`, le fork prend `CRYPTO_RANDOM`, régénéré à chaque recréation du conteneur (`server-ce/init_scripts/100_generate_secrets.sh`). Chaque mise à jour aurait déconnecté tout le monde et fait perdre leurs documents aux visiteurs. Secret généré à l'installation, exigé par le garde-fou et par le module. Vérifié : une session survit à la recréation.
- **Limites des compilations** : `COMPILE_GROUP_DOCKER_CONFIGS` ne s'applique que si `ALLOWED_COMPILE_GROUPS` contient le groupe (`clsi/app/js/RequestParser.js`). Réglé à `standard` : 1 processeur (`NanoCpus`), 256 processus (`PidsLimit`). Vérifié sur un conteneur de compilation : `cpus=1e9 pids=256 mem=1 Go réseau coupé`.
- **Adresse IP derrière le proxy** : le proxy de l'hôte arrive par le réseau Docker ; sans `OVERLEAF_TRUSTED_PROXY_IPS=loopback,uniquelocal`, toutes les requêtes ont la même IP et la limite par IP bloque tout le monde. Vérifié : deux IP ont des limites séparées.
- **Image** : l'installation utilisait encore l'image du fork (le gabarit Compose n'avait pas le marqueur à remplacer). Elle construit maintenant l'image TexLib ; essayée à blanc.

### Livré
- Proxy nginx (`deploy/proxy/texlib.conf.example`) : HTTPS, HSTS, en-têtes, websockets, limites de débit (comptes, compilations, pages). Syntaxe vérifiée par `nginx -t`.
- Tests d'isolation rejoués (script désormais exécuté dans le conteneur, sans Python sur l'hôte) : fichiers du serveur illisibles, socket Docker illisible, `\write18` bloqué, boucle infinie arrêtée à la limite.
- Sauvegarde chiffrée (AES-256, clé locale à copier hors du serveur) de Mongo, des fichiers et de l'historique, et du dossier Redis (sessions ; Redis en AOF ne relit pas un simple instantané). Restauration qui met les anciennes données de côté. Test 9/9 : contenu identique, donnée postérieure effacée, session visiteur rétablie, mauvaise clé refusée sans rien toucher.
- Brouillons des textes légaux (`docs/legal/`), non publiés.
- Procédure de mise en ligne : `docs/MISE-EN-LIGNE.md`.

### Point d'arrêt 3 : résultats
| Test | Résultat |
| --- | --- |
| Garde-fou | 16/16 |
| Règles du module | 22/22 |
| Parcours visiteur | 34/34 |
| Isolation des compilations | conforme |
| Sauvegarde et restauration | 9/9 |
| Restauration sur machine vierge | à faire sur le serveur (Humain) |

## Domaine (10/12/2026)
- Nom de domaine acheté par le responsable : **texlib.fr** (OVH), avec DNSSEC et une boîte e-mail Zimbra Starter.
- Préparé : `deploy/proxy/texlib.fr.conf` (texlib.fr et www), `deploy/config/production-texlib.fr.env.example` (URL, cookie sécurisé, proxy de confiance, envoi d'e-mails par la boîte OVH).
- Non vérifié : l'adresse du serveur SMTP Zimbra d'OVH ; à lire dans l'espace client avant usage.
- En attente : le serveur, puis les enregistrements DNS A/AAAA de texlib.fr et www vers son adresse.

## Serveur (10/12/2026)
- Choix du responsable : le moins cher, usage peu intensif au début. **OVH VPS-1** : 2 vCores, 4 Go, 40 Go NVMe, 3,81 € HT / 4,57 € TTC par mois (tarif « à partir de » lu sur ovhcloud.com/fr/vps le 10/12/2026). Ubuntu 24.04, en France. Serveur dédié à TexLib (pas le serveur Coolify).
- Passage au VPS-2 (4 vCores, 8 Go, 75 Go) en un clic si l'usage grandit.
- Disque juste : environ 9 Go pour TeX Live et quelques Go pour l'image ; à surveiller.
- Accès de déploiement : clé SSH ed25519 dédiée « texlib-deploiement », générée sur le poste de développement.
- 10/12/2026 : VPS-1 indisponible dans le configurateur OVH. Choix du responsable : attendre son retour plutôt que prendre le VPS-2 (8,65 € TTC).

## Habillage de l'éditeur (10/12/2026)
- `editeur.css` (injecté par le module) : symbole TexLib sur l'écran de chargement (`texlib-symbole-gris.svg` qui se remplit en couleur), palette verte du fork remplacée par le bleu TexLib (variables `--green-*`), fonds sombres du mode nuit TexLib (`--neutral-70/80/90`), bouton Compiler jaune, titre du projet en serif. Aucun fichier du fork modifié ; parcours visiteur 34/34.
- En-tête de nos pages agrandi : symbole 52 px, nom 36 px, titres plus grands.
- Traduction française complétée (2 407 clés) et titre de l'onglet traduit, appliqués dans l'image à la construction, sans reconstruire le frontal ni modifier les sources du fork : voir docs/PATCHES.md. Vérifié dans l'éditeur : Fichier, Modifier, Insérer, Afficher, Arborescence des fichiers, Tous les journaux, Avertissements ; onglet « Article … - TexLib, éditeur LaTeX en ligne ». Parcours visiteur 34/34.
- Disponibilité du VPS-1 vérifiée par une tâche planifiée locale (9 h et 18 h), lecture seule.

## Compilation bloquée après un échec (10/12/2026)
- Constat : dans certains projets neufs, la première compilation échouait, puis toutes les suivantes répondaient « Pas de PDF » en 0,1 s jusqu'au clic sur « Nettoyer le cache des fichiers ». latexmk garde « errors on a previous run » dans `output.fdb_latexmk` et refuse de relancer pdflatex tant que le source ne change pas (« Nothing to do »). Vérifié dans le conteneur TeX Live.
- Cause de l'échec initial : non identifiée (les journaux ont disparu avec la recréation du conteneur, et 3 essais après redémarrage ou recréation ont réussi). Les compilations simultanées sont exclues : le fork répond « too-recently-compiled ».
- Correction : `image/texlib-settings.js` donne au service de compilation `clsi.latexmkCommandPrefix = ['sh','-c','exec "$@" -g', …]` ; `-g` force au moins une passe, donc un échec passager ne bloque plus le projet. Option prévue par le fork (`services/clsi/app/js/LatexRunner.js`), aucun fichier du cœur modifié. Coût : une passe pdflatex de plus (moins d'une seconde) quand rien n'a changé.
- Test : `bash tests/securite/test-recompilation.sh` (deux compilations du même document en erreur ; la seconde doit lancer pdflatex). Tests d'isolation rejoués : inchangés.

## Première compilation, bascules jour / nuit et langue (10/12/2026)
- **Défaut corrigé** : les modèles article et rapport avaient perdu des antislashs (`\\` devenu `\`) ; la première passe de pdflatex échouait, et l'éditeur affichait « Pas de PDF » à l'ouverture. Le modèle vide ne produisait aucune page. Nouveau test : `tests/modeles/test-modeles.sh` (chaque modèle compile sans erreur dès la première passe), et le parcours visiteur vérifie le PDF de la première compilation de chaque modèle.
- `GET /visiteur/nouveau` (navigateur sans JavaScript) affiche une page TexLib au lieu d'un formulaire brut.
- **Jour / nuit** : boutons dans l'en-tête de chaque page et dans le pied de page ; raccourci **Alt + Maj + N**. Dans l'éditeur, même raccourci : il enregistre le réglage `overallTheme` du fork et recharge (`editeur.js`, autorisé par le nonce de la page du fork). Pour cela, le visiteur peut désormais écrire `/user/settings`, **uniquement** pour les préférences d'affichage de l'éditeur (liste fermée dans `VisitorRules.mjs`) ; l'adresse, le nom et le reste restent refusés (tests unitaires et parcours).
- **Français / anglais** : bouton dans l'en-tête et le pied de page, raccourci **Alt + Maj + L**, choix gardé dans le navigateur. Les pages restent écrites en français ; `texlib-langue.js` traduit à la volée les textes affichés (dictionnaire et règles pour les textes composés) et rétablit le français au retour. Les textes légaux publiés restent en français.
- **Éditeur bilingue (mise à jour)** : boutons Jour / Nuit et EN / FR en haut à droite de l'éditeur (`editeur.js`, `editeur.css`), mêmes raccourcis. Le fork fixe une langue par nom de domaine (`Translations.mjs`) ; `image/texlib-settings.js` charge aussi l'anglais (entrée masquée de `i18n.subdomainLang`), et le middleware du module (`Langue.mjs`), placé après celui du fork, applique la langue du cookie `texlib-langue` (fr ou en, rien d'autre). L'éditeur charge alors le paquet `en-json` du fork. Aucun fichier du fork modifié.
- Choix partagé entre pages et éditeur : le cookie pour la langue ; pour le thème, l'éditeur reprend une fois le choix fait sur les pages, et inversement.
- Tests : règle du cookie (unitaire), éditeur en français par défaut et en anglais avec le cookie, boutons présents (parcours visiteur 44/44).

## Réglages d'affichage : une seule place (10/12/2026)
- Décision du responsable : les réglages vivent **dans l'en-tête seulement**, en deux paires **Jour | Nuit** et **FR | EN** (option active remplie), éditeur compris. Le bloc « Affichage » du pied de page est supprimé, ainsi que les boutons de taille **A− / 100 % / A+** : le zoom du navigateur (Ctrl + / Ctrl −) remplit ce rôle. Exception assumée, pour TexLib, à la règle générale du responsable qui demandait ce bouton sur toute page HTML.

## Documents dans la langue choisie (10/12/2026)
- Chaque modèle a sa version anglaise dans `templates/<modèle>/en/` (babel `english`, textes traduits). Avec FR | EN sur EN (cookie `texlib-langue`), un nouveau document part du modèle anglais et prend un nom anglais (« Report 10 Dec 2026 »). Les documents déjà créés ne changent pas : leur contenu appartient à leur auteur.
- Tests : les 10 modèles compilent dès la première passe ; parcours visiteur, document créé en anglais.

## Travail à plusieurs : état des lieux C0 (12/12/2026)
Instance locale reconstruite au commit du jour, deux comptes de test (`c0-alice`, `c0-bob`, domaine `exemple.test`), deux navigateurs pilotés en même temps (Playwright). Plan : `docs/PLAN-COLLABORATION.md`.

| Fonction | Résultat |
|---|---|
| Invitation par e-mail (`POST /project/:id/invite`), acceptation | Fonctionne ; l'invité voit une notification sur la liste du fork, pas sur `/tableau` |
| Projet partagé dans `/tableau` | Fonctionne : onglet « Partagés avec moi », propriétaire affiché |
| Édition simultanée | Fonctionne : la frappe de l'un apparaît chez l'autre en moins d'une seconde ; présence (pastille) visible |
| Coupure courte (8 s hors ligne) | La frappe est gardée et transmise au retour ; aucun avertissement visible pendant la coupure |
| Discussion | Fonctionne ; heure affichée en anglais (« 3:25 pm Today ») |
| Commentaires | Fonctionnent, visibles en direct chez l'autre ; dates en anglais |
| Mode suggestion (suivi des modifications) | Fonctionne : menu « Édition » → « Les modifications deviennent des suggestions » ; la suggestion apparaît chez le propriétaire. Pas de mode « Lecture » |
| Historique | Fonctionne : versions par auteur, étiquettes ; dates en anglais ; restauration absente (`OVERLEAF_HISTORY_RESTORE` non activé) |
| Palette de symboles | Fonctionne (onglets Grec, Flèches, Opérateurs…) |
| Recherche de références (Ctrl+Espace dans `\cite{}`) | Fonctionne |
| Lien de partage, sans session | Page de connexion du fork (200) |
| Lien de partage, **visiteur TexLib** | Le visiteur rejoint le projet, **y compris par le lien en écriture** ; la page affiche son adresse technique `visiteur-…@visiteur.invalid` |

Défauts relevés, à traiter en C1 :
- Les bascules Jour | Nuit et FR | EN de l'en-tête chevauchent, dans l'éditeur, la pastille de présence et le bouton « Partager ».
- Visiteur et lien en écriture : à trancher (proposition : lecture seule pour un visiteur), et masquer l'adresse technique.
- Invitations en attente invisibles sur `/tableau`.
- Dates et heures en anglais dans la discussion, les commentaires et l'historique.
- Aucun signal de coupure côté client pendant quelques secondes.

## Travail à plusieurs : C1 (12/12/2026)
- **Visiteur et liens de partage.** Un visiteur rejoint un projet par le lien en lecture, jamais par le lien en écriture : `GET /<jeton écriture>` affiche « Rejoindre ce document » (403, invitation à créer un compte), `POST /<jeton>/grant` est refusé (403). Règle `lienEcritureVisiteur` (jeton du fork `[0-9]+[a-z]{6,12}`). La page « Vous rejoignez » du lien en lecture reçoit l'habillage du module (route `/read/:jeton`) et n'affiche plus l'adresse technique.
- **Plafonds des comptes.** 10 coauteurs en écriture par projet (`TEXLIB_MAX_COAUTEURS`, via `defaultFeatures.collaborators` dans `image/texlib-settings.js` et à la conversion d'un visiteur) ; la lecture seule n'est pas comptée. Les comptes créés avant gardent l'illimité du fork. 20 invitations par compte et par heure (`TEXLIB_INVITATIONS_PAR_HEURE`), en plus du plafond du fork (10 par coauteur autorisé et par demi-heure, au plus 200).
- **Éditeur.** La barre réserve 236 px à droite pour les bascules : elles ne recouvrent plus la présence, l'historique ni « Partager ».
- **Tableau.** Bloc « Invitations » (notifications `notification_project_invite` du fork), lien vers la page d'acceptation du fork.
- **Historique.** `OVERLEAF_HISTORY_RESTORE=true` : « Restaurer le projet à cette version » vérifié en local ; procédure Mongo pour les projets existants dans `docs/MISE-EN-LIGNE.md`.
- **Non fait, par règle.** Dates et heures en anglais dans la discussion, les commentaires et l'historique : formats anglais écrits en dur dans le frontal du fork (`frontend/js/utils/dates.ts`, `message-list.tsx`, moment sans locale). Les corriger demande de modifier le cœur et de recompiler le frontal : à proposer au fork plutôt.
- **Tests.** `tests/collaboration/parcours.sh` (19 vérifications, local seulement) ; parcours visiteur 45/45 ; tests unitaires 36/36.

## Galerie de modèles : G0, G1, G2 (12/12/2026)
- **G0, galerie du fork, vérifiée en local** (`OVERLEAF_TEMPLATE_GALLERY=true`, `OVERLEAF_NON_ADMIN_CAN_PUBLISH_TEMPLATES=false`, `OVERLEAF_TEMPLATES_USER_ID`, `OVERLEAF_TEMPLATE_CATEGORIES`, lus dans `modules/template-gallery/index.mjs`). Le compte gestionnaire publie un projet compilé (200), un autre compte est refusé (403), la vignette est produite (PNG 700 × 906), un visiteur crée un document depuis un modèle de la galerie dans son quota (5 documents, le 6e refusé : 403). Réglages retirés ensuite : la galerie du fork reste **désactivée** en production.
- **Pourquoi pas la galerie du fork telle quelle.**
  - Interface d'Overleaf (boutons verts, textes mêlés d'anglais), hors de la charte TexLib.
  - **Sécurité :** la route `POST /template/new/:Project_id` ne vérifie que la connexion et le droit de publier, **pas l'accès au projet** : si la publication était ouverte à tous, un compte pourrait tenter de publier le projet d'un autre à partir de son identifiant. Publication réservée au compte gestionnaire tant que ce n'est pas corrigé (à signaler au fork).
  - Les vignettes sont produites par le filestore à partir d'un PDF fourni par l'utilisateur, hors du conteneur de compilation.
- **G1, collection TexLib.** Onze modèles en six catégories, FR et EN, licence CC0 1.0 : article (classique, moderne), rapport, thèse, présentation, poster A0 (tikzposter), CV (classique, moderne), lettre, feuille d'exercices (classe exam), livre (EB Garamond). Tous compilent dès la première passe (24/24) et dans l'éditeur, en visiteur.
- **G2, galerie sur `/modeles`.** Le catalogue `module/texlib/app/src/Catalogue.mjs` décrit chaque modèle et alimente la liste autorisée (`VisitorRules.MODELES`), le nom des projets, les cartes et leur traduction. Filtre par catégorie, recherche, aperçu réel de la première page. Les aperçus (JPEG) sont produits par `deploy/apercus-modeles.sh` dans le conteneur TeX Live sans réseau et versionnés : le serveur ne traite aucun PDF.
- **G3, contributions : en attente.** Il faut : modération avant publication, licence obligatoire, signalement, accès au projet vérifié, et un paragraphe des conditions d'utilisation **validé par le responsable** (réservé à l'humain). Piste : la galerie du fork en coulisse, ses modèles affichés dans notre page via `/api/templates`.
## Conversion de documents : étude (12/12/2026)
Plan complet : `docs/PLAN-CONVERSION.md`. Vérifié dans le code du fork et son wiki :
- `ENABLE_PANDOC_CONVERSIONS=true` ouvre l'import Word/Markdown (`POST /project/new/import-document`) et l'export Word/Markdown/HTML. Pandoc tourne dans un conteneur jetable du service de compilation (groupe `conversions` : sans réseau, `CapDrop=ALL`, 1 Go, 60 s par `CLSI_CONVERSION_TIMEOUT_SECONDS`).
- `PANDOC_IMAGE` par défaut (`quay.io/sharelatex/pandoc:3.9`) n'est pas téléchargeable (401). Le wiki donne un Dockerfile (`pandoc/core:3.14.0.0-ubuntu` + `zip`, point d'entrée vide) : construit et essayé en local.
- Nos limites `NanoCpus`/`PidsLimit` ne couvrent pas le groupe `conversions` : à ajouter avant activation (en gardant `AutoRemove`).
- Notre quota de projets visiteur s'applique déjà à la route d'import ; aucun plafond de conversions par heure.
- Pandoc 3.14 lit aussi PPTX, ODT et RTF : PPTX → Beamer essayé, compile.
- Non activé : rien n'est changé dans la configuration ni en production.

## Conversion de documents : réalisé (12/12/2026, soir)
- **Image `texlib/pandoc:0.1.0`** (`image/pandoc/`) : Dockerfile du wiki du fork (`pandoc/core:3.14.0.0-ubuntu` + `zip`), plus `unzip`, `pdftotext`, notre filtre et une enveloppe `/usr/local/sbin/pandoc`. Aucune retouche du cœur ; dépendances notées dans `PATCHES.md`.
- **Erreurs** : l'enveloppe sort avec le code 63, que le fork transmet tel quel (`ConversionError.USER_FACING_ERRORS`) ; le module en tire un message clair (format inconnu, PDF sans texte).
- **Route** `POST /project/new/importer` (module) : format reconnu au contenu ; quota de projets visiteur appliqué par la garde (route sous `/project/new/`) ; plafonds `TEXLIB_IMPORT_MO_*` et `TEXLIB_IMPORTS_PAR_HEURE_*` ; l'export Word/Markdown/HTML du fork compte dans le même plafond. Les routes `/project/new/import-document` et `import-docx` du fork sont fermées (403).
- **Modèle cible** : le préambule du modèle TexLib (`templates/<modèle>/main.tex`, version anglaise si le document est en anglais) remplace celui de Pandoc ; le reste vit dans `texlib-import.sty` ajouté au projet. Compilateur LuaLaTeX, comme le fork.
- **Sécurité vérifiée** : bombe de décompression (2 Mo → 2 Go) arrêtée sans effet sur le site, aucun conteneur restant ; exécutable renommé refusé ; fichier de 11 Mo refusé à un visiteur.
- **Local** : `variables.env` de la VM sauvegardé en `variables.env.avant-conversion` avant l'ajout des réglages.
- **Défaut corrigé** : `/visiteur/garder` répondait 500 quand le logiciel d'origine jugeait le mot de passe trop proche de l'adresse (`InvalidPasswordError`, codes `contains_email` et `too_similar`), après avoir déjà posé l'adresse sur le compte encore visiteur. Le mot de passe est désormais vérifié par `AuthenticationManager.validatePassword` avant toute écriture ; erreur 422 `password_email` et message en français et en anglais. Testé dans le parcours visiteur.
- **Clés bibliographiques** (`image/pandoc/cles.lua`) : nom du premier auteur sans accents + année (`neville2011`, `neville2011b` au besoin), appliqué aux deux passes de Pandoc, qui lisent le même document et donnent donc les mêmes clés. Essayé avec des champs Zotero (`ADDIN ZOTERO_ITEM CSL_CITATION`), Mendeley (`ADDIN CSL_CITATION`) et EndNote (`ADDIN EN.CITE`) fabriqués d'après leur format public ; un document réel de chaque logiciel reste à essayer.
- **Entrée depuis `/modeles`** : `POST /visiteur/nouveau` avec `modele=importer` (valeur réservée, jamais un nom de modèle) ouvre la session sans compte sans document, puis `/tableau#importer-document` ouvre la fenêtre. Le quota de documents s'applique à l'import lui-même. Même limite de création de sessions par IP que les autres modèles.
- **Fusion de `main`** dans la branche (galerie et nouveaux modèles) : aucun conflit ; l'import continue de s'appuyer sur `templates/article`, `rapport`, `these` et `presentation`.

## Points ouverts tranchés le 13/12/2026 (travail en autonomie demandé par le propriétaire)
- **Plafonds de conversion : confirmés** aux valeurs en production (`TEXLIB_IMPORT_MO_VISITEUR=10`, `TEXLIB_IMPORT_MO_COMPTE=25`, `TEXLIB_IMPORTS_PAR_HEURE_VISITEUR=5`, `TEXLIB_IMPORTS_PAR_HEURE_COMPTE=20`, `TEXLIB_VISITOR_CREATIONS_PER_HOUR_PER_IP=30`).
- **C2, traductions : close.** Déjà faites (2 407 clés, `image/traductions/fr.json`).
- **C2, import par URL : non ouvert.** Le type `url` du fork n'est actif qu'avec un mandataire (`Settings.apis.linkedUrlProxy.url`, `Features.mjs` ; `UrlHelper.wrapUrlWithProxy` lève « no linked url proxy configured » sinon) que le fork ne fournit pas. L'ouvrir voudrait dire écrire et exposer un service qui va chercher des adresses quelconques (risque de requêtes vers le réseau interne). Laissé fermé ; à reprendre seulement sur demande d'utilisateurs, avec un mandataire cloisonné et ses tests.
- **G3, contributions : décision du propriétaire (13/12) : restent fermées.** La galerie garde les 11 modèles TexLib.
- **PDF structuré (P2) : décision du propriétaire (13/12) : on garde le serveur actuel.** L'import de PDF reste limité au texte brut.
- **Faille de la galerie du fork** (`POST /template/new/:Project_id` sans contrôle d'accès au projet, vérifié sur 800e1e1) : envoi accepté par le propriétaire le 13/12, mais le dépôt du fork n'accepte pas les avis de sécurité privés (GitHub, 403) : signalé le 13/12 par l'issue https://github.com/yu-i-i/overleaf-cep/issues/288, ramenée le jour même à une demande de contact privé (sans détails). Détails à envoyer en privé dès que l'auteur répond.
- **Filet de l'éditeur : trace ajoutée.** Quand `editeur.js` doit ouvrir le fichier principal ou lancer la compilation, il appelle `POST /texlib/api/editeur/filet` ; le serveur écrit `texlib: filet de l'éditeur déclenché` (utilisateur, projet, action) dans `web.log`. Seules deux actions et un identifiant de projet bien formé sont acceptés (`traceFilet`, testé).

