// Pages TexLib (direction B) servies par le module, et petite API pour le tableau de bord.
import crypto from 'node:crypto'
import fs from 'node:fs'
import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import logger from '@overleaf/logger'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import AuthenticationManager from '../../../../app/src/Features/Authentication/AuthenticationManager.mjs'
import UserCreator from '../../../../app/src/Features/User/UserCreator.mjs'
import NotificationsHandler from '../../../../app/src/Features/Notifications/NotificationsHandler.mjs'
import ProjectGetter from '../../../../app/src/Features/Project/ProjectGetter.mjs'
import { User } from '../../../../app/src/models/User.mjs'
import VisitorManager from './VisitorManager.mjs'
import { DEMANDE_IMPORT, estModeleValide, joursRestants } from './VisitorRules.mjs'
import { htmlGalerie, nomProjet, traductionsGalerie } from './Catalogue.mjs'
import { invitationsEnAttente, filtrerDon, filtrerGaranties, lireConfigPages, politiqueSecurite, remplir, validerInscription } from './PageRules.mjs'

const ICI = Path.dirname(fileURLToPath(import.meta.url))
export const DOSSIER_PAGES = Path.resolve(ICI, '../../pages')
const configPages = lireConfigPages()
const cachePages = new Map()
// Version des ressources : change à chaque démarrage, pour que les navigateurs reprennent CSS et JS.
const VERSION = Date.now().toString(36)

function lirePage(nom) {
  if (!cachePages.has(nom) || process.env.NODE_ENV === 'development') {
    cachePages.set(nom, fs.readFileSync(Path.join(DOSSIER_PAGES, nom), 'utf8'))
  }
  return cachePages.get(nom)
}

async function etatSession(req) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  if (!userId) return { userId: null, session: 'aucune' }
  return { userId, session: (await VisitorManager.estVisiteur(userId)) ? 'visiteur' : 'compte' }
}

