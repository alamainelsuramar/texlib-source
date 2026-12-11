// Langue choisie par la personne (bouton FR / EN, cookie « texlib-langue »), sans dépendance au fork.
export const COOKIE_LANGUE = 'texlib-langue'
export const LANGUES = ['fr', 'en']

/** Langue demandée par le cookie, ou null s'il est absent ou invalide. */
export function langueDemandee(cookies, enTete = '') {
  let v = cookies && typeof cookies === 'object' ? cookies[COOKIE_LANGUE] : undefined
  if (v == null && enTete) {
    const m = String(enTete).match(/(?:^|;\s*)texlib-langue=([^;]*)/)
    if (m) v = decodeURIComponent(m[1])
  }
  return LANGUES.includes(v) ? v : null
}
