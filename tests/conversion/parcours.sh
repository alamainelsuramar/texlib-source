#!/usr/bin/env bash
# Parcours de l'import de documents, sur une instance démarrée (conversions activées).
# Usage : bash tests/conversion/parcours.sh [http://localhost:8080]
# Prérequis : conteneurs sharelatex, mongo et redis (noms du Toolkit) ; image de conversion construite.
# Les visiteurs et le compte créés sont effacés à la fin.
set -uo pipefail
URL=${1:-http://localhost:8080}
RACINE=$(cd "$(dirname "$0")/../.." && pwd)
DOCS="$RACINE/tests/conversion/documents"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
echec=0; total=0
ok() { total=$((total+1)); if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "ÉCHEC - $3 (attendu $2, obtenu $1)"; echec=$((echec+1)); fi; }
mongo() { MSYS_NO_PATHCONV=1 docker exec mongo mongosh --quiet sharelatex --eval "$1"; }
redis_raz() { for k in $(docker exec redis redis-cli --scan --pattern 'rate-limit:texlib-*'); do docker exec redis redis-cli DEL "$k" >/dev/null; done; }
purger() {
  MSYS_NO_PATHCONV=1 docker exec -w /overleaf/services/web sharelatex bash -c 'for f in /etc/container_environment/*; do export "$(basename $f)=$(cat $f)"; done; export OVERLEAF_CONFIG=/etc/overleaf/texlib-settings.js; node --input-type=module -e "const m=await import(\"/overleaf/services/web/modules/texlib/app/src/VisitorManager.mjs\"); await m.default.purger(); process.exit(0)"' >/dev/null 2>&1
}
csrf() { curl -s -c "$1" -b "$1" "$URL/tableau" | grep -o 'name="texlib-csrf" content="[^"]*"' | cut -d'"' -f4; }
visiteur() { # visiteur <cookies> : nouvelle session visiteur (un document vide)
  local t; t=$(curl -s -c "$1" -b "$1" "$URL/modeles" | grep -o 'name="texlib-csrf" content="[^"]*"' | cut -d'"' -f4)
  curl -s -c "$1" -b "$1" -o /dev/null -d "_csrf=$t&modele=vide" "$URL/visiteur/nouveau"
}
importer() { # importer <cookies> <fichier> [modèle] -> code HTTP ; réponse dans $TMP/r
  curl -s -b "$1" -o "$TMP/r" -w '%{http_code}' -H "X-Csrf-Token: $(csrf "$1")" -H 'Accept: application/json' \
    -F "modele=${3:-article}" -F "qqfile=@$2" "$URL/project/new/importer"
}
champ() { grep -o "\"$1\":\"[^\"]*\"" "$TMP/r" | head -1 | cut -d'"' -f4; }
docs() { mongo "const p=db.projects.findOne({_id:ObjectId('$1')}); print(p.rootFolder[0].docs.map(d=>d.name).sort().join(','))"; }
moi() { mongo "print(db.projects.findOne({_id:ObjectId('$1')}).owner_ref.toHexString())"; }

redis_raz
A="$TMP/a"; visiteur "$A"
ok "$(curl -s -b "$A" "$URL/texlib/api/import" | grep -o '"actif":true,"maxMo":10,"visiteur":true,"parHeure":5')" '"actif":true,"maxMo":10,"visiteur":true,"parHeure":5' "visiteur : import ouvert, 10 Mo, 5 par heure"
ok "$(curl -s "$URL/texlib/api/import")" '{"actif":false}' "sans session : pas d'import"

# Word -> Article, puis compilation
ok "$(importer "$A" "$DOCS/rapport.docx" article)" 200 "Word : importé"
P=$(champ project_id); UA=$(moi "$P")
ok "$(champ format)/$(champ modele)" docx/article "Word : format reconnu, modèle Article"
ok "$(docs "$P")" "CONVERSION.md,main.tex,references.bib,texlib-import.sty" "Word : main.tex, rapport, bibliographie, paquet d'import"
ok "$(mongo "print(db.projects.findOne({_id:ObjectId('$P')}).compiler)")" lualatex "Word : compilateur LuaLaTeX"
ok "$(grep -o '1 citation vers references.bib' "$TMP/r")" "1 citation vers references.bib" "Word : rapport renvoyé à l'écran"
K=$(curl -s -b "$A" "$URL/project/$P" | grep -o 'name="ol-csrfToken" content="[^"]*"' | cut -d'"' -f4)
R=$(curl -s -b "$A" -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d '{"check":"silent","draft":false}' "$URL/project/$P/compile")
ok "$(echo "$R" | grep -o '"status":"success"')$(echo "$R" | grep -o '"path":"output.pdf"' | head -1)$(echo "$R" | grep -o '"path":"output.bbl"' | head -1)" '"status":"success""path":"output.pdf""path":"output.bbl"' "Word : le projet importé compile, bibliographie comprise"

ok "$(curl -s -b "$A" -o /dev/null -w '%{http_code}' "$URL/project/$P/download/conversion/docx")" 200 "export Word du projet importé"
ok "$(importer "$A" "$DOCS/soutenance.pptx" article)" 200 "PowerPoint : importé"
ok "$(champ format)/$(champ modele)" pptx/presentation "PowerPoint : modèle Présentation imposé"
ok "$(importer "$A" "$DOCS/article.pdf" rapport)" 200 "PDF : importé"
ok "$(champ modele)" rapport "PDF : modèle Rapport"
ok "$(grep -o 'seul le texte est récupéré' "$TMP/r")" "seul le texte est récupéré" "PDF : l'écran prévient que seul le texte est repris"

# Refus
ok "$(importer "$A" "$DOCS/faux.docx")" 422 "exécutable renommé .docx : refusé"
ok "$(champ erreur)" format "exécutable : erreur « format »"
ok "$(importer "$A" "$DOCS/scan.pdf")" 429 "visiteur : 6e conversion de l'heure refusée (l'export compte)"
ok "$(champ erreur)" quota_imports "visiteur : erreur « quota_imports »"

redis_raz
B="$TMP/b"; visiteur "$B"; UB=""
ok "$(importer "$B" "$DOCS/note.odt" these)" 200 "ODT : importé (modèle Thèse)"
UB=$(moi "$(champ project_id)")
ok "$(importer "$B" "$DOCS/scan.pdf")" 422 "PDF scanné : refusé"
ok "$(champ erreur)" pdf_sans_texte "PDF scanné : erreur explicite"
ok "$(importer "$B" "$DOCS/note.rtf" tel-quel)" 200 "RTF : importé tel quel"
ok "$(docs "$(champ project_id)")" "CONVERSION.md,main.tex,texlib-import.sty" "tel quel : préambule de Pandoc gardé, seul le paquet d'appoint est ajouté"
ok "$(importer "$B" "$DOCS/note.md")" 200 "Markdown : importé"
head -c $((11 * 1024 * 1024)) /dev/zero > "$TMP/gros.pdf"
ok "$(importer "$B" "$TMP/gros.pdf")" 413 "visiteur : fichier de 11 Mo refusé"
debut=$(date +%s)
ok "$(importer "$B" "$DOCS/bombe.docx")" 422 "bombe de décompression : refusée"
ok "$([ $(( $(date +%s) - debut )) -le 90 ] && echo oui)" oui "bombe de décompression : réponse dans le délai"
ok "$(docker ps -a --filter ancestor=texlib/pandoc:0.1.0 -q | wc -l | tr -d ' ')" 0 "aucun conteneur de conversion ne reste"
ok "$(curl -s -o /dev/null -w '%{http_code}' -b "$B" "$URL/tableau")" 200 "le site répond après la bombe"
redis_raz # plafond horaire remis à zéro : on teste ici le quota de documents
ok "$(importer "$B" "$DOCS/rapport.docx")" 200 "visiteur : 5e document importé"
ok "$(importer "$B" "$DOCS/rapport.docx")" 403 "visiteur : quota de 5 documents appliqué à l'import"

# Entrée « Importer un document » de /modeles : session sans compte, aucun document vide créé
redis_raz
E="$TMP/e"; t=$(curl -s -c "$E" -b "$E" "$URL/modeles" | grep -o 'name="texlib-csrf" content="[^"]*"' | cut -d'"' -f4)
ok "$(curl -s -c "$E" -b "$E" -o /dev/null -w '%{redirect_url}' -d "_csrf=$t&modele=importer" "$URL/visiteur/nouveau" | sed 's|^https\?://[^/]*||')" "/tableau#importer-document" "/modeles : « Importer un document » ouvre la fenêtre d'import"
ok "$(curl -s -b "$E" "$URL/texlib/api/projets" | grep -c '"id":"[0-9a-f]\{24\}"')" 0 "/modeles : aucun document vide créé"
ok "$(importer "$E" "$DOCS/note.odt")" 200 "/modeles : premier document de la session, importé"
UE=$(moi "$(champ project_id)")

# Routes d'import du fork : fermées
T=$(csrf "$B")
ok "$(curl -s -b "$B" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $T" -F name=x -F "qqfile=@$DOCS/note.md" "$URL/project/new/import-document?type=markdown")" 403 "route d'import du fork fermée"
ok "$(curl -s -b "$B" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $T" -F name=x -F "qqfile=@$DOCS/rapport.docx" "$URL/project/new/import-docx")" 403 "ancienne route d'import du fork fermée"

