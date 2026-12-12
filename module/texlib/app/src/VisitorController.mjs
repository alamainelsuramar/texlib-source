import logger from '@overleaf/logger'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import VisitorManager from './VisitorManager.mjs'
import { langueDemandee } from './LangueRules.mjs'
import { DEMANDE_IMPORT, estModeleValide, joursRestants, PAGE_IMPORT, peutCreerProjet } from './VisitorRules.mjs'

const { config } = VisitorManager

/** « Nouveau document » : crée au besoin le compte visiteur, puis le projet, et ouvre l'éditeur. */
export async function nouveau(req, res) {
  const modele = req.body?.modele || req.query?.modele
  const importer = modele === DEMANDE_IMPORT
  if (!importer && !estModeleValide(modele)) return res.status(400).json({ erreur: 'modele_inconnu' })
  // Piège à robots : champ invisible qu'un humain laisse vide.
  if (req.body?.site_web) return res.status(400).json({ erreur: 'refuse' })

  let userId = SessionManager.getLoggedInUserId(req.session)
  try {
    if (importer) {
      // Le document naîtra de l'import (quota de documents vérifié à ce moment-là).
      if (userId) return res.redirect(PAGE_IMPORT)
      const user = await VisitorManager.creerVisiteur({ ip: req.ip })
      AuthenticationController.setRedirectInSession(req, PAGE_IMPORT)
      req.session.justRegistered = false
      return await AuthenticationController.promises.finishLogin(user, req, res)
    }
    if (userId) {
      if (await VisitorManager.estVisiteur(userId)) {
        const n = await VisitorManager.nombreProjets(userId)
        if (!peutCreerProjet(n, config.maxProjets)) {
          if (req.accepts(['html', 'json']) === 'html') return res.redirect('/tableau#quota')
          return res.status(403).json({ erreur: 'quota_projets', max: config.maxProjets })
        }
      }
      const projet = await VisitorManager.creerProjetDepuisModele(userId, modele, langueDemandee(req.cookies, req.headers.cookie) || 'fr')
      return res.redirect(`/project/${projet._id}`)
    }
    const user = await VisitorManager.creerVisiteur({ ip: req.ip })
    const projet = await VisitorManager.creerProjetDepuisModele(user._id, modele, langueDemandee(req.cookies, req.headers.cookie) || 'fr')
    AuthenticationController.setRedirectInSession(req, `/project/${projet._id}`)
    req.session.justRegistered = false
    await AuthenticationController.promises.finishLogin(user, req, res)
  } catch (err) {
    logger.error({ err, userId }, 'texlib: échec de création du document visiteur')
    res.status(500).json({ erreur: 'creation_impossible' })
  }
}

/** État affiché par le bandeau visiteur. */
export async function etat(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const f = await VisitorManager.fiche(userId)
  if (!f) return res.json({ visiteur: false })
  res.json({
    visiteur: true,
    joursRestants: joursRestants(f.expiresAt),
    expiration: f.expiresAt,
    projets: await VisitorManager.nombreProjets(userId),
    maxProjets: config.maxProjets,
  })
}

/** « Garder mes fichiers » : conversion en compte normal. */
export async function garder(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  if (!userId) return res.status(401).json({ erreur: 'non_connecte' })
  const r = await VisitorManager.convertir(userId, { email: req.body?.email, password: req.body?.password })
  if (!r.ok) return res.status(r.erreurs.includes('pas_visiteur') ? 403 : 422).json({ erreurs: r.erreurs })
  if (req.session?.user) req.session.user.email = String(req.body.email).trim().toLowerCase()
  res.json({ ok: true })
}

export default { nouveau, etat, garder }
