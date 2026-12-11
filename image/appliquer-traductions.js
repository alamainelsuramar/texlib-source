// TexLib — complète la traduction française du fork dans l'image, sans toucher à ses sources.
// 1. Serveur : ajoute nos clés à services/web/locales/fr.json (lu au démarrage).
// 2. Éditeur : réécrit le paquet compilé public/js/fr-json-*.js (traductions du frontal,
//    où le fork a mis l'anglais pour les clés manquantes).
// Nos traductions ne remplacent jamais une traduction existante du fork.
// Usage (pendant la construction de l'image) : node appliquer-traductions.js <traductions.json> <services/web>
'use strict'
const fs = require('fs')
const path = require('path')

const [fichier, web] = process.argv.slice(2)
const ajouts = JSON.parse(fs.readFileSync(fichier, 'utf8'))

const cheminServeur = path.join(web, 'locales', 'fr.json')
const serveur = JSON.parse(fs.readFileSync(cheminServeur, 'utf8'))
let nServeur = 0
for (const [cle, valeur] of Object.entries(ajouts)) {
  if (!(cle in serveur)) { serveur[cle] = valeur; nServeur++ }
}
fs.writeFileSync(cheminServeur, JSON.stringify(serveur, null, 2) + '\n')

const dossierJs = path.join(web, 'public', 'js')
const paquets = fs.readdirSync(dossierJs).filter(f => /^fr-json-[\w]+\.js$/.test(f))
if (paquets.length !== 1) throw new Error(`paquet français introuvable ou multiple : ${paquets.join(', ')}`)
const cheminPaquet = path.join(dossierJs, paquets[0])
const source = fs.readFileSync(cheminPaquet, 'utf8')
const debut = source.indexOf("JSON.parse('") + "JSON.parse('".length
const fin = source.lastIndexOf("')}")
if (debut < 12 || fin < debut) throw new Error('format du paquet français inattendu')
// Le contenu est une chaîne JavaScript entre apostrophes : on la relit telle quelle.
// eslint-disable-next-line no-new-func
const frontal = JSON.parse(new Function(`return '${source.slice(debut, fin)}'`)())
let nFrontal = 0
for (const cle of Object.keys(frontal)) {
  if (cle in ajouts) { frontal[cle] = ajouts[cle]; nFrontal++ }
}
const json = JSON.stringify(frontal)
  .replace(/\\/g, '\\\\')
  .replace(/'/g, "\\'")
  .replace(/\u2028/g, '\\u2028')
  .replace(/\u2029/g, '\\u2029')
// Nouveau nom (empreinte du contenu) : les navigateurs gardent longtemps l'ancien paquet
// en cache sous l'ancien nom ; le manifeste du frontal pointe vers le nouveau.
const contenu = source.slice(0, debut) + json + source.slice(fin)
const empreinte = require('crypto').createHash('sha256').update(contenu).digest('hex').slice(0, 20)
const nouveauNom = `fr-json-${empreinte}.js`
fs.writeFileSync(path.join(dossierJs, nouveauNom), contenu)
const cheminManifeste = path.join(web, 'public', 'manifest.json')
const manifeste = fs.readFileSync(cheminManifeste, 'utf8')
if (!manifeste.includes(`/js/${paquets[0]}`)) throw new Error('paquet français absent du manifeste')
fs.writeFileSync(cheminManifeste, manifeste.split(`/js/${paquets[0]}`).join(`/js/${nouveauNom}`))
for (const ext of ['', '.gz', '.br']) {
  if (fs.existsSync(cheminPaquet + ext) && cheminPaquet !== path.join(dossierJs, nouveauNom)) fs.unlinkSync(cheminPaquet + ext)
}
// Le chargeur webpack (runtime-*.js) connaît chaque morceau par son empreinte : il faut
// la remplacer, sinon l'éditeur demande l'ancien nom (404) et reste sur « Chargement ».
// Le runtime est lui-même renommé (nouvelle empreinte) pour ne pas resservir l'ancien du cache.
const ancienneEmpreinte = paquets[0].slice('fr-json-'.length, -'.js'.length)
let manif = fs.readFileSync(cheminManifeste, 'utf8')
let nRuntime = 0
for (const f of fs.readdirSync(dossierJs).filter(f => /^runtime-[\w]+\.js$/.test(f))) {
  const code = fs.readFileSync(path.join(dossierJs, f), 'utf8')
  if (!code.includes(ancienneEmpreinte)) continue
  const patche = code.split(ancienneEmpreinte).join(empreinte)
  const nom = `runtime-${require('crypto').createHash('sha256').update(patche).digest('hex').slice(0, 20)}.js`
  fs.writeFileSync(path.join(dossierJs, nom), patche)
  for (const ext of ['', '.gz', '.br']) if (fs.existsSync(path.join(dossierJs, f + ext))) fs.unlinkSync(path.join(dossierJs, f + ext))
  manif = manif.split(`/js/${f}`).join(`/js/${nom}`)
  nRuntime++
}
if (nRuntime === 0) throw new Error("empreinte du paquet français absente du runtime webpack")
fs.writeFileSync(cheminManifeste, manif)
// Filet : un ancien runtime resté en cache demande encore l'ancien nom ; on le sert aussi.
fs.writeFileSync(path.join(dossierJs, paquets[0]), contenu)
// Titre de l'onglet de l'éditeur : écrit en dur dans le code compilé (editor-context.tsx).
// « Article - Online LaTeX Editor TexLib » devient « Article - TexLib, éditeur LaTeX en ligne ».
let nTitre = 0
for (const f of fs.readdirSync(dossierJs).filter(f => f.endsWith('.js'))) {
  const chemin = path.join(dossierJs, f)
  const code = fs.readFileSync(chemin, 'utf8')
  if (!code.includes('"Online LaTeX Editor"')) continue
  const i = code.indexOf('e.push("Online LaTeX Editor"),e.push(')
  if (i < 0) continue
  const j = code.indexOf('.appName)', i) + '.appName)'.length
  const appel = code.slice(code.indexOf('e.push(', i + 10) + 7, j - 1)
  const nouveau = `e.push(${appel}+", éditeur LaTeX en ligne")`
  fs.writeFileSync(chemin, code.slice(0, i) + nouveau + code.slice(j))
  for (const ext of ['.gz', '.br']) if (fs.existsSync(chemin + ext)) fs.unlinkSync(chemin + ext)
  nTitre++
}
// « None » écrit en dur dans deux réglages de l'éditeur (raccourcis clavier, document principal).
const AUCUN = 'document.documentElement.lang==="fr"?"Aucun":"None"'
const remplacements = [
  ['{value:"default",label:"None"}', `{value:"default",label:${AUCUN}}`],
  ['{value:"",label:"None",disabled:!0}', `{value:"",label:${AUCUN},disabled:!0}`],
]
let nAucun = 0
const fichiersJs = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? (e.name === 'libs' ? [] : fichiersJs(path.join(d, e.name)))
    : e.name.endsWith('.js') ? [path.join(d, e.name)] : [])
for (const chemin of fichiersJs(dossierJs)) {
  let code = fs.readFileSync(chemin, 'utf8')
  let change = false
  for (const [avant, apres] of remplacements) {
    if (code.includes(avant)) { code = code.split(avant).join(apres); change = true; nAucun++ }
  }
  if (!change) continue
  fs.writeFileSync(chemin, code)
  for (const ext of ['.gz', '.br']) if (fs.existsSync(chemin + ext)) fs.unlinkSync(chemin + ext)
}
console.log(`Traductions TexLib : ${nServeur} clés serveur, ${nFrontal} clés éditeur (${nouveauNom}), titre corrigé dans ${nTitre} fichier(s), « Aucun » posé ${nAucun} fois.`)
