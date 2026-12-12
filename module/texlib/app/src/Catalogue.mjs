// Catalogue des modèles TexLib (collection maison, licence CC0 1.0), sans dépendance.
// Chaque entrée correspond à un dossier templates/<id>/ (français) et templates/<id>/en/ (anglais).
// Il alimente : la liste des modèles autorisés (VisitorRules), le nom des projets créés,
// la galerie /modeles et sa traduction anglaise.

export const CATEGORIES = [
  { id: 'articles', fr: 'Articles', en: 'Articles' },
  { id: 'rapports', fr: 'Rapports et thèses', en: 'Reports and theses' },
  { id: 'presentations', fr: 'Présentations et posters', en: 'Slides and posters' },
  { id: 'candidature', fr: 'CV et lettres', en: 'CVs and letters' },
  { id: 'enseignement', fr: 'Cours et devoirs', en: 'Teaching' },
  { id: 'livres', fr: 'Livres', en: 'Books' },
]

const T = (fr, en) => ({ fr, en })

export const CATALOGUE = [
  {
    id: 'article', categorie: 'articles', format: 'portrait',
    nom: T('Article', 'Article'), graphisme: T('Classique', 'Classic'),
    description: T('Article scientifique : résumé, équations, tableau et bibliographie.', 'Scientific article: abstract, equations, table and bibliography.'),
    details: [['Classe', 'article'], ['Biblio', 'biblatex']],
    mots: 'article scientifique revue publication',
  },
  {
    id: 'article-moderne', categorie: 'articles', format: 'portrait',
    nom: T('Article', 'Article'), graphisme: T('Moderne', 'Modern'),
    description: T('Titres sans empattement, filet de couleur, caractères Libertinus.', 'Sans-serif headings, coloured rule, Libertinus typeface.'),
    details: [['Classe', 'article'], ['Police', 'Libertinus']],
    mots: 'article moderne scientifique revue',
  },
  {
    id: 'rapport', categorie: 'rapports', format: 'portrait',
    nom: T('Rapport', 'Report'), graphisme: T('Classique', 'Classic'),
    description: T('Rapport technique ou de stage, page de garde et table des matières.', 'Technical or internship report, title page and table of contents.'),
    details: [['Classe', 'report'], ['Plan', 'chapitres']],
    mots: 'rapport technique stage projet',
  },
  {
    id: 'these', categorie: 'rapports', format: 'portrait',
    nom: T('Thèse', 'Thesis'), graphisme: T('Classique', 'Classic'),
    description: T('Mémoire ou thèse, un fichier par chapitre, prêt pour un long document.', 'Dissertation or thesis, one file per chapter, ready for a long document.'),
    details: [['Classe', 'book'], ['Fichiers', 'un par chapitre']],
    mots: 'thèse these mémoire memoire doctorat master chapitres',
  },
  {
    id: 'presentation', categorie: 'presentations', format: 'diapo',
    nom: T('Présentation', 'Presentation'), graphisme: T('Sobre', 'Plain'),
    description: T('Diapositives Beamer 16:9, prêtes à projeter, avec notes de l\'orateur.', 'Beamer 16:9 slides, ready to present, with speaker notes.'),
    details: [['Classe', 'beamer'], ['Format', '16:9']],
    mots: 'présentation presentation beamer diapositives soutenance slides',
  },
  {
    id: 'poster', categorie: 'presentations', format: 'portrait',
    nom: T('Poster', 'Poster'), graphisme: T('Scientifique', 'Scientific'),
    description: T('Poster A0 en deux colonnes, blocs sobres et couleur d\'accent.', 'A0 poster in two columns, clean blocks and an accent colour.'),
    details: [['Classe', 'tikzposter'], ['Format', 'A0']],
    mots: 'poster affiche congrès conférence a0',
  },
  {
    id: 'cv', categorie: 'candidature', format: 'portrait',
    nom: T('CV', 'CV'), graphisme: T('Classique', 'Classic'),
    description: T('CV sur une page, petites capitales et filets fins.', 'One-page CV, small capitals and fine rules.'),
    details: [['Classe', 'article'], ['Police', 'Pagella']],
    mots: 'cv curriculum vitae candidature emploi',
  },
  {
    id: 'cv-moderne', categorie: 'candidature', format: 'portrait',
    nom: T('CV', 'CV'), graphisme: T('Moderne', 'Modern'),
    description: T('CV en deux colonnes, bandeau latéral et caractères Source Sans.', 'Two-column CV, side panel and Source Sans typeface.'),
    details: [['Classe', 'article'], ['Police', 'Source Sans']],
    mots: 'cv curriculum vitae moderne candidature emploi',
  },
  {
    id: 'lettre', categorie: 'candidature', format: 'portrait',
    nom: T('Lettre', 'Letter'), graphisme: T('Formelle', 'Formal'),
    description: T('Lettre de motivation ou courrier officiel, mise en page française.', 'Cover letter or formal letter.'),
    details: [['Classe', 'article'], ['Police', 'Termes']],
    mots: 'lettre motivation courrier candidature',
  },
  {
    id: 'devoir', categorie: 'enseignement', format: 'portrait',
    nom: T('Feuille d\'exercices', 'Exercise sheet'), graphisme: T('Examen', 'Exam'),
    description: T('Exercices notés, barème automatique et corrigés à afficher ou masquer.', 'Graded exercises, automatic marking scheme and solutions to show or hide.'),
    details: [['Classe', 'exam'], ['Corrigés', '\\printanswers']],
    mots: 'devoir examen exercices cours td contrôle enseignement',
  },
  {
    id: 'livre', categorie: 'livres', format: 'portrait',
    nom: T('Livre', 'Book'), graphisme: T('Élégant', 'Elegant'),
    description: T('Livre ou recueil en EB Garamond, chapitres ornés d\'un filet doré.', 'Book or collection in EB Garamond, chapters with a golden rule.'),
    details: [['Classe', 'book'], ['Police', 'EB Garamond']],
    mots: 'livre roman recueil essai book',
  },
]

