#!/bin/sh
# Enveloppe TexLib, placée devant le vrai pandoc (/usr/local/sbin vient en tête du PATH que le
# service de compilation du fork impose au conteneur : DockerRunner.mjs). Aucune retouche du cœur.
#
# Import (le fork lance « pandoc input.docx … » ou « pandoc input.md … ») :
#   - reconnaît le format au contenu, pas au nom : Word, ODT, RTF, PowerPoint, PDF ; refuse le reste ;
#   - ajoute le filtre TexLib (structuration, statistiques), --wrap=none, la numérotation ;
#   - PowerPoint -> Beamer ; PDF -> texte (pdftotext) puis document ;
#   - Word : citations Zotero, Mendeley, EndNote -> references.bib et \autocite (au lieu de --citeproc).
# Export et toute autre commande : transmises telles quelles.
set -u
REEL=/usr/local/bin/pandoc
FILTRE="--lua-filter=/opt/texlib/cles.lua --lua-filter=/opt/texlib/texlib.lua"
COMMUN="--output main.tex --standalone --extract-media=. --wrap=none $FILTRE"

# Code 63 : erreur « présentable » pour le fork (ConversionError.USER_FACING_ERRORS, clsi/app/js/Errors.js) :
# le message parvient alors au module, qui l'explique à la personne.
erreur() { echo "TEXLIB: $1" >&2; exit 63; }

case "${1:-}" in
  input.md)
    exec $REEL input.md --from markdown --to latex $COMMUN --number-sections -M texlib-source=markdown ;;
  input.docx) ;;
  *) exec $REEL "$@" ;;
esac

ENTETE=$(head -c 5 input.docx | tr -d '\0')
case "$ENTETE" in
  %PDF-*) FMT=pdf ;;
  '{\rtf'*) FMT=rtf ;;
  PK*)
    LISTE=$(unzip -Z1 input.docx 2>/dev/null) || erreur "archive illisible"
    if echo "$LISTE" | grep -qx 'ppt/presentation.xml'; then FMT=pptx
    elif echo "$LISTE" | grep -qx 'word/document.xml'; then FMT=docx
    elif unzip -p input.docx mimetype 2>/dev/null | grep -qx 'application/vnd.oasis.opendocument.text'; then FMT=odt
    else erreur "format non reconnu"; fi ;;
  *) erreur "format non reconnu" ;;
esac

case "$FMT" in
  docx)
    $REEL input.docx --from docx+citations --lua-filter=/opt/texlib/cles.lua --to biblatex --output references.bib 2>/dev/null
    BIB=""
    if [ -s references.bib ] && grep -q '^@' references.bib; then BIB="-M bibliography=references.bib"; else rm -f references.bib; fi
    exec $REEL input.docx --from docx+citations --to latex --biblatex $BIB $COMMUN --number-sections -M texlib-source=docx ;;
  odt|rtf)
    exec $REEL input.docx --from $FMT --to latex $COMMUN --number-sections -M texlib-source=$FMT ;;
  pptx)
    exec $REEL input.docx --from pptx --to beamer $COMMUN -M texlib-source=pptx ;;
  pdf)
    pdftotext -enc UTF-8 -nopgbrk input.docx texte.txt 2>/dev/null || erreur "PDF illisible"
    if [ "$(tr -d '[:space:]' < texte.txt | wc -c)" -lt 20 ]; then rm -f texte.txt; erreur "PDF sans texte (document scanné ?)"; fi
    $REEL texte.txt --from /opt/texlib/texte.lua --to latex $COMMUN --number-sections -M texlib-source=pdf
    CODE=$?; rm -f texte.txt; exit $CODE ;;
esac
