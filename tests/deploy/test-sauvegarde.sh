#!/usr/bin/env bash
# Test de sauvegarde puis restauration sur une instance démarrée (données de test : la restauration
# remplace les données). Vérifie que comptes, projets, documents, fichiers et sessions reviennent
# à l'identique, et qu'une donnée créée après la sauvegarde disparaît.
# usage : tests/deploy/test-sauvegarde.sh <dossier_toolkit>
set -uo pipefail
TK=${1:?dossier du toolkit}; RACINE=$(cd "$(dirname "$0")/../.." && pwd)
DEST=$(mktemp -d); trap 'rm -rf "$DEST"' EXIT
echec=0; total=0
ok() { total=$((total+1)); if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "ÉCHEC - $3 (attendu $2, obtenu $1)"; echec=$((echec+1)); fi; }
compter() { docker exec mongo mongosh -quiet sharelatex --eval 'print([db.users.countDocuments(),db.projects.countDocuments(),db.docs.countDocuments(),db.texlibVisitors.countDocuments()].join("/"))'; }
dans() { docker exec sharelatex sh -c "$1"; }
attendre() { for _ in $(seq 1 90); do [ "$(dans 'curl -s -o /dev/null -w %{http_code} http://localhost/modeles')" = 200 ] && return 0; sleep 3; done; return 1; }

# Une session visiteur avant la sauvegarde
dans 'rm -f /tmp/cs; t=$(curl -s -c /tmp/cs -b /tmp/cs http://localhost/modeles | grep -o "name=\"texlib-csrf\" content=\"[^\"]*\"" | cut -d\" -f4); curl -s -c /tmp/cs -b /tmp/cs -o /dev/null -d "_csrf=$t&modele=article" http://localhost/visiteur/nouveau'
AVANT=$(compter)
FICHIERS=$(dans 'find /var/lib/overleaf/data/user_files /var/lib/overleaf/data/history -type f 2>/dev/null | wc -l')

bash "$RACINE/deploy/sauvegarde.sh" "$TK" "$DEST" 3 >/dev/null
ok "$(ls "$DEST" | grep -c '\.tar\.enc$')" 1 "une archive chiffrée est produite"
ok "$(head -c 8 "$DEST"/*.tar.enc)" "Salted__" "l'archive est chiffrée (en-tête OpenSSL)"

# Une donnée créée après la sauvegarde doit disparaître
docker exec mongo mongosh -quiet sharelatex --eval 'db.users.insertOne({email:"apres-sauvegarde@exemple.test"})' >/dev/null

TEXLIB_RESTAURER_SANS_CONFIRMER=oui TEXLIB_DEMARRER=non bash "$RACINE/deploy/restauration.sh" "$TK" "$DEST"/*.tar.enc >/dev/null
(cd "$TK" && bin/docker-compose start sharelatex >/dev/null 2>&1)
attendre; ok $? 0 "l'application redémarre après restauration"

ok "$(compter)" "$AVANT" "comptes, projets, documents et visiteurs identiques"
ok "$(dans 'find /var/lib/overleaf/data/user_files /var/lib/overleaf/data/history -type f 2>/dev/null | wc -l')" "$FICHIERS" "fichiers et historique identiques"
ok "$(docker exec mongo mongosh -quiet sharelatex --eval 'print(db.users.countDocuments({email:"apres-sauvegarde@exemple.test"}))')" 0 "la donnée postérieure a disparu"
ok "$(dans 'curl -s -b /tmp/cs http://localhost/visiteur/etat' | grep -o '"visiteur":true')" '"visiteur":true' "la session du visiteur est restaurée"

echo "x" > "$DEST/mauvaise.cle"
TEXLIB_RESTAURER_SANS_CONFIRMER=oui TEXLIB_DEMARRER=non bash "$RACINE/deploy/restauration.sh" "$TK" "$DEST"/*.tar.enc "$DEST/mauvaise.cle" >/dev/null 2>&1
code=$?; ok "$([ $code -ne 0 ] && echo refus)" refus "une mauvaise clé est refusée"
ok "$(compter)" "$AVANT" "après un refus, rien n'a changé"

rm -rf "$TK"/data/*.avant-restauration-*
echo "$((total-echec))/$total réussis"; [ "$echec" = 0 ]
