#!/usr/bin/env bash
# Active l'envoi des e-mails de TexLib (mot de passe oublié) par Resend, comme XAMLAB.
# La réception passe par les redirections OVH contact@ et support@texlib.fr vers la boîte du responsable.
# La clé API Resend est saisie ici, au clavier, sans écho : elle ne passe ni par le dépôt
# ni par la ligne de commande. Il est rangé dans data/overleaf/smtp.pass (droits 600),
# lu par le conteneur sous /var/lib/overleaf/smtp.pass (OVERLEAF_EMAIL_SMTP_PASS_FILE).
# Réglages SMTP : resend.com/docs/send-with-smtp (smtp.resend.com, 465 SSL/TLS, utilisateur « resend »).
# Usage (sur le serveur) : sudo deploy/activer-email.sh /srv/texlib [adresse, défaut contact@texlib.fr]
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
CIBLE=${1:?dossier d’installation attendu}
ADRESSE=${2:-contact@texlib.fr}
TK="$CIBLE/overleaf-toolkit"
V="$TK/config/variables.env"
read -rsp "Clé API Resend (envoi depuis $ADRESSE) : " MDP; echo
[ -n "$MDP" ] || { echo "Clé vide : rien n'est changé." >&2; exit 1; }
F="$TK/data/overleaf/smtp.pass"
(umask 077; printf '%s' "$MDP" > "$F")
# Lisible par l'application seule (www-data dans le conteneur, propriétaire des données).
chown "$(stat -c %u:%g "$TK/data/overleaf/data" 2>/dev/null || echo 33:33)" "$F"; chmod 400 "$F"
unset MDP
def() { if grep -q "^$1=" "$V"; then sed -i "s|^$1=.*|$1=$2|" "$V"; else echo "$1=$2" >> "$V"; fi; }
def OVERLEAF_EMAIL_FROM_ADDRESS "TexLib <$ADRESSE>"
def OVERLEAF_EMAIL_REPLY_TO "$ADRESSE"
def OVERLEAF_EMAIL_SMTP_HOST smtp.resend.com
def OVERLEAF_EMAIL_SMTP_PORT 465
def OVERLEAF_EMAIL_SMTP_SECURE true
def OVERLEAF_EMAIL_SMTP_USER resend
def OVERLEAF_EMAIL_SMTP_PASS_FILE /var/lib/overleaf/smtp.pass
"$ICI/texlib.sh" "$CIBLE" up < /dev/null | tail -1
echo "E-mails activés pour $ADRESSE."
