import logger from '@overleaf/logger'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import RateLimiterMiddleware from '../../../../app/src/Features/Security/RateLimiterMiddleware.mjs'
import { RateLimiter } from '../../../../app/src/infrastructure/RateLimiter.mjs'
import PageController from './PageController.mjs'
import VisitorController from './VisitorController.mjs'
import VisitorManager from './VisitorManager.mjs'
import { lienEcritureVisiteur, peutCreerProjet, routeCompile, routeCreeProjet, routeInterditeVisiteur, routeInvitation } from './VisitorRules.mjs'

const { config } = VisitorManager
const HEURE_MS = 60 * 60 * 1000

const limites = {
  // Création de sessions visiteur : par adresse IP (anti-robots, en plus de la limite du proxy).
  creation: new RateLimiter('texlib-visitor-create', { points: config.creationsParHeureParIp, duration: 3600 }),
  compilation: new RateLimiter('texlib-visitor-compile', { points: config.compilationsParHeure, duration: 3600 }),
  conversion: new RateLimiter('texlib-visitor-convert', { points: 5, duration: 600 }),
  // Comptes : invitations par e-mail, par utilisateur (en plus du plafond du fork).
  invitation: new RateLimiter('texlib-invitations', { points: config.invitationsParHeure, duration: 3600 }),
}

// Cache court du statut visiteur, pour ne pas interroger Mongo à chaque requête.
const cache = new Map()
async function estVisiteurEnCache(userId) {
  const cle = String(userId)
  const c = cache.get(cle)
  if (c && c.jusqua > Date.now()) return c.valeur
  const valeur = await VisitorManager.estVisiteur(userId)
  cache.set(cle, { valeur, jusqua: Date.now() + 60 * 1000 })
  if (cache.size > 10000) cache.clear()
  return valeur
}
export function oublierStatut(userId) {
  cache.delete(String(userId))
}

/** Garde des visiteurs : partage et e-mails interdits, quotas, durée de session, activité. */
export async function gardeVisiteur(req, res, next) {
  let userId
  try {
    userId = SessionManager.getLoggedInUserId(req.session)
    if (!userId) return next()
    if (routeInvitation(req.method, req.path)) {
      try {
        await limites.invitation.consume(String(userId), 1, { method: 'userId' })
      } catch {
        return res.status(429).json({ erreur: 'quota_invitations', message: `Au plus ${config.invitationsParHeure} invitations par heure.` })
      }
    }
    if (!(await estVisiteurEnCache(userId))) return next()

    if (routeInterditeVisiteur(req.method, req.path, req.body)) {
      return res.status(403).json({ erreur: 'reserve_aux_comptes', message: 'Créez un compte pour partager ou gérer vos adresses.' })
    }
    if (lienEcritureVisiteur(req.method, req.path)) {
      if (req.method === 'POST') {
        return res.status(403).json({ erreur: 'ecriture_reservee_aux_comptes', message: 'Créez un compte pour modifier ce document à plusieurs.' })
      }
      return PageController.lienEcritureVisiteur(req, res)
    }
    if (routeCreeProjet(req.method, req.path)) {
      const n = await VisitorManager.nombreProjets(userId)
      if (!peutCreerProjet(n, config.maxProjets)) {
        return res.status(403).json({ erreur: 'quota_projets', max: config.maxProjets })
      }
    }
    if (routeCompile(req.method, req.path)) {
      try {
        await limites.compilation.consume(String(userId), 1, { method: 'userId' })
      } catch {
        return res.status(429).json({ status: 'too-recently-compiled', erreur: 'quota_compilations' })
      }
    }
    // Activité : au plus une écriture par heure ; le cookie suit la durée de conservation.
    const maintenant = Date.now()
    if (!req.session.texlibActivite || maintenant - req.session.texlibActivite > HEURE_MS) {
      req.session.texlibActivite = maintenant
      req.session.cookie.maxAge = config.joursConservation * 24 * HEURE_MS
      VisitorManager.noterActivite(userId).catch(err => logger.warn({ err, userId }, 'texlib: activité non notée'))
    }
    next()
  } catch (err) {
    logger.error({ err, userId }, 'texlib: erreur dans la garde visiteur')
    next(err)
  }
}

let installe = false

export default {
  apply(webRouter) {
    // Le fork appelle applyRouter plusieurs fois : n'installer qu'une fois.
    if (installe) return
    installe = true
    logger.debug({}, 'texlib: installation du mode visiteur')

    webRouter.use(gardeVisiteur)

    webRouter.get('/visiteur/nouveau', PageController.nouveauDocument)
    webRouter.post(
      '/visiteur/nouveau',
      RateLimiterMiddleware.rateLimit(limites.creation, { getUserId: () => null }),
      VisitorController.nouveau
    )
    webRouter.get('/visiteur/etat', VisitorController.etat)
    webRouter.post(
      '/visiteur/garder',
      RateLimiterMiddleware.rateLimit(limites.conversion),
      async (req, res, next) => {
        try {
          await VisitorController.garder(req, res)
          oublierStatut(SessionManager.getLoggedInUserId(req.session))
        } catch (err) { next(err) }
      }
    )
    AuthenticationController.addEndpointToLoginWhitelist('/visiteur/nouveau')
    AuthenticationController.addEndpointToLoginWhitelist('/visiteur/etat')
  },
}
