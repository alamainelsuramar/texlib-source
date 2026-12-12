#!/usr/bin/env bash
# Tests d'intégration du travail à plusieurs (règles du module), sur une instance LOCALE démarrée.
# Usage : bash tests/collaboration/parcours.sh [http://localhost:8080]
# Pas sur la production : les invitations partent par e-mail (adresses @exemple.test, non distribuables).
# Le temps réel, les commentaires et le suivi des modifications viennent du fork : vérifiés à la main
# en C0 (docs/DECISIONS.md). Ici : invitations, plafonds, liens de partage et visiteurs.
# Les comptes et projets créés sont effacés à la fin.
set -uo pipefail

URL=${1:-http://localhost:8080}
case "$URL" in https://*) echo "refusé : ce test envoie des invitations par e-mail, à lancer en local seulement" >&2; exit 2 ;; esac
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
echec=0; total=0
ok() { total=$((total+1)); if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "ÉCHEC - $3 (attendu $2, obtenu $1)"; echec=$((echec+1)); fi; }
mongo() { docker exec mongo mongosh -quiet sharelatex --eval "$1"; }
redis_raz() { for k in $(docker exec redis redis-cli --scan --pattern 'rate-limit:texlib-*'); do docker exec redis redis-cli DEL "$k" >/dev/null; done; }
csrf_page() { curl -s -c "$1" -b "$1" "$URL/${2:-modeles}" | grep -o 'name="texlib-csrf" content="[^"]*"' | cut -d'"' -f4; }
csrf_fork() { curl -s -c "$1" -b "$1" "$URL/project?classique" | grep -o 'name="ol-csrfToken" content="[^"]*"' | cut -d'"' -f4; }
json() { # json <cookies> <méthode> <chemin> [corps] -> code
  local k; k=$(csrf_fork "$1")
  curl -s -b "$1" -c "$1" -o "$TMP/rep" -w '%{http_code}' -X "$2" -H "X-Csrf-Token: $k" -H 'Content-Type: application/json' -H 'Accept: application/json' ${4:+-d "$4"} "$URL$3"
}
inscrire() { # inscrire <cookies> <adresse>
  local t; t=$(csrf_page "$1" inscription)
  curl -s -c "$1" -b "$1" -o /dev/null -w '%{http_code}' --data-urlencode "_csrf=$t" --data-urlencode "email=$2" --data-urlencode "password=phrase-de-test-collab-1" "$URL/inscription"
}

redis_raz
S=$RANDOM$RANDOM
A="$TMP/a"; B="$TMP/b"; V="$TMP/v"
ok "$(inscrire "$A" "collab-a-$S@exemple.test")" 302 "compte A créé"
ok "$(inscrire "$B" "collab-b-$S@exemple.test")" 302 "compte B créé"
ok "$(mongo "print(db.users.findOne({email:'collab-a-$S@exemple.test'}).features.collaborators)")" 10 "nouveau compte : 10 coauteurs en écriture par projet"

ok "$(json "$A" POST /project/new '{"projectName":"Collab test","template":"example"}')" 200 "A crée un projet"
P=$(grep -o '"project_id":"[0-9a-f]\{24\}"' "$TMP/rep" | cut -d'"' -f4)

# Invitation, visible sur le tableau TexLib, puis acceptée
ok "$(json "$A" POST "/project/$P/invite" "{\"email\":\"collab-b-$S@exemple.test\",\"privileges\":\"readAndWrite\"}")" 200 "A invite B"
L=$(curl -s -b "$B" "$URL/texlib/api/projets" | grep -o '"lien":"[^"]*"' | head -1 | cut -d'"' -f4)
ok "$(echo "$L" | grep -c "^/project/$P/invite/token/")" 1 "l'invitation apparaît sur le tableau de B"
ok "$(curl -s -b "$B" -o /dev/null -w '%{http_code}' "$URL$L")" 200 "la page d'acceptation s'ouvre"
ok "$(json "$B" POST "$L/accept")" 302 "B accepte (renvoi vers le projet)"
ok "$(curl -s -b "$B" "$URL/texlib/api/projets" | grep -o "\"id\":\"$P\"" | wc -l | tr -d ' ')" 1 "le projet partagé est dans la liste de B"
ok "$(curl -s -b "$B" "$URL/texlib/api/projets" | grep -c '"invitations":\[\]')" 1 "plus d'invitation en attente"

# Liens de partage
ok "$(json "$A" POST "/project/$P/settings/admin" '{"publicAccessLevel":"tokenBased"}')" 204 "A active le partage par lien"
json "$A" GET "/project/$P/tokens" >/dev/null
RW=$(grep -o '"readAndWrite":"[^"]*"' "$TMP/rep" | cut -d'"' -f4); RO=$(grep -o '"readOnly":"[^"]*"' "$TMP/rep" | cut -d'"' -f4)
t=$(csrf_page "$V"); curl -s -c "$V" -b "$V" -o /dev/null -d "_csrf=$t&modele=article" "$URL/visiteur/nouveau"
ok "$(curl -s -b "$V" -o "$TMP/page" -w '%{http_code}' "$URL/$RW")" 403 "visiteur : le lien en écriture est refusé"
ok "$(grep -q 'Rejoindre ce document' "$TMP/page" && echo oui)" oui "visiteur : page qui propose de créer un compte"
ok "$(json "$V" POST "/$RW/grant" '{}')" 403 "visiteur : rejoindre en écriture refusé côté serveur"
ok "$(curl -s -b "$V" -o "$TMP/page" -w '%{http_code}' "$URL/read/$RO")" 200 "visiteur : le lien en lecture s'ouvre"
ok "$(grep -q 'editeur-visiteur.css' "$TMP/page" && echo oui)" oui "visiteur : page du lien habillée (adresse technique masquée)"
ok "$(json "$V" POST "/read/$RO/grant" '{}')" 200 "visiteur : rejoint en lecture"
ok "$(curl -s -b "$B" -o /dev/null -w '%{http_code}' "$URL/$RW")" 200 "compte : le lien en écriture reste ouvert"

# Plafond d'invitations
redis_raz
for i in $(seq 1 20); do json "$A" POST "/project/$P/invite" "{\"email\":\"collab-x$i-$S@exemple.test\",\"privileges\":\"readOnly\"}" >/dev/null; done
ok "$(json "$A" POST "/project/$P/invite" "{\"email\":\"collab-x21-$S@exemple.test\",\"privileges\":\"readOnly\"}")" 429 "21e invitation de l'heure refusée"
redis_raz

# Nettoyage
VU=$(mongo "const p=db.projects.findOne({_id:ObjectId('$P')}); print(p && p.tokenAccessReadOnly_refs.length ? p.tokenAccessReadOnly_refs[0].toHexString() : '')")
mongo "db.projectInvites.deleteMany({projectId:ObjectId('$P')}); db.notifications.deleteMany({key:/project-invite/, 'messageOpts.projectId':'$P'}); db.projects.deleteMany({_id:ObjectId('$P')}); db.users.deleteMany({email:/^collab-[ab]-$S@/})" >/dev/null
[ -n "$VU" ] && mongo "db.texlibVisitors.updateMany({userId:ObjectId('$VU')},{\$set:{expiresAt:new Date(0)}})" >/dev/null

echo "$((total-echec))/$total réussis"
[ "$echec" = 0 ]
