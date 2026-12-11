# TexLib — dossier de réalisation pour Claude Code

9 décembre 2026 · Mouhamadou Amar

## Résumé

On construit un éditeur LaTeX en ligne, libre et gratuit, utilisable sans compte, à partir d'un fork libre d'Overleaf plutôt que de zéro. Le seul développement spécifique est le mode invité ; le reste est de l'installation, de la configuration et de l'habillage.

Le nom retenu est « TexLib ».

| Sujet | Décision |
| --- | --- |
| Base logicielle | Overleaf Extended Community Edition, fork [yu-i-i/overleaf-cep](https://github.com/yu-i-i/overleaf-cep), licence AGPL v3 |
| Nom et marque | Nom propre à l'outil, sans la marque Overleaf dans l'interface |
| Accès | Libre : usage sans compte, compte facultatif pour garder ses fichiers |
| Travail à plusieurs | Édition en temps réel, commentaires et suivi des modifications, fournis par le fork |
| Présentations | Beamer, avec un modèle dédié |
| Interface | Éditeur du fork conservé ; accueil, inscription et tableau de bord refaits, simples et soignés |
| Hébergement | Serveur personnel au départ ; tout en conteneurs pour un transfert possible vers le serveur de l'école |
| Intégration | Un outil de plus dans la boîte à outils gratuite, relié par lien et habillage commun |
| Code | Public, sous licence AGPL v3 |

## PRD

L'outil dispense les collègues, puis tout chercheur ou étudiant, d'un abonnement payant pour écrire en LaTeX en ligne.

### Utilisateurs

- **Visiteur sans compte** : veut écrire et compiler tout de suite.
- **Titulaire d'un compte** : veut retrouver ses projets et leur historique.
- **Coauteurs** : écrivent à plusieurs dans le même document.
- **Administrateur** : installe, surveille, sauvegarde, traite les signalements.

### Parcours

1. **Sans compte.** Accueil, « Nouveau document », choix d'un modèle, éditeur, compilation, téléchargement du PDF ou du projet.
2. **Conversion.** « Garder mes fichiers », adresse e-mail et mot de passe : les projets du visiteur sont rattachés au compte, historique compris.
3. **Avec un compte.** Inscription en une étape, tableau de bord, projets.
4. **À plusieurs.** Partage par lien, édition simultanée, commentaires, suivi des modifications.

### Exigences fonctionnelles

| Réf. | Exigence | Origine | Priorité |
| --- | --- | --- | --- |
| F1 | Édition LaTeX, compilation, aperçu PDF, téléchargement | Fork | P0 |
| F2 | Mode invité : créer, éditer et compiler sans compte | À développer | P0 |
| F3 | Conversion d'un visiteur en compte, sans perte | À développer | P0 |
| F4 | Inscription libre en une étape | Fork, configuration | P0 |
| F5 | Page d'accueil | À développer | P0 |
| F6 | Tableau de bord simplifié | Habillage | P0 |
| F7 | Modèles : article, rapport, thèse, présentation Beamer | Galerie du fork, contenu à écrire | P0 |
| F8 | Historique des versions | Fork | P0 |
| F9 | Interface en français | Configuration, à vérifier | P0 |
| F10 | Pages légales : conditions d'utilisation, données personnelles, mentions | À rédiger | P0 avant ouverture publique |
| F11 | Partage par lien et édition à plusieurs | Fork, configuration | P1 |
| F12 | Commentaires et suivi des modifications | Fork | P1 |
| F13 | Connexion par l'annuaire de l'école (SAML, LDAP ou OpenID Connect) | Fork | P2, à l'adoption par l'école |

### Exigences non fonctionnelles

- **Simplicité.** Un visiteur obtient son premier PDF sans remplir aucun formulaire.
- **Sécurité.** Les garde-fous de la section Sécurité sont des conditions d'ouverture, pas des améliorations.
- **Portabilité.** Tout en conteneurs ; un serveur vierge se déploie depuis le dépôt en suivant le README.
- **Maintenabilité.** Nos modifications vivent dans un module séparé, pour suivre les mises à jour du fork.
- **Accessibilité.** Contraste AA et navigation au clavier sur les pages que nous écrivons.

### Hors périmètre de la première version

Synchronisation Git et GitHub, Zotero, refonte de l'éditeur, application mobile, assistant IA.

### Critères de réussite

- Un visiteur sans compte obtient un PDF depuis un modèle sans rien saisir.
- Un projet invité converti en compte conserve ses fichiers et son historique.
- Une compilation hostile ne lit ni les projets d'autrui ni les secrets du serveur.
- Un serveur vierge est déployé depuis le dépôt, sans étape cachée.
- Le pilote se déroule sans incident bloquant : \[NOMBRE DE COLLÈGUES\], \[DURÉE\].

## Architecture technique

La plateforme est le fork d'Overleaf, déployé avec l'outil officiel Overleaf Toolkit derrière un proxy HTTPS, auquel s'ajoute un module maison pour l'accueil et le mode invité.

```
Navigateur (avec ou sans compte)
        | HTTPS
        v
+-- Serveur, tout en conteneurs Docker ------------------------------+
|  Proxy inverse (HTTPS, limitation de débit)                        |
|        |                                                           |
|        v                                                           |
|  Application (fork d'Overleaf + module maison)                     |
|     |-- MongoDB (comptes, projets)                                 |
|     |-- Redis (sessions, temps réel)                               |
|     `-- socket Docker --> conteneurs TeX Live                      |
|                           (un par compilation, isolé puis détruit) |
+--------------------------------------------------------------------+
        | export automatique
        v
Sauvegardes hors serveur (base et projets, chiffrées)
```

Le navigateur ne parle qu'au proxy ; l'application lance un conteneur TeX Live par compilation, puis le détruit.

### Composants

| Composant | Rôle | Remarque |
| --- | --- | --- |
| Proxy inverse | HTTPS, limitation de débit, en-têtes de sécurité | Reprendre celui déjà en place sur le serveur s'il y en a un |
| Conteneur applicatif | Éditeur, temps réel, historique, pilotage des compilations | Image `sharelatex/sharelatex:ext-ce`, services Node.js |
| MongoDB | Comptes, projets, documents | En replica set, géré par le Toolkit |
| Redis | Sessions, temps réel | Géré par le Toolkit |
| Conteneurs TeX Live éphémères | Une compilation, un conteneur isolé | Lancés par le conteneur applicatif via le socket Docker |
| Module maison | Accueil, mode invité, conversion, purge, habillage | Seul code que nous écrivons |
| Sauvegardes | Export de la base et du volume des projets | Vers un stockage hors du serveur |

### Stratégie de fork

- Le dépôt du projet est un fork Git de `yu-i-i/overleaf-cep`, avec une branche à nous.
- Nos ajouts vont dans un module sous `services/web/modules/`, pas dans le cœur d'Overleaf.
- Toute retouche inévitable du cœur est minimale et consignée dans `docs/PATCHES.md`, pour la reporter à chaque mise à jour.
- L'image est construite depuis le dépôt (`make build-base`, puis `make build-community` dans `server-ce/`).

### Configuration

Ces noms viennent de la documentation d'Overleaf et du wiki du fork. Chacun est à revérifier dans le wiki avant usage.

| Réglage | Où | Effet |
| --- | --- | --- |
| Image du service `sharelatex` | `config/docker-compose.override.yml` | Pointe le Toolkit vers l'image du fork, puis vers la nôtre |
| `OVERLEAF_APP_NAME`, `OVERLEAF_NAV_TITLE` | `config/variables.env` | Nom de l'outil dans l'interface |
| `OVERLEAF_SITE_URL`, `OVERLEAF_ADMIN_EMAIL` | `config/variables.env` | Adresse publique et contact |
| `OVERLEAF_ENABLE_REGISTRATION_PAGE=true` | `config/variables.env` | Inscription libre |
| `OVERLEAF_ALLOW_PUBLIC_ACCESS=true` | `config/variables.env` | Les visiteurs non connectés voient le site |
| `OVERLEAF_ALLOW_ANONYMOUS_READ_AND_WRITE_SHARING=true` | `config/variables.env` | Un lien de partage s'ouvre sans compte |
| Compilation cloisonnée : `SANDBOXED_COMPILES_HOST_DIR`, `ALL_TEX_LIVE_DOCKER_IMAGES`, `TEX_LIVE_DOCKER_IMAGE` | `config/overleaf.rc` et `config/variables.env` | Une compilation par conteneur, choix de l'image TeX Live |
| `OVERLEAF_TEMPLATES_USER_ID` | `config/variables.env` | Compte qui gère la galerie de modèles |

### Arborescence du dépôt

```
CLAUDE.md            consignes pour Claude Code
README.md            installation et exploitation
docs/                PRD.md, ARCHITECTURE.md, DESIGN.md, PATCHES.md, DECISIONS.md
deploy/              configuration du Toolkit, variables.env.example, proxy
services/web/modules/texlib/   accueil, mode invité, conversion, purge
templates/           article, rapport, thèse, présentation
ops/                 sauvegarde, restauration, supervision
maquettes/           les écrans de la direction B en HTML statique
```

### Version du fork

Le fork suit la version officielle : son dernier tag, `v6.3.4-ext-v5.2` (commit du 30 novembre 2026), est fondé sur Overleaf 6.3.4. Le wiki du fork cite encore `v6.3.0-ext-v5.1` ; c'est le dépôt Git qui fait foi. L'image se construit depuis ce tag.

## Mode invité

Le fork ne permet pas de créer un projet sans compte : c'est le seul développement spécifique. Au premier « Nouveau document », le serveur crée un compte technique sans adresse e-mail, ouvre une session et crée le projet depuis le modèle choisi. Tout le reste d'Overleaf (droits, historique, compilation) fonctionne alors sans modification.

Le fork a déjà une fonction nommée « Guest Users », qui désigne autre chose : des comptes qui ne peuvent pas créer de projet. Dans le code, notre fonction s'appelle donc `visitor`, jamais `guest`.

### Règles

- **Identification.** Un cookie de session. Cookie perdu, accès perdu : l'interface le dit clairement.
- **Conservation.** 30 jours après la dernière activité, valeur proposée. Un bandeau affiche les jours restants.
- **Conversion.** « Garder mes fichiers » demande une adresse e-mail et un mot de passe. Le compte technique devient un compte normal, avec le même identifiant : projets et historique sont conservés.
- **Purge.** Une tâche quotidienne supprime les comptes visiteurs expirés et leurs projets.
- **Quotas.** Nombre de projets, taille par projet, compilations par heure, durée d'une compilation : \[VALEURS À FIXER EN PHASE 3\].
- **Partage.** Désactivé pour les visiteurs, proposition à confirmer : partager demande un compte, ce qui limite l'hébergement abusif.
- **E-mails.** Aucun e-mail n'est envoyé pour le compte d'un visiteur.
- **Anti-robots.** Un contrôle à la création de la session visiteur, plus une limite par adresse IP au niveau du proxy.

### Données

Deux champs sur le compte : `isVisitor` et `visitorExpiresAt`. La conversion les efface.

### Critères d'acceptation

- [ ] Depuis l'accueil, un visiteur ouvre un modèle et compile sans rien saisir.
- [ ] En revenant dans le même navigateur, il retrouve ses documents.
- [ ] Après conversion, les projets, leurs fichiers et leur historique sont intacts.
- [ ] Un compte visiteur expiré est supprimé par la purge, projets compris.
- [ ] Un visiteur ne peut ni partager, ni dépasser ses quotas, ni déclencher d'e-mail.
- [ ] Chaque règle ci-dessus est couverte par un test automatique.

## Sécurité et données personnelles

Ouvrir à tout Internet, sans compte, change le niveau de risque : les garde-fous ci-dessous sont des conditions d'ouverture. Sans compilation cloisonnée, une compilation a accès aux fichiers, au réseau et aux variables d'environnement du conteneur applicatif ([documentation Overleaf](https://docs.overleaf.com/on-premises/welcome/server-pro-vs.-community-edition)).

| Risque | Garde-fou | Vérification |
| --- | --- | --- |
| Une compilation lit les fichiers ou les secrets du serveur | Compilation cloisonnée obligatoire ; l'application refuse de démarrer en accès public si elle est désactivée | Document de test qui tente de lire `/etc/passwd`, les variables d'environnement et le dossier d'un autre projet |
| Exécution de commandes depuis LaTeX | `shell-escape` désactivé | Document de test avec `\write18` |
| Sortie réseau depuis une compilation | Conteneurs de compilation sans accès réseau, à configurer et vérifier | Document de test qui tente un téléchargement |
| Épuisement du serveur | Limites de processeur, de mémoire et de durée par compilation ; quotas visiteurs ; limite de débit au proxy | Boucle infinie et document géant |
| Le socket Docker donne la main sur toute la machine si l'application est compromise | Machine ou machine virtuelle dédiée ; accès au socket filtré par un proxy de socket | Revue de la configuration |
| Robots et inscriptions en masse | Contrôle anti-robots, limite par adresse IP, aucun e-mail pour les visiteurs | Script de création en rafale |
| Hébergement de contenus illicites | Conditions d'utilisation, adresse de signalement, suppression par l'administrateur | Procédure écrite dans le README |
| Fuite de données | HTTPS partout, secrets hors du dépôt, sauvegardes chiffrées | Analyse du dépôt et des en-têtes |
| Perte de données | Sauvegarde automatique et test de restauration | Restauration complète sur une machine vierge |
| Faille connue non corrigée | Suivi des correctifs du fork et d'Overleaf | Tâche mensuelle ; l'alerte anticipée de sécurité est réservée à la version payante |

### Données personnelles

- **Données traitées.** Adresse e-mail, mot de passe haché, documents, journaux techniques avec adresses IP.
- **Durées.** Projets visiteurs : 30 jours après la dernière activité. Comptes : jusqu'à suppression par l'utilisateur. Journaux : \[DURÉE\].
- **Droits.** Export complet et suppression du compte accessibles depuis l'interface.
- **Responsable du traitement.** \[À DÉCIDER : à titre personnel ou l'école\]. Si l'école est impliquée, son délégué à la protection des données valide les textes.
- **Textes.** Claude Code rédige des brouillons de conditions d'utilisation et de politique de données ; leur publication est une décision humaine.

### Garanties affichées

La page d'accueil annonce six garanties : compilation cloisonnée, documents privés par défaut, connexion chiffrée, code source ouvert, sauvegardes automatiques, export et suppression des données. Aucune n'est affichée en production avant d'être vraie et testée.

## Maquettes

La direction B, « boîtes et colle », est retenue comme première version. L'attente reste : très belle, très épurée, d'allure scientifique, travaillée et non générique.

### Direction B, retenue

[Maquette de la direction B](https://claude.ai/artifact/VqYm6LjfTUeXWQRLWgSP6A#artboard-AccueilB) : page d'accueil et tableau de bord sans compte. Le titre de la page d'accueil s'affiche avec les boîtes et la colle de TeX, il se recompose quand on modifie son source, et une case à cocher masque le tracé pour montrer le rendu final.

| Élément | Valeur |
| --- | --- |
| Fond | Blanc `#FFFFFF`, aplats `#F4F6FA` |
| Texte | Noir `#000000` pour les titres, `#222222` pour le texte, `#555B66` pour le secondaire |
| Tracé des boîtes | Bleu `#1F5FFF`, trait de 1 px |
| Colle et action principale | Jaune `#FFCF24`, bouton à bord noir de 1,5 px |
| Titres | Old Standard TT, 400 pour les grands titres, 700 pour les intertitres |
| Texte courant | IBM Plex Sans |
| Source LaTeX | IBM Plex Mono |
| Formes | Angles vifs (rayon de 2 px au plus), pas de cartes, pas d'icônes, pas d'ombre |

Le motif des boîtes sert trois fois, pas plus : le titre de l'accueil, les vignettes des modèles, les vignettes des documents du tableau de bord.

### Direction A, écartée

[Maquette de la direction A](https://claude.ai/artifact/VqYm6LjfTUeXWQRLWgSP6A) : page d'accueil et tableau de bord en mode invité.

| Élément | Valeur |
| --- | --- |
| Fond | `#FBFCFD`, sections alternées en `#F3F6FA` |
| Texte | `#0F1B2D`, secondaire `#3A4556` et `#4B5768` |
| Accent | `#1D4ED8`, une seule couleur d'accent |
| Bloc sécurité | Fond `#0F1B2D`, cartes `#14233A` |
| Titres | Source Serif 4, graisse 600 |
| Texte courant | Inter |
| Code | JetBrains Mono |
| Formes | Rayons de 8 et 12 px, filets fins, pas de dégradé |

### Suite des maquettes

- Décliner la direction B sur les écrans qui manquent : choix du modèle, inscription, tableau de bord avec compte.
- Reprendre les deux écrans dessinés en HTML et CSS statiques, fidèlement.

La direction A, jugée trop basique et ordinaire, est écartée ; elle reste sur le canevas comme contre-exemple.

### Écrans à maquetter

| Écran | Contenu obligatoire |
| --- | --- |
| Accueil | Un seul geste principal, « Nouveau document » ; mention « sans compte » ; aperçu de l'éditeur ; trois usages ; quatre modèles ; garanties de sécurité |
| Choix du modèle | Article, rapport, thèse, présentation ; un clic ouvre l'éditeur |
| Tableau de bord visiteur | Bandeau « Vous travaillez sans compte », bouton « Garder mes fichiers », liste des documents avec jours restants |
| Inscription | Une étape : adresse e-mail et mot de passe |
| Tableau de bord avec compte | Liste des projets, recherche, nouveau document |

### Règles communes

- HTML et CSS statiques dans `maquettes/`, un fichier par écran.
- Largeur d'ordinateur et largeur de téléphone.
- Contraste AA, cibles de 44 px, vrais liens et vrais boutons.
- Pas d'émoji, pas de dégradé décoratif, pas d'image de banque, pas de chiffres inventés.
- La direction retenue est figée dans `docs/DESIGN.md` : couleurs, typographies, espacements, composants.

## Plan de travail pour Claude Code

Le travail avance en huit phases, avec quatre points d'arrêt où Claude Code s'interrompt et attend une décision. Le rythme dépend surtout de ces validations et des tests, pas de l'écriture du code.

1. **Phase 0, vérifications.** Cloner le fork, construire l'image, la lancer en local. Vérifier la version, la licence, chaque variable de la section Configuration, la langue française, la projection des présentations. Livrable : `docs/DECISIONS.md` avec ce qui est confirmé et ce qui ne l'est pas.
   - **Point d'arrêt 1** : compte rendu des écarts avec ce dossier.
2. **Phase 1, maquettes.** Décliner la direction B, retenue comme première version, en HTML et CSS statiques sur les cinq écrans.
   - **Point d'arrêt 2** : validation des cinq écrans, puis `docs/DESIGN.md`.
3. **Phase 2, socle.** Déploiement reproductible en local : Toolkit, image, compilation cloisonnée, nom de l'outil, français, inscription libre. Livrable : `deploy/` et le README d'installation.
4. **Phase 3, mode invité.** Session visiteur, création depuis un modèle, quotas, conversion, purge, tests automatiques.
5. **Phase 4, interface.** Accueil, choix du modèle, inscription et tableaux de bord selon la direction retenue ; les quatre modèles LaTeX dans `templates/`.
6. **Phase 5, sécurité et exploitation.** Proxy, limites, tests d'isolation de la section Sécurité, sauvegarde et restauration testée, brouillons des pages légales.
   - **Point d'arrêt 3** : revue de sécurité, résultat de chaque test.
7. **Phase 6, mise en ligne.** Préparer le déploiement sur le serveur.
   - **Point d'arrêt 4** : accord explicite avant toute mise en ligne ; nom de domaine, secrets et publication des textes légaux restent des actions humaines.
8. **Phase 7, pilote puis ouverture.** Pilote avec quelques collègues, corrections, ouverture publique.

## Consignes pour Claude Code

Ce texte se copie tel quel dans `CLAUDE.md`, à la racine du dépôt ; le reste de ce dossier va dans `docs/PRD.md` et `docs/ARCHITECTURE.md`.

```markdown
# TexLib

Éditeur LaTeX en ligne, libre et gratuit, utilisable sans compte.
Base : fork yu-i-i/overleaf-cep (Overleaf Extended Community Edition), licence AGPL v3.
Notre code : un module sous services/web/modules/texlib/, plus deploy/, templates/, ops/.

## Avant toute tâche
- Lire docs/PRD.md, docs/ARCHITECTURE.md et docs/DECISIONS.md.
- Travailler phase par phase, dans l'ordre du plan. Commencer par la phase 0.
- À chaque point d'arrêt : s'arrêter, résumer, attendre la décision.

## Règles
- Ne pas modifier le cœur d'Overleaf. Si c'est inévitable : patch minimal, consigné dans docs/PATCHES.md.
- Ne jamais désactiver la compilation cloisonnée. En accès public, l'application refuse de démarrer sans elle.
- Ne rien inventer : chaque variable, option ou commande est vérifiée dans le wiki du fork ou la documentation d'Overleaf avant usage. Ce qui n'est pas confirmé est noté dans docs/DECISIONS.md.
- Aucun secret dans le dépôt. Fournir des fichiers .example.
- Pas de marque Overleaf dans l'interface. Conserver les mentions de copyright et la licence ; le pied de page crédite le logiciel d'origine et donne le lien vers notre code source.
- Dans le code, le mode invité s'appelle visitor, jamais guest (le fork utilise déjà Guest Users pour autre chose).
- Interface en français. Aucun code d'interface avant le choix de la maquette ; ensuite, suivre docs/DESIGN.md.
- Chaque règle du mode invité et chaque garde-fou de sécurité a son test automatique.
- Petits commits, un sujet par commit.

## Réservé à l'humain
- Mise en ligne, nom de domaine, secrets de production.
- Publication des conditions d'utilisation et de la politique de données.
- Tout achat et toute acceptation de conditions d'un service tiers.

## Commandes
À compléter en phase 0 : construction de l'image, lancement local, tests.
```

## Vérifié dans le code du fork

Une partie de la phase 0 est faite, par lecture du dépôt au tag `v6.3.4-ext-v5.2` ; l'image n'a été ni construite ni lancée.

| Point | Résultat |
| --- | --- |
| Version | Tag `v6.3.4-ext-v5.2`, commit du 30 novembre 2026 : le fork suit Overleaf 6.3.4 |
| Licence | AGPL v3, fichier `LICENSE` |
| Modules | `services/web/modules/` contient déjà `registration-page`, `sandboxed-compiles`, `track-changes`, `template-gallery`, `authentication` : notre module suit ce modèle |
| Français | `services/web/locales/fr.json` existe ; langue réglée par `OVERLEAF_SITE_LANGUAGE` |
| Variables présentes dans le code | `OVERLEAF_ENABLE_REGISTRATION_PAGE`, `OVERLEAF_ALLOWED_REGISTRATION_EMAIL_DOMAINS`, `OVERLEAF_ALLOW_PUBLIC_ACCESS`, `OVERLEAF_ALLOW_ANONYMOUS_READ_AND_WRITE_SHARING`, `OVERLEAF_APP_NAME`, `OVERLEAF_NAV_TITLE`, `OVERLEAF_TEMPLATES_USER_ID`, `SANDBOXED_COMPILES`, `SANDBOXED_COMPILES_HOST_DIR`, `TEX_LIVE_DOCKER_IMAGE`, `ALL_TEX_LIVE_DOCKER_IMAGES`, `COMPILE_TIMEOUT` |
| Présentations | Un mode présentation existe dans l'aperçu PDF (`use-presentation-mode.ts`) |
| Anti-robots | Des réglages reCAPTCHA existent dans la configuration web ; leur usage pour la session visiteur reste à évaluer |

Reste à faire en phase 0 : construire l'image, la lancer en local, vérifier l'isolation réseau des conteneurs de compilation et le comportement réel de chaque réglage.

## Questions ouvertes

Sept points restent à trancher ; les quatre premiers conditionnent la mise en ligne.

- [ ] Nom de domaine (nom retenu : TexLib ; marques non vérifiées).
- [ ] Serveur : caractéristiques, et autres services hébergés dessus. Le socket Docker plaide pour une machine dédiée.
- [ ] Responsable des données : à titre personnel ou l'école.
- [ ] Lieu d'hébergement, fréquence et destination des sauvegardes.
- [ ] Durée de conservation des projets visiteurs : 30 jours proposés.
- [ ] Partage autorisé ou non pour les visiteurs : désactivé proposé.
- [ ] Service d'envoi d'e-mails pour les comptes.

Le fork repose sur deux contributeurs bénévoles. S'ils arrêtent, il faudra reprendre sa maintenance ou revenir à l'édition officielle, qui n'a ni compilation cloisonnée ni suivi des modifications.

## Sources

- [Server Pro vs. Community Edition, documentation Overleaf](https://docs.overleaf.com/on-premises/welcome/server-pro-vs.-community-edition)
- [Variables d'environnement, documentation Overleaf](https://docs.overleaf.com/on-premises/configuration/overleaf-toolkit/environment-variables)
- [yu-i-i/overleaf-cep, dépôt du fork](https://github.com/yu-i-i/overleaf-cep)
- [Wiki du fork : versions](https://github.com/yu-i-i/overleaf-cep/wiki)
- [Wiki du fork : installation](https://github.com/yu-i-i/overleaf-cep/wiki/Extended-CE:-Installation)
- [Wiki du fork : compilation cloisonnée](https://github.com/yu-i-i/overleaf-cep/wiki/Extended-CE%3A-Sandboxed-Compiles)
- [Wiki du fork : page d'inscription](https://github.com/yu-i-i/overleaf-cep/wiki/Extended-CE:-Sign-Up-Page)
- [Wiki du fork : Guest Users](https://github.com/yu-i-i/overleaf-cep/wiki/Extended-CE:-Guest-Users)
