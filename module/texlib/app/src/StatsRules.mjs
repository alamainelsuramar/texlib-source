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

/** Seul le domaine de l'adresse quitte TexLib (jamais l'adresse complète ni le nom). */
export function domaine(email) {
  const e = String(email || '').toLowerCase().trim()
  const i = e.lastIndexOf('@')
  return i > 0 ? e.slice(i + 1).slice(0, 100) : ''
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
