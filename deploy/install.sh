#!/usr/bin/env bash
# Installe TexLib sur une machine Linux avec Docker : Toolkit figé, configuration, secret généré.
# Usage : deploy/install.sh [dossier d'installation, défaut /srv/texlib]
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
CIBLE=${1:-/srv/texlib}
# shellcheck source=/dev/null
source "$ICI/versions.env"
for outil in docker git openssl; do
  command -v "$outil" >/dev/null || { echo "$outil est requis." >&2; exit 1; }
done

mkdir -p "$CIBLE"
TK="$CIBLE/overleaf-toolkit"
[ -d "$TK/.git" ] || git clone -q "$TOOLKIT_REPO" "$TK"
git -C "$TK" fetch -q origin
git -C "$TK" checkout -q "$TOOLKIT_COMMIT"

if [ ! -f "$TK/config/overleaf.rc" ]; then
  mkdir -p "$TK/config"
  cp "$ICI/config/overleaf.rc.example" "$TK/config/overleaf.rc"
  cp "$ICI/config/variables.env.example" "$TK/config/variables.env"
  cp "$TK/lib/config-seed/version" "$TK/config/version"
  for nom in OVERLEAF_INVITE_TOKEN_SECRET OVERLEAF_SESSION_SECRET; do
    secret=$(openssl rand -hex 32)
    sed -i "s|^${nom}=.*|${nom}=${secret}|" "$TK/config/variables.env"
  done
  chmod 600 "$TK/config/variables.env"
  echo "Configuration créée dans $TK/config. À relire : OVERLEAF_SITE_URL, OVERLEAF_ADMIN_EMAIL."
else
  echo "Configuration existante conservée."
fi
sed "s|IMAGE_TEXLIB|${TEXLIB_IMAGE}|" "$ICI/config/docker-compose.override.yml" > "$TK/config/docker-compose.override.yml"

"$ICI/garde-cloisonnement.sh" "$TK"
docker pull -q "$FORK_IMAGE"
docker build -q --build-arg "BASE_IMAGE=$FORK_IMAGE" -f "$ICI/../image/Dockerfile" -t "$TEXLIB_IMAGE" "$ICI/.." >/dev/null
docker pull -q "$TEXLIVE_IMAGE"
# Image de conversion (Word, ODT, RTF, PowerPoint, PDF -> LaTeX), lancée en conteneur jetable sans réseau.
docker build -q --build-arg "PANDOC_BASE=$PANDOC_BASE" -t "$TEXLIB_PANDOC_IMAGE" "$ICI/../image/pandoc" >/dev/null
echo "Installé. Démarrer : deploy/texlib.sh $CIBLE up"
