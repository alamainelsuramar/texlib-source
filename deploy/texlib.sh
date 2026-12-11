#!/usr/bin/env bash
# Pilote l'instance. Le démarrage passe toujours par le garde-fou de cloisonnement,
# avant et après le lancement ; en cas d'échec après lancement, l'instance est arrêtée.
# Usage : deploy/texlib.sh <dossier d'installation> up|stop|status|logs [service]
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
CIBLE=${1:?dossier d’installation attendu}
ACTION=${2:-status}
TK="$CIBLE/overleaf-toolkit"

case "$ACTION" in
  up)
    "$ICI/garde-cloisonnement.sh" "$TK"
    (cd "$TK" && bin/up -d)
    for _ in $(seq 1 60); do docker inspect sharelatex >/dev/null 2>&1 && break; sleep 2; done
    if ! "$ICI/garde-cloisonnement.sh" "$TK" --apres-demarrage; then
      echo "Arrêt de l'instance : cloisonnement non vérifié." >&2
      (cd "$TK" && bin/stop)
      exit 1
    fi
    ;;
  stop) (cd "$TK" && bin/stop) ;;
  status) (cd "$TK" && bin/docker-compose ps) ;;
  logs) (cd "$TK" && bin/logs -f "${3:-web}") ;;
  *) echo "Action inconnue : $ACTION" >&2; exit 2 ;;
esac
