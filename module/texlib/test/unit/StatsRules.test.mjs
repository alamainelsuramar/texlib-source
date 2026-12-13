// Tests des statistiques lues par XAMLAB. Lancer : node --test module/texlib/test/unit/StatsRules.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { autorise, debuts, domaine, estAdresseVisiteur, ficheCompte, lireJeton, JOUR_MS } from '../../app/src/StatsRules.mjs'

const JETON = 'a'.repeat(40)

test('statistiques : sans jeton réglé (ou trop court), la route est désactivée', () => {
  assert.equal(lireJeton({}), '')
  assert.equal(lireJeton({ TEXLIB_STATS_TOKEN: 'court' }), '')
  assert.equal(lireJeton({ TEXLIB_STATS_TOKEN: ` ${JETON} ` }), JETON)
  assert.equal(autorise(`Bearer ${JETON}`, ''), false)
})

test('statistiques : seul le bon jeton ouvre la route', () => {
  assert.equal(autorise(`Bearer ${JETON}`, JETON), true)
  assert.equal(autorise(`bearer ${JETON}`, JETON), true)
  assert.equal(autorise('Bearer ' + 'b'.repeat(40), JETON), false)
  assert.equal(autorise('', JETON), false)
  assert.equal(autorise(undefined, JETON), false)
})

test('statistiques : les visiteurs ne comptent pas comme des comptes', () => {
  assert.equal(estAdresseVisiteur('visiteur-0123456789abcdef@visiteur.invalid'), true)
  assert.equal(estAdresseVisiteur('a.b@imt-nord-europe.fr'), false)
})

test('statistiques : seul le domaine de l\'adresse sort de TexLib', () => {
  assert.equal(domaine('Jean.Dupont@Univ-Lille.FR'), 'univ-lille.fr')
  assert.equal(domaine('sans-arobase'), '')
  const f = ficheCompte({ email: 'x@exemple.org', first_name: 'Jean', signUpDate: new Date('2026-12-12T10:00:00Z'), loginCount: 3 }, 2)
  assert.deepEqual(Object.keys(f).sort(), ['connexions', 'derniereConnexion', 'domaine', 'inscrit', 'projets'])
  assert.equal(f.domaine, 'exemple.org')
  assert.equal(f.connexions, 3)
  assert.equal(f.derniereConnexion, null)
  assert.doesNotMatch(JSON.stringify(f), /Jean|x@/)
})

test('statistiques : périodes de 24 h, 7 et 30 jours', () => {
  const m = new Date('2026-12-13T12:00:00Z')
  const d = debuts(m)
  assert.equal(m - d.h24, JOUR_MS)
  assert.equal(m - d.j7, 7 * JOUR_MS)
  assert.equal(m - d.j30, 30 * JOUR_MS)
})
