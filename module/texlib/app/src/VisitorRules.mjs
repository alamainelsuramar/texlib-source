// Règles du mode visiteur, sans dépendance : chaque règle a son test (test/unit).
// Dans le code, le mode invité s'appelle « visitor » (le fork utilise déjà « guest »).

const JOUR_MS = 24 * 60 * 60 * 1000

import { IDS_MODELES } from './Catalogue.mjs'

export const MODELES = IDS_MODELES

export const DOMAINE_VISITEUR = 'visiteur.invalid' // .invalid : domaine réservé (RFC 2606), jamais distribuable

function entier(valeur, defaut, min, max) {
  const n = Number.parseInt(valeur, 10)
  if (!Number.isFinite(n)) return defaut
  return Math.min(max, Math.max(min, n))
}

/** Réglages lus dans l'environnement, avec des valeurs par défaut prudentes. */
export function lireConfig(env = process.env) {
  return {
    actif: env.TEXLIB_VISITOR_ENABLED !== 'false',
    joursConservation: entier(env.TEXLIB_VISITOR_RETENTION_DAYS, 30, 1, 365),
    maxProjets: entier(env.TEXLIB_VISITOR_MAX_PROJECTS, 5, 1, 50),
    compilationsParHeure: entier(env.TEXLIB_VISITOR_COMPILES_PER_HOUR, 30, 1, 1000),
    dureeCompilation: entier(env.TEXLIB_VISITOR_COMPILE_TIMEOUT, 60, 10, 600),
    creationsParHeureParIp: entier(env.TEXLIB_VISITOR_CREATIONS_PER_HOUR_PER_IP, 5, 1, 100),
    heurePurge: entier(env.TEXLIB_VISITOR_PURGE_HOUR, 3, 0, 23),
    // Comptes : coauteurs en écriture par projet (la lecture seule n'est pas comptée) et invitations
    // envoyées par heure (chaque invitation part par e-mail depuis texlib.fr : anti-pourriel).
    maxCoauteurs: entier(env.TEXLIB_MAX_COAUTEURS, 10, 1, 100),
    invitationsParHeure: entier(env.TEXLIB_INVITATIONS_PAR_HEURE, 20, 1, 500),
  }
}

export function estModeleValide(nom) {
  return MODELES.includes(nom)
}

/** « Importer un document » depuis /modeles : session sans compte ouverte sans document, puis fenêtre d'import. */
export const DEMANDE_IMPORT = 'importer'
export const PAGE_IMPORT = '/tableau#importer-document'

export function adresseVisiteur(identifiant) {
  if (!/^[a-f0-9]{16,64}$/.test(identifiant)) throw new Error('identifiant visiteur invalide')
  return `visiteur-${identifiant}@${DOMAINE_VISITEUR}`
}

export function estAdresseVisiteur(adresse) {
  return typeof adresse === 'string' && adresse.toLowerCase().endsWith(`@${DOMAINE_VISITEUR}`)
}

export function dateExpiration(derniereActivite, jours) {
  return new Date(derniereActivite.getTime() + jours * JOUR_MS)
}

export function joursRestants(expiration, maintenant = new Date()) {
  return Math.max(0, Math.ceil((expiration.getTime() - maintenant.getTime()) / JOUR_MS))
}

export function estExpire(expiration, maintenant = new Date()) {
  return expiration.getTime() <= maintenant.getTime()
}

export function peutCreerProjet(nombreActuel, max) {
  return nombreActuel < max
}

// Routes interdites aux visiteurs : partage, invitations, jetons de lien,
// e-mails et mot de passe (aucun e-mail ne part pour un visiteur), suppression
// du compte technique (elle passe par la purge), transfert de propriété.
const ROUTES_INTERDITES = [
  /^\/project\/[^/]+\/invite(s|\/.*)?$/,
  /^\/project\/[^/]+\/share(\/.*)?$/,
  /^\/project\/[^/]+\/tokens$/,
  /^\/project\/[^/]+\/transfer-ownership$/,
  /^\/project\/[^/]+\/settings\/admin$/,
  /^\/project\/[^/]+\/collaborators(\/.*)?$/,
  /^\/user\/emails(\/.*)?$/,
  // /user/password/set reste ouverte : elle active un compte par jeton (e-mail reçu), sans rien envoyer.
  /^\/user\/password\/(update|reset)$/,
  /^\/user\/settings$/,
  /^\/user\/delete$/,
  /^\/user\/newsletter\/.*$/,
]

