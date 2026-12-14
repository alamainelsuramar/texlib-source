#!/usr/bin/env bash
# Entretien quotidien du disque du serveur (cron, 3 h 30, après la sauvegarde de 2 h 15).
# Ne retire que ce qui se recrée seul : images Docker orphelines, conteneurs de compilation
# arrêtés (« project-* », recréés à la compilation suivante), cache apt, journaux système au-delà de 200 Mo.
# Ne touche jamais aux conteneurs sharelatex, mongo, redis, ni aux images utilisées, ni aux données.
# Écrit l'état dans /var/log/texlib-disque.log (lu par le poste, deploy/poste/surveiller-disque.ps1).
# Usage : sudo deploy/entretien-disque.sh [seuil_alerte_pourcent, défaut 80]
set -uo pipefail
SEUIL=${1:-80}
JOURNAL=/var/log/texlib-disque.log
occupe() { df --output=pcent / | tail -1 | tr -dc '0-9'; }
libre() { df -h --output=avail / | tail -1 | tr -d ' '; }

avant=$(occupe)
docker image prune -f >/dev/null 2>&1
ids=$(docker ps -a --filter status=exited --filter 'name=^project-' -q)
[ -n "$ids" ] && docker rm $ids >/dev/null 2>&1
apt-get clean >/dev/null 2>&1
journalctl --vacuum-size=200M >/dev/null 2>&1
apres=$(occupe)

etat=OK
[ "$apres" -ge "$SEUIL" ] && etat=ALERTE
echo "$(date -u +%FT%TZ) $etat disque ${apres}% (avant entretien ${avant}%), libre $(libre)" >> "$JOURNAL"
[ "$etat" = OK ]