/** Identifiants autorisés pour créer un document (le document vide en plus). */
export const IDS_MODELES = [...CATALOGUE.map(m => m.id), 'vide']

/** Nom donné au projet créé, sans la date. */
export function nomProjet(id, langue = 'fr') {
  if (id === 'vide') return 'Document'
  const m = CATALOGUE.find(e => e.id === id)
  if (!m) return null
  const l = langue === 'en' ? 'en' : 'fr'
  const memeNom = CATALOGUE.filter(e => e.nom.fr === m.nom.fr).length > 1
  return memeNom ? `${m.nom[l]} ${m.graphisme[l].toLowerCase()}` : m.nom[l]
}

function echapper(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

/** Galerie /modeles : filtre par catégorie puis une grille de cartes (HTML, textes échappés). */
export function htmlGalerie(catalogue = CATALOGUE, categories = CATEGORIES) {
  const presentes = categories.filter(c => catalogue.some(m => m.categorie === c.id))
  const filtre = `
  <nav class="categories" aria-label="Catégories de modèles">
    <button type="button" data-categorie="" aria-pressed="true">Tous</button>${presentes.map(c => `
    <button type="button" data-categorie="${echapper(c.id)}" aria-pressed="false">${echapper(c.fr)}</button>`).join('')}
  </nav>`
  const ordre = id => categories.findIndex(c => c.id === id)
  const cartes = [...catalogue].sort((a, b) => ordre(a.categorie) - ordre(b.categorie)).map(m => `
    <a class="carte-modele" href="/visiteur/nouveau?modele=${echapper(m.id)}" data-modele="${echapper(m.id)}" data-categorie="${echapper(m.categorie)}" data-mots="${echapper(m.mots)}">
      <div class="vignette${m.format === 'diapo' ? ' diapo' : ''}"><img src="/texlib/static/apercus/${echapper(m.id)}.jpg" alt="" loading="lazy" width="400" height="${m.format === 'diapo' ? 225 : 566}"></div>
      <p class="graphisme">${echapper(m.graphisme.fr)}</p>
      <h2>${echapper(m.nom.fr)}</h2>
      <p>${echapper(m.description.fr)}</p>
      <dl>${m.details.map(([k, v]) => `<dt>${echapper(k)}</dt><dd>${echapper(v)}</dd>`).join('')}<dt>Licence</dt><dd>CC0 1.0</dd></dl>
      <span class="ouvrir">Utiliser ce modèle</span>
    </a>`).join('')
  return `${filtre}
  <div class="choix" id="choix">${cartes}
  </div>`
}

/** Traductions anglaises des textes de la galerie, pour texlib-langue.js. */
export function traductionsGalerie(catalogue = CATALOGUE, categories = CATEGORIES) {
  const t = {}
  for (const c of categories) t[c.fr] = c.en
  for (const m of catalogue) {
    t[m.nom.fr] = m.nom.en
    t[m.graphisme.fr] = m.graphisme.en
    t[m.description.fr] = m.description.en
  }
  Object.assign(t, { 'un par chapitre': 'one per chapter', chapitres: 'chapters', Police: 'Typeface', Plan: 'Structure', Fichiers: 'Files', Corrigés: 'Solutions', Licence: 'Licence', 'Utiliser ce modèle': 'Use this template', Tous: 'All' })
  return t
}
