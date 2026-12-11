#!/usr/bin/env bash
# Poste Windows : reconstruit l'image TexLib, recrée le conteneur et attend l'application.
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -q -f image/Dockerfile -t texlib/texlib:dev . >/dev/null
MSYS_NO_PATHCONV=1 docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v /var/lib/texlib:/var/lib/texlib -w /var/lib/texlib/toolkit docker:cli sh -c "apk add -q --no-cache bash coreutils sed grep findutils util-linux >/dev/null && bin/docker-compose up -d --force-recreate sharelatex" >/dev/null 2>&1
for i in $(seq 1 60); do [ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/modeles)" = 200 ] && { echo "prêt"; exit 0; }; sleep 5; done
echo "l'application ne répond pas" >&2; exit 1
