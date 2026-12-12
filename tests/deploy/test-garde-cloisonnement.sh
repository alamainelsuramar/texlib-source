#!/usr/bin/env bash
# Tests du garde-fou de cloisonnement : chaque règle doit provoquer un refus.
# Usage : tests/deploy/test-garde-cloisonnement.sh
set -uo pipefail
RACINE=$(cd "$(dirname "$0")/../.." && pwd)
GARDE="$RACINE/deploy/garde-cloisonnement.sh"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
echec=0; total=0

preparer() {
  rm -rf "$TMP/tk"; mkdir -p "$TMP/tk/config"
  cp "$RACINE/deploy/config/overleaf.rc.example" "$TMP/tk/config/overleaf.rc"
  cp "$RACINE/deploy/config/variables.env.example" "$TMP/tk/config/variables.env"
  sed -i 's|^OVERLEAF_INVITE_TOKEN_SECRET=.*|OVERLEAF_INVITE_TOKEN_SECRET=secret-de-test|' "$TMP/tk/config/variables.env"
  sed -i 's|^OVERLEAF_SESSION_SECRET=.*|OVERLEAF_SESSION_SECRET=session-de-test|' "$TMP/tk/config/variables.env"
}
attendu() { # attendu <0|1> <nom>
  total=$((total+1))
  bash "$GARDE" "$TMP/tk" >/dev/null 2>"$TMP/err"; code=$?
  if [ "$code" = "$1" ]; then echo "ok   - $2"; else echo "ÉCHEC - $2 (code $code) $(cat "$TMP/err")"; echec=$((echec+1)); fi
}

preparer; attendu 0 "configuration d'exemple conforme"
preparer; sed -i 's/^SERVER_PRO=.*/SERVER_PRO=false/' "$TMP/tk/config/overleaf.rc"; attendu 1 "refus si SERVER_PRO=false"
preparer; sed -i '/^SERVER_PRO=/d' "$TMP/tk/config/overleaf.rc"; attendu 1 "refus si SERVER_PRO absent"
preparer; sed -i 's/^SIBLING_CONTAINERS_ENABLED=.*/SIBLING_CONTAINERS_ENABLED=false/' "$TMP/tk/config/overleaf.rc"; attendu 1 "refus si SIBLING_CONTAINERS_ENABLED=false"
preparer; sed -i 's/^ALL_TEX_LIVE_DOCKER_IMAGES=.*/ALL_TEX_LIVE_DOCKER_IMAGES=/' "$TMP/tk/config/variables.env"; attendu 1 "refus si aucune image TeX Live"
preparer; echo 'TEX_COMPILER_EXTRA_FLAGS=-shell-escape -file-line-error' >> "$TMP/tk/config/variables.env"; attendu 1 "refus si -shell-escape"
preparer; echo 'SANDBOXED_COMPILES=false' >> "$TMP/tk/config/variables.env"; attendu 1 "refus si SANDBOXED_COMPILES=false"
preparer; echo 'DOCKER_RUNNER="false"' >> "$TMP/tk/config/variables.env"; attendu 1 "refus si DOCKER_RUNNER=false"
preparer; sed -i 's|^OVERLEAF_INVITE_TOKEN_SECRET=.*|OVERLEAF_INVITE_TOKEN_SECRET=|' "$TMP/tk/config/variables.env"; attendu 1 "refus si secret vide"
preparer; sed -i 's|^OVERLEAF_SITE_URL=.*|OVERLEAF_SITE_URL=https://texlib.test|' "$TMP/tk/config/variables.env"; attendu 1 "refus : HTTPS sans cookie sécurisé ni proxy de confiance"
preparer; sed -i 's|^OVERLEAF_SITE_URL=.*|OVERLEAF_SITE_URL=https://texlib.test|; s|^#OVERLEAF_SECURE_COOKIE=|OVERLEAF_SECURE_COOKIE=|' "$TMP/tk/config/variables.env"; attendu 1 "refus : HTTPS sans proxy de confiance"
preparer; sed -i 's|^OVERLEAF_SITE_URL=.*|OVERLEAF_SITE_URL=https://texlib.test|; s|^#OVERLEAF_SECURE_COOKIE=|OVERLEAF_SECURE_COOKIE=|; s|^#OVERLEAF_TRUSTED_PROXY_IPS=|OVERLEAF_TRUSTED_PROXY_IPS=|' "$TMP/tk/config/variables.env"; attendu 0 "HTTPS correctement réglé accepté"
preparer; sed -i '/^ALLOWED_COMPILE_GROUPS=/d' "$TMP/tk/config/variables.env"; attendu 1 "refus sans ALLOWED_COMPILE_GROUPS"
preparer; sed -i '/^COMPILE_GROUP_DOCKER_CONFIGS=/d' "$TMP/tk/config/variables.env"; attendu 1 "refus sans limite de processus"
preparer; sed -i 's|^OVERLEAF_SESSION_SECRET=.*|OVERLEAF_SESSION_SECRET=|' "$TMP/tk/config/variables.env"; attendu 1 "refus si secret de session vide"
preparer; rm "$TMP/tk/config/overleaf.rc"; attendu 1 "refus si overleaf.rc absent"
V="$TMP/tk/config/variables.env"
preparer; sed -i '/^PANDOC_IMAGE=/d' "$V"; attendu 1 "conversions : refus sans PANDOC_IMAGE"
preparer; sed -i 's|^PANDOC_IMAGE=.*|PANDOC_IMAGE=quay.io/sharelatex/pandoc:3.9|' "$V"; attendu 1 "conversions : refus d'une image autre que TexLib"
preparer; sed -i 's|,"conversions":{[^}]*}||' "$V"; attendu 1 "conversions : refus sans limites du groupe conversions"
preparer; sed -i 's|"HostConfig.PidsLimit":64||; s|,}|}|' "$V"; attendu 1 "conversions : refus sans limite de processus"
preparer; sed -i 's|"HostConfig.AutoRemove":true,||' "$V"; attendu 1 "conversions : refus sans suppression des conteneurs"
preparer; sed -i 's|,"conversions":{[^}]*}||; s|^PANDOC_IMAGE=.*||; s|^ENABLE_PANDOC_CONVERSIONS=.*|ENABLE_PANDOC_CONVERSIONS=false|' "$V"; attendu 0 "conversions désactivées : pas d'exigence"
grep -q "^PANDOC_IMAGE=$(grep '^TEXLIB_PANDOC_IMAGE=' "$RACINE/deploy/versions.env" | cut -d= -f2)$" "$RACINE/deploy/config/variables.env.example"
total=$((total+1)); if [ $? = 0 ]; then echo "ok   - PANDOC_IMAGE de l'exemple = TEXLIB_PANDOC_IMAGE de versions.env"; else echo "ÉCHEC - PANDOC_IMAGE et versions.env divergent"; echec=$((echec+1)); fi

echo "$((total-echec))/$total tests réussis"
[ "$echec" = 0 ]
