#!/usr/bin/env bash
# Tests d'intégration du mode visiteur, sur une instance démarrée.
# Usage : bash tests/visiteur/parcours.sh [http://localhost:8080]
# Prérequis : conteneurs sharelatex, mongo et redis (noms du Toolkit).
# Les comptes créés sont effacés à la fin (purge forcée).
set -uo pipefail

URL=${1:-http://localhost:8080}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
echec=0; total=0
ok() { total=$((total+1)); if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "ÉCHEC - $3 (attendu $2, obtenu $1)"; echec=$((echec+1)); fi; }
mongo() { docker exec mongo mongosh -quiet sharelatex --eval "$1"; }
redis_raz() { for k in $(docker exec redis redis-cli --scan --pattern 'rate-limit:texlib-*'); do docker exec redis redis-cli DEL "$k" >/dev/null; done; }
purger() {
  MSYS_NO_PATHCONV=1 docker exec -w /overleaf/services/web sharelatex bash -c 'for f in /etc/container_environment/*; do export "$(basename $f)=$(cat $f)"; done; export OVERLEAF_CONFIG=/etc/overleaf/texlib-settings.js; node --input-type=module -e "const m=await import(\"/overleaf/services/web/modules/texlib/app/src/VisitorManager.mjs\"); console.log(\"RESULTAT\", JSON.stringify(await m.default.purger())); process.exit(0)"' 2>/dev/null | grep RESULTAT
}
csrf_page() { curl -s -c "$1" -b "$1" "$URL/modeles" | grep -o 'name="texlib-csrf" content="[^"]*"' | cut -d'"' -f4; }
csrf_projet() { curl -s -b "$1" "$URL/project/$2" | grep -o 'name="ol-csrfToken" content="[^"]*"' | cut -d'"' -f4; }
HOTE=$(echo "$URL" | sed -E 's|^https?://([^/:]+).*|\1|')
# Derrière le proxy de production, nginx limite la création de documents visiteurs (10 par minute
# et par adresse IP) : le test respecte ce rythme au lieu de le contourner.
PAUSE=0; case "$URL" in https://*) PAUSE=7 ;; esac
nouveau() { # nouveau <cookies> <modele> -> code
  sleep "$PAUSE"; local t; t=$(csrf_page "$1"); curl -s -c "$1" -b "$1" -o "$TMP/corps" -w "%{http_code}" -d "_csrf=$t&modele=$2" "$URL/visiteur/nouveau"
}

redis_raz
C="$TMP/c1"

# Création sans rien saisir
ok "$(nouveau "$C" article)" 302 "un visiteur ouvre un modèle sans rien saisir"
ok "$(curl -s -b "$C" "$URL/visiteur/etat" | grep -o '"visiteur":true')" '"visiteur":true' "la session est celle d'un visiteur"
ok "$(curl -s -b "$C" "$URL/visiteur/etat" | grep -o '"joursRestants":30')" '"joursRestants":30' "conservation affichée : 30 jours"
P=$(curl -s -b "$C" "$URL/texlib/api/projets" | grep -o '"id":"[0-9a-f]\{24\}"' | head -1 | cut -d'"' -f4); UID1=$(mongo "print(db.projects.findOne({_id:ObjectId('$P')}).owner_ref.toHexString())")
ok "$(mongo "print(db.users.findOne({_id:ObjectId('$UID1')}).email.endsWith('@visiteur.invalid'))")" true "adresse technique non distribuable"
ok "$(mongo "print(db.projects.findOne({_id:ObjectId('$P')}).rootFolder[0].docs.length)")" 2 "le modèle article apporte main.tex et references.bib"
ok "$(nouveau "$TMP/c0" ../../etc)" 400 "modèle inconnu refusé"
T=$(csrf_page "$TMP/cr"); ok "$(curl -s -c "$TMP/cr" -b "$TMP/cr" -o /dev/null -w '%{http_code}' -d "_csrf=$T&modele=article&site_web=x" "$URL/visiteur/nouveau")" 400 "piège à robots"

# Compilation et retour dans le même navigateur
K=$(csrf_projet "$C" "$P")
ok "$(curl -s -b "$C" -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d '{"check":"silent"}' "$URL/project/$P/compile" | grep -o '"status":"success"')" '"status":"success"' "le visiteur compile"
ok "$(curl -s -b "$C" -o /dev/null -w '%{http_code}' "$URL/project/$P")" 200 "il retrouve son document avec le même cookie"
c=$(curl -s -o /dev/null -w '%{http_code}' "$URL/project/$P"); ok "$([ "$c" != 200 ] && echo refuse)" refuse "sans le cookie, le document n'est pas accessible"

# Interdits : partage et e-mails
for r in "project/$P/invite" "project/$P/share" "project/$P/tokens" "project/$P/transfer-ownership" "user/emails" "user/emails/resend-confirmation-code" "user/password/update" "user/delete"; do
  ok "$(curl -s -b "$C" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K" -X POST "$URL/$r")" 403 "visiteur : POST /$r refusé"
