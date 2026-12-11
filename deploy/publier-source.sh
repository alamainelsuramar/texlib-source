#!/usr/bin/env bash
# Publie le code source de TexLib (AGPL v3) servi par nginx à /code-source/texlib-source.tar.gz.
# Usage (sur le poste, depuis le dépôt) : deploy/publier-source.sh <utilisateur@serveur> [clé ssh]
# L'archive est celle du commit déployé (git archive HEAD) : exactement le code qui tourne.
set -euo pipefail
cd "$(dirname "$0")/.."
CIBLE=${1:?serveur requis}
CLE=${2:-$HOME/.ssh/texlib_deploy}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
git archive --format=tar.gz --prefix=texlib/ -o "$TMP/texlib-source.tar.gz" HEAD
scp -q -i "$CLE" "$TMP/texlib-source.tar.gz" "$CIBLE:/tmp/texlib-source.tar.gz"
ssh -i "$CLE" "$CIBLE" 'sudo install -D -m 644 /tmp/texlib-source.tar.gz /srv/texlib-source/texlib-source.tar.gz'
echo "Code source publié ($(git rev-parse --short HEAD))."
