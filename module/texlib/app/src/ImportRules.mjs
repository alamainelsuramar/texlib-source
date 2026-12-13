// Import de documents (Word, ODT, RTF, PowerPoint, PDF, Markdown) : règles sans dépendance.
// Chaque règle a son test (test/unit/ImportRules.test.mjs). Plan : docs/PLAN-CONVERSION.md.
// La conversion elle-même tourne dans l'image texlib/pandoc (image/pandoc/), en conteneur jetable.

function entier(valeur, defaut, min, max) {
  const n = Number.parseInt(valeur, 10)
  if (!Number.isFinite(n)) return defaut
  return Math.min(max, Math.max(min, n))
}

export function lireConfigImport(env = process.env) {
  return {
    actif: env.ENABLE_PANDOC_CONVERSIONS === 'true',
    moVisiteur: entier(env.TEXLIB_IMPORT_MO_VISITEUR, 10, 1, 50),
    moCompte: entier(env.TEXLIB_IMPORT_MO_COMPTE, 25, 1, 50),
    parHeureVisiteur: entier(env.TEXLIB_IMPORTS_PAR_HEURE_VISITEUR, 5, 1, 100),
    parHeureCompte: entier(env.TEXLIB_IMPORTS_PAR_HEURE_COMPTE, 20, 1, 500),
  }
}

/**
 * Contrôle de démarrage : la conversion par Pandoc n'est permise que cloisonnée (conteneur jetable,
 * image TexLib, limites du groupe « conversions »). Sans cloisonnement, le fork lancerait Pandoc
 * dans le conteneur de l'application.
 */
export function verifierConversions(env = process.env) {
  if (env.ENABLE_PANDOC_CONVERSIONS !== 'true') return { ok: true }
  if (env.SANDBOXED_COMPILES !== 'true' || env.DOCKER_RUNNER !== 'true') {
    return { ok: false, raison: 'conversions de documents sans compilation cloisonnée' }
  }
  if (!/^texlib\/pandoc:/.test(env.PANDOC_IMAGE || '')) {
    return { ok: false, raison: 'PANDOC_IMAGE doit être l\'image TexLib (texlib/pandoc:…)' }
  }
  let groupe
  try { groupe = JSON.parse(env.COMPILE_GROUP_DOCKER_CONFIGS || '{}').conversions } catch { groupe = null }
  if (!groupe || !groupe['HostConfig.PidsLimit'] || !groupe['HostConfig.NanoCpus'] || groupe['HostConfig.AutoRemove'] !== true) {
    return { ok: false, raison: 'groupe « conversions » sans limites (COMPILE_GROUP_DOCKER_CONFIGS : PidsLimit, NanoCpus, AutoRemove)' }
  }
  return { ok: true }
}

export const FORMATS = {
  docx: 'Word', odt: 'OpenDocument', rtf: 'RTF', pptx: 'PowerPoint', pdf: 'PDF', markdown: 'Markdown',
}

/** Format reconnu au contenu (jamais au seul nom), ou null. `debut` : les premiers octets, ou tout le fichier. */
export function detecterFormat(debut, nomFichier = '') {
  const b = Buffer.isBuffer(debut) ? debut : Buffer.from(debut || '')
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf'
  if (b.subarray(0, 5).toString('latin1') === '{\\rtf') return 'rtf'
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    const s = b.toString('latin1')
    if (s.includes('ppt/presentation.xml')) return 'pptx'
    if (s.includes('word/document.xml')) return 'docx'
    if (s.includes('application/vnd.oasis.opendocument.text')) return 'odt'
    return null
  }
  if (/\.(md|markdown)$/i.test(nomFichier) && !b.includes(0) && estUtf8(b)) return 'markdown'
  return null
}

function estUtf8(b) {
  try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true } catch { return false }
}

/** Type demandé au service de conversion du fork : l'image TexLib reconnaît ensuite le vrai format. */
export function typeFork(format) {
  return format === 'markdown' ? 'markdown' : 'docx'
}

