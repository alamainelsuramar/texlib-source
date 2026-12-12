import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CATALOGUE, CATEGORIES, IDS_MODELES, htmlGalerie, nomProjet, traductionsGalerie } from '../../app/src/Catalogue.mjs'
import { estModeleValide } from '../../app/src/VisitorRules.mjs'

const RACINE = Path.resolve(Path.dirname(fileURLToPath(import.meta.url)), '../../../..')

test('chaque modèle du catalogue a ses dossiers français et anglais, et son aperçu', () => {
  for (const m of CATALOGUE) {
    assert.ok(fs.existsSync(Path.join(RACINE, 'templates', m.id, 'main.tex')), `templates/${m.id}/main.tex`)
    assert.ok(fs.existsSync(Path.join(RACINE, 'templates', m.id, 'en', 'main.tex')), `templates/${m.id}/en/main.tex`)
    assert.ok(fs.existsSync(Path.join(RACINE, 'module/texlib/pages/static/apercus', `${m.id}.jpg`)), `aperçu ${m.id}`)
  }
})

test('chaque modèle a une catégorie connue, des textes FR et EN, et un identifiant sûr', () => {
  const cats = new Set(CATEGORIES.map(c => c.id))
  for (const m of CATALOGUE) {
    assert.ok(cats.has(m.categorie), m.id)
    assert.match(m.id, /^[a-z]+(-[a-z]+)*$/)
    for (const champ of ['nom', 'graphisme', 'description']) { assert.ok(m[champ].fr); assert.ok(m[champ].en) }
  }
  assert.equal(new Set(IDS_MODELES).size, IDS_MODELES.length)
})

test('seuls les modèles du catalogue (et le document vide) sont acceptés', () => {
  assert.ok(estModeleValide('cv-moderne'))
  assert.ok(estModeleValide('vide'))
  assert.ok(!estModeleValide('../etc'))
  assert.ok(!estModeleValide('inconnu'))
})

test('nom du projet : graphisme précisé quand deux modèles portent le même nom', () => {
  assert.equal(nomProjet('rapport'), 'Rapport')
  assert.equal(nomProjet('article-moderne'), 'Article moderne')
  assert.equal(nomProjet('cv-moderne', 'en'), 'CV modern')
  assert.equal(nomProjet('vide'), 'Document')
  assert.equal(nomProjet('inconnu'), null)
})

test('galerie : un filtre par catégorie, une carte par modèle, textes échappés', () => {
  const html = htmlGalerie([{ ...CATALOGUE[0], description: { fr: '<script>x</script>', en: '' } }], CATEGORIES)
  assert.ok(!html.includes('<script>'))
  assert.ok(html.includes('&lt;script&gt;'))
  assert.equal((htmlGalerie().match(/<button type="button" data-categorie=/g) || []).length, CATEGORIES.length + 1)
  assert.equal((htmlGalerie().match(/class="carte-modele"/g) || []).length, CATALOGUE.length)
})

test('traductions : chaque texte affiché a sa version anglaise', () => {
  const t = traductionsGalerie()
  for (const m of CATALOGUE) assert.equal(t[m.description.fr], m.description.en)
  assert.equal(t['Utiliser ce modèle'], 'Use this template')
})

test('« importer » est réservé à l\'entrée « Importer un document », jamais un nom de modèle', async () => {
  const { DEMANDE_IMPORT, PAGE_IMPORT } = await import('../../app/src/VisitorRules.mjs')
  assert.equal(DEMANDE_IMPORT, 'importer')
  assert.equal(estModeleValide(DEMANDE_IMPORT), false)
  assert.equal(PAGE_IMPORT, '/tableau#importer-document')
})
