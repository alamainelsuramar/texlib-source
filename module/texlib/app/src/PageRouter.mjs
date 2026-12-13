import { appliquerLangue } from './Langue.mjs'
import Path from 'node:path'
import express from 'express'
import logger from '@overleaf/logger'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import RateLimiterMiddleware from '../../../../app/src/Features/Security/RateLimiterMiddleware.mjs'
import { RateLimiter } from '../../../../app/src/infrastructure/RateLimiter.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import PageController, { DOSSIER_PAGES } from './PageController.mjs'
import VisitorManager from './VisitorManager.mjs'
import { estPageEditeur, insererFeuilles, insererHabillageSite, lireConfigPages, traceFilet } from './PageRules.mjs'

const limiteInscription = new RateLimiter('texlib-register', { points: 10, duration: 3600 })

function attendre(f) {
  return (req, res, next) => Promise.resolve(f(req, res, next)).catch(next)
}

/** Requête d'une page HTML (et non d'une API JSON). */
function pageHtml(req) {
  return req.accepts(['html', 'json']) === 'html'
}

const VERSION_EDITEUR = Date.now().toString(36)
let installe = false

export default {
  apply(webRouter) {
    if (installe) return
    installe = true

    // Langue choisie par la personne (FR / EN), pour nos pages et pour l'éditeur du fork
    webRouter.use(appliquerLangue)
    webRouter.use('/texlib/static', express.static(Path.join(DOSSIER_PAGES, 'static'), { maxAge: '1h', index: false }))

    webRouter.get('/', attendre(PageController.accueil))
    // Le logo mène ici : la page d'accueil, même pour une session ouverte (« / » renvoie alors vers /tableau).
    webRouter.get('/accueil', attendre(PageController.pageAccueil))
    webRouter.get('/modeles', attendre(PageController.modeles))
    webRouter.get('/inscription', attendre(PageController.inscription))
    webRouter.get('/tableau', attendre(PageController.tableau))
    webRouter.get('/equipe', attendre(PageController.equipe))
    AuthenticationController.addEndpointToLoginWhitelist('/equipe')
    for (const p of ['/conditions', '/donnees', '/contact']) {
      webRouter.get(p, attendre(PageController.legal))
      AuthenticationController.addEndpointToLoginWhitelist(p)
    }
    webRouter.get('/texlib/api/projets', attendre(PageController.apiProjets))
    // Diagnostic : le filet de l'éditeur (editeur.js) signale qu'il a dû ouvrir le fichier ou compiler.
    webRouter.post('/texlib/api/editeur/filet', express.json({ limit: '1kb' }), (req, res) => {
      const userId = SessionManager.getLoggedInUserId(req.session)
      const t = userId && traceFilet(req.body)
      if (t) logger.warn({ userId, projectId: t.projet, action: t.action }, 'texlib: filet de l\'éditeur déclenché')
      res.status(204).end()
    })
    webRouter.post(
      '/inscription',
      RateLimiterMiddleware.rateLimit(limiteInscription, { getUserId: () => null }),
      attendre(PageController.inscrire)
    )

    // Les pages du fork remplacées par les nôtres (le reste de l'application est inchangé).
    webRouter.get('/login', (req, res, next) => (pageHtml(req) ? res.redirect('/inscription#connexion') : next()))
    webRouter.get('/register', (req, res) => res.redirect('/inscription'))
    webRouter.get('/project', (req, res, next) =>
      pageHtml(req) && !('classique' in req.query) ? res.redirect('/tableau') : next()
    )

    // Pages rendues par le fork : on ajoute notre habillage à la page rendue, sans toucher au cœur.
    // Éditeur et page « Vous rejoignez » d'un lien en lecture : feuilles de l'éditeur ;
    // autres pages (connexion, mot de passe, activation, erreurs 404 et 500, réglages) : habillage du site.
    // Nos propres pages sont envoyées par res.send et ne passent pas ici.
    // Toutes les réponses d'Express, y compris celles des routes du fork enregistrées avant les modules
    // et des gestionnaires d'erreurs (400, 404, 500) : on enveloppe res.render une seule fois.
    const renderOrigine = express.response.render
    express.response.render = function (vue, locals, cb) {
      const res = this
      const req = res.req
      if (typeof locals === 'function') { cb = locals; locals = {} }
      renderOrigine.call(res, vue, locals, async (err, html) => {
        if (err) return cb ? cb(err) : req.next(err)
        let resultat = html
        try {
          if (estPageEditeur(req.path)) {
            let visiteur = false
            try { visiteur = await VisitorManager.estVisiteur(SessionManager.getLoggedInUserId(req.session)) } catch {}
            resultat = insererFeuilles(html, visiteur, VERSION_EDITEUR)
          } else {
            resultat = insererHabillageSite(html, VERSION_EDITEUR, lireConfigPages().source)
          }
        } catch {}
        if (cb) return cb(null, resultat)
        res.send(resultat)
      })
    }

    for (const p of ['/', '/accueil', '/modeles', '/inscription', '/tableau']) {
      AuthenticationController.addEndpointToLoginWhitelist(p)
    }
  },
}