done
ok "$(curl -s -b "$C" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d '{"email":"autre@exemple.test"}' "$URL/user/settings")" 403 "visiteur : changer d'adresse par /user/settings refusé"
ok "$(curl -s -b "$C" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d '{"overallTheme":"light-"}' "$URL/user/settings")" 200 "visiteur : thème jour / nuit de l'éditeur enregistré"
ok "$(curl -s -b "$C" "$URL/project/$P" | grep -o 'fr-json[^"]*\.js' | head -1 | cut -c1-7)" "fr-json" "éditeur en français par défaut"
ok "$(curl -s -b "$C" -H 'Cookie: texlib-langue=en' -b "$C" "$URL/project/$P" | grep -o 'en-json[^"]*\.js' | head -1 | cut -c1-7)" "en-json" "éditeur en anglais avec le bouton EN (cookie texlib-langue)"
ok "$(curl -s -b "$C" "$URL/project/$P" | grep -c 'texlib/static/editeur.js')" 1 "boutons jour / nuit et langue présents dans l'éditeur"
CE="$TMP/cen"; csrf_page "$CE" >/dev/null; printf '%s\tFALSE\t/\tFALSE\t0\ttexlib-langue\ten\n' "$HOTE" >> "$CE"
nouveau "$CE" rapport >/dev/null; E=$(curl -s -b "$CE" "$URL/texlib/api/projets" | grep -o '"id":"[0-9a-f]\{24\}"' | head -1 | cut -d'"' -f4)
ok "$(mongo "print(db.projects.findOne({_id:ObjectId('$E')}).name.split(' ')[0])")" "Report" "en anglais, document nommé en anglais"
# Quotas
k=$(docker exec redis redis-cli --scan --pattern "rate-limit:texlib-visitor-compile:$UID1"); docker exec redis redis-cli SET "$k" 999 KEEPTTL >/dev/null
ok "$(curl -s -b "$C" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d '{}' "$URL/project/$P/compile")" 429 "quota de compilations par heure"
for i in 2 3 4 5; do curl -s -b "$C" -o /dev/null -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d "{\"projectName\":\"q$i\"}" "$URL/project/new"; done
ok "$(curl -s -b "$C" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K" -H 'Content-Type: application/json' -d '{"projectName":"q6"}' "$URL/project/new")" 403 "quota de projets (5)"
redis_raz
for i in 1 2 3 4 5; do nouveau "$TMP/r$i" article >/dev/null; done
ok "$(nouveau "$TMP/r6" article)" 429 "6e session visiteur par IP et par heure refusée"
redis_raz

# Aucun e-mail n'a été mis en file pour le visiteur
ok "$(docker exec sharelatex sh -c "grep -c 'visiteur.invalid' /var/log/overleaf/web.log | tr -d ' '" | grep -c '^0$' || true)" 1 "aucun envoi d'e-mail vers une adresse visiteur dans les journaux"

