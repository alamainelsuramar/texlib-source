# Image TexLib : image du fork + module texlib + modèles. Aucune modification du cœur.
ARG BASE_IMAGE=overleafcep/sharelatex:6.3.4-ext-v5.2
FROM ${BASE_IMAGE}

COPY module/texlib /overleaf/services/web/modules/texlib
COPY templates /overleaf/services/web/modules/texlib/templates
COPY image/texlib-settings.js /etc/overleaf/texlib-settings.js
ENV OVERLEAF_CONFIG=/etc/overleaf/texlib-settings.js

# Traduction française complétée (docs/PATCHES.md) : clés absentes de locales/fr.json du fork.
COPY image/traductions/fr.json image/appliquer-traductions.js /tmp/texlib-traductions/
RUN node /tmp/texlib-traductions/appliquer-traductions.js /tmp/texlib-traductions/fr.json /overleaf/services/web  && rm -rf /tmp/texlib-traductions

LABEL org.opencontainers.image.title="TexLib" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
