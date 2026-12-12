#!/usr/bin/env bash
# Tests de l'image de conversion TexLib, sans instance : chaque document d'essai passe par la commande
# exacte du fork (services/clsi/app/js/ConversionManager.js), dans un conteneur aux réglages de la
# compilation cloisonnée : sans réseau, sans privilèges, utilisateur www-data, 1 Go, délai.
# Usage : bash tests/conversion/test-image.sh [image] [--compiler]
#   --compiler : compile aussi chaque résultat avec LuaLaTeX (image TeX Live du site, plus lent).
set -uo pipefail
export MSYS_NO_PATHCONV=1
RACINE=$(cd "$(dirname "$0")/../.." && pwd)
IMAGE=${1:-$(grep "^TEXLIB_PANDOC_IMAGE=" "$RACINE/deploy/versions.env" | cut -d= -f2)}
COMPILER=false; [ "${2:-}" = "--compiler" ] && COMPILER=true
TEXLIVE=$(grep '^TEXLIVE_IMAGE=' "$RACINE/deploy/versions.env" | cut -d= -f2)
DOCS="$RACINE/tests/conversion/documents"
mkdir -p "$RACINE/tests/conversion/.travail"; TMP=$(mktemp -d "$RACINE/tests/conversion/.travail/t-XXXX"); [ -n "${GARDER:-}" ] && echo "dossier gardé : $TMP" || trap 'rm -rf "$TMP"' EXIT
echec=0; total=0
ok() { total=$((total+1)); if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "ÉCHEC - $3 (attendu $2, obtenu $1)"; echec=$((echec+1)); fi; }
contient() { grep -qF -- "$2" "$1" && echo oui || echo non; }

# convertir <document> [entrée] : reproduit l'appel du fork ; dossier de travail dans $TMP/<document>.
convertir() {
  local doc=$1 entree=${2:-input.docx} d="$TMP/$1"
  mkdir -p "$d"; chmod 777 "$d"; cp "$DOCS/$doc" "$d/$entree"
  local args=(--output main.tex --to latex --standalone --extract-media=. --from docx+citations --citeproc)
  [ "$entree" = input.md ] && args=(--output main.tex --to latex --standalone --from markdown)
  timeout 90 docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges --memory 1g \
    --user 33:33 -e PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    --ulimit cpu=65:70 --pids-limit 64 --cpus 1 \
    -v "$d:/compile" -w /compile "$IMAGE" timeout 60 pandoc "$entree" "${args[@]}" >"$d/sortie" 2>&1
  echo $?
}
json() { grep -o "\"$2\":[^,}]*" "$TMP/$1/conversion.json" | head -1 | cut -d: -f2- | tr -d '"'; }
compiler() {
  $COMPILER || return 0
  docker run --rm --network none --cap-drop ALL --memory 1g -v "$TMP/$1:/compile" -w /compile "$TEXLIVE" \
    latexmk -lualatex -interaction=nonstopmode -halt-on-error main.tex >/dev/null 2>&1
  ok "$([ -s "$TMP/$1/main.pdf" ] && echo oui || echo non)" oui "$1 : compile avec LuaLaTeX"
}

# Word
ok "$(convertir rapport.docx)" 0 "Word : conversion réussie"
T="$TMP/rapport.docx/main.tex"
ok "$(contient "$T" '\section{Introduction}\label{sec:introduction}')" oui "Word : numéro tapé retiré du titre, étiquette lisible"
ok "$(contient "$T" '\subsection{Discussion complémentaire}')" oui "Word : faux titre en gras -> sous-section"
ok "$(contient "$T" '\begin{enumerate}')" oui "Word : « 1) » tapés -> liste numérotée"
ok "$(contient "$T" '\frac{E_{a}}{RT}')" oui "Word : équation OMML en ligne"
ok "$(contient "$T" '\begin{pmatrix}')" oui "Word : matrice"
ok "$(contient "$T" '\footnote{')" oui "Word : note de bas de page"
ok "$(contient "$T" '\includegraphics')" oui "Word : image"
ok "$(contient "$T" 'figure~\ref{fig:1}')" oui "Word : renvoi « figure 1 » -> \ref"
ok "$(contient "$T" 'tableau~\ref{tab:1}')" oui "Word : renvoi « tableau 1 » -> \ref"
ok "$(contient "$T" '\begin{abstract}')" oui "Word : section « Résumé » -> résumé"
ok "$(contient "$T" '\autocite{neville2011}')" oui "Word : citation Zotero -> \autocite, clé lisible (auteur + année)"
ok "$(contient "$TMP/rapport.docx/references.bib" 'Properties of {Concrete}')" oui "Word : citation Zotero -> references.bib"
ok "$(contient "$T" 'french')" oui "Word : langue française détectée"
ok "$(contient "$T" 'secnumdepth}{5}')" oui "Word : sections numérotées"
ok "$(json rapport.docx bibliographie_texte)" 2 "Word : bibliographie tapée repérée (2 entrées)"
ok "$(json rapport.docx source)" docx "Word : format reconnu au contenu"
compiler rapport.docx

