#!/usr/bin/env bash
# Restauration d'une sauvegarde chiffrée de TexLib. Remplace les données actuelles,
# qui sont mises de côté (*.avant-restauration-<date>) pour un retour arrière.
# usage : deploy/restauration.sh <dossier_toolkit> <archive.tar.enc> [fichier_cle]
# Sur une machine vierge : deploy/install.sh, remettre la clé dans <toolkit>/config/sauvegarde.cle
# et les secrets de variables.env d'origine (OVERLEAF_SESSION_SECRET compris), puis lancer ce script.
set -euo pipefail
TK=${1:?dossier du toolkit}; ARCHIVE=${2:?archive}; CLE=${3:-$TK/config/sauvegarde.cle}
ICI=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

echo "[1/5] Déchiffrement et contrôle d'intégrité"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$CLE" -in "$ARCHIVE" | tar -C "$TMP" -xf -
(cd "$TMP" && sha256sum -c --quiet SHA256SUMS)

lire() { grep -E "^$1=" "$TK/config/overleaf.rc" | tail -1 | cut -d= -f2- | tr -d "\"' \r"; }
DATA_OL="$TK/$(lire OVERLEAF_DATA_PATH)"
DATA_REDIS="$TK/$(lire REDIS_DATA_PATH)"
DATE=$(date -u +%Y%m%dT%H%M%SZ)

if [ "${TEXLIB_RESTAURER_SANS_CONFIRMER:-}" != "oui" ]; then
  read -r -p "Les données de $TK vont être remplacées. Taper « restaurer » pour continuer : " r
  [ "$r" = "restaurer" ] || { echo "Abandon."; exit 1; }
fi

echo "[2/5] Arrêt de l'application (Mongo reste démarré)"
(cd "$TK" && bin/docker-compose stop sharelatex)

echo "[3/5] Base Mongo"
docker exec -i mongo mongorestore --quiet --drop --gzip --archive < "$TMP/mongo.archive.gz"

echo "[4/5] Fichiers et sessions"
[ -d "$DATA_OL" ] && mv "$DATA_OL" "$DATA_OL.avant-restauration-$DATE"
mkdir -p "$DATA_OL"
tar -C "$DATA_OL" -xzf "$TMP/overleaf.tar.gz"
(cd "$TK" && bin/docker-compose stop redis)
[ -d "$DATA_REDIS" ] && mv "$DATA_REDIS" "$DATA_REDIS.avant-restauration-$DATE"
mkdir -p "$DATA_REDIS"
tar -C "$DATA_REDIS" -xzf "$TMP/redis.tar.gz"
(cd "$TK" && bin/docker-compose start redis)
echo "Anciennes données gardées dans *.avant-restauration-$DATE (à supprimer après vérification)."

if [ "${TEXLIB_DEMARRER:-oui}" = "oui" ]; then
  echo "[5/5] Redémarrage, avec le garde-fou"
  "$ICI/texlib.sh" "$(dirname "$TK")" up
else
  echo "[5/5] Redémarrage laissé à l'appelant"
fi
