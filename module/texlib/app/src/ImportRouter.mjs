// Route d'import : POST /project/new/importer (fichier « qqfile », champ « modele »).
// Ouverte aux visiteurs (dans leur quota de projets, appliqué par la garde) et aux comptes,
// avec un plafond de taille et un plafond par heure ; routes d'import du fork fermées.
import fs from 'node:fs/promises'
import logger from '@overleaf/logger'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import ProjectUploadController from '../../../../app/src/Features/Uploads/ProjectUploadController.mjs'
import { RateLimiter } from '../../../../app/src/infrastructure/RateLimiter.mjs'
import VisitorManager from './VisitorManager.mjs'
import ImportManager, { ErreurImport } from './ImportManager.mjs'
import { detecterFormat, lireConfigImport, modeleCible, refusExport, routeExportConversion, routeImportFork } from './ImportRules.mjs'
import { langueDemandee } from './LangueRules.mjs'

const config = lireConfigImport()
const MO = 1024 * 1024
const limites = {
  visiteur: new RateLimiter('texlib-import-visiteur', { points: config.parHeureVisiteur, duration: 3600 }),
  compte: new RateLimiter('texlib-import-compte', { points: config.parHeureCompte, duration: 3600 }),
}

/** Garde de toutes les routes : les imports du fork (sans nos plafonds) sont refusés. */
export function fermerImportsFork(req, res, next) {
  if (routeImportFork(req.method, req.path)) {
    return res.status(403).json({ success: false, erreur: 'import_par_texlib', message: 'Importez depuis « Mes documents ».' })
  }
  next()
}

async function profil(req) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const visiteur = await VisitorManager.estVisiteur(userId)
  return { userId, visiteur, maxMo: visiteur ? config.moVisiteur : config.moCompte }
}

/** Export en Word, Markdown ou HTML : même plafond horaire que l'import (conversion par Pandoc). */
async function plafondExport(req, res, next) {
  if (!routeExportConversion(req.method, req.path)) return next()
  try {
    const userId = SessionManager.getLoggedInUserId(req.session)
    if (!userId) return next()
    const visiteur = await VisitorManager.estVisiteur(userId)
    try {
      await (visiteur ? limites.visiteur : limites.compte).consume(String(userId), 1, { method: 'userId' })
    } catch {
      const parHeure = visiteur ? config.parHeureVisiteur : config.parHeureCompte
      const { statut, corps } = refusExport(parHeure, langueDemandee(req.cookies, req.headers.cookie), req.query?.responseFormat)
      return res.status(statut).json(corps)
    }
    next()
  } catch (err) { next(err) }
}

/** Avant l'envoi : taille annoncée, plafond horaire. */
async function avantEnvoi(req, res, next) {
  try {
    const p = await profil(req)
    req.texlibImport = p
    const annonce = Number.parseInt(req.get('content-length') || '0', 10)
    if (annonce > p.maxMo * MO + 64 * 1024) {
      return res.status(413).json({ success: false, erreur: 'trop_gros', maxMo: p.maxMo })
    }
    try {
      await (p.visiteur ? limites.visiteur : limites.compte).consume(String(p.userId), 1, { method: 'userId' })
    } catch {
      return res.status(429).json({ success: false, erreur: 'quota_imports', parHeure: p.visiteur ? config.parHeureVisiteur : config.parHeureCompte })
    }
    next()
  } catch (err) { next(err) }
}

// Dernier import réussi par utilisateur (10 min) : si la réponse se perd côté navigateur
// (connexion coupée, extension), l'interface le retrouve au lieu d'afficher un échec.
const derniers = new Map()
const GARDE_MS = 10 * 60 * 1000
function retenir(userId, corps) {
  const maintenant = Date.now()
  for (const [k, v] of derniers) if (maintenant - v.t > GARDE_MS) derniers.delete(k)
  derniers.set(String(userId), { t: maintenant, corps })
}
export function dernierImport(userId, depuis) {
  const d = derniers.get(String(userId))
  return d && Date.now() - d.t <= GARDE_MS && d.t >= Number(depuis || 0) ? d.corps : null
}

async function importer(req, res) {
  const { userId, maxMo } = req.texlibImport
  const fichier = req.file
  try {
    if (fichier.size > maxMo * MO) return res.status(413).json({ success: false, erreur: 'trop_gros', maxMo })
    // Fichier entier (au plus maxMo) : les noms internes d'une archive sont dans son répertoire final.
    const format = detecterFormat(await fs.readFile(fichier.path), fichier.originalname)
    if (!format) return res.status(422).json({ success: false, erreur: 'format' })
    const modele = modeleCible(format, String(req.body?.modele || ''))
    const r = await ImportManager.importer({ userId, chemin: fichier.path, nomFichier: fichier.originalname, format, modele })
    const corps = { success: true, project_id: r.projectId, format, modele, rapport: r.rapport }
    retenir(userId, corps)
    res.json(corps)
  } catch (err) {
    if (err instanceof ErreurImport) {
      logger.info({ userId, code: err.code, err: err.cause }, 'texlib: import refusé')
      return res.status(422).json({ success: false, erreur: err.code })
    }
    logger.error({ err, userId }, 'texlib: import en échec')
    res.status(500).json({ success: false, erreur: 'echec' })
  } finally {
    await fs.rm(fichier.path, { force: true }).catch(() => {})
  }
}

let installe = false

export default {
  config,
  apply(webRouter) {
    if (installe) return
    installe = true
    webRouter.use(fermerImportsFork)
    // État pour l'interface : bouton « Importer un document » et plafonds affichés.
    webRouter.get('/texlib/api/import', (req, res, next) => {
      if (!SessionManager.getLoggedInUserId(req.session)) return res.json({ actif: false })
      profil(req).then(p => res.json({
        actif: config.actif, maxMo: p.maxMo, visiteur: p.visiteur,
        parHeure: p.visiteur ? config.parHeureVisiteur : config.parHeureCompte,
      }), next)
    })
    if (!config.actif) return
    // Diagnostic : le navigateur signale un import qu'il n'a pas pu afficher (texte court, journalisé).
    webRouter.post('/texlib/api/import/trace', (req, res) => {
      const userId = SessionManager.getLoggedInUserId(req.session)
      if (!userId) return res.status(204).end()
      let corps = ''
      req.setEncoding('utf8')
      req.on('data', c => { if (corps.length < 2000) corps += c })
      req.on('end', () => { logger.warn({ userId, ua: String(req.headers['user-agent'] || '').slice(0, 120), trace: corps.slice(0, 2000) }, 'texlib: import non affiché'); res.status(204).end() })
    })
    webRouter.get('/texlib/api/import/dernier', (req, res) => {
      const userId = SessionManager.getLoggedInUserId(req.session)
      const d = userId && dernierImport(userId, req.query?.depuis)
      res.json(d || { success: false })
    })
    webRouter.use(plafondExport)
    webRouter.post(
      '/project/new/importer',
      AuthenticationController.requireLogin(),
      avantEnvoi,
      ProjectUploadController.multerMiddleware,
      (req, res, next) => importer(req, res).catch(next)
    )
  },
}
