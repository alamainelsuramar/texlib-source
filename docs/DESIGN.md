# TexLib — design

Version 1, 9 décembre 2026. Statut : **proposition à valider** au point d'arrêt 2. Référence visuelle : [charte/charte-graphique.html](../charte/charte-graphique.html).

Direction retenue : B, « boîtes et colle ». Inspirations notées dans [INSPIRATIONS.md](INSPIRATIONS.md).

## Idée

TeX compose une page en alignant des boîtes sur une ligne de base, séparées par une colle élastique. Ce mécanisme est la signature de TexLib : vrai, propre à LaTeX, dessinable d'un trait.

## Logo

| Élément | Règle |
| --- | --- |
| Symbole | Trois boîtes au trait bleu sur une ligne de base noire ; la boîte du milieu descend sous la ligne (clin d'œil au E de TeX) ; deux traits de colle jaune entre les boîtes |
| Nom | « TexLib » en Old Standard TT 400, le « e » abaissé de 0,16 em |
| Assemblage | Symbole à gauche, nom à droite, écart égal à la largeur d'une boîte |
| Fichiers | `charte/logo/texlib-symbole.svg`, `texlib-symbole-nuit.svg`, `texlib-favicon.svg` |
| Fond sombre | Boîtes `#7FA2FF`, ligne de base `#F2F3F5` |
| Fond jaune | Tout en noir, sans colle |
| Petites tailles | Sous 24 px, pas de colle ; minimum 16 px |
| Interdits | Rotation, angles arrondis, boîtes pleines, boîte du milieu alignée |

À faire avant production : vectoriser le nom (texte converti en tracés) pour ne pas dépendre de la police.

## Couleurs

| Jeton | Jour | Nuit | Rôle |
| --- | --- | --- | --- |
| `--fond` | `#FFFFFF` | `#0E1116` | Fond |
| `--aplat` | `#F4F6FA` | `#161B23` | Sections, bandeaux |
| `--titre` | `#000000` | `#F2F3F5` | Titres, ligne de base |
| `--texte` | `#222222` | `#D7DAE0` | Texte courant |
| `--second` | `#555B66` | `#9AA2AF` | Texte secondaire |
| `--filet` | `#D9DDE5` | `#2A313C` | Filets, bordures |
| `--boite` | `#1F5FFF` | `#7FA2FF` | Tracé des boîtes, liens, focus |
| `--colle` | `#FFCF24` | `#FFCF24` | Action principale, colle |

Contrastes vérifiés (WCAG 2.1) : texte 15,9 : 1 ; secondaire 6,8 : 1 ; lien 5,1 : 1 ; noir sur jaune 14,2 : 1 ; nuit : texte 13,5 : 1, secondaire 7,4 : 1, bleu 7,7 : 1. Blanc sur jaune (1,5 : 1) interdit. Le jaune n'est jamais une couleur de texte.

## Typographie

| Rôle | Famille | Taille | Interlignage |
| --- | --- | --- | --- |
| Titre d'accueil | Old Standard TT 400 | 64 px, 44 px sur mobile | 1,05 |
| Titre de section | Old Standard TT 700 | 36 px | 1,15 |
| Intertitre | Old Standard TT 700 | 20 px | 1,3 |
| Texte | IBM Plex Sans 400 | 16–17 px | 1,6 |
| Petit texte | IBM Plex Sans 400 | 13–14 px | 1,5 |
| Source, étiquettes | IBM Plex Mono 400–500 | 12–15 px | 1,7 |

Les trois familles sont sous licence SIL OFL ; en production, elles sont servies par notre serveur (pas d'appel à Google Fonts, pour la vie privée).

## Espacements et formes

- Grille de 8 px ; marges latérales 32 px (20 px sur mobile) ; largeur de contenu 1 120 px.
- Sections espacées de 88 px.
- Angles vifs : rayon de 2 px au plus.
- Pas d'ombre diffuse ; seul le bouton principal prend une ombre nette décalée de 3 px au survol.
- Relief par un filet droit : 2 px en haut d'une planche ou à gauche d'un bloc, en bleu, jaune ou noir selon le rôle.
- Pas de dégradé, pas d'émoji, pas d'étiquette en pastille, pas d'icône décorative, pas d'image de banque.

## Motif des boîtes

Utilisé trois fois, pas plus : titre de l'accueil (qui se recompose quand on modifie son source, avec une case pour masquer le tracé), vignettes des modèles, vignettes des documents du tableau de bord.

## Composants

| Composant | Règle |
| --- | --- |
| Bouton principal | Fond jaune, bord noir 1,5 px (jaune la nuit), texte noir 600 ; un seul par écran |
| Bouton secondaire | Transparent, bord 1 px couleur du titre |
| Lien | Bleu, souligné, décalage 3 px |
| Champ | 44 px de haut, bord `--second`, focus en bleu 2 px |
| Bandeau visiteur | Aplat, filet jaune à gauche, phrase en gras puis explication, bouton « Garder mes fichiers » |
| Ligne de document | Vignette au trait, titre 600, date en secondaire, jours restants en chasse fixe |

Toutes les cibles font au moins 44 px. Focus toujours visible.

## Pages de support

Toute page de présentation ou de support (charte, fiches, annexes) a la bascule jour / nuit et le réglage A− / 100 % / A+.

## Ton

Clair, exact, sans emphase. On dit ce qui se passe et ce qu'on peut faire : « Nouveau document », pas « Commencez votre aventure LaTeX » ; « La compilation a dépassé 3 minutes », pas « Oups ». On n'affiche une garantie de sécurité qu'une fois vraie et testée.

## Animations

Discrètes : apparition des sections (fondu et 12 px de montée, 0,6 s), transitions de couleur 0,25 s. Toutes coupées si l'utilisateur a demandé moins d'animations (`prefers-reduced-motion`).