const METHODES_ECRITURE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// Préférences d'affichage de l'éditeur (thème jour/nuit, police…) : permises au visiteur sur /user/settings,
// qui reste interdite pour tout le reste (adresse e-mail, nom, établissement, comptes de références).
const REGLAGES_EDITEUR = new Set([
  'mode', 'editorTheme', 'editorLightTheme', 'editorDarkTheme', 'overallTheme', 'fontSize',
  'autoComplete', 'autoPairDelimiters', 'spellCheckLanguage', 'pdfViewer', 'syntaxValidation',
  'previewTabs', 'fontFamily', 'lineHeight', 'mathPreview', 'breadcrumbs', 'editorTabs',
  'nonBlinkingCursor', 'referencesSearchMode', 'darkModePdf', 'floatingMenu',
])

export function reglagesEditeurSeulement(corps) {
  if (!corps || typeof corps !== 'object' || Array.isArray(corps)) return false
  const cles = Object.keys(corps).filter(k => k !== '_csrf')
  return cles.length > 0 && cles.every(k => REGLAGES_EDITEUR.has(k))
}

export function routeInterditeVisiteur(methode, chemin, corps) {
  if (!METHODES_ECRITURE.has(String(methode).toUpperCase())) return false
  const propre = String(chemin).split('?')[0].replace(/\/+$/, '') || '/'
  if (propre === '/user/settings' && reglagesEditeurSeulement(corps)) return false
  return ROUTES_INTERDITES.some(re => re.test(propre))
}

// Lien de partage en écriture (jeton du fork : chiffres puis 6 à 12 lettres) : un visiteur ne rejoint
// un projet qu'en lecture ; pour écrire à plusieurs, il crée un compte. Le lien en lecture (/read/…) reste ouvert.
const LIEN_ECRITURE = /^\/[0-9]+[a-z]{6,12}(\/grant)?$/

export function lienEcritureVisiteur(methode, chemin) {
  if (!['GET', 'HEAD', 'POST'].includes(String(methode).toUpperCase())) return false
  const propre = String(chemin).split('?')[0].replace(/\/+$/, '')
  return LIEN_ECRITURE.test(propre)
}

// Invitation d'un coauteur par e-mail : soumise au plafond d'invitations, pour tous les comptes.
export function routeInvitation(methode, chemin) {
  if (String(methode).toUpperCase() !== 'POST') return false
  return /^\/project\/[a-f0-9]{24}\/invite$/.test(String(chemin).split('?')[0].replace(/\/+$/, ''))
}

// Routes qui créent un projet : soumises au quota de projets.
const ROUTES_CREATION = [
  /^\/project\/new(\/.*)?$/,
  /^\/project\/[^/]+\/clone$/,
  /^\/user\/[^/]+\/project\/new$/,
]

export function routeCreeProjet(methode, chemin) {
  if (String(methode).toUpperCase() !== 'POST') return false
  const propre = String(chemin).split('?')[0].replace(/\/+$/, '')
  return ROUTES_CREATION.some(re => re.test(propre))
}

export function routeCompile(methode, chemin) {
  return String(methode).toUpperCase() === 'POST' &&
    /^\/project\/[^/]+\/compile$/.test(String(chemin).split('?')[0])
}

/** Validation des données de conversion (« Garder mes fichiers »). */
export function validerConversion({ email, password } = {}) {
  const erreurs = []
  const adresse = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse) || adresse.length > 254) erreurs.push('email')
  else if (estAdresseVisiteur(adresse)) erreurs.push('email')
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) erreurs.push('password')
  return { ok: erreurs.length === 0, erreurs, email: adresse }
}

/** Contrôle de démarrage : en accès public, la compilation cloisonnée est obligatoire. */
export function verifierCloisonnement(env = process.env) {
  const public_ = env.OVERLEAF_ALLOW_PUBLIC_ACCESS === 'true'
  const cloisonne = env.SANDBOXED_COMPILES === 'true' && env.DOCKER_RUNNER === 'true'
  const shellEscape = /shell-escape/i.test(env.TEX_COMPILER_EXTRA_FLAGS || '')
  if (shellEscape) return { ok: false, raison: 'TEX_COMPILER_EXTRA_FLAGS contient -shell-escape' }
  if (env.TEXLIB_VISITOR_ENABLED !== 'false' && !env.OVERLEAF_SESSION_SECRET) {
    return { ok: false, raison: 'OVERLEAF_SESSION_SECRET absent : les visiteurs perdraient leurs documents à chaque redémarrage' }
  }
  if (public_ && !cloisonne) return { ok: false, raison: 'accès public sans compilation cloisonnée (SANDBOXED_COMPILES et DOCKER_RUNNER)' }
  return { ok: true }
}
