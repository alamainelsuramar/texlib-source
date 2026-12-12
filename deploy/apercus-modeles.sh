#!/usr/bin/env bash
# Produit l'aperçu (première page, JPEG) de chaque modèle du catalogue pour la galerie /modeles.
# Compilation et rendu dans le conteneur TeX Live, sans réseau ; rien n'est traité sur le serveur.
# Usage : bash deploy/apercus-modeles.sh   (Docker requis ; à relancer après toute modification d'un modèle)
set -euo pipefail
ICI=$(cd "$(dirname "$0")/.." && pwd)
# shellcheck source=/dev/null
source "$ICI/deploy/versions.env"
SORTIE="$ICI/module/texlib/pages/static/apercus"
mkdir -p "$SORTIE"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
cp -r "$ICI/templates/." "$TMP/"
CHEMIN=$TMP; command -v cygpath >/dev/null && CHEMIN=$(cygpath -m "$TMP")
MSYS_NO_PATHCONV=1 docker run --rm --network none -v "$CHEMIN:/w" "$TEXLIVE_IMAGE" sh -c '
  for m in /w/*/; do
    id=$(basename "$m"); [ "$id" = vide ] && continue
    cd "$m"
    latexmk -pdf -interaction=batchmode -halt-on-error main.tex >/dev/null 2>&1 || { echo "ÉCHEC - $id"; exit 1; }
    # Format de la première page : paysage (diapositives) ou portrait.
    if grep -q "{beamer}" main.tex; then g=800x450; else g=800x1131; fi
    gs -q -dSAFER -dBATCH -dNOPAUSE -sDEVICE=jpeg -dJPEGQ=86 -dTextAlphaBits=4 -dGraphicsAlphaBits=4 \
       -dFirstPage=1 -dLastPage=1 -dFIXEDMEDIA -dPDFFitPage -g$g -sOutputFile=/w/$id.jpg main.pdf
    echo "ok   - $id ($g)"
  done'
for f in "$TMP"/*.jpg; do cp "$f" "$SORTIE/"; done
ls -l "$SORTIE"