export const MODELES_IMPORT = ['article', 'rapport', 'these', 'presentation', 'tel-quel']

/** Modèle cible retenu : une présentation pour PowerPoint, un document sinon. */
export function modeleCible(format, demande) {
  if (format === 'pptx') return demande === 'tel-quel' ? 'tel-quel' : 'presentation'
  if (['article', 'rapport', 'these', 'tel-quel'].includes(demande)) return demande
  return 'article'
}

// Les routes d'import du fork sont fermées : tout import passe par /project/new/importer
// (plafonds de taille et de fréquence, modèle, rapport).
export function routeImportFork(methode, chemin) {
  if (String(methode).toUpperCase() !== 'POST') return false
  return /^\/project\/new\/import-(document|docx)$/.test(String(chemin).split('?')[0].replace(/\/+$/, ''))
}

// Export d'un projet en Word, Markdown ou HTML (route du fork) : compté dans le même plafond horaire.
export function routeExportConversion(methode, chemin) {
  if (String(methode).toUpperCase() !== 'GET') return false
  return /^\/project\/[a-f0-9]{24}\/download\/conversion\/(docx|markdown|html)$/.test(String(chemin).split('?')[0])
}

// Refus d'un export au-delà du plafond horaire. L'éditeur du fork demande l'export en JSON
// (responseFormat=json) et n'affiche un message précis que pour une réponse 422 { error } :
// on lui renvoie donc une phrase lisible, dans la langue de la personne. Les autres appels gardent 429.
export function refusExport(parHeure, langue, responseFormat) {
  if (responseFormat !== 'json') return { statut: 429, corps: { erreur: 'quota_imports', parHeure } }
  const error = langue === 'en'
    ? `Limit reached: ${parHeure} conversions per hour (imports and exports together). Please try again later.`
    : `Limite atteinte : ${parHeure} conversions par heure (imports et exports confondus). Réessayez plus tard.`
  return { statut: 422, corps: { error } }
}

/**
 * Nom du projet : le titre du document sans ses commandes LaTeX, sinon le nom du fichier.
 * Le fork refuse « / » et « \ » dans un nom de projet : jamais de commande brute ici.
 */
export function nomDepuisTitre(titre, nomFichier) {
  const t = String(titre || '')
    .replace(/\\\\/g, ' ')
    .replace(/\\(?:[A-Za-z]+\*?|.)/g, ' ')
    .replace(/[{}$^_~]/g, '')
    .replace(/[\\/]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
  return t ? t.slice(0, 120).trim() : nomProjet(nomFichier)
}

/** Nom de fichier reçu en latin1 alors qu'il est en UTF-8 (« Ã\u0089tude ») : on le redécode. */
export function redecoder(nom) {
  const s = String(nom || '')
  if (!/[\u0080-\u00FF]/.test(s) || /[^\u0000-\u00FF]/.test(s)) return s
  const u = Buffer.from(s, 'latin1').toString('utf8')
  return u.includes('\uFFFD') ? s : u
}

export function nomProjet(nomFichier) {
  nomFichier = redecoder(nomFichier)
  const base = String(nomFichier || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\u2060\uFEFF]/g, '').trim()
  return (base || 'Document importé').slice(0, 120)
}

/** Message d'erreur de l'image (« TEXLIB: … ») -> code d'erreur du module. */
export function codeErreur(message) {
  const m = String(message || '')
  if (/PDF sans texte/.test(m)) return 'pdf_sans_texte'
  if (/format non reconnu|archive illisible/.test(m)) return 'format'
  if (/PDF illisible/.test(m)) return 'pdf_illisible'
  return 'echec'
}

// --- Application du modèle TexLib au document converti -------------------------------------

/** Argument {…} équilibré qui commence à l'indice i (accolade ouvrante), et l'indice de fin. */
function argument(tex, i) {
  if (tex[i] !== '{') return null
  let n = 0
  for (let j = i; j < tex.length; j++) {
    if (tex[j] === '\\') { j++; continue }
    if (tex[j] === '{') n++
    else if (tex[j] === '}' && --n === 0) return { contenu: tex.slice(i + 1, j), fin: j + 1 }
  }
  return null
}

