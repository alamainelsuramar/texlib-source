#!/usr/bin/env bash
# Chaque modèle compile sans erreur LaTeX dès la première passe de pdflatex.
# Une erreur en première passe (même corrigée aux passes suivantes) fait échouer
# la compilation automatique à l'ouverture d'un document dans l'éditeur.
# Usage : bash tests/modeles/test-modeles.sh   (Docker et l'image TeX Live requis)
set -euo pipefail
ICI=$(cd "$(dirname "$0")/../.." && pwd)
# shellcheck source=/dev/null
source "$ICI/deploy/versions.env"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cp -r "$ICI/templates/." "$TMP/"
CHEMIN=$TMP
command -v cygpath >/dev/null && CHEMIN=$(cygpath -m "$TMP")
MSYS_NO_PATHCONV=1 docker run --rm --network none -v "$CHEMIN:/w" "$TEXLIVE_IMAGE" sh -c '
  ok=0; total=0
  for m in /w/*/ /w/*/en/; do
    total=$((total+1)); cd "$m"
    if pdflatex -interaction=batchmode main.tex >/dev/null && ! grep -q "^!" main.log; then
      echo "ok   - ${m#/w/}"; ok=$((ok+1))
    else
      echo "ÉCHEC - ${m#/w/}"; grep -m3 -A2 "^!" main.log || true
    fi
  done
  echo "$ok/$total modèles compilent dès la première passe"
  [ "$ok" -eq "$total" ]'
