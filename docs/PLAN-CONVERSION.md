# TexLib : importer Word, puis PDF, PowerPoint et autres formats

Étude du 12 décembre 2026, à valider. Question du responsable : peut-on transformer, structurer et préparer en LaTeX des documents Word, puis PDF, PPTX, etc. ? **Réponse courte : oui pour Word, ODT, RTF, Markdown et PowerPoint, avec une bonne qualité et presque tout déjà dans le fork. Le PDF est un autre problème : faisable seulement en brouillon, et coûteux pour notre serveur.**

Sources : code du fork dans l'image locale `texlib/texlib:dev` (tag `v6.3.4-ext-v5.2`), wiki du fork (pages « Extended CE: Pandoc Conversion », « Environment Variables », « Sandboxed Compiles »), essais en local le 12/12 (§ 2).

## 0. État au 12/12/2026 au soir : réalisé en local, pas en production

Feu vert du responsable (« go sur tout ce qui peut l'être »). Fait et testé sur l'instance locale ; la mise en production reste à sa main (`docs/MISE-EN-LIGNE.md`, dernière section).

| Phase | État | Où |
|---|---|---|
| W0. Vérification | Fait (documents d'essai fabriqués ; un vrai Word d'auteur reste à essayer) | `tests/conversion/documents/`, `fabriquer.py` |
| W1. Activation sûre | Fait : groupe `conversions` limité, garde-fou et contrôle de démarrage, plafonds de taille et par heure (import et export), routes d'import du fork fermées | `deploy/`, `ImportRules.mjs`, `ImportRouter.mjs` |
| W2. Bouton « Importer » | Fait : fenêtre sur `/tableau` (jour, nuit, français, anglais, mobile) ; bouton « Importer un document » sur `/modeles`, qui ouvre une session sans compte sans créer de document vide | `tableau.html`, `modeles.html`, `texlib-app.js` |
| W3. Structuration TexLib | Fait : faux titres, numéros tapés, listes tapées, étiquettes lisibles, renvois figure/tableau, résumé, langue détectée, modèle Article/Rapport/Thèse/Tel quel, paquet `texlib-import.sty`, rapport `CONVERSION.md` | `image/pandoc/texlib.lua`, `ImportRules.mjs` |
| W4. Autres formats | Fait : ODT, RTF, Markdown, PowerPoint → Beamer, format reconnu au contenu | `image/pandoc/pandoc-texlib.sh` |
| W5. Bibliographie | Fait et essayé pour Zotero, Mendeley et EndNote. Clés lisibles `nomannée` (`neville2011`, puis `neville2011b`) | `image/pandoc/cles.lua` |
| P0. Étude PDF | Fait pour `pdftotext` et Docling (§ 6) ; GROBID non mesuré | |
| P1. PDF en texte | Fait : texte, paragraphes recollés, titres numérotés retrouvés, PDF scanné refusé avec un message clair | `image/pandoc/texte.lua` |
| P2. PDF structuré | Non fait : attend un serveur plus grand (mesures § 6) | |

Tests (12/12 au soir, branche à jour de `main`) : image 43/43, et 47/47 avec la compilation LuaLaTeX (`tests/conversion/test-image.sh`, dont bombe de décompression et exécutable renommé) ; parcours sur l'instance 39/39 (`tests/conversion/parcours.sh`) ; unitaires 61/61 ; garde-fou 23/23 ; modèles 24/24 ; parcours visiteur 47/47 ; isolation (lecture, write18, boucle) inchangée.

Reste hors de portée sans le responsable : un vrai Word d'auteur à essayer, la mesure de GROBID, le PDF structuré (P2, serveur plus grand) et la mise en production.

## 1. Constat : le fork sait déjà importer un Word

| Élément | Ce que fait le fork | Où (vérifié) |
|---|---|---|
| Interrupteur | `ENABLE_PANDOC_CONVERSIONS=true` active l'import Word et Markdown, et l'export Word, Markdown et HTML | `web/config/settings.defaults.js` (fonctions `import-docx`, `import-markdown`, `export-docx`, `export-html`, `export-markdown`) ; wiki |
| Route | `POST /project/new/import-document?type=docx` (ou `markdown`), champs `name` et le fichier ; réservée aux sessions connectées, donc ouverte aux visiteurs TexLib (ils ont une session) | `web/app/src/Features/Uploads/UploadsRouter.mjs`, `ProjectUploadController.mjs` |
| Où tourne Pandoc | Dans le service de compilation, **par le même lanceur de conteneurs que la compilation cloisonnée** (groupe `conversions`) : conteneur jetable, `NetworkDisabled`, `CapDrop=ALL`, `no-new-privileges`, profil seccomp, 1 Go de mémoire, utilisateur `www-data`, supprimé après usage | `clsi/app/js/ConversionManager.js`, `DockerRunner.mjs`, `clsi/config/settings.defaults.cjs` |
| Commande | `pandoc input.docx --output main.tex --to latex --standalone --extract-media=. --from docx+citations --citeproc`, puis `zip` ; le projet est créé depuis l'archive, compilateur LuaLaTeX | `ConversionManager.js`, `ProjectUploadController.mjs` |
| Image Pandoc | `PANDOC_IMAGE`, défaut `quay.io/sharelatex/pandoc:3.9` : **image privée** (refus 401 au téléchargement). Le wiki fournit un Dockerfile (`pandoc/core:3.14.0.0-ubuntu` + `zip`, point d'entrée vide) ou l'image `overleafcep/pandoc-ol:3.14.0.0` | essai `docker pull` ; wiki |
| Limites | Délai 60 s (`CLSI_CONVERSION_TIMEOUT_SECONDS`), fichier envoyé et archive produite ≤ `MAX_UPLOAD_SIZE` (50 Mo par défaut), 20 envois par minute (limiteur `project-upload`) | `clsi/config/settings.defaults.cjs`, `web/config/settings.defaults.js`, `UploadsRouter.mjs`. La variable du délai est dans le code, pas dans le wiki |
| Formats acceptés | `docx` et `markdown` seulement (liste fermée côté web et côté compilation) | `ConversionController.js` (schéma `z.enum(['docx','markdown'])`) |
| Interface du fork | Fenêtre « Importer un document » dans sa liste de projets | `frontend/.../import-document-modal.tsx` |

Deux écarts avec notre configuration de production :
- **Limites processeur et processus.** Nos limites `NanoCpus` et `PidsLimit` sont posées pour le groupe `standard` seulement (`COMPILE_GROUP_DOCKER_CONFIGS`). Le groupe `conversions` n'a que `AutoRemove`. Il faut l'ajouter, en gardant `"HostConfig.AutoRemove": true` : la fusion du fork remplace le groupe entier (`Object.assign`, vu dans `settings.defaults.cjs`).
- **Quota visiteur.** La route d'import commence par `/project/new/` : notre quota de 5 projets par visiteur s'y applique déjà (`routeCreeProjet`). Il n'existe en revanche aucun plafond de conversions par heure.

## 2. Essais du 12/12/2026 (en local, hors instance)

Image construite avec le Dockerfile du wiki (`pandoc-ol:3.14.0.0`, 107 Mo). Commande exacte du fork, dans un conteneur sans réseau, sans privilèges, 1 Go. Puis compilation LuaLaTeX dans l'image TeX Live du site.

**Document Word d'essai** : titre, auteur, sections et sous-sections, listes à puces imbriquées, liste numérotée, note de bas de page, équations Word (OMML : fraction, intégrale, matrice, somme, racine), tableau avec légende, image avec légende, gras, italique, citation en retrait ; plus les défauts d'un vrai Word : faux titre en gras 14 pt, lignes vides, texte en couleur, numérotation tapée à la main « 1) », tabulations, saut de page, bibliographie en texte simple.

| Élément | Résultat |
|---|---|
| Durée | 2 s pour la conversion ; compilation LuaLaTeX sans erreur du premier coup |
| Titres, listes, notes, gras, italique, citation | Parfaits |
| Équations Word (OMML) | Parfaites : `\frac`, `\int`, `pmatrix`, `\sum`, `\sqrt`, en ligne et centrées |
| Tableau | Correct (`longtable`, `booktabs`, alignements gardés), mais code lourd (une `minipage` par cellule d'en-tête) |
| Image | Extraite dans `media/`, figure avec légende ; taille figée en pouces |
| Faux titre en gras | Resté en `\textbf{2.3 …}` : pas de section |
| « 1) » tapé à la main | Resté en texte |
| Couleur, saut de page | Perdus |
| Bibliographie en texte | Restée en texte : pas de `.bib`, pas de `\cite` |
| Étiquettes | Illisibles (`\label{muxe9thode}`) ; aucun renvoi `\ref` vers les tableaux et figures |
| Langue | Pas de `babel` français ; sections non numérotées (`secnumdepth` négatif) |

**Prototype de structuration** (filtre Lua de 50 lignes, jetable) : faux titres en gras → `\section`/`\subsection` (niveau tiré du numéro « 2.3 »), numéros tapés retirés, « 1) … » consécutifs → liste numérotée, étiquettes illisibles supprimées, `-M lang=fr` → `babel` français, `--number-sections`. **Tout a fonctionné**, sans perte.

