// Tests des règles d'import. Lancer : node --test module/texlib/test/unit/ImportRules.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  appliquerModele, codeErreur, corrigerTex, nomDepuisTitre, detecterFormat, lireCommande, lireConfigImport, modeleCible, nomProjet,
  rapport, remonterTitres, retirerCommande, refusExport,
  routeExportConversion, routeImportFork, typeFork, verifierConversions,
} from '../../app/src/ImportRules.mjs'

const RACINE = Path.resolve(Path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const doc = n => fs.readFileSync(Path.join(RACINE, 'tests/conversion/documents', n))

const SURE = {
  ENABLE_PANDOC_CONVERSIONS: 'true', SANDBOXED_COMPILES: 'true', DOCKER_RUNNER: 'true', PANDOC_IMAGE: 'texlib/pandoc:0.1.0',
  COMPILE_GROUP_DOCKER_CONFIGS: '{"conversions":{"HostConfig.AutoRemove":true,"HostConfig.NanoCpus":1000000000,"HostConfig.PidsLimit":64}}',
}

test('démarrage : conversions refusées sans cloisonnement, image TexLib ni limites', () => {
  assert.equal(verifierConversions({}).ok, true, 'désactivées : rien à vérifier')
  assert.equal(verifierConversions(SURE).ok, true)
  assert.equal(verifierConversions({ ...SURE, SANDBOXED_COMPILES: 'false' }).ok, false)
  assert.equal(verifierConversions({ ...SURE, DOCKER_RUNNER: undefined }).ok, false)
  assert.equal(verifierConversions({ ...SURE, PANDOC_IMAGE: 'quay.io/sharelatex/pandoc:3.9' }).ok, false)
  assert.equal(verifierConversions({ ...SURE, PANDOC_IMAGE: undefined }).ok, false)
  assert.equal(verifierConversions({ ...SURE, COMPILE_GROUP_DOCKER_CONFIGS: '{"standard":{}}' }).ok, false)
  assert.equal(verifierConversions({ ...SURE, COMPILE_GROUP_DOCKER_CONFIGS: '{"conversions":{"HostConfig.PidsLimit":64,"HostConfig.NanoCpus":1}}' }).ok, false, 'sans AutoRemove')
  assert.equal(verifierConversions({ ...SURE, COMPILE_GROUP_DOCKER_CONFIGS: 'pas du json' }).ok, false)
})

test('plafonds : valeurs par défaut prudentes, bornées', () => {
  const c = lireConfigImport({})
  assert.deepEqual([c.moVisiteur, c.moCompte, c.parHeureVisiteur, c.parHeureCompte], [10, 25, 5, 20])
  assert.equal(lireConfigImport({ TEXLIB_IMPORT_MO_COMPTE: '9999' }).moCompte, 50, 'jamais plus que la limite du fork')
  assert.equal(lireConfigImport({ ENABLE_PANDOC_CONVERSIONS: 'true' }).actif, true)
})

test('format reconnu au contenu, jamais au nom', () => {
  assert.equal(detecterFormat(doc('rapport.docx'), 'x.docx'), 'docx')
  assert.equal(detecterFormat(doc('note.odt'), 'x.docx'), 'odt')
  assert.equal(detecterFormat(doc('note.rtf'), 'x.rtf'), 'rtf')
  assert.equal(detecterFormat(doc('soutenance.pptx'), 'x.pptx'), 'pptx')
  assert.equal(detecterFormat(doc('article.pdf'), 'x.pdf'), 'pdf')
  assert.equal(detecterFormat(doc('note.md'), 'note.md'), 'markdown')
  assert.equal(detecterFormat(doc('faux.docx'), 'faux.docx'), null, 'exécutable renommé')
  assert.equal(detecterFormat(doc('note.md'), 'note.txt'), null, 'texte sans extension Markdown')
  assert.equal(detecterFormat(Buffer.from([0x23, 0x20, 0xff, 0xfe]), 'a.md'), null, 'Markdown qui n\'est pas de l\'UTF-8')
  assert.equal(detecterFormat(Buffer.from('PK\x03\x04autre chose'), 'a.zip'), null, 'archive quelconque')
})

test('type demandé au fork : markdown, ou docx pour tout le reste', () => {
  assert.equal(typeFork('markdown'), 'markdown')
  for (const f of ['docx', 'odt', 'rtf', 'pptx', 'pdf']) assert.equal(typeFork(f), 'docx')
})

test('modèle cible : présentation pour PowerPoint, article par défaut', () => {
  assert.equal(modeleCible('pptx', 'article'), 'presentation')
  assert.equal(modeleCible('pptx', 'tel-quel'), 'tel-quel')
  assert.equal(modeleCible('docx', 'these'), 'these')
  assert.equal(modeleCible('docx', 'presentation'), 'article')
  assert.equal(modeleCible('pdf', '../../etc'), 'article')
})

test('routes d\'import du fork fermées (tout passe par nos plafonds)', () => {
  assert.equal(routeImportFork('POST', '/project/new/import-document?type=docx'), true)
  assert.equal(routeImportFork('POST', '/project/new/import-docx'), true)
  assert.equal(routeImportFork('POST', '/project/new/importer'), false)
  assert.equal(routeImportFork('GET', '/project/new/import-document'), false)
})

test('export Word, Markdown, HTML : compté dans le plafond horaire', () => {
  assert.equal(routeExportConversion('GET', '/project/6b1d7dc6cdd7ea85d5df1058/download/conversion/docx'), true)
  assert.equal(routeExportConversion('GET', '/project/6b1d7dc6cdd7ea85d5df1058/download/conversion/html?x=1'), true)
  assert.equal(routeExportConversion('GET', '/project/6b1d7dc6cdd7ea85d5df1058/download/conversion/abc/docx/build/1/output/output.docx'), false, 'téléchargement du résultat')
  assert.equal(routeExportConversion('POST', '/project/6b1d7dc6cdd7ea85d5df1058/download/conversion/docx'), false)
})

test('nom du projet tiré du nom de fichier', () => {
  assert.equal(nomProjet('C:\\Users\\a\\Mon rapport.final.docx'), 'Mon rapport.final')
  assert.equal(nomProjet(''), 'Document importé')
  assert.equal(nomProjet('x'.repeat(300) + '.docx').length, 120)
})

test('erreurs de l\'image traduites en codes', () => {
  assert.equal(codeErreur('TEXLIB: PDF sans texte (document scanné ?)'), 'pdf_sans_texte')
  assert.equal(codeErreur('TEXLIB: format non reconnu'), 'format')
  assert.equal(codeErreur(undefined), 'echec')
})

test('commandes LaTeX : lecture et retrait, accolades imbriquées', () => {
  const t = '\\title{Un {titre} \\emph{riche}}\n\\author[x]{A \\and B}\nreste'
  assert.equal(lireCommande(t, 'title'), 'Un {titre} \\emph{riche}')
  assert.equal(lireCommande(t, 'date'), null)
  assert.equal(retirerCommande(retirerCommande(t, 'title'), 'author'), 'reste')
  assert.equal(retirerCommande('\\titlepage\n', 'title'), '\\titlepage\n', 'ne touche pas \\titlepage')
})

test('titres remontés d\'un cran pour rapport et thèse', () => {
  assert.equal(remonterTitres('\\section{A}\\subsection{B}\\subsubsection*{C}'), '\\chapter{A}\\section{B}\\subsection*{C}')
  assert.equal(remonterTitres('\\chapter{A}\\section{B}'), '\\chapter{A}\\section{B}', 'déjà en chapitres')
})

const CONVERTI = `\\documentclass{article}
\\usepackage{unicode-math}
\\title{Mon titre}
\\author{Moi}
\\date{}
\\begin{document}
\\maketitle
\\begin{abstract}
Le résumé.
\\end{abstract}

\\section{Introduction}\\label{sec:introduction}
Texte \\autocite{101} et \\ul{souligné}.

\\printbibliography
\\end{document}
`
const MODELE = `\\documentclass[11pt]{article}
\\usepackage[french]{babel}
\\usepackage[style=numeric,backend=biber]{biblatex}
\\addbibresource{references.bib}
\\title{Titre de l'article}
\\author{Prénom Nom \\\\ \\small Labo}
\\date{\\today}
\\begin{document}
\\maketitle
Exemple.
\\end{document}
`

test('modèle article : préambule du modèle, titre et corps convertis', () => {
  const { tex, bibVide } = appliquerModele(CONVERTI, MODELE, { modele: 'article', bib: true })
  assert.equal(bibVide, false)
  assert.match(tex, /\\usepackage\[french\]\{babel\}/)
  assert.doesNotMatch(tex, /unicode-math/, 'préambule de Pandoc remplacé')
  assert.doesNotMatch(tex, /Titre de l'article|Prénom Nom|Exemple/, 'contenu d\'exemple du modèle retiré')
  assert.match(tex, /\\title\{Mon titre\}\n\\author\{Moi\}/)
  assert.match(tex, /\\begin\{document\}\n\\maketitle\n\n\\begin\{abstract\}\nLe résumé\.\n\\end\{abstract\}/)
  assert.match(tex, /\\section\{Introduction\}/)
  assert.match(tex, /usepackage\{soul\}/, 'soulignement : soul ajouté')
  assert.match(tex, /\\usepackage\{texlib-import\}/, 'paquet de compatibilité appelé')
  assert.equal((tex.match(/\\addbibresource/g) || []).length, 1, 'une seule source bibliographique')
  assert.equal((tex.match(/\\maketitle/g) || []).length, 1)
})

test('modèle article sans citations : references.bib vide fourni', () => {
  const { bibVide } = appliquerModele(CONVERTI.replace('\\autocite{101}', ''), MODELE, { modele: 'article', bib: false })
  assert.equal(bibVide, true)
})

test('modèle sans biblatex : ajouté quand le document a des citations', () => {
  const sans = MODELE.replace(/\\usepackage\[style[^\n]*\n\\addbibresource[^\n]*\n/, '')
  const { tex } = appliquerModele(CONVERTI, sans, { modele: 'article', bib: true })
  assert.match(tex, /\\addbibresource\{references\.bib\}/)
})

test('modèle rapport : chapitres, table des matières', () => {
  const { tex } = appliquerModele(CONVERTI, MODELE.replace('{article}', '{report}'), { modele: 'rapport', bib: true })
  assert.match(tex, /\\tableofcontents/)
  assert.match(tex, /\\chapter\{Introduction\}/)
})

test('modèle thèse : résumé en chapitre non numéroté, bibliographie en fin', () => {
  const { tex } = appliquerModele(CONVERTI, MODELE.replace('{article}', '{book}'), { modele: 'these', bib: true })
  assert.match(tex, /\\frontmatter\n\\maketitle\n\\chapter\*\{Résumé\}\nLe résumé\./)
  assert.match(tex, /\\mainmatter/)
  assert.doesNotMatch(tex, /\\begin\{abstract\}/, 'book n\'a pas d\'environnement abstract')
  assert.match(tex, /\\backmatter\n\\printbibliography\n/)
})

test('tel quel : le document de Pandoc est gardé, avec le seul paquet d\'appoint', () => {
  const r = appliquerModele(CONVERTI, MODELE, { modele: 'tel-quel' })
  assert.equal(r.tex.replace(/\\usepackage\{texlib-import\}[^\n]*\n/, ''), CONVERTI)
  assert.match(r.tex, /\\usepackage\{texlib-import\}[^\n]*\n\\begin\{document\}/)
  assert.equal(r.paquet, true)
})

test('corrections finales : images illisibles, \\printbibliography sans biblatex, document vide, caractères de contrôle', () => {
  const doc = c => `\\documentclass{article}\n\\begin{document}\n${c}\n\\end{document}\n`
  const a = corrigerTex(doc('Texte\u0007 \\pandocbounded{\\includegraphics[keepaspectratio]{media/image1.wmf}} \\includegraphics{media/b.PNG}'))
  assert.equal(a.imagesIllisibles, 1)
  assert.match(a.tex, /Image non reprise \(format WMF/)
  assert.match(a.tex, /\\detokenize\{media\/image1\.wmf\}/)
  assert.match(a.tex, /\\includegraphics\{media\/b\.PNG\}/, 'PNG gardé')
  assert.doesNotMatch(a.tex, /\u0007/)
  assert.equal(a.vide, false)
  const en = corrigerTex(doc('\\includegraphics{x.emf}'), { langue: 'en' })
  assert.match(en.tex, /Image not included \(EMF format/)
  const b = corrigerTex(doc('\\printbibliography'))
  assert.doesNotMatch(b.tex, /printbibliography/)
  assert.equal(b.vide, true)
  assert.match(b.tex, /n'a pas de texte courant/)
  const c = corrigerTex('\\documentclass{article}\n\\usepackage[backend=biber]{biblatex}\n\\begin{document}\nVoir.\n\\printbibliography\n\\end{document}\n')
  assert.match(c.tex, /\\printbibliography/, 'gardé avec biblatex')
  const r = rapport({ images_illisibles: 2, vide: true }, { format: 'docx', modele: 'article' })
  assert.ok(r.verifier.some(v => /^2 images au format WMF/.test(v)))
  assert.ok(r.verifier.some(v => /^Aucun texte courant/.test(v)))
})

test('rapport de conversion : converti et à vérifier', () => {
  const r = rapport({ titres: 7, equations: 4, tableaux: 1, figures: 1, notes: 1, citations: 1, renvois: 2, resume: true,
    faux_titres: ['Discussion'], bibliographie_texte: 2, langue: 'fr' }, { format: 'docx', modele: 'article', nomFichier: 'r.docx', date: new Date(2026, 11, 12) })
  assert.ok(r.converti.includes('7 titres'))
  assert.ok(r.converti.includes('1 citation vers references.bib'))
  assert.match(r.verifier.join(' '), /« Discussion »/)
  assert.match(r.verifier.join(' '), /Bibliographie tapée \(2 entrées\)/)
  assert.match(r.markdown, /^# Rapport de conversion/)
  assert.match(r.markdown, /r\.docx \(Word\), le 12\/12\/2026/)
  assert.match(r.markdown, /Langue détectée : français/)
  assert.match(rapport({}, { format: 'pdf', modele: 'article' }).markdown, /seul le texte est récupéré/)
  assert.match(rapport({ diapositives: 4 }, { format: 'pptx', modele: 'presentation' }).converti[0], /4 diapositives/)
})

test("export au-delà du plafond : message lisible pour l'éditeur (422), 429 sinon", () => {
  const fr = refusExport(5, 'fr', 'json')
  assert.equal(fr.statut, 422)
  assert.match(fr.corps.error, /^Limite atteinte : 5 conversions par heure/)
  assert.match(refusExport(20, 'en', 'json').corps.error, /^Limit reached: 20 conversions per hour/)
  assert.match(refusExport(5, null, 'json').corps.error, /^Limite atteinte/)
  assert.deepEqual(refusExport(5, 'fr', undefined), { statut: 429, corps: { erreur: 'quota_imports', parHeure: 5 } })
  assert.equal(refusExport(5, 'fr', 'stream').statut, 429)
})

test('nom du projet : titre sans commandes LaTeX, jamais de « \\ » ni de « / »', () => {
  assert.equal(nomDepuisTitre('\\textbf{Étude} de valorisation\\\\ des sédiments', 'x.docx'), 'Étude de valorisation des sédiments')
  assert.equal(nomDepuisTitre('A/B \\emph{test}', 'x.docx'), 'A-B test')
  assert.equal(nomDepuisTitre('', '[Relecture] Étude-rev.docx'), '[Relecture] Étude-rev')
  assert.equal(nomDepuisTitre('\\protect\\hypertarget{a}{}', 'rapport.docx'), 'a')
  for (const t of ['\\\\', 'a\\b', '\\section{x}/y']) assert.doesNotMatch(nomDepuisTitre(t, 'f.docx'), /[\\/]/)
})

test('nom du fichier mal décodé (latin1) : redécodé, jamais de caractère de contrôle', () => {
  const brut = Buffer.from('[Relecture] Étude des sédiments.docx', 'utf8').toString('latin1')
  assert.equal(nomDepuisTitre(null, brut), '[Relecture] Étude des sédiments')
  assert.equal(nomDepuisTitre(null, 'Café.docx'), 'Café')
  assert.doesNotMatch(nomDepuisTitre(null, 'a\u0089b\u200B.docx'), /[\u0000-\u001F\u007F-\u009F\u200B]/)
})