# Conversion
C2="$TMP/c2"; nouveau "$C2" these >/dev/null; P2=$(curl -s -b "$C2" "$URL/texlib/api/projets" | grep -o '"id":"[0-9a-f]\{24\}"' | head -1 | cut -d'"' -f4); UID2=$(mongo "print(db.projects.findOne({_id:ObjectId('$P2')}).owner_ref.toHexString())"); K2=$(csrf_projet "$C2" "$P2")
H0=$(mongo "print(db.projects.findOne({_id:ObjectId('$P2')}).overleaf.history.id)")
ADR="conversion-$RANDOM$RANDOM@exemple.test"
ok "$(curl -s -b "$C2" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K2" -H 'Content-Type: application/json' -d "{\"email\":\"$ADR\",\"password\":\"court\"}" "$URL/visiteur/garder")" 422 "conversion : mot de passe trop court refusé"
ok "$(curl -s -b "$C2" -H "X-Csrf-Token: $K2" -H 'Content-Type: application/json' -d "{\"email\":\"$ADR\",\"password\":\"${ADR%@*}-1\"}" "$URL/visiteur/garder")" '{"erreurs":["password_email"]}' "conversion : mot de passe tiré de l'adresse refusé, avec un message"
ok "$(mongo "print(db.users.findOne({_id:ObjectId('$UID2')}).email)" | grep -c "$ADR")" 0 "mot de passe refusé : l'adresse n'est pas posée sur le compte"
ok "$(curl -s -b "$C2" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K2" -H 'Content-Type: application/json' -d "{\"email\":\"$ADR\",\"password\":\"phrase-de-test-1\"}" "$URL/visiteur/garder")" 200 "conversion acceptée"
ok "$(mongo "print(db.users.findOne({_id:ObjectId('$UID2')}).email)")" "$ADR" "même identifiant, nouvelle adresse"
ok "$(mongo "print(db.projects.countDocuments({owner_ref:ObjectId('$UID2')}))")" 1 "projet conservé"
ok "$(mongo "print(db.projects.findOne({_id:ObjectId('$P2')}).overleaf.history.id)")" "$H0" "historique conservé"
ok "$(mongo "print(db.texlibVisitors.countDocuments({userId:ObjectId('$UID2')}))")" 0 "plus de fiche visiteur"
ok "$(curl -s -b "$C2" -o /dev/null -w '%{http_code}' -H "X-Csrf-Token: $K2" -X POST "$URL/project/$P2/invite")" 400 "après conversion, le partage n'est plus bloqué par la garde"

# Chaque modèle produit son PDF dès la première compilation (celle que lance l'éditeur à l'ouverture)
redis_raz
for m in article rapport these presentation vide; do
  Cm="$TMP/m-$m"; nouveau "$Cm" "$m" >/dev/null
  Pm=$(curl -s -b "$Cm" "$URL/texlib/api/projets" | grep -o '"id":"[0-9a-f]\{24\}"' | head -1 | cut -d'"' -f4)
  Km=$(csrf_projet "$Cm" "$Pm")
  Rm=$(curl -s -b "$Cm" -H "X-Csrf-Token: $Km" -H 'Content-Type: application/json' -d '{"check":"silent","draft":false}' "$URL/project/$Pm/compile")
  [ -n "${DEBUG:-}" ] && echo "$m: P=$Pm K=${#Km} R=${Rm:0:160}"
  ok "$(echo "$Rm" | grep -o '"status":"success"')$(echo "$Rm" | grep -o '"path":"output.pdf"' | head -1)" '"status":"success""path":"output.pdf"' "modèle $m : PDF dès la première compilation"
done
redis_raz

# Purge
mongo "db.texlibVisitors.updateMany({},{\$set:{expiresAt:new Date(0)}})" >/dev/null
purger >/dev/null
ok "$(mongo "print(db.users.countDocuments({_id:ObjectId('$UID1')}))")" 0 "purge : compte supprimé"
ok "$(mongo "print(db.projects.countDocuments({owner_ref:ObjectId('$UID1')}))")" 0 "purge : projets supprimés"
ok "$(mongo "print(db.deletedProjects.countDocuments({'deleterData.deletedProjectOwnerId':ObjectId('$UID1'),project:{\$ne:null}}))")" 0 "purge : aucune copie conservée"
ok "$(mongo "print(db.users.countDocuments({_id:ObjectId('$UID2')}))")" 1 "purge : le compte converti est épargné"
ok "$(mongo "print(db.texlibVisitors.countDocuments({}))")" 0 "purge : plus aucune fiche expirée"

# Nettoyage du compte converti
mongo "const id=ObjectId('$UID2'); db.projects.deleteMany({owner_ref:id}); db.users.deleteOne({_id:id})" >/dev/null

echo "$((total-echec))/$total réussis"
[ "$echec" = 0 ]