ok "$(convertir citations.docx)" 0 "Mendeley et EndNote : conversion réussie"
T="$TMP/citations.docx/main.tex"; B="$TMP/citations.docx/references.bib"
ok "$(contient "$T" '\autocite{neville2011}')$(contient "$B" '@book{neville2011,')" ouioui "Mendeley : citation et référence"
ok "$(contient "$T" '\autocite{neville2011b}')$(contient "$B" '@article{neville2011b,')" ouioui "même auteur, même année : clé distincte (neville2011b)"
ok "$(contient "$T" '\autocite{mehta2014}')$(contient "$B" '@book{mehta2014,')" ouioui "EndNote : citation et référence"
compiler citations.docx

# ODT, RTF, Markdown
ok "$(convertir note.odt)" 0 "ODT envoyé comme .docx : converti"
ok "$(json note.odt source)" odt "ODT : format reconnu au contenu"
ok "$(contient "$TMP/note.odt/main.tex" 'Objet}\label{sec:objet}')" oui "ODT : titres"
compiler note.odt
ok "$(convertir note.rtf)" 0 "RTF : converti"
ok "$(json note.rtf source)" rtf "RTF : format reconnu"
ok "$(convertir note.md input.md)" 0 "Markdown : converti par la route du fork"
ok "$(contient "$TMP/note.md/main.tex" '\section{Objet}\label{sec:objet}')" oui "Markdown : filtre TexLib appliqué"

# PowerPoint -> Beamer
ok "$(convertir soutenance.pptx)" 0 "PowerPoint : converti"
P="$TMP/soutenance.pptx/main.tex"
ok "$(contient "$P" '{beamer}')" oui "PowerPoint : classe beamer"
ok "$(contient "$P" '\note{')" oui "PowerPoint : notes de l'orateur"
ok "$(grep -c 'begin{frame}' "$P")" 4 "PowerPoint : une frame par diapositive"
compiler soutenance.pptx

# PDF
ok "$(convertir article.pdf)" 0 "PDF : texte extrait"
F="$TMP/article.pdf/main.tex"
ok "$(contient "$F" '\subsection{Matériaux}')" oui "PDF : titres numérotés retrouvés"
ok "$(contient "$F" 'conditions de cure')" oui "PDF : paragraphes recollés"
ok "$(json article.pdf source)" pdf "PDF : format reconnu"
ok "$(convertir scan.pdf)" 63 "PDF scanné (sans texte) : refus clair"
ok "$(contient "$TMP/scan.pdf/sortie" 'TEXLIB: PDF sans texte')" oui "PDF scanné : message explicite"

# Hostiles
ok "$(convertir faux.docx)" 63 "exécutable renommé .docx : refusé"
debut=$(date +%s); code=$(convertir bombe.docx); duree=$(( $(date +%s) - debut ))
ok "$([ "$code" != 0 ] && echo refus || echo accepte)" refus "bombe de décompression : arrêtée"
ok "$([ "$duree" -le 75 ] && echo oui || echo "non ($duree s)")" oui "bombe de décompression : dans le délai"
ok "$([ -f "$TMP/bombe.docx/main.tex" ] && [ -s "$TMP/bombe.docx/main.tex" ] && echo produit || echo rien)" rien "bombe de décompression : aucun document produit"

# Export : commande transmise telle quelle au vrai pandoc
mkdir -p "$TMP/export"; chmod 777 "$TMP/export"; printf '\\documentclass{article}\\begin{document}Bonjour.\\end{document}\n' > "$TMP/export/main.tex"
docker run --rm --network none --user 33:33 -e PATH=/usr/local/sbin:/usr/local/bin:/usr/bin:/bin -v "$TMP/export:/compile" -w /compile "$IMAGE" \
  pandoc main.tex --output sortie.docx --from latex --to docx >/dev/null 2>&1
ok "$([ -s "$TMP/export/sortie.docx" ] && echo oui || echo non)" oui "export Word : inchangé"

echo "$((total-echec))/$total tests réussis"
[ "$echec" = 0 ]
