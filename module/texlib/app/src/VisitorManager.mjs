// Mode visiteur : compte technique, projets depuis un modèle, conversion, purge.
// N'utilise que des fonctions publiques du fork ; aucune modification du cœur.
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import logger from '@overleaf/logger'
import { getCollectionInternal, ObjectId } from '../../../../app/src/infrastructure/mongodb.mjs'
import { User } from '../../../../app/src/models/User.mjs'
import { Project } from '../../../../app/src/models/Project.mjs'
import UserCreator from '../../../../app/src/Features/User/UserCreator.mjs'
import UserDeleter from '../../../../app/src/Features/User/UserDeleter.mjs'
import AuthenticationManager from '../../../../app/src/Features/Authentication/AuthenticationManager.mjs'
import ProjectCreationHandler from '../../../../app/src/Features/Project/ProjectCreationHandler.mjs'
import ProjectDeleter from '../../../../app/src/Features/Project/ProjectDeleter.mjs'
import { DeletedProject } from '../../../../app/src/models/DeletedProject.mjs'
import ProjectEntityUpdateHandler from '../../../../app/src/Features/Project/ProjectEntityUpdateHandler.mjs'
import {
  adresseVisiteur,
  dateExpiration,
  estModeleValide,
  lireConfig,
  validerConversion,
} from './VisitorRules.mjs'
import { nomProjet } from './Catalogue.mjs'

const ICI = Path.dirname(fileURLToPath(import.meta.url))
const DOSSIER_MODELES = process.env.TEXLIB_TEMPLATES_DIR || Path.resolve(ICI, '../../templates')
// Version anglaise de chaque modèle : templates/<modèle>/en/ ; noms des projets : Catalogue.mjs

const config = lireConfig()

async function collection() {
  return await getCollectionInternal('texlibVisitors')
}

export async function preparerIndex() {
  const c = await collection()
  await c.createIndex({ userId: 1 }, { unique: true })
  await c.createIndex({ expiresAt: 1 })
}

export async function fiche(userId) {
  if (!userId) return null
  const c = await collection()
  return await c.findOne({ userId: new ObjectId(String(userId)) })
}

export async function estVisiteur(userId) {
  return Boolean(await fiche(userId))
}

/** Repousse l'échéance : 30 jours après la dernière activité. */
export async function noterActivite(userId) {
  const c = await collection()
  const maintenant = new Date()
  await c.updateOne(
    { userId: new ObjectId(String(userId)) },
    { $set: { lastActiveAt: maintenant, expiresAt: dateExpiration(maintenant, config.joursConservation) } }
  )
}

export async function nombreProjets(userId) {
  return await Project.countDocuments({ owner_ref: new ObjectId(String(userId)), archived: { $ne: true } })
}

/** Crée le compte technique, sans adresse réelle ni mot de passe utilisable. */
export async function creerVisiteur({ ip } = {}) {
  const identifiant = crypto.randomBytes(16).toString('hex')
  const user = await UserCreator.promises.createNewUser({
    email: adresseVisiteur(identifiant),
    first_name: 'Visiteur',
    last_name: '',
    analyticsId: crypto.randomUUID(),
    holdingAccount: false,
    features: { collaborators: 0, compileTimeout: config.dureeCompilation, compileGroup: 'standard' },
  })
  const maintenant = new Date()
  const c = await collection()
  await c.insertOne({
    userId: user._id,
    createdAt: maintenant,
    lastActiveAt: maintenant,
    expiresAt: dateExpiration(maintenant, config.joursConservation),
    // Adresse IP non conservée : seul son condensé sert aux limites, et il est effacé avec la fiche.
    ipHash: ip ? crypto.createHash('sha256').update(String(ip)).digest('hex').slice(0, 16) : null,
  })
  logger.info({ userId: user._id }, 'texlib: visiteur créé')
  return user
}

async function lireFichiersModele(modele, langue = 'fr') {
  const dossier = langue === 'en' ? Path.join(DOSSIER_MODELES, modele, 'en') : Path.join(DOSSIER_MODELES, modele)
  const noms = (await fs.readdir(dossier)).filter(n => /\.(tex|bib|cls|sty)$/.test(n)).sort()
  const fichiers = []
  for (const nom of noms) {
    const contenu = await fs.readFile(Path.join(dossier, nom), 'utf8')
    fichiers.push({ nom, lignes: contenu.replace(/\r\n/g, '\n').split('\n') })
  }
  return fichiers
}

