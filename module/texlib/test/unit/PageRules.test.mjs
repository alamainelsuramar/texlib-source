// Tests des règles des pages. Lancer : node --test module/texlib/test/unit/PageRules.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { invitationsEnAttente, filtrerDon, lienDon, insererFeuilles, insererHabillageSite, estPageEditeur, politiqueSecurite, filtrerGaranties, garantiesAffichees, lireConfigPages, remplir, validerInscription } from '../../app/src/PageRules.mjs'

const ACCUEIL = ['cloisonnement', 'prives', 'https', 'source', 'sauvegardes', 'donnees']
  .map(k => `<div class="garantie" data-garantie="${k}"><h3>${k}</h3><p>x {{sauvegarde_frequence}}</p></div>`).join('') +
  '<p>Sur notre serveur, {{hebergement_lieu}}.</p>'

test('garanties : par défaut, seules les garanties vérifiées sont affichées', () => {
  const html = filtrerGaranties(ACCUEIL, lireConfigPages({}))
  for (const k of ['cloisonnement', 'prives', 'source']) assert.match(html, new RegExp(`data-garantie="${k}"`))
  for (const k of ['https', 'sauvegardes', 'donnees']) assert.doesNotMatch(html, new RegExp(`data-garantie="${k}"`))
  assert.match(html, /Sur notre serveur\.<\/p>/)
  assert.doesNotMatch(html, /\{\{/)
})

test('garanties : une garantie sans sa valeur n\'est jamais affichée', () => {
  const g = garantiesAffichees(lireConfigPages({ TEXLIB_GARANTIES: 'sauvegardes,donnees,https' }))
  assert.deepEqual([...g], ['https'])
})

test('garanties : affichées avec leur valeur une fois réglées', () => {
  const html = filtrerGaranties(ACCUEIL, lireConfigPages({
    TEXLIB_GARANTIES: 'cloisonnement,prives,source,https,sauvegardes,donnees',
    TEXLIB_SAUVEGARDE_FREQUENCE: 'chaque nuit', TEXLIB_HEBERGEMENT_LIEU: 'en France <b>',
  }))
  assert.equal((html.match(/data-garantie=/g) || []).length, 6)
  assert.match(html, /chaque nuit/)
  assert.match(html, /en France &lt;b&gt;/)
})

test('pages : les valeurs injectées sont échappées', () => {
  assert.equal(remplir('<meta content="{{csrf}}">', { csrf: '"><script>' }), '<meta content="&quot;&gt;&lt;script&gt;">')
  assert.equal(remplir('{{inconnu}}', {}), '{{inconnu}}')
  assert.equal(remplir('{{contenu}}', { contenu: '<p>texte publié</p>' }), '<p>texte publié</p>')
})

test('inscription : une étape, adresse et mot de passe', () => {
  assert.equal(validerInscription({ email: 'a@b.fr', password: 'phrase-longue' }).ok, true)
  assert.equal(validerInscription({ email: 'visiteur-x@visiteur.invalid', password: 'phrase-longue' }).ok, false)
  assert.equal(validerInscription({ email: 'a@b.fr', password: '1234567' }).ok, false)
})

test('sécurité : politique stricte, scripts par nonce seulement', () => {
  const p = politiqueSecurite('abc')
  assert.match(p, /script-src 'self' 'nonce-abc'/)
  assert.doesNotMatch(p, /script-src[^;]*unsafe-inline/)
  assert.match(p, /frame-ancestors 'none'/)
  assert.match(p, /object-src 'none'/)
})

test('éditeur : habillage TexLib ajouté, partage masqué pour un visiteur seulement', () => {
  const html = '<html><head><title>x</title></head><body></body></html>'
  assert.match(insererFeuilles(html, false), /editeur\.css\?v=1"><\/head>/)
  assert.doesNotMatch(insererFeuilles(html, false), /editeur-visiteur/)
  assert.match(insererFeuilles(html, true), /editeur-visiteur\.css/)
})

test('éditeur : le script jour / nuit reprend le nonce du fork, et rien sans nonce', () => {
  const avec = '<head><script nonce="AbC+1/=">x</script></head>'
  assert.match(insererFeuilles(avec, false), /<script nonce="AbC\+1\/=" src="\/texlib\/static\/editeur\.js\?v=1" defer><\/script><\/head>/)
  assert.doesNotMatch(insererFeuilles('<head></head>', false), /editeur\.js/)
})

test('pages : aucune ressource chargée hors de TexLib (polices comprises)', async () => {
  const { politiqueSecurite } = await import('../../app/src/PageRules.mjs')
  assert.doesNotMatch(politiqueSecurite('n'), /https?:/)
  const fs = await import('node:fs')
  const dossier = new URL('../../pages/', import.meta.url)
  for (const f of fs.readdirSync(dossier).filter(f => f.endsWith('.html'))) {
    assert.doesNotMatch(fs.readFileSync(new URL(f, dossier), 'utf8'), /fonts\.(googleapis|gstatic)/, f)
  }
})

test('don : seul un lien https est retenu', () => {
  assert.equal(lienDon('https://liberapay.com/TexLib'), 'https://liberapay.com/TexLib')
  assert.equal(lienDon('http://exemple.fr'), '')
  assert.equal(lienDon('javascript:alert(1)'), '')
  assert.equal(lienDon(''), '')
})

test('don : le bloc n\'apparaît que si un lien est configuré', () => {
  const html = 'a<!--don--><a href="{{don}}">Soutenir</a><!--/don-->b'
  assert.equal(filtrerDon(html, { don: '' }), 'ab')
  assert.equal(filtrerDon(html, { don: 'https://x.fr' }), 'a<a href="{{don}}">Soutenir</a>b')
})

test('tableau : invitations en attente, lien vers la page d\'acceptation du fork, entrées douteuses écartées', () => {
  const n = [
    { templateKey: 'notification_project_invite', messageOpts: { userName: 'alice', projectName: 'Thèse', projectId: '6b1d58e66a2baf8b7b447483', token: 'b3127fab8545ee3eaeb67146816869c7140e8c635e89712f' } },
    { templateKey: 'notification_project_invite', messageOpts: { userName: 'x', projectName: 'y', projectId: '../../etc', token: 'abc' } },
    { templateKey: 'autre', messageOpts: { projectId: '6b1d58e66a2baf8b7b447483', token: 'b3127fab8545ee3e' } },
  ]
  assert.deepEqual(invitationsEnAttente(n), [{ projet: 'Thèse', de: 'alice', lien: '/project/6b1d58e66a2baf8b7b447483/invite/token/b3127fab8545ee3eaeb67146816869c7140e8c635e89712f' }])
  assert.deepEqual(invitationsEnAttente(undefined), [])
})

test('pages du fork : feuille et script TexLib ajoutés une seule fois, script avec le nonce du fork', () => {
  const html = '<html><head><script nonce="Xy9=">x</script></head><body></body></html>'
  const r = insererHabillageSite(html)
  assert.match(r, /<link rel="stylesheet" href="\/texlib\/static\/fork\.css\?v=1"><script nonce="Xy9=" src="\/texlib\/static\/fork\.js\?v=1"><\/script><\/head>/)
  assert.equal(insererHabillageSite(r), r)
  assert.doesNotMatch(insererHabillageSite('<head></head>'), /fork\.js/)
  assert.equal(insererHabillageSite('{"ok":1}'), '{"ok":1}')
  assert.match(insererHabillageSite('<head></head>', '1', 'https://exemple.test/src"x'), /<meta name="texlib-source" content="https:\/\/exemple\.test\/src&quot;x">/)
  assert.doesNotMatch(insererHabillageSite('<head></head>', '1', 'javascript:alert(1)'), /texlib-source/)
})

test('pages du fork : seules l\'éditeur et la lecture par lien prennent les feuilles de l\'éditeur', () => {
  assert.ok(estPageEditeur('/project/0123456789abcdef01234567'))
  assert.ok(estPageEditeur('/read/abcdefghijkl'))
  for (const p of ['/logout', '/login', '/user/settings', '/project', '/user/password/set', '/introuvable']) assert.ok(!estPageEditeur(p), p)
  assert.match(insererFeuilles('<head></head>', false), /fork\.css/)
})

test('filet de l\'éditeur : seules une action connue et un projet bien formé sont journalisés', async () => {
  const { traceFilet } = await import('../../app/src/PageRules.mjs')
  const id = '0123456789abcdef01234567'
  assert.deepEqual(traceFilet({ action: 'compilation', projet: id }), { action: 'compilation', projet: id })
  assert.deepEqual(traceFilet({ action: 'fichier', projet: id, extra: 'x' }), { action: 'fichier', projet: id })
  assert.equal(traceFilet({ action: 'autre', projet: id }), null)
  assert.equal(traceFilet({ action: 'compilation', projet: '../etc' }), null)
  assert.equal(traceFilet({ action: 'compilation', projet: id + '\nfaux' }), null)
  assert.equal(traceFilet(null), null)
  assert.equal(traceFilet('compilation'), null)
})