function envoyerPage(req, res, nom, session, valeurs = {}) {
  let html = lirePage(nom)
  if (nom === 'accueil.html') html = filtrerGaranties(html, configPages)
  html = filtrerDon(html, configPages)
  html = remplir(html, {
    csrf: typeof req.csrfToken === 'function' ? req.csrfToken() : '',
    session,
    source: configPages.source,
    don: configPages.don,
    ...valeurs,
  })
  // Politique de sécurité propre à nos pages : nos scripts seulement, autorisés par un nonce à usage unique.
  const nonce = crypto.randomBytes(16).toString('base64')
  html = html.replace(/(\/texlib\/static\/[\w.-]+\.(?:css|js))"/g, `$1?v=${VERSION}"`)
  html = html.replace(/<script(?=[ >])/g, `<script nonce="${nonce}"`)
  res.set('Content-Security-Policy', politiqueSecurite(nonce))
  res.set('Cache-Control', 'no-store')
  res.type('html').send(html)
}

export async function accueil(req, res) {
  const { session } = await etatSession(req)
  if (session !== 'aucune') return res.redirect('/tableau')
  envoyerPage(req, res, 'accueil.html', session)
}

export async function pageAccueil(req, res) {
  const { session } = await etatSession(req)
  envoyerPage(req, res, 'accueil.html', session)
}

export async function modeles(req, res) {
  envoyerPage(req, res, 'modeles.html', (await etatSession(req)).session, {
    galerie: htmlGalerie(),
    traductions: JSON.stringify(traductionsGalerie()).replace(/</g, '\\u003c'),
  })
}

export async function inscription(req, res) {
  const { session } = await etatSession(req)
  if (session === 'compte') return res.redirect('/tableau')
  envoyerPage(req, res, 'inscription.html', session)
}

export async function tableau(req, res) {
  const { session } = await etatSession(req)
  if (session === 'aucune') return res.redirect('/')
  envoyerPage(req, res, 'tableau.html', session)
}

/** Page « Qui développe TexLib ». */
export async function equipe(req, res) {
  envoyerPage(req, res, 'equipe.html', (await etatSession(req)).session)
}

const TITRES_LEGAUX = { conditions: "Conditions d'utilisation", donnees: 'Données personnelles', contact: 'Contact' }

/** Textes légaux : affichés seulement une fois publiés (fichier déposé par l'humain). */
export async function legal(req, res) {
  const nom = req.path.slice(1)
  const titre = TITRES_LEGAUX[nom]
  let contenu = '<p>Ce texte est en préparation. Il sera publié avant l\'ouverture du service au public.</p>'
  if (configPages.dossierLegal) {
    const f = Path.join(configPages.dossierLegal, `${nom}.html`)
    if (fs.existsSync(f)) contenu = fs.readFileSync(f, 'utf8')
  }
  envoyerPage(req, res, 'legal.html', (await etatSession(req)).session, { titre, contenu })
}

/** Liste des projets de la session, pour le tableau de bord. */
export async function apiProjets(req, res) {
  const { userId, session } = await etatSession(req)
  if (!userId) return res.status(401).json({ erreur: 'non_connecte' })
  const champs = { name: 1, lastUpdated: 1, owner_ref: 1, archived: 1, trashed: 1, 'rootFolder.docs': 1, 'rootFolder.fileRefs': 1, 'rootFolder.folders': 1 }
  const groupes = await ProjectGetter.promises.findAllUsersProjects(userId, champs)
  const proprietaires = new Map()
  const tous = Object.values(groupes).flat()
  const ids = [...new Set(tous.map(p => String(p.owner_ref)).filter(id => id !== String(userId)))]
  if (ids.length) {
    for (const u of await User.find({ _id: { $in: ids } }, { first_name: 1, last_name: 1, email: 1 }).lean().exec()) {
      proprietaires.set(String(u._id), [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email)
    }
  }
  const estArchive = (p, champ) => Array.isArray(p[champ]) ? p[champ].some(id => String(id) === String(userId)) : Boolean(p[champ])
  const projets = tous
    .filter(p => !estArchive(p, 'trashed'))
    .map(p => {
      const racine = p.rootFolder?.[0] || {}
      const n = (racine.docs?.length || 0) + (racine.fileRefs?.length || 0)
      const proprietaire = String(p.owner_ref) === String(userId)
      return {
        id: String(p._id),
        nom: p.name,
        modifie: p.lastUpdated,
        proprietaire,
        proprietaireNom: proprietaire ? '' : proprietaires.get(String(p.owner_ref)) || 'Coauteur',
        archive: estArchive(p, 'archived'),
        detail: `${n} fichier${n > 1 ? 's' : ''}${racine.folders?.length ? ' · ' + racine.folders.length + ' dossier' + (racine.folders.length > 1 ? 's' : '') : ''}`,
      }
    })
    .sort((a, b) => new Date(b.modifie) - new Date(a.modifie))
  const reponse = { visiteur: session === 'visiteur', projets, invitations: [] }
  if (session !== 'visiteur') {
    try {
      reponse.invitations = invitationsEnAttente(await NotificationsHandler.promises.getUserNotifications(userId))
    } catch (err) { logger.warn({ err, userId }, 'texlib: invitations non lues') }
  }
  if (session === 'visiteur') {
    const f = await VisitorManager.fiche(userId)
    reponse.joursRestants = joursRestants(f.expiresAt)
    reponse.maxProjets = VisitorManager.config.maxProjets
  }
  res.json(reponse)
}

/** Inscription libre en une étape : adresse et mot de passe, sans e-mail d'activation. */
export async function inscrire(req, res) {
  const { session } = await etatSession(req)
  if (session === 'visiteur') return res.status(409).json({ erreurs: ['visiteur'] })
  if (session === 'compte') return res.json({ redir: '/tableau' })
  const v = validerInscription(req.body || {})
  if (!v.ok) return res.status(422).json({ erreurs: v.erreurs })
  try {
    if (await User.exists({ email: v.email })) return res.status(422).json({ erreurs: ['email_pris'] })
    const user = await UserCreator.promises.createNewUser({ email: v.email, analyticsId: crypto.randomUUID() })
    await AuthenticationManager.promises.setUserPassword(user, req.body.password)
    AuthenticationController.setRedirectInSession(req, '/tableau')
    await AuthenticationController.promises.finishLogin(user, req, res)
  } catch (err) {
    logger.error({ err }, 'texlib: inscription impossible')
    res.status(500).json({ erreurs: ['defaut'] })
  }
}


/** Page de confirmation de « Nouveau document », pour un navigateur sans JavaScript (sinon /modeles envoie le formulaire). */
export async function nouveauDocument(req, res) {
  const modele = req.query?.modele
  const importer = modele === DEMANDE_IMPORT
  const nom = importer ? 'Importer un document' : estModeleValide(modele) ? (modele === 'vide' ? 'Document vide' : nomProjet(modele)) : null
  if (!nom) return res.redirect('/modeles')
  const chapeau = importer
    ? `Word, OpenDocument, RTF, PowerPoint, Markdown ou PDF, converti en LaTeX, sans compte ; le document est gardé 30 jours dans ce navigateur.`
    : `Modèle choisi : <b>${nom}</b>. Le document s'ouvre dans l'éditeur, sans compte ; il est gardé 30 jours dans ce navigateur.`
  const contenu = `<p class="chapeau">${chapeau}</p>
<form method="post" action="/visiteur/nouveau" style="margin-top:32px">
<input type="hidden" name="_csrf" value="${(typeof req.csrfToken === 'function' ? req.csrfToken() : '').replace(/[^\w-]/g, '')}">
<input type="hidden" name="modele" value="${modele}">
<input type="text" name="site_web" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
<button class="btn btn-grand" type="submit">${importer ? 'Choisir le fichier' : 'Ouvrir le document'}</button>
<a class="btn btn-second" href="/modeles" style="margin-left:12px">Autre modèle</a>
</form>`
  envoyerPage(req, res, 'legal.html', (await etatSession(req)).session, { titre: 'Nouveau document', contenu })
}

/** Visiteur arrivé par un lien de partage en écriture : écrire à plusieurs demande un compte. */
export async function lienEcritureVisiteur(req, res) {
  const contenu = `<p class="chapeau">Ce lien permet de <b>modifier</b> le document avec son auteur. Écrire à plusieurs demande un compte : il est gratuit, et les documents que vous avez ouverts dans ce navigateur y sont gardés.</p>
<p>Si l'auteur vous a aussi transmis un lien en lecture, il s'ouvre sans compte.</p>
<p style="margin-top:32px"><a class="btn btn-grand" href="/inscription">Créer un compte</a>
<a class="btn btn-second" href="/inscription#connexion" style="margin-left:12px">J'ai déjà un compte</a></p>`
  res.status(403)
  envoyerPage(req, res, 'legal.html', (await etatSession(req)).session, { titre: 'Rejoindre ce document', contenu })
}

export default { lienEcritureVisiteur, accueil, pageAccueil, modeles, inscription, tableau, equipe, legal, apiProjets, inscrire, nouveauDocument }
