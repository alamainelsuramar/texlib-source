// Statistiques d'usage lues par le Hub de supervision XAMLAB (13/12/2026).
// Règles pures, testées sans base : accès par jeton, périodes, données renvoyées.
import crypto from 'node:crypto'
import { DOMAINE_VISITEUR } from './VisitorRules.mjs'

export const JOUR_MS = 24 * 60 * 60 * 1000
export const PERIODES = { h24: 1, j7: 7, j30: 30 }
export const DERNIERS_COMPTES = 20

/** Jeton attendu (TEXLIB_STATS_TOKEN) ; vide = route désactivée. Au moins 32 caractères. */
export function lireJeton(env = process.env) {
  const jeton = String(env.TEXLIB_STATS_TOKEN || '').trim()
  return jeton.length >= 32 ? jeton : ''
}

/** En-tête « Authorization: Bearer … » comparé en temps constant. */
export function autorise(entete, jeton) {
  if (!jeton) return false
  const fourni = String(entete || '').replace(/^Bearer\s+/i, '').trim()
  const a = crypto.createHash('sha256').update(fourni).digest()
  const b = crypto.createHash('sha256').update(jeton).digest()
  return fourni.length > 0 && crypto.timingSafeEqual(a, b)
}

/** Dates de début de chaque période, à partir de maintenant. */
export function debuts(maintenant = new Date()) {
  const out = {}
  for (const [cle, jours] of Object.entries(PERIODES)) out[cle] = new Date(maintenant.getTime() - jours * JOUR_MS)
  return out
}

/** Filtre Mongo des adresses de visiteurs (comptes techniques sans adresse réelle). */
export const REGEX_VISITEUR = new RegExp(`@${DOMAINE_VISITEUR.replace(/\./g, '\\.')}$`, 'i')

export function estAdresseVisiteur(email) {
  return REGEX_VISITEUR.test(String(email || ''))
}

/** Domaine d'une adresse, utilisé par les fiches abrégées de derniersComptes. */
export function domaine(email) {
  const e = String(email || '').toLowerCase().trim()
  const i = e.lastIndexOf('@')
  return i > 0 ? e.slice(i + 1).slice(0, 100) : ''
}

function dateIso(d) {
  return d ? new Date(d).toISOString() : null
}

/** Champs lus dans la base pour listeComptes : jamais le mot de passe haché ni les jetons. */
export const CHAMPS_COMPTE = {
  email: 1, first_name: 1, last_name: 1, signUpDate: 1, lastLoggedIn: 1, lastActive: 1, loginCount: 1, isAdmin: 1,
}

/**
 * Fiche complète d'un compte pour l'administration XAMLAB (décision du propriétaire, 15/12/2026).
 * Données personnelles : le transfert est annoncé sur la page /donnees.
 */
export function ficheComplete(user, documents = 0) {
  return {
    id: String(user._id),
    email: String(user.email || ''),
    prenom: String(user.first_name || ''),
    nom: String(user.last_name || ''),
    inscritLe: dateIso(user.signUpDate),
    derniereConnexion: dateIso(user.lastLoggedIn),
    derniereActivite: dateIso(user.lastActive),
    connexions: Number(user.loginCount || 0),
    documents: Number(documents || 0),
    admin: user.isAdmin === true,
  }
}

/** Fiche d'un compte récent, sans donnée personnelle directe. */
export function ficheCompte(user, projets = 0) {
  return {
    domaine: domaine(user.email),
    inscrit: user.signUpDate ? new Date(user.signUpDate).toISOString() : null,
    derniereConnexion: user.lastLoggedIn ? new Date(user.lastLoggedIn).toISOString() : null,
    connexions: Number(user.loginCount || 0),
    projets: Number(projets || 0),
  }
}