# Compte : plafond de 25 Mo
redis_raz
C="$TMP/c"; visiteur "$C"; T=$(csrf "$C"); S=$(date +%s%N | tail -c 7)
curl -s -b "$C" -c "$C" -o "$TMP/g" -H "X-Csrf-Token: $T" -H 'Content-Type: application/json' -d "{\"email\":\"import-$S@texlib.test\",\"password\":\"phrase-de-test-1\"}" "$URL/visiteur/garder"
grep -q "\"ok\":true" "$TMP/g" || echo "conversion du visiteur : $(cat "$TMP/g")"
ok "$(curl -s -b "$C" "$URL/texlib/api/import" | grep -o '"maxMo":25,"visiteur":false,"parHeure":20')" '"maxMo":25,"visiteur":false,"parHeure":20' "compte : 25 Mo, 20 par heure"
ok "$(importer "$C" "$TMP/gros.pdf")" 422 "compte : 11 Mo acceptés à l'envoi (puis refusés : ni texte ni PDF valide)"

# Nettoyage
mongo "db.texlibVisitors.updateMany({userId:{\$in:[ObjectId('$UA'),ObjectId('$UB'),ObjectId('$UE')]}},{\$set:{expiresAt:new Date(0)}})" >/dev/null
purger
ok "$(mongo "print(db.users.countDocuments({_id:{\$in:[ObjectId('$UA'),ObjectId('$UB'),ObjectId('$UE')]}}))")" 0 "visiteurs d'essai purgés"
mongo "const u=db.users.findOne({email:'import-$S@texlib.test'}); if(u){db.projects.deleteMany({owner_ref:u._id}); db.users.deleteOne({_id:u._id})}" >/dev/null
redis_raz

echo "$((total-echec))/$total réussis"
[ "$echec" = 0 ]