/** Première occurrence de \nom[…]{…} : son argument, ou null. */
export function lireCommande(tex, nom) {
  const re = new RegExp(`\\\\${nom}(?![a-zA-Z])\\s*(\\[[^\\]]*\\])?\\s*`, 'g')
  const m = re.exec(tex)
  if (!m) return null
  const a = argument(tex, m.index + m[0].length)
  return a ? a.contenu : null
}

/** Retire toutes les occurrences de \nom[…]{…} (et la fin de ligne qui suit). */
export function retirerCommande(tex, nom) {
  const re = new RegExp(`\\\\${nom}(?![a-zA-Z])\\s*(\\[[^\\]]*\\])?\\s*`, 'g')
  let sortie = '', debut = 0, m
  while ((m = re.exec(tex))) {
    const a = argument(tex, m.index + m[0].length)
    if (!a) continue
    sortie += tex.slice(debut, m.index)
    debut = a.fin
    if (tex[debut] === '\n') debut++
    re.lastIndex = debut
  }
  return sortie + tex.slice(debut)
}

export function decouper(tex) {
  const i = tex.indexOf('\\begin{document}')
  const j = tex.lastIndexOf('\\end{document}')
  if (i < 0 || j < i) return null
  return { preambule: tex.slice(0, i), corps: tex.slice(i + '\\begin{document}'.length, j) }
}

