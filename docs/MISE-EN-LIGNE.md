# Mise en ligne de TexLib (phase 6)

Tout ce qui suit est prêt et testé en local, sauf les étapes marquées **Humain** : elles sont réservées à la personne responsable (CLAUDE.md). Rien n'est mis en ligne sans son accord explicite (point d'arrêt 4).

## 1. Décisions préalables (Humain)

- [ ] Nom de domaine, et sa vérification de marque.
- [ ] Serveur : machine ou VM **dédiée** (le socket Docker donne la main sur toute la machine). Au moins 4 processeurs, 8 Go de mémoire, 100 Go de disque (l'image TeX Live complète pèse 9 Go).
- [ ] Responsable du traitement des données : à titre personnel ou l'école.
- [ ] Lieu et destination des sauvegardes (hors du serveur).
- [ ] Service d'envoi d'e-mails pour les comptes (mot de passe oublié). Sans lui, la récupération de mot de passe ne fonctionne pas.

## 2. Installation sur le serveur

```bash
git clone <dépôt TexLib> /srv/texlib-depot
/srv/texlib-depot/deploy/install.sh /srv/texlib
```

L'installation fige le Toolkit, construit l'image TexLib (fork + module), génère `OVERLEAF_INVITE_TOKEN_SECRET` et `OVERLEAF_SESSION_SECRET`, et passe le garde-fou.

Puis, dans `/srv/texlib/overleaf-toolkit/config/variables.env` (Humain pour les valeurs) :

```
OVERLEAF_SITE_URL=https://<domaine>
OVERLEAF_SECURE_COOKIE=true
OVERLEAF_TRUSTED_PROXY_IPS=loopback,uniquelocal
OVERLEAF_ADMIN_EMAIL=<adresse>
TEXLIB_SOURCE_URL=<lien public du code source, exigé par l'AGPL>
TEXLIB_DON_URL=<page de dons, https ; vide = appel au don masqué>
```

Le garde-fou refuse le démarrage en HTTPS sans cookie sécurisé ni proxy de confiance.

## 3. Proxy HTTPS

1. Installer nginx et certbot sur l'hôte.
2. Copier `deploy/proxy/texlib.conf.example` dans `/etc/nginx/conf.d/texlib.conf`, remplacer `EXEMPLE.FR`.
3. Obtenir le certificat (**Humain** : acceptation des conditions de Let's Encrypt), puis `nginx -t && systemctl reload nginx`.
4. Pare-feu : seuls 80 et 443 ouverts. L'instance écoute sur 127.0.0.1:8080.

## 4. Démarrage et vérifications

```bash
/srv/texlib-depot/deploy/texlib.sh /srv/texlib up
bash /srv/texlib-depot/tests/deploy/test-garde-cloisonnement.sh
for t in /srv/texlib-depot/tests/securite/t-*.tex; do bash /srv/texlib-depot/tests/securite/compile.sh essai "$t"; done
bash /srv/texlib-depot/tests/visiteur/parcours.sh https://<domaine>
```

Attendu : garde-fou 16/16 ; lecture des fichiers du serveur « illisible », `write18` bloqué, boucle arrêtée à la limite ; parcours visiteur 34/34.

Contrôler les en-têtes : `curl -sI https://<domaine>` doit montrer `Strict-Transport-Security` et, sur `/`, une `Content-Security-Policy`.

## 5. Sauvegardes

```bash
crontab -e
15 2 * * * /srv/texlib-depot/deploy/sauvegarde.sh /srv/texlib/overleaf-toolkit /srv/sauvegardes 14
```

- Copier `/srv/texlib/overleaf-toolkit/config/sauvegarde.cle` et `variables.env` **hors du serveur** (Humain) : sans eux, aucune restauration.
- Envoyer `/srv/sauvegardes` hors du serveur (destination : décision humaine).
- Avant l'ouverture : restauration complète sur une machine vierge, avec `deploy/restauration.sh` (procédure en tête du script). Le test local `tests/deploy/test-sauvegarde.sh` passe 9/9.

## 6. Garanties affichées

Variables de l'image TexLib, dans `variables.env`. Une garantie n'apparaît sur l'accueil que si elle est listée **et** vérifiée :

```
TEXLIB_GARANTIES=cloisonnement,prives,source,https,sauvegardes,donnees
TEXLIB_SAUVEGARDE_FREQUENCE=chaque nuit
TEXLIB_HEBERGEMENT_LIEU=<lieu>
```

N'ajouter `https` qu'une fois le certificat en place, `sauvegardes` qu'après le premier essai de restauration, `donnees` qu'une fois le lieu connu.

## 7. Textes légaux (Humain)

Compléter et valider les brouillons de `docs/legal/`, les copier dans `/srv/texlib/overleaf-toolkit/data/overleaf/texlib-legal/` (déjà monté dans le conteneur et compris dans les sauvegardes), puis ajouter `TEXLIB_LEGAL_DIR=/var/lib/overleaf/texlib-legal` à `variables.env`. Tant que ce n'est pas fait, les pages affichent « en préparation » : ne pas ouvrir au public avant.

## 8. Ouverture

- [ ] Point d'arrêt 4 : accord explicite.
- [ ] Phase 7 : pilote avec quelques collègues, corrections, puis ouverture publique.
- [ ] Tâche mensuelle : suivre les versions du fork et d'Overleaf ; mettre à jour `deploy/versions.env` dans un commit à part, après les tests ci-dessus.

## État au 10/12/2026 : en production
- Serveur : OVHcloud VPS-1 (2 vCores, 4 Go + 4 Go de swap, 40 Go), Gravelines, Ubuntu 24.04, `vps-1f97904c.vps.ovh.net`, 141.94.250.46. Accès SSH par clé `texlib_deploy` seulement (mot de passe et root désactivés), pare-feu ufw (22, 80, 443), fail2ban, mises à jour de sécurité automatiques.
- DNS texlib.fr et www : A 141.94.250.46, AAAA 2001:41d0:305:2100::1:73e3.
- HTTPS Let's Encrypt (renouvellement automatique par certbot), proxy `deploy/proxy/texlib.fr.conf`.
- Code source (AGPL) : https://texlib.fr/code-source/texlib-source.tar.gz, republié par `deploy/publier-source.sh` à chaque déploiement.
- Tests sur le serveur : garde-fou 16/16, isolation (lecture illisible, write18 bloqué, boucle arrêtée), parcours visiteur 45/45 sur https://texlib.fr.
- Sauvegarde chiffrée chaque nuit à 2 h 15 (14 gardées) dans /srv/sauvegardes, plus la sauvegarde quotidienne du VPS par OVH. Clé et configuration copiées hors du serveur (dossier privé du poste du responsable).
- Reste au responsable : publier les textes légaux (pages « en préparation » d'ici là), créer la boîte contact@texlib.fr et son mot de passe SMTP (mot de passe oublié), essai de restauration complet avant d'afficher la garantie « sauvegardes ».

## Restauration de l'historique (12/12/2026)
`OVERLEAF_HISTORY_RESTORE=true` dans `variables.env` ajoute « Restaurer le projet à cette version » dans l'historique. Pour les projets créés avant ce réglage, une fois :
```
docker exec mongo mongosh -quiet sharelatex --eval 'db.projects.updateMany({}, { $set: { "overleaf.history.rangesSupportEnabled": true } })'
```

## Import et export de documents (en production depuis le 12/12/2026)
Testé en local (image 43/43, parcours 39/39). La configuration existante du serveur n'est jamais écrasée par `install.sh` : les réglages s'ajoutent à la main.
1. Sur le serveur, depuis le dépôt à jour : `docker build -t texlib/pandoc:0.1.0 image/pandoc` (ou relancer `deploy/install.sh /srv/texlib`, qui la construit).
2. `bash tests/conversion/test-image.sh texlib/pandoc:0.1.0` : 43/43 attendu (moins d'une minute, sans toucher au site).
3. Dans `/srv/texlib/overleaf-toolkit/config/variables.env` : remplacer `COMPILE_GROUP_DOCKER_CONFIGS` et ajouter le bloc « Conversion de documents » de `deploy/config/variables.env.example` (`ENABLE_PANDOC_CONVERSIONS`, `PANDOC_IMAGE`, `CLSI_CONVERSION_TIMEOUT_SECONDS`, plafonds `TEXLIB_IMPORT…`).
4. Reconstruire l'image TexLib et redémarrer : `deploy/texlib.sh /srv/texlib up` (le garde-fou vérifie l'image et les limites du groupe `conversions`).
5. Essai à la main sur https://texlib.fr/tableau : « Importer un document » avec un Word, ouvrir, compiler. Ne pas lancer `tests/conversion/parcours.sh` en production (il remet à zéro des compteurs dans Redis).
6. Retour arrière : `ENABLE_PANDOC_CONVERSIONS=false`, puis `up`. Le bouton disparaît, les routes d'import du fork restent fermées.
7. Fait le 12/12/2026 : étapes 1 à 5 passées (image 43/43 sur le serveur, essais réels dans le navigateur). Un export refusé par le plafond horaire s'affiche dans l'éditeur sous « Conversion error details » (titre de l'alerte du fork inchangé).
