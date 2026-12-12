# TexLib : travail à plusieurs, fonctions avancées et galerie de modèles

Proposition du 12 décembre 2026, à valider. **C0 et C1 faits et en ligne le 12/12** : résultats dans `docs/DECISIONS.md`. Sources : README et wiki du fork au tag `v6.3.4-ext-v5.2`, configuration de production lue le même jour.

## 1. Constat : l'essentiel existe déjà dans le fork

TexLib tourne sur Overleaf Extended CE (CE+). Ce fork contient déjà la plupart des fonctions réservées aux offres payantes d'Overleaf. Elles sont soit actives sans qu'on les ait mises en avant, soit désactivées par configuration.

| Fonction (payante chez Overleaf) | Dans le fork | État sur texlib.fr |
|---|---|---|
| Édition simultanée en temps réel | Oui (cœur) | Active pour les comptes ; non testée à plusieurs |
| Invitation par e-mail, lecture ou écriture | Oui (cœur) | Active pour les comptes, interdite aux visiteurs ; e-mail en français |
| Partage par lien | Oui (cœur) | Lien sans compte désactivé (`OVERLEAF_ALLOW_ANONYMOUS_READ_AND_WRITE_SHARING=false`) ; lien entre comptes à vérifier |
| Commentaires et suivi des modifications | Oui (module `track-changes`) | Présents, à vérifier en usage réel |
| Historique des versions | Oui (cœur) | Consultation active |
| Restauration depuis l'historique | Oui, `OVERLEAF_HISTORY_RESTORE=true` | Désactivée |
| Palette de symboles, reconnaissance manuscrite | Oui | À vérifier |
| Recherche de références dans `\cite{}` (Ctrl+Espace) | Oui | À vérifier |
| Éditeur BibTeX visuel | Oui | À vérifier |
| Import Word/Markdown, export Word/Markdown/HTML | Oui, `ENABLE_PANDOC_CONVERSIONS` + image Pandoc | Désactivé |
| Intégration Git (cloner, travailler hors ligne, pousser) | Oui, `GIT_BRIDGE_ENABLED=true` | Désactivée |
| Synchronisation GitHub, GitLab, Gitea/Forgejo | Oui, une application OAuth par service | Désactivée |
| Zotero (fichier .bib synchronisé, lecture seule) | Oui, application OAuth Zotero + type `zotero` | Désactivé |
| Import par URL | Oui, type `url` | Désactivé |
| Analyse statique du projet, exécution Python | Oui | Non étudié (Python : risque à évaluer, même cloisonné) |
| API des commentaires | Oui, jetons de l'intégration Git | Désactivée |

Ce que le fork n'a pas : Dropbox, Mendeley, assistant IA, édition hors ligne dans le navigateur.

## 2. Hors ligne : ce qui est réaliste

Overleaf ne propose pas, à notre connaissance, d'édition hors ligne dans le navigateur : la connexion perdue, l'éditeur attend de la retrouver. Le construire voudrait dire réécrire la synchronisation du cœur : c'est exclu par la règle « ne pas modifier le cœur ».

La voie réaliste est celle d'Overleaf payant : l'intégration Git.
- On clone le projet sur son poste, on travaille hors ligne avec n'importe quel éditeur, et on pousse au retour. Les coauteurs voient les changements dans TexLib.
- Même principe avec la synchronisation GitHub/GitLab, pour qui y a déjà ses projets.
- Coût : un service de plus (git-bridge, Java) et de la mémoire (voir § 4).

Vérifié en C0 : après 8 s hors ligne, les modifications sont gardées puis transmises au retour, sans avertissement visible pendant la coupure.

## 3. Ce que TexLib doit construire lui-même

Le fork fournit les fonctions ; notre module doit les rendre sûres pour un service public et ouvert à tous.

1. **Règles du visiteur.** Constat C0 : un visiteur ne peut pas partager, mais il **rejoint** un projet par un lien reçu, y compris en écriture, et la page montre son adresse technique. Proposition : lien en lecture seule pour un visiteur, adresse masquée. À trancher.
2. **Anti-abus des invitations.** Chaque invitation envoie un e-mail depuis texlib.fr : c'est un vecteur de spam. Il faut un plafond par compte et par heure, testé automatiquement.
3. **Quotas par compte.** Nombre de coauteurs par projet, taille, durée de compilation : à fixer, avec un test pour chacun.
4. **Tableau de bord.** `/tableau` a déjà l'onglet « Partagés avec moi » ; y ajouter les invitations en attente (aujourd'hui visibles seulement par e-mail ou sur la liste du fork).
5. **Interface en français** des nouvelles fenêtres (partage, Git, Zotero), via `image/traductions/fr.json`.
6. **Tests à plusieurs.** Un parcours automatique à deux navigateurs : invitation, acceptation, frappe simultanée, commentaire, suivi des modifications, restauration.
7. **Pages légales.** Les intégrations (GitHub, Zotero) stockent des jetons : à mentionner dans la politique de données.

## 4. Architecture

```
navigateur ── HTTPS ── nginx (proxy) ──┬── sharelatex (web, temps réel, document-updater, historique)
                                       │      ├── MongoDB (projets, comptes, jetons chiffrés)
                                       │      ├── Redis (sessions, temps réel)
                                       │      └── compilations cloisonnées (conteneurs TeX Live)
                                       │            └── conversions Pandoc (conteneur à part, même principe)
                                       └── git-bridge (clone/push Git, phase C3)
module texlib : accueil, visiteur, quotas, anti-abus, tableau, e-mails FR
OAuth sortant : GitHub, GitLab, Zotero (applications créées par le responsable)
```

