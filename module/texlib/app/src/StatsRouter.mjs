// GET /texlib/stats : chiffres d'usage pour le Hub de supervision XAMLAB.
// Protégé par TEXLIB_STATS_TOKEN (en-tête Authorization: Bearer) ; sans jeton réglé, la route répond 404.
// Aucune adresse complète, aucun nom, aucune adresse IP : des nombres et des domaines d'adresse.
import logger from '@overleaf/logger'
import { getCollectionInternal, ObjectId } from '../../../../app/src/infrastructure/mongodb.mjs'
import { autorise, debuts, DERNIERS_COMPTES, ficheCompte, lireJeton, PERIODES, REGEX_VISITEUR } from './StatsRules.mjs'

const PAS_VISITEUR = { email: { $not: REGEX_VISITEUR } }

function idDepuis(date) {
  return ObjectId.createFromTime(Math.floor(date.getTime() / 1000))
}

async function connexions(audit, depuis) {
  // Connexions (formulaire, Google…) : journal userAuditLogEntries, opération « login ».
  // Les sessions visiteur passent aussi par la connexion : on les sépare par l'adresse du compte.
  const [r] = await audit.aggregate([
    { $match: { operation: 'login', timestamp: { $gte: depuis } } },
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'u', pipeline: [{ $project: { email: 1 } }] } },
    { $unwind: '$u' },
    { $match: { 'u.email': { $not: REGEX_VISITEUR } } },
    { $group: { _id: null, total: { $sum: 1 }, comptes: { $addToSet: '$userId' } } },
    { $project: { _id: 0, total: 1, comptes: { $size: '$comptes' } } },
  ]).toArray()
  return r || { total: 0, comptes: 0 }
}

export async function statistiques(maintenant = new Date()) {
  const [users, projects, audit, visiteurs] = await Promise.all(
    ['users', 'projects', 'userAuditLogEntries', 'texlibVisitors'].map(n => getCollectionInternal(n))
  )
  const d = debuts(maintenant)
  const out = { genereLe: maintenant.toISOString(), comptes: {}, connexions: {}, visiteurs: {}, projets: {} }

  out.comptes.total = await users.countDocuments(PAS_VISITEUR)
  out.visiteurs.enCours = await visiteurs.countDocuments({})
  out.projets.total = await projects.countDocuments({})
  for (const cle of Object.keys(PERIODES)) {
    out.comptes[`nouveaux_${cle}`] = await users.countDocuments({ ...PAS_VISITEUR, signUpDate: { $gte: d[cle] } })
    out.comptes[`actifs_${cle}`] = await users.countDocuments({ ...PAS_VISITEUR, lastActive: { $gte: d[cle] } })
    out.connexions[cle] = await connexions(audit, d[cle])
    out.visiteurs[`nouveaux_${cle}`] = await visiteurs.countDocuments({ _id: { $gte: idDepuis(d[cle]) } })
    out.projets[`crees_${cle}`] = await projects.countDocuments({ _id: { $gte: idDepuis(d[cle]) } })
    out.projets[`modifies_${cle}`] = await projects.countDocuments({ lastUpdated: { $gte: d[cle] } })
  }

  const recents = await users
    .find(PAS_VISITEUR, { projection: { email: 1, signUpDate: 1, lastLoggedIn: 1, loginCount: 1 } })
    .sort({ signUpDate: -1 })
    .limit(DERNIERS_COMPTES)
    .toArray()
  out.derniersComptes = []
  for (const u of recents) {
    const n = await projects.countDocuments({ owner_ref: u._id })
    out.derniersComptes.push(ficheCompte(u, n))
  }
  return out
}

let installe = false

export default {
  apply(webRouter) {
    if (installe) return
    installe = true
    webRouter.get('/texlib/stats', async (req, res) => {
      const jeton = lireJeton()
      if (!jeton) return res.sendStatus(404)
      if (!autorise(req.get('authorization'), jeton)) return res.sendStatus(401)
      try {
        res.set('Cache-Control', 'no-store')
        res.json(await statistiques())
      } catch (err) {
        logger.error({ err }, 'texlib: statistiques indisponibles')
        res.sendStatus(500)
      }
    })
  },
}
