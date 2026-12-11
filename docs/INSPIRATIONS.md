# Inspirations pour la phase 1 (maquettes) et la suite

## OpenTeX — https://www.opentex.ai/ (vu le 9 décembre 2026)

Proposé comme source d'inspiration, sur le fond comme sur la forme. On s'en inspire, on ne le copie pas ; la direction B reste la base (docs/DOSSIER-TexLib.md).

### Forme
- Accueil sombre, titre en deux lignes très court, une phrase d'explication, deux boutons seulement (« Start writing », « Sign in »).
- Autour du titre, des **fragments réels de l'interface** posés comme des cartes : extrait de source, suggestion acceptée ou rejetée, vérification de références, avis de relecteur. Le produit se montre au lieu de se décrire.
- Une fausse fenêtre d'éditeur complète (arborescence, source, aperçu PDF, bouton Recompiler) juste sous le titre.
- Chaque fonction est illustrée par un petit extrait concret (une ligne de source, un état « Verified / DOI mismatch / Not found ») plutôt que par une icône.
- Choix de modèles en bas de page avec recherche, chaque modèle avec sa licence.

### Fond, idées à reprendre pour TexLib
- **Commencer sans compte** dès l'accueil, compte demandé seulement pour inviter des coauteurs : c'est exactement notre parcours visiteur.
- **Section « Déjà sur Overleaf ? »** : import d'un .zip source en trois étapes. Utile ; attention à la marque (mention de marque comme chez eux, pas dans l'interface).
- **Licence affichée sur chaque modèle** de la galerie.
- **FAQ** en bas d'accueil : où vivent mes fichiers, est-ce collaboratif, comment venir d'un autre outil.
- **Rôles** éditeur / relecteur / lecteur et suivi des modifications : le fork les fournit (F11, F12), à mettre en avant.

### À ne pas reprendre
- Fonctions d'IA (relecture IA, MCP, style des articles primés) : hors périmètre de la v1 (dossier, « Hors périmètre »).
- Vérification des références (Crossref, DataCite, OpenAlex) : idée intéressante, pour plus tard ; à noter comme piste, pas en v1.
- Compilation dans le navigateur (WebAssembly) : notre architecture compile côté serveur, en conteneurs isolés.
- Fond sombre en dégradé et halo lumineux : contraire à la direction B (fond blanc, pas de dégradé).