/** Crée un projet à partir d'un modèle du catalogue ; main.tex devient le document principal. */
export async function creerProjetDepuisModele(userId, modele, langue = 'fr') {
  if (!estModeleValide(modele)) throw new Error('modèle inconnu')
  langue = langue === 'en' ? 'en' : 'fr'
  const fichiers = await lireFichiersModele(modele, langue)
  const principal = fichiers.find(f => f.nom === 'main.tex')
  if (!principal) throw new Error(`modèle ${modele} sans main.tex`)
  const nom = `${nomProjet(modele, langue)} ${new Date().toLocaleDateString(langue === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
  const projet = await ProjectCreationHandler.promises.createProjectFromSnippet(userId, nom, principal.lignes)
  for (const f of fichiers) {
    if (f.nom === 'main.tex') continue
    await ProjectEntityUpdateHandler.promises.addDoc(
      projet._id, projet.rootFolder[0]._id, f.nom, f.lignes, userId, 'texlib-template'
    )
  }
  return projet
}

/**
 * Conversion : le compte technique devient un compte normal, même identifiant.
 * Projets, fichiers et historique restent attachés au même utilisateur.
 */
export async function convertir(userId, donnees) {
  const v = validerConversion(donnees)
  if (!v.ok) return { ok: false, erreurs: v.erreurs }
  if (await User.exists({ email: v.email })) return { ok: false, erreurs: ['email_pris'] }
  const user = await User.findById(userId).exec()
  if (!user || !(await estVisiteur(userId))) return { ok: false, erreurs: ['pas_visiteur'] }
  // Règles de mot de passe du logiciel d'origine, vérifiées avant toute écriture :
  // sinon l'adresse serait posée sur un compte encore visiteur.
  const refus = AuthenticationManager.validatePassword(donnees.password, v.email)
  if (refus) {
    const code = refus.info?.code
    return { ok: false, erreurs: [code === 'contains_email' || code === 'too_similar' ? 'password_email' : 'password'] }
  }
  const reversedHostname = v.email.split('@')[1].split('').reverse().join('')
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        email: v.email,
        emails: [{ email: v.email, createdAt: new Date(), reversedHostname }],
        first_name: v.email.split('@')[0],
        'features.collaborators': config.maxCoauteurs,
      },
      $unset: { 'features.compileTimeout': '' },
    }
  ).exec()
  await AuthenticationManager.promises.setUserPassword(await User.findById(userId).exec(), donnees.password)
  const c = await collection()
  await c.deleteOne({ userId: user._id })
  logger.info({ userId }, 'texlib: visiteur converti en compte')
  return { ok: true }
}

/** Purge : supprime définitivement les visiteurs expirés et leurs projets. */
export async function purger(maintenant = new Date()) {
  const c = await collection()
  const expires = await c.find({ expiresAt: { $lte: maintenant } }).toArray()
  let supprimes = 0
  for (const v of expires) {
    try {
      const existe = await User.exists({ _id: v.userId })
      if (existe) {
        await UserDeleter.promises.deleteUser(v.userId, { ipAddress: '127.0.0.1', skipEmail: true, force: true })
        await UserDeleter.promises.expireDeletedUser(v.userId)
      }
      // Effacement réel : pas de délai de 90 jours pour les projets d'un visiteur.
      const copies = await DeletedProject.find(
        { 'deleterData.deletedProjectOwnerId': v.userId }, { 'deleterData.deletedProjectId': 1 }
      ).lean().exec()
      for (const d of copies) {
        await ProjectDeleter.promises.expireDeletedProject(d.deleterData.deletedProjectId)
      }
      await c.deleteOne({ _id: v._id })
      supprimes++
    } catch (err) {
      logger.error({ err, userId: v.userId }, 'texlib: échec de purge d\'un visiteur')
    }
  }
  logger.info({ supprimes, total: expires.length }, 'texlib: purge des visiteurs')
  return { supprimes, total: expires.length }
}

export default {
  config,
  preparerIndex,
  fiche,
  estVisiteur,
  noterActivite,
  nombreProjets,
  creerVisiteur,
  creerProjetDepuisModele,
  convertir,
  purger,
}
