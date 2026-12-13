// Tests de la page « Qui développe TexLib ». Lancer : node --test module/texlib/test/unit/EquipePage.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Path from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = Path.dirname(fileURLToPath(import.meta.url))
const MODULE = Path.resolve(ICI, '../..')
const lire = f => fs.readFileSync(Path.join(MODULE, f), 'utf8')

test('équipe : la route /equipe est servie par le module et ouverte sans connexion', () => {
  const routeur = lire('app/src/PageRouter.mjs')
  assert.match(routeur, /webRouter\.get\('\/equipe', attendre\(PageController\.equipe\)\)/)
  assert.match(routeur, /addEndpointToLoginWhitelist\('\/equipe'\)/)
  const controleur = lire('app/src/PageController.mjs')
  assert.match(controleur, /export async function equipe\(/)
  assert.match(controleur, /envoyerPage\(req, res, 'equipe\.html'/)
  assert.match(controleur, /export default \{[^}]*\bequipe\b/)
})

test('équipe : chaque page TexLib mène à la page dans son pied de page', () => {
  for (const f of fs.readdirSync(Path.join(MODULE, 'pages')).filter(f => f.endsWith('.html'))) {
    assert.match(lire(`pages/${f}`), /<a href="\/equipe">L'équipe<\/a>/, f)
  }
})

test('équipe : la page suit le gabarit commun (langue, thème, pied crédité)', () => {
  const html = lire('pages/equipe.html')
  for (const s of ['texlib.css', 'texlib-langue.js', 'texlib.js', 'texlib-app.js']) assert.match(html, new RegExp(`/texlib/static/${s.replace('.', '\\.')}`))
  assert.match(html, /<html lang="fr" data-theme="jour">/)
  assert.match(html, /Overleaf Community Edition/)
  assert.match(html, /href="\{\{source\}\}"/)
})

test('équipe : photos présentes, réduites, chacune avec un texte de remplacement', () => {
  const html = lire('pages/equipe.html')
  const imgs = [...html.matchAll(/<img[^>]*src="\/texlib\/static\/([^"]+)"[^>]*>/g)]
  assert.equal(imgs.length, 2)
  for (const [balise, f] of imgs) {
    const taille = fs.statSync(Path.join(MODULE, 'pages/static', f)).size
    assert.ok(taille < 40_000, `${f} : ${taille} octets`)
    assert.match(balise, /alt="[^"]+"/)
  }
})

test('équipe : chaque texte de la page a sa traduction anglaise', () => {
  const langue = lire('pages/static/texlib-langue.js')
  const html = lire('pages/equipe.html').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<aside[\s\S]*?<\/aside>|<footer[\s\S]*?<\/footer>|<header[\s\S]*?<\/header>/g, '')
  const textes = [...html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/>([^<>]+)</g)]
    .map(m => m[1].trim()).filter(t => /[a-zà-ÿ]{3}/i.test(t) && !/^\{\{|\.com$|^Dr |^TexLib$/.test(t))
  const cle = t => `'${t.replace(/'/g, "\\'")}'`
  for (const t of textes) assert.ok(langue.includes(cle(t)), `sans traduction : ${t}`)
})
