#!/usr/bin/env bash
# Entretien quotidien du disque du serveur (cron, 3 h 30, après la sauvegarde de 2 h 15).
# Ne retire que ce qui se recrée seul : images Docker orphelines, conteneurs de compilation
# arrêtés (« project-* », recréés à la compilation suivante), cache apt, journaux système au-delà de 200 Mo.
# Ne touche jamais aux conteneurs sharelatex, mongo, redis, ni aux images utilisées, ni aux données.
# Écrit l'état dans /var/log/texlib-disque.log (lu par le poste, deploy/poste/surveiller-disque.ps1).
# Au-delà du seuil, prévient OVERLEAF_ADMIN_EMAIL par e-mail (réglages SMTP de TexLib) : l'alerte ne dépend pas du poste.
# Usage : sudo deploy/entretien-disque.sh [seuil_alerte_pourcent, défaut 80] [dossier d'installation, défaut /srv/texlib]
set -uo pipefail
SEUIL=${1:-80}
TK=${2:-/srv/texlib}/overleaf-toolkit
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
[ "$etat" = OK ] && exit 0

detail=$(du -xsh /srv/texlib /srv/sauvegardes /var/log /var/lib/docker /var/lib/containerd 2>/dev/null)
if python3 - "$TK" "$apres" "$(libre)" "$SEUIL" "$detail" <<'PY'
import smtplib, ssl, sys
from email.message import EmailMessage
tk, pct, libre, seuil, detail = sys.argv[1:]
v = dict(l.strip().split('=', 1) for l in open(f'{tk}/config/variables.env', encoding='utf-8')
         if '=' in l and not l.lstrip().startswith('#'))
m = EmailMessage()
m['From'] = v['OVERLEAF_EMAIL_FROM_ADDRESS']
m['To'] = v['OVERLEAF_ADMIN_EMAIL']
m['Subject'] = f'TexLib : disque du serveur à {pct} %'
m.set_content(f'''Le disque du serveur texlib.fr est occupé à {pct} % (seuil : {seuil} %). Il reste {libre}.
Le nettoyage automatique est déjà passé ; une action est nécessaire.

Place occupée :
{detail}

Demander à Claude de libérer de la place (docs/PASSATION.md, « Disque »).
''')
cle = open(f'{tk}/data/overleaf/smtp.pass', encoding='utf-8').read().strip()
with smtplib.SMTP_SSL(v['OVERLEAF_EMAIL_SMTP_HOST'], int(v['OVERLEAF_EMAIL_SMTP_PORT']),
                      context=ssl.create_default_context(), timeout=30) as s:
    s.login(v['OVERLEAF_EMAIL_SMTP_USER'], cle)
    s.send_message(m)
PY
then echo "$(date -u +%FT%TZ) alerte envoyée par e-mail" >> "$JOURNAL"
else echo "$(date -u +%FT%TZ) ÉCHEC de l'envoi de l'alerte par e-mail" >> "$JOURNAL"
fi
exit 1
