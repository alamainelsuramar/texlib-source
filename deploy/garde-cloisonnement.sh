#!/usr/bin/env bash
# Garde-fou : refuse le démarrage si la compilation cloisonnée n'est pas garantie.
# Usage : garde-cloisonnement.sh <dossier du Toolkit> [--apres-demarrage]
# Code de sortie 0 = conforme ; 1 = refus, avec la raison sur la sortie d'erreur.
set -uo pipefail
TK=${1:?dossier du Toolkit attendu}
MODE=${2:-}
CONTENEUR=${TEXLIB_CONTENEUR:-sharelatex}

refus() { echo "REFUS : $*" >&2; exit 1; }
lire() { grep -E "^$1=" "$2" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"' \r"; }

RC="$TK/config/overleaf.rc"
VARS="$TK/config/variables.env"
[ -f "$RC" ] || refus "$RC introuvable"
[ -f "$VARS" ] || refus "$VARS introuvable"

[ "$(lire SERVER_PRO "$RC")" = "true" ] \
  || refus "SERVER_PRO doit valoir true (sinon le Toolkit compile sans cloisonnement)"
[ "$(lire SIBLING_CONTAINERS_ENABLED "$RC")" = "true" ] \
  || refus "SIBLING_CONTAINERS_ENABLED doit valoir true"
[ -n "$(lire ALL_TEX_LIVE_DOCKER_IMAGES "$VARS")" ] \
  || refus "ALL_TEX_LIVE_DOCKER_IMAGES est vide"
if grep -Eiq '^[[:space:]]*TEX_COMPILER_EXTRA_FLAGS=.*shell-escape' "$VARS"; then
  refus "TEX_COMPILER_EXTRA_FLAGS contient -shell-escape"
fi
for v in SANDBOXED_COMPILES DOCKER_RUNNER; do
  if grep -Eq "^$v=[\"']?false" "$VARS"; then refus "$v=false dans variables.env"; fi
done
[ -n "$(lire OVERLEAF_INVITE_TOKEN_SECRET "$VARS")" ] \
  || refus "OVERLEAF_INVITE_TOKEN_SECRET vide (lancer deploy/install.sh)"
echo " $(lire ALLOWED_COMPILE_GROUPS "$VARS") " | grep -q " standard "   || refus "ALLOWED_COMPILE_GROUPS doit contenir standard (sinon les limites de compilation sont ignorées)"
lire COMPILE_GROUP_DOCKER_CONFIGS "$VARS" | grep -q 'HostConfig.PidsLimit'   || refus "COMPILE_GROUP_DOCKER_CONFIGS sans HostConfig.PidsLimit pour le groupe standard"
# Conversion de documents : Pandoc doit tourner comme une compilation (conteneur jetable, limites).
if [ "$(lire ENABLE_PANDOC_CONVERSIONS "$VARS")" = "true" ]; then
  PANDOC=$(lire PANDOC_IMAGE "$VARS")
  [ -n "$PANDOC" ] || refus "ENABLE_PANDOC_CONVERSIONS sans PANDOC_IMAGE"
  echo "$PANDOC" | grep -q '^texlib/pandoc:' || refus "PANDOC_IMAGE doit être l'image TexLib (texlib/pandoc:…), construite par install.sh"
  GROUPE=$(lire COMPILE_GROUP_DOCKER_CONFIGS "$VARS" | grep -o 'conversions:{[^}]*}')
  [ -n "$GROUPE" ] || refus "conversions activées sans limites pour le groupe conversions (COMPILE_GROUP_DOCKER_CONFIGS)"
  echo "$GROUPE" | grep -q 'HostConfig.PidsLimit' || refus "groupe conversions sans HostConfig.PidsLimit"
  echo "$GROUPE" | grep -q 'HostConfig.NanoCpus' || refus "groupe conversions sans HostConfig.NanoCpus"
  echo "$GROUPE" | grep -q 'HostConfig.AutoRemove:true' || refus "groupe conversions sans HostConfig.AutoRemove (les conteneurs resteraient)"
fi
if lire OVERLEAF_SITE_URL "$VARS" | grep -q '^https://'; then
  [ -n "$(lire OVERLEAF_SECURE_COOKIE "$VARS")" ] || refus "site en HTTPS sans OVERLEAF_SECURE_COOKIE"
  lire OVERLEAF_TRUSTED_PROXY_IPS "$VARS" | grep -q 'uniquelocal'     || refus "site en HTTPS sans OVERLEAF_TRUSTED_PROXY_IPS=loopback,uniquelocal : toutes les IP seraient confondues"
fi
[ -n "$(lire OVERLEAF_SESSION_SECRET "$VARS")" ]   || refus "OVERLEAF_SESSION_SECRET vide : les sessions seraient perdues à chaque redémarrage (lancer deploy/install.sh)"

if [ "$MODE" = "--apres-demarrage" ]; then
  env=$(docker inspect "$CONTENEUR" --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null) \
    || refus "conteneur $CONTENEUR introuvable"
  echo "$env" | grep -qx 'SANDBOXED_COMPILES=true' || refus "le conteneur tourne sans SANDBOXED_COMPILES=true"
  echo "$env" | grep -qx 'DOCKER_RUNNER=true' || refus "le conteneur tourne sans DOCKER_RUNNER=true"
  docker inspect "$CONTENEUR" --format '{{range .Mounts}}{{.Destination}} {{end}}' | grep -q '/var/run/docker.sock' \
    || refus "le socket Docker n'est pas monté : pas de conteneurs de compilation"
  if echo "$env" | grep -qx 'ENABLE_PANDOC_CONVERSIONS=true'; then
    img=$(echo "$env" | grep '^PANDOC_IMAGE=' | cut -d= -f2-)
    docker image inspect "$img" >/dev/null 2>&1 || refus "image de conversion $img absente (lancer deploy/install.sh)"
  fi
fi
echo "Cloisonnement : conforme${MODE:+ ($MODE)}"
