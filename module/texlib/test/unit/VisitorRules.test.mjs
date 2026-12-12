// Tests des règles du mode visiteur. Lancer : node --test module/texlib/test/unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  adresseVisiteur, dateExpiration, estAdresseVisiteur, estExpire, estModeleValide, joursRestants,
  lienEcritureVisiteur, lireConfig, peutCreerProjet, routeCompile, routeCreeProjet, routeInterditeVisiteur, routeInvitation,
  validerConversion, verifierCloisonnement,
} from '../../app/src/VisitorRules.mjs'

const JOUR = 24 * 3600 * 1000

test('conservation : 30 jours par défaut après la dernière activité', () => {
  assert.equal(lireConfig({}).joursConservation, 30)
  const d = new Date('2026-12-01T10:00:00Z')
  assert.equal(dateExpiration(d, 30).toISOString(), '2026-12-31T10:00:00.000Z')
})

test('conservation : jours restants affichés par le bandeau', () => {
  const now = new Date('2026-12-01T00:00:00Z')
  assert.equal(joursRestants(new Date(now.getTime() + 30 * JOUR), now), 30)
  assert.equal(joursRestants(new Date(now.getTime() + 1), now), 1)
  assert.equal(joursRestants(new Date(now.getTime() - JOUR), now), 0)
})

test('purge : un visiteur est expiré à l\'échéance, pas avant', () => {
  const now = new Date('2026-12-01T00:00:00Z')
  assert.equal(estExpire(new Date(now.getTime() - 1), now), true)
  assert.equal(estExpire(now, now), true)
  assert.equal(estExpire(new Date(now.getTime() + 1), now), false)
})

test('quotas : réglages bornés, valeurs par défaut prudentes', () => {
  const c = lireConfig({})
  assert.deepEqual([c.maxProjets, c.compilationsParHeure, c.dureeCompilation, c.creationsParHeureParIp], [5, 30, 60, 5])
  assert.equal(lireConfig({ TEXLIB_VISITOR_MAX_PROJECTS: '9999' }).maxProjets, 50)
  assert.equal(lireConfig({ TEXLIB_VISITOR_COMPILE_TIMEOUT: '1' }).dureeCompilation, 10)
  assert.equal(lireConfig({ TEXLIB_VISITOR_MAX_PROJECTS: 'abc' }).maxProjets, 5)
})

test('quotas : nombre de projets', () => {
  assert.equal(peutCreerProjet(0, 5), true)
  assert.equal(peutCreerProjet(4, 5), true)
  assert.equal(peutCreerProjet(5, 5), false)
})

test('quotas : les routes qui créent un projet sont reconnues', () => {
  assert.equal(routeCreeProjet('POST', '/project/new'), true)
  assert.equal(routeCreeProjet('POST', '/project/new/upload'), true)
  assert.equal(routeCreeProjet('POST', '/project/abc123/clone'), true)
  assert.equal(routeCreeProjet('GET', '/project/new'), false)
  assert.equal(routeCreeProjet('POST', '/project/abc/compile'), false)
})

test('quotas : la compilation est reconnue', () => {
  assert.equal(routeCompile('POST', '/project/abc/compile'), true)
  assert.equal(routeCompile('POST', '/project/abc/compile?auto_compile=true'), true)
  assert.equal(routeCompile('POST', '/project/abc/compile/stop'), false)
})

test('partage : interdit aux visiteurs', () => {
  for (const p of ['/project/a/invite', '/project/a/invites', '/project/a/invite/x/resend', '/project/a/share',
    '/project/a/tokens', '/project/a/transfer-ownership', '/project/a/settings/admin', '/project/a/collaborators/u']) {
    assert.equal(routeInterditeVisiteur('POST', p), true, p)
  }
  assert.equal(routeInterditeVisiteur('PUT', '/project/a/settings/admin'), true)
  assert.equal(routeInterditeVisiteur('DELETE', '/project/a/invite/x'), true)
})

test('e-mails : aucune route qui envoie un e-mail n\'est ouverte au visiteur', () => {
  for (const p of ['/user/emails', '/user/emails/confirm', '/user/emails/resend-confirmation-code',
    '/user/password/update', '/user/password/reset', '/user/settings', '/user/delete', '/user/newsletter/subscribe']) {
    assert.equal(routeInterditeVisiteur('POST', p), true, p)
  }
})

test('partage : la lecture et l\'édition ne sont pas bloquées', () => {
  assert.equal(routeInterditeVisiteur('GET', '/project/a/invites'), false)
  assert.equal(routeInterditeVisiteur('POST', '/project/a/compile'), false)
  assert.equal(routeInterditeVisiteur('POST', '/project/a/doc/b'), false)
  assert.equal(routeInterditeVisiteur('POST', '/project/new'), false)
})

test('identification : adresse technique dans un domaine non distribuable', () => {
  const a = adresseVisiteur('0123456789abcdef0123456789abcdef')
  assert.match(a, /^visiteur-[a-f0-9]{32}@visiteur\.invalid$/)
  assert.equal(estAdresseVisiteur(a), true)
  assert.equal(estAdresseVisiteur('jean@exemple.fr'), false)
  assert.throws(() => adresseVisiteur('../evil'))
})

test('modèles : seuls les quatre modèles et le document vide sont acceptés', () => {
  for (const m of ['article', 'rapport', 'these', 'presentation', 'vide']) assert.equal(estModeleValide(m), true)
  for (const m of ['', '../etc', 'Article', undefined]) assert.equal(estModeleValide(m), false)
})

