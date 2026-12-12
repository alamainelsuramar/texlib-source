# Image de conversion TexLib (PANDOC_IMAGE). Lancée par le service de compilation du fork, dans un
# conteneur jetable sans réseau (groupe « conversions »), comme une compilation.
# Base : Dockerfile du wiki du fork (« Extended CE: Pandoc Conversion ») : pandoc/core + zip, point
# d'entrée vide. Ajouts TexLib : unzip et pdftotext (reconnaissance du format, PDF), filtre, enveloppe.
ARG PANDOC_BASE=pandoc/core:3.14.0.0-ubuntu
FROM ${PANDOC_BASE}
ENTRYPOINT []
RUN apt-get update && apt-get install -y --no-install-recommends zip unzip poppler-utils \
 && rm -rf /var/lib/apt/lists/*
COPY texlib.lua texte.lua cles.lua /opt/texlib/
COPY pandoc-texlib.sh /usr/local/sbin/pandoc
RUN chmod 755 /usr/local/sbin/pandoc && chmod 644 /opt/texlib/*.lua
LABEL org.opencontainers.image.title="TexLib, conversion de documents" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
