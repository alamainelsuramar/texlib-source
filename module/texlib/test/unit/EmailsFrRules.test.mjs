import test from 'node:test'
import assert from 'node:assert/strict'
import { actionFr, francisePlain, franciseHtml } from '../../app/src/EmailsFrRules.mjs'

test('e-mails : signature en français dans la version texte', () => {
  const t = francisePlain('Bonjour\r\n\r\nRegards,\r\nThe TexLib Team - https://texlib.fr', 'TexLib', 'https://texlib.fr')
  assert.match(t, /Bien cordialement,\r\nL'équipe TexLib – https:\/\/texlib.fr$/)
  assert.doesNotMatch(t, /Regards/)
})

test('e-mails : langue et lien de secours en français dans la version HTML', () => {
  const h = franciseHtml('<html lang="en" xml:lang="en"><p>If the button above does not appear, please copy and paste this link into your browser\'s address bar:</p>')
  assert.match(h, /lang="fr"/)
  assert.match(h, /Si le bouton ne s'affiche pas/)
})

test('e-mails : actions de sécurité traduites, inconnues génériques', () => {
  assert.equal(actionFr('password changed'), 'mot de passe modifié')
  assert.equal(actionFr('quelque chose'), 'modification du compte')
})