test('conversion : adresse et mot de passe exigés', () => {
  assert.equal(validerConversion({ email: 'Jean@Exemple.fr ', password: 'phrase-longue' }).ok, true)
  assert.equal(validerConversion({ email: 'Jean@Exemple.fr', password: 'phrase-longue' }).email, 'jean@exemple.fr')
  assert.deepEqual(validerConversion({ email: 'pas-une-adresse', password: 'phrase-longue' }).erreurs, ['email'])
  assert.deepEqual(validerConversion({ email: 'a@b.fr', password: 'court' }).erreurs, ['password'])
  assert.deepEqual(validerConversion({ email: 'visiteur-x@visiteur.invalid', password: 'phrase-longue' }).erreurs, ['email'])
  assert.equal(validerConversion({}).ok, false)
})

test('cloisonnement : démarrage refusé en accès public sans compilation cloisonnée', () => {
  assert.equal(verifierCloisonnement({ OVERLEAF_SESSION_SECRET: 's', OVERLEAF_ALLOW_PUBLIC_ACCESS: 'true' }).ok, false)
  assert.equal(verifierCloisonnement({ OVERLEAF_SESSION_SECRET: 's', OVERLEAF_ALLOW_PUBLIC_ACCESS: 'true', SANDBOXED_COMPILES: 'true' }).ok, false)
  assert.equal(verifierCloisonnement({ OVERLEAF_SESSION_SECRET: 's', OVERLEAF_ALLOW_PUBLIC_ACCESS: 'true', SANDBOXED_COMPILES: 'true', DOCKER_RUNNER: 'true' }).ok, true)
  assert.equal(verifierCloisonnement({ OVERLEAF_SESSION_SECRET: 's', SANDBOXED_COMPILES: 'true', DOCKER_RUNNER: 'true', TEX_COMPILER_EXTRA_FLAGS: '-shell-escape' }).ok, false)
})

test('sessions : démarrage refusé sans secret de session stable', () => {
  assert.equal(verifierCloisonnement({ SANDBOXED_COMPILES: 'true', DOCKER_RUNNER: 'true' }).ok, false)
  assert.equal(verifierCloisonnement({ SANDBOXED_COMPILES: 'true', DOCKER_RUNNER: 'true', OVERLEAF_SESSION_SECRET: 's' }).ok, true)
  assert.equal(verifierCloisonnement({ TEXLIB_VISITOR_ENABLED: 'false' }).ok, true)
})

test('visiteur : /user/settings permis pour les seules préférences d’affichage de l’éditeur', () => {
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', { overallTheme: 'light-' }), false)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', { fontSize: 14, _csrf: 'x' }), false)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', { email: 'a@b.fr' }), true)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', { overallTheme: '', first_name: 'A' }), true)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', { zotero: {} }), true)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', {}), true)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings'), true)
  assert.equal(routeInterditeVisiteur('POST', '/user/settings', [ 'overallTheme' ]), true)
})

test('activation : un navigateur en session visiteur peut activer un compte par son lien (mot de passe choisi)', () => {
  assert.equal(routeInterditeVisiteur('POST', '/user/password/set'), false)
  assert.equal(routeInterditeVisiteur('POST', '/user/password/update'), true)
})

test('visiteur : le lien de partage en écriture est réservé aux comptes, le lien en lecture reste ouvert', () => {
  assert.equal(lienEcritureVisiteur('GET', '/7328724113nfrtqyhdpyjs'), true)
  assert.equal(lienEcritureVisiteur('POST', '/7328724113nfrtqyhdpyjs/grant'), true)
  assert.equal(lienEcritureVisiteur('GET', '/7328724113nfrtqyhdpyjs?x=1'), true)
  assert.equal(lienEcritureVisiteur('GET', '/read/nxxsbfmgjvzk'), false)
  assert.equal(lienEcritureVisiteur('POST', '/read/nxxsbfmgjvzk/grant'), false)
  assert.equal(lienEcritureVisiteur('GET', '/tableau'), false)
  assert.equal(lienEcritureVisiteur('GET', '/project/6b1d58e66a2baf8b7b447483'), false)
  assert.equal(lienEcritureVisiteur('DELETE', '/7328724113nfrtqyhdpyjs'), false)
})

test('comptes : 10 coauteurs et 20 invitations par heure par défaut, bornés', () => {
  assert.equal(lireConfig({}).maxCoauteurs, 10)
  assert.equal(lireConfig({}).invitationsParHeure, 20)
  assert.equal(lireConfig({ TEXLIB_MAX_COAUTEURS: '0' }).maxCoauteurs, 1)
  assert.equal(lireConfig({ TEXLIB_INVITATIONS_PAR_HEURE: '99999' }).invitationsParHeure, 500)
  assert.equal(lireConfig({ TEXLIB_MAX_COAUTEURS: 'x' }).maxCoauteurs, 10)
})

test('comptes : seule l\'invitation par e-mail est soumise au plafond d\'invitations', () => {
  assert.equal(routeInvitation('POST', '/project/6b1d58e66a2baf8b7b447483/invite'), true)
  assert.equal(routeInvitation('GET', '/project/6b1d58e66a2baf8b7b447483/invite'), false)
  assert.equal(routeInvitation('POST', '/project/6b1d58e66a2baf8b7b447483/invite/token/abc/accept'), false)
  assert.equal(routeInvitation('POST', '/project/6b1d58e66a2baf8b7b447483/invites'), false)
  assert.equal(routeInvitation('POST', '/project/x/invite'), false)
})