Capacité du serveur actuel (VPS-1 : 2 cœurs, 3,7 Go, dont 1,8 Go disponibles ; disque 59 % utilisé). Il suffit pour C0 à C2. Pour git-bridge et plus de monde en simultané, passer à un VPS plus grand (4 cœurs, 8 Go) : décision et achat réservés au responsable.

## 5. Plan par phases

Chaque phase se termine par un point d'arrêt : résumé, puis décision.

| Phase | Contenu | Nature | Effort |
|---|---|---|---|
| **C0. État des lieux** | Instance locale : vérifier à deux comptes le temps réel, les invitations, le lien, les commentaires, le suivi, l'historique, la palette, la recherche de références, la coupure courte. Consigner dans `DECISIONS.md`. | Tests | Court |
| **C1. Travail à plusieurs** | Règle visiteur tranchée, plafond d'invitations, quotas de coauteurs, restauration de l'historique, filtre « Partagés avec moi », parcours à deux automatisé, mise en avant sur l'accueil. | Module + configuration | Moyen |
| **C2. Confort d'écriture** | Import/export Word et Markdown (Pandoc), import par URL (avec garde-fous : taille, adresses internes refusées), traductions. | Configuration + tests | Court |
| **C3. Intégrations et hors ligne** | Git (travail hors ligne), synchronisation GitHub/GitLab, Zotero. Applications OAuth créées par le responsable ; secrets hors dépôt. | Configuration + exploitation | Moyen |
| **C4. Capacité** | Serveur plus grand si l'usage le demande, statistiques de l'instance, réglage des quotas. | Exploitation | Selon l'usage |

Hors périmètre : édition hors ligne dans le navigateur, assistant IA, Dropbox, Mendeley, exécution Python (à rediscuter après analyse de sécurité).

## 6. Galerie de modèles libres

Idée du responsable (12/12/2026) : pour chaque type de document, proposer des modèles libres, chacun avec son graphisme, que chacun réemploie pour ses propres documents. Les utilisateurs peuvent aussi publier les leurs.

**Ce que le fork fournit** (wiki « Template Gallery ») : une galerie (`OVERLEAF_TEMPLATE_GALLERY=true`), des catégories (articles, livres, présentations, posters, CV, devoirs, bibliographies, calendriers, lettres, rapports, thèses, lettres d'information), la publication d'un projet comme modèle depuis l'éditeur (titre unique, description et auteur en Markdown), des vignettes et aperçus (`ENABLE_CONVERSIONS=true`), la publication par tous (`OVERLEAF_NON_ADMIN_CAN_PUBLISH_TEMPLATES`) et un compte gestionnaire (`OVERLEAF_TEMPLATES_USER_ID`).

**Ce qui manque pour un service public** :
- Pas de relecture avant publication : un modèle publié est visible tout de suite. Il faut une file de modération (publié = en attente, visible après accord), dans notre module.
- Pas de licence : chaque modèle doit déclarer une licence libre (CC0, CC BY 4.0 ou LPPL) et l'auteur certifier ses droits. Pas de reprise de modèles d'éditeurs sans licence compatible.
- Pas de signalement : bouton « Signaler » et retrait.
- Les vignettes sont produites sur le serveur : vérifier qu'elles passent par la compilation cloisonnée.
- Visiteurs : peuvent créer un document depuis n'importe quel modèle (dans leur quota), pas publier.

**Deux étages** :
1. **Collection TexLib**, conçue par nous : pour chaque type (article, rapport, thèse, présentation, CV, lettre, poster, cours ou devoir, livre), deux ou trois graphismes distincts (classique, moderne, sobre), en français et en anglais, sous CC0, avec aperçu. Même exigence que le site : typographie soignée, aucun effet gratuit.
2. **Contributions** des titulaires de compte, après modération, licence obligatoire, auteur crédité.

**Interface** : `/modeles` devient la galerie, par catégorie, avec aperçu de la première page, auteur, licence et « Utiliser ce modèle » ; les modèles actuels en sont la première rangée.

| Phase | Contenu | Effort |
|---|---|---|
| **G0. Vérifier** (fait le 12/12) | Activer la galerie en local, publier, utiliser, vignettes (cloisonnement), règles visiteur et quota de création depuis la galerie. | Court |
| **G1. Collection TexLib** (fait le 12/12 : 11 modèles) | Les modèles par type et par graphisme, FR et EN, testés à la compilation. | Moyen à long, selon le nombre |
| **G2. Galerie sur `/modeles`** (fait le 12/12) | Catégories, aperçus, recherche, « Utiliser ce modèle ». | Moyen |
| **G3. Contributions** | Modération, licence, signalement, mention dans les conditions d'utilisation (texte validé par le responsable). | Moyen |

## 7. Décisions attendues

- Visiteurs : partage interdit, et ouverture des liens reçus en lecture seulement ? (proposé)
- Plafonds : invitations par heure, coauteurs par projet (proposé : 20 invitations/heure, 10 coauteurs ; à ajuster).
- Ordre des phases : C0 puis C1 (proposé), ou les intégrations d'abord.
- Serveur : rester sur le VPS actuel jusqu'à C3 (proposé).
- Galerie : ordre proposé C1, puis G0 et G1 (la collection peut avancer en parallèle de C2), G2, puis G3 ; licence de la collection TexLib : CC0 (proposé) ; contributions ouvertes seulement avec modération.
