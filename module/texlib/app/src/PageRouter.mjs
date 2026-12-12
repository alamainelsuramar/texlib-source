import { appliquerLangue } from './Langue.mjs'
import Path from 'node:path'
import express from 'express'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import RateLimiterMiddleware from '../../../../app/src/Features/Security/RateLimiterMiddleware.mjs'
import { RateLimiter } from '../../../../app/src/infrastructure/RateLimiter.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import PageController, { DOSSIER_PAGES } from './PageController.mjs'
import VisitorManager from './VisitorManager.mjs'
import { insererFeuilles } from './PageRules.mjs'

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
    for (const p of ['/conditions', '/donnees', '/contact']) {
      webRouter.get(p, attendre(PageController.legal))
      AuthenticationController.addEndpointToLoginWhitelist(p)
    }
    webRouter.get('/texlib/api/projets', attendre(PageController.apiProjets))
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

    // Éditeur du fork, et page « Vous rejoignez » d'un lien en lecture : on ajoute notre habillage
    // à la page rendue, sans toucher au cœur.
    const habiller = (req, res, next) => {
      const render = res.render.bind(res)
      res.render = (vue, locals, cb) => {
        if (typeof locals === 'function') { cb = locals; locals = {} }
        render(vue, locals, async (err, html) => {
          if (err) return cb ? cb(err) : next(err)
          let visiteur = false
          try { visiteur = await VisitorManager.estVisiteur(SessionManager.getLoggedInUserId(req.session)) } catch {}
          const resultat = insererFeuilles(html, visiteur, VERSION_EDITEUR)
          if (cb) return cb(null, resultat)
          res.send(resultat)
        })
      }
      next()
    }
    webRouter.get('/project/:Project_id', (req, res, next) =>
      pageHtml(req) && /^[a-f0-9]{24}$/.test(req.params.Project_id) ? habiller(req, res, next) : next()
    )
    webRouter.get('/read/:jeton', (req, res, next) =>
      pageHtml(req) && /^[a-z]{12}$/.test(req.params.jeton) ? habiller(req, res, next) : next()
    )

    for (const p of ['/', '/accueil', '/modeles', '/inscription', '/tableau']) {
      AuthenticationController.addEndpointToLoginWhitelist(p)
    }
  },
}