**PowerPoint.** Pandoc 3.14 **lit désormais le PPTX** (ainsi qu'ODT, RTF, EPUB, Typst ; liste `pandoc --list-input-formats` de l'image). Une présentation de quatre diapositives (titre, puces imbriquées, équation, tableau, image, notes de l'orateur) donne un Beamer propre : une `frame` par diapositive, `\note{}` pour les notes, image extraite ; compile sans erreur.

**Sans toucher au cœur.** Une image Pandoc à nous (`PANDOC_IMAGE`), qui place devant le vrai `pandoc` un petit script dans `/usr/local/sbin` (premier dossier du `PATH` imposé par le fork), suffit pour : ajouter notre filtre, le français et la numérotation ; reconnaître au contenu un ODT, un RTF ou un PPTX envoyé par la route « docx », et produire du Beamer pour un PPTX. Essayé avec l'utilisateur `www-data` et sans réseau : Word et PPTX convertis correctement.

Non essayé : un vrai Word d'auteur (styles maison, zones de texte, SmartArt, suivi des modifications, champs Zotero/EndNote), le parcours complet dans l'instance (interrupteur activé, bouton, création du projet), un fichier hostile (bombe de décompression). C'est la phase W0.

## 3. Ce qui est faisable, et à quelle qualité

| Source | Voie | Qualité attendue | Effort |
|---|---|---|---|
| **Word (.docx)** | Pandoc du fork + structuration TexLib | Très bonne pour le texte, les titres, listes, notes, équations, tableaux, images. À reprendre à la main : mise en page fine, zones de texte, couleurs | Court à moyen |
| **Markdown** | Déjà dans le fork | Très bonne | Nul (activation) |
| **ODT, RTF** | Même chaîne (Pandoc les lit) | Bonne ; équations ODT à vérifier | Court |
| **Ancien Word (.doc)** | LibreOffice sans écran → .docx, puis la chaîne Word ; image lourde (plusieurs centaines de Mo) | Moyenne | Moyen, à reporter |
| **PowerPoint (.pptx)** | Pandoc 3.14 → Beamer (la piste python-pptx n'est plus nécessaire) | Bonne pour titres, puces, images, tableaux, notes. Perdus : positions libres, animations, SmartArt, thème graphique | Court |
| **HTML** | Pandoc le lit | Bonne pour une page simple ; risque de ressources distantes (le conteneur est sans réseau : elles sont ignorées) | Court, à reporter |
| **PDF** | Hors Pandoc, voir § 6 | Brouillon seulement | Long et coûteux |

### Structuration TexLib (notre valeur ajoutée)

Pandoc donne un `.tex` juste mais brut. Notre étape le rend comparable à un document écrit dans TexLib :
1. **Titres.** Faux titres (paragraphe court entièrement en gras, ou style maison « Titre perso ») → sections ; numéros tapés retirés ; niveau déduit du numéro ou de la taille.
2. **Listes et numérotations tapées** → vraies listes.
3. **Nettoyage.** Lignes vides, espaces multiples, tabulations, `{[}1{]}` → `[1]`, étiquettes lisibles (`sec:methode`, `fig:1`, `tab:1`).
4. **Renvois.** « figure 1 », « tableau 2 », « équation (3) » → `\ref`, quand la correspondance est sûre.
5. **Modèle cible.** Choix à l'import : « Article », « Rapport », « Thèse » ou « Tel quel ». Le préambule de Pandoc est remplacé par celui du modèle TexLib choisi (`templates/article`, etc.), plus les quelques commandes dont le corps converti a besoin (`longtable`, `\pandocbounded`, `\tightlist`). Le résumé, s'il est repéré (« Résumé », « Abstract »), va dans `abstract`.
6. **Bibliographie.** Si le Word contient des citations Zotero, Mendeley ou EndNote (champs actifs), Pandoc les lit (`docx+citations`) : on produit un `references.bib` et de vrais `\cite`. Si la bibliographie est du texte tapé, on la laisse en liste, signalée ; une reconnaissance des références (par exemple GROBID, § 6) reste une piste ultérieure.
7. **Rapport de conversion.** Un fichier `CONVERSION.md` dans le projet, et un résumé à l'écran : ce qui a été converti (sections, équations, tableaux, images), ce qui est à vérifier (faux titres promus, couleurs perdues, bibliographie en texte).

Où vit ce code : les règles au niveau du document (1 à 4, 6) dans le filtre Lua de notre image Pandoc ; le choix du modèle et le rapport (5, 7) dans notre module, qui reprend les fonctions du fork (`DocumentConversionManager`, `ProjectUploadManager`) sans les modifier. Chaque règle a son test (Word d'entrée → `.tex` attendu).

## 4. Sécurité : la conversion est traitée comme une compilation

Règle absolue du projet : rien de ce qu'envoie un inconnu ne s'exécute hors d'un conteneur jetable sans réseau. Le fork la respecte déjà pour Pandoc. Il reste à :

| Risque | Garde-fou | Test automatique |
|---|---|---|
| Conversion hors cloisonnement | Le garde-fou de démarrage refuse `ENABLE_PANDOC_CONVERSIONS=true` sans `SANDBOXED_COMPILES=true` et sans `PANDOC_IMAGE` explicite | `tests/deploy/` : cas ajoutés |
| Processeur et processus | Groupe `conversions` dans `COMPILE_GROUP_DOCKER_CONFIGS` : `NanoCpus` 1 cœur, `PidsLimit` 64, `AutoRemove` ; le garde-fou le vérifie | idem |
| Bombe de décompression, fichier géant | Taille d'envoi plafonnée (proposé : 10 Mo pour un visiteur, 25 Mo pour un compte), délai 60 s, mémoire 1 Go, archive produite ≤ `MAX_UPLOAD_SIZE` | `tests/securite/` : .docx de 10 Ko qui se décompresse en plusieurs Go ; refus attendu sans effet sur le serveur |
| Lecture de fichiers du serveur (images liées, `\input` en export) | Conteneur sans autre montage que `/compile` ; réseau coupé | Word qui lie une image `file:///etc/passwd` ou une adresse web ; export d'un projet qui `\input{/etc/passwd}` |
| Saturation par répétition | Plafond de conversions : visiteur 5 par heure, compte 20 par heure (proposé), en plus du limiteur du fork | `tests/visiteur/` : 6e conversion refusée |
| Image Pandoc non maîtrisée | Image construite par nous depuis `pandoc/core` (version figée dans `deploy/versions.env`), pas une image tierce prête à l'emploi | construction reproductible |
| Fichier faussement nommé | Type reconnu au contenu, pas à l'extension ; refus clair sinon | un .exe renommé .docx |

## 5. Interface

- **`/tableau`** : à côté de « Nouveau document », un bouton secondaire « Importer un document » (Word, ODT, RTF, Markdown, PowerPoint). Une fenêtre : glisser le fichier, choisir le modèle cible (Article, Rapport, Thèse, Présentation pour un PPTX, Tel quel), la langue (français ou anglais) ; puis « Convertir ». Pendant la conversion, une barre d'état ; à la fin, le rapport (§ 3, point 7) et « Ouvrir dans l'éditeur ».
- **`/modeles`** : une ligne « Vous avez déjà un document Word ? Importez-le » renvoyant à la même fenêtre. Fait le 12/12 (bouton « Importer un document » à côté de « Document vide »).
- **Accueil** : une mention dans la liste des usages, seulement quand la fonction sera en ligne et testée.
- **Éditeur** : l'export Word, Markdown et HTML du fork apparaît dans le menu dès l'activation ; à traduire (`image/traductions/fr.json`) et à vérifier.
- Selon `docs/DESIGN.md` : direction B, aucune icône décorative, textes en français avec leur équivalent anglais dans `texlib-langue.js`.

## 6. Seconde partie : le PDF

Un PDF n'est pas un document structuré : c'est un dessin de caractères posés sur la page. Les titres, paragraphes, colonnes, tableaux et équations n'y existent pas ; il faut les deviner. D'où trois niveaux :

| Niveau | Outil libre (licence à revérifier avant usage) | Ce qu'on obtient | Coût sur notre VPS (2 vCPU, 3,7 Go) |
|---|---|---|---|
| Texte brut | `pdftotext` (Poppler, GPL ; le fork utilise déjà `pdftocairo`, de la même suite, pour ses vignettes) | Le texte, dans l'ordre de lecture approximatif ; deux colonnes souvent mélangées ; équations illisibles | Négligeable : moins d'une seconde par page |
| Texte structuré | **Docling** (IBM, MIT, fonctionne sans carte graphique) ; Marker (code GPL, poids sous licence restrictive pour un usage commercial) | Titres, paragraphes, listes, tableaux, images, en Markdown, puis Pandoc → LaTeX. Équations : partielles | Élevé : modèles de plusieurs centaines de Mo en mémoire, plusieurs secondes par page sur processeur (à mesurer). Un article de 20 pages occuperait le serveur une à plusieurs minutes |
| Articles scientifiques et équations | Nougat (code MIT, **poids non commerciaux**, plus maintenu) ; GROBID (Apache 2.0, Java) pour les métadonnées et la **bibliographie → BibTeX** ; LaTeX-OCR (MIT) pour une équation en image | Article complet avec équations (Nougat), ou seulement références et métadonnées (GROBID) | Très élevé sans carte graphique (Nougat) ; GROBID demande plusieurs Go de mémoire |
| PDF scanné | Tesseract (Apache 2.0) | Texte reconnu, qualité variable | Élevé, plusieurs secondes par page |

**Mesures du 12/12/2026** (poste local, conteneur limité à 2 processeurs et 3 Go, comme le VPS) :

| Outil | Installation | Temps | Mémoire | Qualité sur nos essais |
|---|---|---|---|---|
| `pdftotext` (dans `texlib/pandoc`) | quelques Mo | moins d'une seconde | négligeable | Texte juste, titres numérotés retrouvés par notre lecteur ; ni équation, ni tableau, ni image |
| Docling 2.158 | 1,8 Go de bibliothèques + 506 Mo de modèles | 41 à 49 s pour un PDF de 1 à 3 pages (chargement des modèles compris) | 1,2 à 1,5 Go | Titres, listes, tableau et image retrouvés ; équations non décodées (« formula-not-decoded ») sans le module de formules, plus lourd encore |

Conclusions :
- Sur le serveur actuel, seul le **texte brut** est raisonnable, présenté comme « point de départ » : utile pour récupérer le texte d'un vieux PDF, pas pour retrouver un document.
- Le **texte structuré** (Docling) est la bonne cible, mais demande soit un serveur plus grand (4 cœurs, 8 Go, voir `PLAN-COLLABORATION.md` § 4), soit une file d'attente avec un seul travail à la fois, réservée aux comptes, et un plafond bas (par exemple 30 pages, 3 par jour).
- **GROBID** est intéressant à part, pour un service « PDF d'articles → `references.bib` », qui servirait aussi l'import Word (bibliographie tapée).
- Tout tourne dans un conteneur jetable sans réseau, comme Pandoc ; les modèles sont inclus dans l'image, jamais téléchargés à l'exécution.
- Aucun service d'IA en ligne : les documents ne sortent pas du serveur.

## 7. Plan par phases

Chaque phase se termine par un point d'arrêt : résumé, puis décision.

| Phase | Contenu | Nature | Effort |
|---|---|---|---|
| **W0. Vérification** | Image Pandoc construite depuis le Dockerfile du wiki, version figée. Activer en local `ENABLE_PANDOC_CONVERSIONS` et `PANDOC_IMAGE` ; import et export par l'interface du fork ; trois vrais Word d'auteurs (rapport, article avec Zotero, mémoire avec suivi des modifications), un ODT, un PPTX ; fichier hostile ; mesure du temps et de la mémoire. Consigner dans `DECISIONS.md`. | Tests | 1 jour |
| **W1. Activation sûre** | Groupe `conversions` limité (processeur, processus) ; garde-fou de démarrage étendu ; plafond de taille et de conversions par heure pour visiteurs et comptes ; tests de sécurité. L'import Word du fork devient utilisable (par sa route), sans habillage. | Configuration + module + tests | 1 à 2 jours |
| **W2. Bouton « Importer »** | Fenêtre sur `/tableau`, lien sur `/modeles`, messages d'erreur en français, traduction de l'export Word/HTML/Markdown de l'éditeur ; parcours visiteur automatisé. | Interface + tests | 2 à 3 jours |
| **W3. Structuration TexLib** | Notre image Pandoc (filtre + enveloppe) : titres, listes, nettoyage, étiquettes, renvois, français ; choix du modèle cible ; rapport de conversion ; jeu de Word d'essai avec `.tex` attendus. | Image + module + tests | 1 semaine |
| **W4. Autres formats simples** | ODT, RTF, PPTX → Beamer (modèle « Présentation » TexLib), Markdown déjà là ; reconnaissance au contenu. | Image + tests | 2 à 3 jours |
| **W5. Bibliographie** | Citations Zotero/Mendeley/EndNote → `references.bib` et `\cite` ; bibliographie tapée signalée. | Image + tests | 2 à 3 jours |
| **P0. Étude PDF** | Mesurer `pdftotext`, Docling et GROBID sur 10 PDF réels (article deux colonnes, rapport, scan) : qualité, temps, mémoire, licences vérifiées. | Tests | 2 jours |
| **P1. PDF en texte** | « Récupérer le texte d'un PDF » : `pdftotext` cloisonné, paragraphes recollés, prévenir que la mise en page est perdue. | Image + module | 2 jours |
| **P2. PDF structuré** | Docling (et GROBID pour les références) dans un conteneur jetable, file d'attente, réservé aux comptes, plafonds bas. Seulement si P0 est concluant et le serveur suffisant. | Image + exploitation | 1 à 2 semaines |

Hors périmètre : conversion fidèle à la mise en page (positions exactes, polices, couleurs), animations PowerPoint, PDF scannés de mauvaise qualité, tout service d'IA extérieur.

## 8. Décisions attendues du responsable

Décisions restantes après la réalisation du 12/12 :
- **Mise en production** de l'import (procédure prête, `docs/MISE-EN-LIGNE.md`) : action du responsable.
- **Plafonds : confirmés le 13/12/2026.** Valeurs lues dans `variables.env` en production : visiteur 10 Mo et 5 conversions par heure, compte 25 Mo et 20 par heure (import et export confondus), 30 nouvelles sessions sans compte par heure et par adresse.
- **PDF structuré (P2) : écarté le 13/12 (décision du propriétaire : serveur actuel gardé).** Docling demande environ 1,5 Go de mémoire et 45 s par document ; le VPS actuel (2 cœurs, 3,7 Go, 2 Go disponibles le 13/12) ne suffit pas. Achat d'un serveur plus grand : décision du propriétaire.

Décisions initiales (étude du matin) :

- **Feu vert pour W0 et W1** (proposé), puis W2 et W3 : l'import Word est la demande la plus utile et la moins chère.
- **Visiteurs** : autorisés à importer (proposé, dans leur quota de projets), avec 10 Mo et 5 conversions par heure ; comptes : 25 Mo et 20 par heure. À ajuster.
- **Notre propre image Pandoc** (construite depuis `pandoc/core` + filtre TexLib) plutôt que l'image prête à l'emploi `overleafcep/pandoc-ol` (proposé).
- **Enveloppe dans l'image** pour ODT, RTF et PPTX (aucune retouche du cœur, proposé), ou petite retouche du service de compilation pour ajouter ces types proprement (consignée dans `PATCHES.md`), ou proposition au fork.
- **Export Word, Markdown, HTML** : à ouvrir en même temps que l'import (proposé, il vient avec le même interrupteur).
- **PDF** : se limiter au texte brut (P1) sur le serveur actuel (proposé) ; le PDF structuré (P2) attend la décision sur un serveur plus grand, qui reste un achat du responsable.
