#!/usr/bin/env bash
# Phase 0 : prépare le Toolkit dans la VM Docker (chemin /var/lib/texlib),
# pour que les chemins vus par l'application soient ceux du démon Docker.
# Lancé dans un conteneur qui monte /var/lib/texlib au même chemin.
set -euo pipefail
ROOT=/var/lib/texlib/toolkit
mkdir -p "$ROOT"
cp -r /src/toolkit/. "$ROOT/"
cd "$ROOT"
[ -f config/overleaf.rc ] || bin/init
sed -i 's/^SERVER_PRO=.*/SERVER_PRO=true/; s/^SIBLING_CONTAINERS_ENABLED=.*/SIBLING_CONTAINERS_ENABLED=true/; s/^OVERLEAF_LISTEN_IP=.*/OVERLEAF_LISTEN_IP=0.0.0.0/; s/^OVERLEAF_PORT=.*/OVERLEAF_PORT=8080/' config/overleaf.rc
grep -q '^SIBLING_CONTAINERS_PULL=' config/overleaf.rc || echo 'SIBLING_CONTAINERS_PULL=false' >> config/overleaf.rc
cp /src/phase0/docker-compose.override.yml config/
# Variables de test (aucune valeur de production)
grep -v '^#' /src/phase0/variables.env.phase0 | while IFS= read -r line; do
  [ -z "$line" ] && continue
  key=${line%%=*}
  sed -i "/^$key=/d" config/variables.env
  echo "$line" >> config/variables.env
done
grep -v '^#' config/overleaf.rc | grep .
grep -v '^#' config/variables.env | grep . | sed 's/\(SECRET=\).*/\1***/'
