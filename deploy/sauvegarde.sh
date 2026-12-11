#!/usr/bin/env bash
# Sauvegarde chiffrée de TexLib : base Mongo (mongodump), fichiers des projets et historique
# (data/overleaf, sans les caches de compilation) et sessions (Redis, donc l'accès des visiteurs).
# usage : deploy/sauvegarde.sh <dossier_toolkit> <dossier_destination> [nombre_a_garder]
# La clé est dans <toolkit>/config/sauvegarde.cle (créée au premier passage) :
# la copier HORS du serveur, sans elle aucune restauration n'est possible.
# Planification conseillée (cron, chaque nuit) :
#   15 2 * * * /srv/texlib/deploy/sauvegarde.sh /srv/texlib/overleaf-toolkit /srv/sauvegardes 14
set -euo pipefail
TK=${1:?dossier du toolkit}; DEST=${2:?dossier de destination}; GARDER=${3:-14}
CLE="$TK/config/sauvegarde.cle"
DATE=$(date -u +%Y%m%dT%H%M%SZ)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$DEST"; chmod 700 "$DEST"

if [ ! -s "$CLE" ]; then
  (umask 077; openssl rand -hex 32 > "$CLE")
  echo "Clé de sauvegarde créée : $CLE. Copiez-la hors du serveur." >&2
fi

lire() { grep -E "^$1=" "$TK/config/overleaf.rc" | tail -1 | cut -d= -f2- | tr -d "\"' \r"; }
DATA_OL="$TK/$(lire OVERLEAF_DATA_PATH)"
DATA_REDIS="$TK/$(lire REDIS_DATA_PATH)"

echo "[1/4] Base Mongo"
docker exec mongo mongodump --quiet --db sharelatex --archive --gzip > "$TMP/mongo.archive.gz"

echo "[2/4] Sessions Redis"
# Redis tourne en persistance AOF : on fige l'état (instantané et réécriture de l'AOF), puis on
# sauvegarde tout son dossier, seul format qu'il relit au démarrage.
docker exec redis redis-cli SAVE >/dev/null
docker exec redis redis-cli BGREWRITEAOF >/dev/null
for _ in $(seq 1 60); do
  docker exec redis redis-cli INFO persistence | grep -q '^aof_rewrite_in_progress:0' && break
  sleep 1
done
tar -C "$DATA_REDIS" -czf "$TMP/redis.tar.gz" .

echo "[3/4] Fichiers des projets et historique"
tar -C "$DATA_OL" --exclude=./data/compiles --exclude=./data/cache --exclude=./data/output \
    --exclude=./tmp --exclude=./data/tmp -czf "$TMP/overleaf.tar.gz" .

echo "[4/4] Chiffrement"
(cd "$TMP" && sha256sum mongo.archive.gz overleaf.tar.gz redis.tar.gz > SHA256SUMS \
  && tar -cf - SHA256SUMS mongo.archive.gz overleaf.tar.gz redis.tar.gz) \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$CLE" -out "$DEST/texlib-$DATE.tar.enc"
chmod 600 "$DEST/texlib-$DATE.tar.enc"

# Rotation : on garde les N plus récentes.
ls -1t "$DEST"/texlib-*.tar.enc | tail -n +"$((GARDER + 1))" | xargs -r rm -f
echo "Sauvegarde : $DEST/texlib-$DATE.tar.enc ($(du -h "$DEST/texlib-$DATE.tar.enc" | cut -f1))"