/** Titres d'un cran plus haut, pour les classes à chapitres (rapport, thèse). */
export function remonterTitres(corps) {
  if (/\\chapter\*?[[{]/.test(corps) || !/\\section\*?[[{]/.test(corps)) return corps
  const suite = { section: 'chapter', subsection: 'section', subsubsection: 'subsection', paragraph: 'subsubsection' }
  return corps.replace(/\\(section|subsection|subsubsection|paragraph)(?=\*?[[{])/g, (_, n) => '\\' + suite[n])
}

// Ce dont le corps converti a besoin, sans conflit avec le préambule du modèle : un petit paquet
// ajouté au projet (texlib-import.sty), appelé en une ligne à la fin du préambule.
export const PAQUET_IMPORT = String.raw`% texlib-import.sty : commandes utilisées par un document importé dans TexLib
% (Word, ODT, RTF, PowerPoint, Markdown ou PDF converti en LaTeX). Ajouté à l'import ; à garder.
\NeedsTeXFormat{LaTeX2e}
\ProvidesPackage{texlib-import}[2026/12/12 TexLib, import de documents]
\@ifpackageloaded{amsmath}{}{\RequirePackage{amsmath}}
\@ifpackageloaded{amssymb}{}{\RequirePackage{amssymb}}
\@ifpackageloaded{graphicx}{}{\RequirePackage{graphicx}}
\@ifpackageloaded{longtable}{}{\RequirePackage{longtable}}
\@ifpackageloaded{booktabs}{}{\RequirePackage{booktabs}}
\@ifpackageloaded{array}{}{\RequirePackage{array}}
\@ifpackageloaded{calc}{}{\RequirePackage{calc}}
\@ifpackageloaded{xcolor}{}{\RequirePackage{xcolor}}
\@ifpackageloaded{hyperref}{}{\RequirePackage[hidelinks]{hyperref}}
\@ifundefined{c@none}{\newcounter{none}}{}
\providecommand{\tightlist}{\setlength{\itemsep}{0pt}\setlength{\parskip}{0pt}}
% Code source mis en couleur par Pandoc (Markdown) : environnements et commandes de son préambule.
\@ifpackageloaded{fancyvrb}{}{\RequirePackage{fancyvrb}}
% Code dans une note de bas de page (comme le préambule de Pandoc).
\VerbatimFootnotes
% Coupures plus souples : moins de mots qui débordent dans les colonnes étroites.
\setlength{\emergencystretch}{3em}
% Image ramenée à la largeur de la colonne et à 85 % de la hauteur de page, proportions gardées.
\newsavebox\texlib@img
\newcommand\texlibimage[2][]{\begingroup\sbox\texlib@img{\includegraphics[#1]{#2}}%
  \ifdim\wd\texlib@img>\linewidth\includegraphics[width=\linewidth,height=.85\textheight,keepaspectratio]{#2}%
  \else\ifdim\ht\texlib@img>.85\textheight\includegraphics[width=\linewidth,height=.85\textheight,keepaspectratio]{#2}%
  \else\usebox\texlib@img\fi\fi\endgroup}
\@ifpackageloaded{multirow}{}{\RequirePackage{multirow}}
% Notes dans les tableaux (Pandoc récent)
\providecommand{\pandocfootnotemark}[1]{\footnotemark[#1]}
\providecommand{\pandocfootnotetext}[2]{\footnotetext[#1]{#2}}
\@ifundefined{Shaded}{\newenvironment{Shaded}{}{}}{}
\@ifundefined{Highlighting}{\DefineVerbatimEnvironment{Highlighting}{Verbatim}{commandchars=\\\{\}}}{}
\providecommand{\VerbBar}{|}
\providecommand{\VERB}{\Verb[commandchars=\\\{\}]}
\providecommand{\AlertTok}[1]{#1}
\providecommand{\AnnotationTok}[1]{#1}
\providecommand{\AttributeTok}[1]{#1}
\providecommand{\BaseNTok}[1]{#1}
\providecommand{\BuiltInTok}[1]{#1}
\providecommand{\CharTok}[1]{#1}
\providecommand{\CommentTok}[1]{#1}
\providecommand{\CommentVarTok}[1]{#1}
\providecommand{\ConstantTok}[1]{#1}
\providecommand{\ControlFlowTok}[1]{#1}
\providecommand{\DataTypeTok}[1]{#1}
\providecommand{\DecValTok}[1]{#1}
\providecommand{\DocumentationTok}[1]{#1}
\providecommand{\ErrorTok}[1]{#1}
\providecommand{\ExtensionTok}[1]{#1}
\providecommand{\FloatTok}[1]{#1}
\providecommand{\FunctionTok}[1]{#1}
\providecommand{\ImportTok}[1]{#1}
\providecommand{\InformationTok}[1]{#1}
\providecommand{\KeywordTok}[1]{#1}
\providecommand{\NormalTok}[1]{#1}
\providecommand{\OperatorTok}[1]{#1}
\providecommand{\OtherTok}[1]{#1}
\providecommand{\PreprocessorTok}[1]{#1}
\providecommand{\RegionMarkerTok}[1]{#1}
\providecommand{\SpecialCharTok}[1]{#1}
\providecommand{\SpecialStringTok}[1]{#1}
\providecommand{\StringTok}[1]{#1}
\providecommand{\VariableTok}[1]{#1}
\providecommand{\VerbatimStringTok}[1]{#1}
\providecommand{\WarningTok}[1]{#1}
% Listes imbriquées au-delà de quatre niveaux (Word, RTF) : jusqu'à neuf (pas en Beamer, qui a ses listes).
\@ifclassloaded{beamer}{}{%
  \@ifpackageloaded{enumitem}{}{\RequirePackage{enumitem}}%
  \setlistdepth{9}%
  \renewlist{itemize}{itemize}{9}%
  \renewlist{enumerate}{enumerate}{9}%
  \setlist[itemize,1]{label=\textbullet}\setlist[itemize,2]{label=\normalfont\bfseries\textendash}%
  \setlist[itemize,3]{label=\textasteriskcentered}\setlist[itemize,4]{label=\textperiodcentered}%
  \setlist[itemize,5,6,7,8,9]{label=\textbullet}%
  \setlist[enumerate,1]{label=\arabic*.}\setlist[enumerate,2]{label=(\alph*)}%
  \setlist[enumerate,3]{label=\roman*.}\setlist[enumerate,4]{label=\Alph*.}%
  \setlist[enumerate,5,6,7,8,9]{label=\arabic*.}}
\newsavebox\texlib@boite
% Image réduite à la largeur et à la hauteur de la page si besoin.
\providecommand*\pandocbounded[1]{%
  \sbox\texlib@boite{#1}%
  \Gscale@div\@tempa{\textheight}{\dimexpr\ht\texlib@boite+\dp\texlib@boite\relax}%
  \Gscale@div\@tempb{\linewidth}{\wd\texlib@boite}%
  \ifdim\@tempb\p@<\@tempa\p@\let\@tempa\@tempb\fi
  \ifdim\@tempa\p@<\p@\scalebox{\@tempa}{\usebox\texlib@boite}\else\usebox{\texlib@boite}\fi}
\endinput
`

const APPEL_PAQUET = '\\usepackage{texlib-import} % commandes du document converti (fichier texlib-import.sty)\n'

const SOUL = String.raw`\makeatletter\@ifpackageloaded{soul}{}{\usepackage{soul}}\makeatother
`

const BIBLATEX = String.raw`\makeatletter\@ifpackageloaded{biblatex}{}{\usepackage[backend=biber]{biblatex}}\makeatother
\addbibresource{references.bib}
`

/**
 * Remplace le préambule produit par Pandoc par celui du modèle TexLib, garde le corps converti.
 * Rend { tex, bibVide, paquet } : bibVide = le modèle cite references.bib, qu'il faut alors fournir (vide) ;
 * paquet = texlib-import.sty à ajouter au projet.
 */
export function appliquerModele(texPandoc, texModele, { modele, bib = false } = {}) {
  if (modele === 'tel-quel') {
    // Préambule de Pandoc gardé ; seul le paquet d'appoint (listes profondes, images) est ajouté.
    const i = texPandoc.indexOf('\\begin{document}')
    if (i < 0) return { tex: texPandoc, bibVide: false, paquet: false }
    return { tex: texPandoc.slice(0, i) + APPEL_PAQUET + texPandoc.slice(i), bibVide: false, paquet: true }
  }
  const conv = decouper(texPandoc)
  const mod = decouper(texModele)
  if (!conv || !mod) return { tex: texPandoc, bibVide: false, paquet: false }

  const titre = lireCommande(conv.preambule, 'title')
  const auteur = lireCommande(conv.preambule, 'author')
  const date = lireCommande(conv.preambule, 'date')

  let preambule = mod.preambule
  for (const c of ['title', 'subtitle', 'author', 'date', 'institute']) preambule = retirerCommande(preambule, c)
  preambule = preambule.replace(/\s+$/, '\n\n') + APPEL_PAQUET
  if (/\\(ul|st)\{/.test(conv.corps)) preambule += SOUL
  const citeBib = /\\addbibresource\{references(\.bib)?\}/.test(preambule)
  if (bib && !citeBib) preambule += BIBLATEX
  if (titre) preambule += `\n\\title{${titre}}\n`
  if (auteur) preambule += `\\author{${auteur}}\n`
  preambule += `\\date{${date || ''}}\n`

  let corps = conv.corps.replace(/^\s*\\maketitle\s*\n?/, '\n')
  // Page de titre de Pandoc en Beamer : remplacée par celle du modèle.
  corps = corps.replace(/^\s*\\frame\{\\titlepage\}\s*\n?/, '\n')
  let resume = null
  const r = corps.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}\n?/)
  if (r) { resume = r[1].trim(); corps = corps.replace(r[0], '') }
  corps = corps.replace(/^\s+/, '')

  let tete = ''
  let fin = ''
  if (modele === 'article') {
    tete = (titre ? '\\maketitle\n\n' : '') + (resume ? `\\begin{abstract}\n${resume}\n\\end{abstract}\n\n` : '')
  } else if (modele === 'rapport') {
    corps = remonterTitres(corps)
    tete = (titre ? '\\maketitle\n' : '') + (resume ? `\\begin{abstract}\n${resume}\n\\end{abstract}\n` : '') + '\\tableofcontents\n\n'
  } else if (modele === 'these') {
    corps = remonterTitres(corps)
    tete = '\\frontmatter\n' + (titre ? '\\maketitle\n' : '') +
      (resume ? `\\chapter*{${/english/.test(mod.preambule) ? 'Abstract' : 'Résumé'}}\n${resume}\n\n` : '') +
      '\\tableofcontents\n\n\\mainmatter\n\n'
    if (/\\printbibliography/.test(corps)) {
      corps = corps.replace(/\\printbibliography(\[[^\]]*\])?\s*/, '')
      fin = '\n\\backmatter\n\\printbibliography\n'
    }
  } else if (modele === 'presentation') {
    tete = titre ? '\\begin{frame}\n\\titlepage\n\\end{frame}\n\n' : ''
  }
  const tex = `${preambule}\n\\begin{document}\n${tete}${corps.replace(/\s+$/, '\n')}${fin}\n\\end{document}\n`
  return { tex, bibVide: citeBib && !bib, paquet: true }
}

// Formats d'image que LaTeX (LuaLaTeX) ne sait pas inclure : remplacés par un cadre qui le dit.
const IMAGES_ILLISIBLES = /\\includegraphics(\[[^\]]*\])?\{([^{}]+\.(wmf|emf|wdp|tiff?|bmp|svg|gif))\}/gi

/**
 * Retouches du document final, quel que soit le modèle :
 * caractères de contrôle retirés (texte de PDF), images WMF/EMF… remplacées par un cadre explicatif,
 * \printbibliography retiré sans biblatex, document vide complété d'une phrase.
 * Rend { tex, imagesIllisibles, vide }.
 */
export function corrigerTex(tex, { langue = 'fr' } = {}) {
  let t = String(tex).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  let imagesIllisibles = 0
  t = t.replace(IMAGES_ILLISIBLES, (_, opts, chemin, ext) => {
    imagesIllisibles++
    const e = ext.toUpperCase()
    const phrase = langue === 'en'
      ? `Image not included (${e} format, not readable by LaTeX): convert it to PNG and replace this box.`
      : `Image non reprise (format ${e}, illisible par LaTeX) : convertissez-la en PNG et remplacez ce cadre.`
    return `\\fbox{\\parbox{0.8\\linewidth}{\\centering\\small ${phrase}\\\\ \\texttt{\\detokenize{${chemin}}}}}`
  })
  // Images jamais plus larges que la colonne ni plus hautes que la page (tailles Word souvent trop grandes).
  if (/\\usepackage(\[[^\]]*\])?\{texlib-import\}/.test(t)) {
    const d = t.indexOf('\\begin{document}')
    if (d >= 0) t = t.slice(0, d) + t.slice(d).replace(/\\includegraphics(?![A-Za-z])/g, '\\texlibimage')
  }
  const parts = decouper(t)
  let vide = false
  if (parts) {
    let corps = parts.corps
    if (/\\printbibliography/.test(corps) && !/\\usepackage(\[[^\]]*\])?\{biblatex\}/.test(parts.preambule)) {
      corps = corps.replace(/\\printbibliography(\[[^\]]*\])?\s*/g, '')
    }
    const utile = corps
      .replace(/%.*$/gm, '')
      .replace(/\\(maketitle|tableofcontents|frontmatter|mainmatter|backmatter|printbibliography|newpage|clearpage)\b(\[[^\]]*\])?/g, '')
      .trim()
    if (!utile) {
      vide = true
      corps += langue === 'en'
        ? '\nThe converted document has no body text (headers, footers and text boxes are not included).\n'
        : '\nLe document converti n\'a pas de texte courant (en-têtes, pieds de page et zones de texte ne sont pas repris).\n'
    }
    t = `${parts.preambule}\\begin{document}${corps}\\end{document}\n`
  }
  return { tex: t, imagesIllisibles, vide }
}

