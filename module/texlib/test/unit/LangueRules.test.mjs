import { test } from 'node:test'
import assert from 'node:assert/strict'
import { langueDemandee } from '../../app/src/LangueRules.mjs'

test('langue : le cookie texlib-langue choisit fr ou en, rien d’autre', () => {
  assert.equal(langueDemandee({ 'texlib-langue': 'en' }), 'en')
  assert.equal(langueDemandee({ 'texlib-langue': 'fr' }), 'fr')
  assert.equal(langueDemandee({ 'texlib-langue': 'de' }), null)
  assert.equal(langueDemandee({ 'texlib-langue': '../en' }), null)
  assert.equal(langueDemandee({}), null)
  assert.equal(langueDemandee(undefined, 'a=1; texlib-langue=en; b=2'), 'en')
  assert.equal(langueDemandee(undefined, 'texlib-langue=xx'), null)
})