export const BIB_VIDE = '% Références BibTeX du document (aucune citation automatique trouvée à l\'import).\n% Ajoutez-les ici, puis citez-les avec \\cite{clé}.\n'

// --- Rapport de conversion ----------------------------------------------------------------

const NOMS_MODELES = { article: 'Article', rapport: 'Rapport', these: 'Thèse', presentation: 'Présentation', 'tel-quel': 'tel quel (sans modèle TexLib)' }

function pluriel(n, mot, motPluriel = mot + 's') { return `${n} ${n > 1 ? motPluriel : mot}` }

/** Résumé court pour l'écran, et texte de CONVERSION.md ajouté au projet. */
export function rapport(stats = {}, { format, modele, nomFichier, date = new Date() } = {}) {
  const s = { titres: 0, equations: 0, tableaux: 0, figures: 0, images: 0, notes: 0, citations: 0, renvois: 0,
    bibliographie_texte: 0, listes_tapees: 0, diapositives: 0, faux_titres: [], ...stats }
  const converti = []
  if (format === 'pptx') converti.push(pluriel(s.diapositives || s.titres, 'diapositive'))
  else if (s.titres) converti.push(pluriel(s.titres, 'titre'))
  if (s.equations) converti.push(pluriel(s.equations, 'équation'))
  if (s.tableaux) converti.push(pluriel(s.tableaux, 'tableau', 'tableaux'))
  const images = Math.max(s.figures, s.images)
  if (images) converti.push(pluriel(images, 'image'))
  if (s.notes) converti.push(pluriel(s.notes, 'note'))
  if (s.citations) converti.push(`${pluriel(s.citations, 'citation')} vers references.bib`)
  if (s.renvois) converti.push(pluriel(s.renvois, 'renvoi'))
  if (s.resume) converti.push('le résumé')
  if (s.listes_tapees) converti.push(pluriel(s.listes_tapees, 'liste tapée à la main', 'listes tapées à la main'))

  const verifier = []
  if (s.faux_titres.length) verifier.push(`Texte en gras transformé en titre : ${s.faux_titres.map(t => `« ${t} »`).join(', ')}.`)
  if (s.bibliographie_texte) verifier.push(`Bibliographie tapée (${pluriel(s.bibliographie_texte, 'entrée')}) laissée en texte : pour des citations automatiques, saisissez-la dans references.bib.`)
  if (s.images_illisibles) verifier.push(`${pluriel(s.images_illisibles, 'image')} au format WMF, EMF, TIFF, BMP, GIF ou SVG, que LaTeX ne lit pas : remplacée${s.images_illisibles > 1 ? 's' : ''} par un cadre, à convertir en PNG.`)
  if (s.vide) verifier.push('Aucun texte courant trouvé : le contenu était peut-être dans des en-têtes, des pieds de page ou des zones de texte.')
  if (format === 'pdf') verifier.push('PDF : seul le texte est récupéré. Équations, tableaux, images et mise en page sont à reprendre.')
  else if (format === 'pptx') verifier.push('PowerPoint : positions libres, animations, SmartArt et thème graphique ne sont pas repris.')
  else verifier.push('Mise en page : couleurs, sauts de page, zones de texte, en-têtes et pieds de page ne sont pas repris.')

  const langue = s.langue === 'en' ? 'anglais' : s.langue === 'fr' ? 'français' : 'non détectée'
  const md = [
    '# Rapport de conversion', '',
    `Document importé : ${nomFichier || 'sans nom'} (${FORMATS[format] || format}), le ${date.toLocaleDateString('fr-FR')}.`,
    `Modèle : ${NOMS_MODELES[modele] || modele}. Langue détectée : ${langue}.`, '',
    '## Converti', '',
    ...(converti.length ? converti.map(c => `- ${c}`) : ['- le texte']), '',
    '## À vérifier', '',
    ...verifier.map(v => `- ${v}`), '',
    'Ce fichier peut être supprimé.', '',
  ].join('\n')
  return { converti, verifier, langue: s.langue || null, markdown: md }
}
