// Règles des pages, sans dépendance (testées dans test/unit).
import { validerConversion } from './VisitorRules.mjs'

/**
 * Garanties affichées sur l'accueil : seulement celles qui sont vraies et testées.
 * Le dossier l'exige : « aucune n'est affichée en production avant d'être vraie et testée ».
 */
/** Invitations à rejoindre un projet, en attente : tirées des notifications du fork. */
export function invitationsEnAttente(notifications = []) {
  return (Array.isArray(notifications) ? notifications : [])
    .filter(n => n && n.templateKey === 'notification_project_invite' && n.messageOpts)
    .map(n => n.messageOpts)
    .filter(o => /^[a-f0-9]{24}$/.test(String(o.projectId)) && /^[a-f0-9]{16,128}$/.test(String(o.token)))
    .map(o => ({ projet: String(o.projectName || 'Document'), de: String(o.userName || ''), lien: `/project/${o.projectId}/invite/token/${o.token}` }))
}

export function lireConfigPages(env = process.env) {
  const liste = (env.TEXLIB_GARANTIES ?? 'cloisonnement,prives,source').split(',').map(s => s.trim()).filter(Boolean)
  return {
    garanties: new Set(liste),
    sauvegardeFrequence: (env.TEXLIB_SAUVEGARDE_FREQUENCE || '').trim(),
    hebergementLieu: (env.TEXLIB_HEBERGEMENT_LIEU || '').trim(),
    source: (env.TEXLIB_SOURCE_URL || 'https://github.com/yu-i-i/overleaf-cep').trim(),
    dossierLegal: (env.TEXLIB_LEGAL_DIR || '').trim(),
    don: lienDon(env.TEXLIB_DON_URL),
  }
}

/** Lien d'appel au don : une adresse https seulement, sinon aucun (le bloc n'est pas affiché). */
export function lienDon(valeur) {
  const v = String(valeur || '').trim()
  try {
    return new URL(v).protocol === 'https:' ? v : ''
  } catch {
    return ''
  }
}

/** Retire les blocs <!--don-->…<!--/don--> quand aucun lien de don n'est configuré. */
export function filtrerDon(html, config) {
  if (config.don) return html.replace(/<!--\/?don-->/g, '')
  return html.replace(/<!--don-->[\s\S]*?<!--\/don-->/g, '')
}

function echapper(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

export function garantiesAffichees(config) {
  const g = new Set(config.garanties)
  // Une garantie dont la valeur manque n'est jamais affichée.
  if (!config.sauvegardeFrequence) g.delete('sauvegardes')
  if (!config.hebergementLieu) g.delete('donnees')
  return g
}

export function filtrerGaranties(html, config) {
  const g = garantiesAffichees(config)
  let s = html.replace(/<div class="garantie" data-garantie="([a-z]+)">[\s\S]*?<\/div>/g, (bloc, cle) => (g.has(cle) ? bloc : ''))
  s = s.replace(/\{\{sauvegarde_frequence\}\}/g, echapper(config.sauvegardeFrequence))
  if (config.hebergementLieu) s = s.replace(/\{\{hebergement_lieu\}\}/g, echapper(config.hebergementLieu))
  else s = s.replace(/, \{\{hebergement_lieu\}\}/g, '').replace(/\{\{hebergement_lieu\}\}/g, '')
  return s
}

/** Remplit les {{clés}} ; tout est échappé sauf « contenu » (texte légal déposé par l'administrateur). */
export function remplir(html, valeurs) {
  return html.replace(/\{\{([a-z_]+)\}\}/g, (m, cle) => {
    if (!(cle in valeurs)) return m
    // Valeurs déjà construites et échappées par le module : contenu des pages légales, galerie, traductions.
    return ['contenu', 'galerie', 'traductions'].includes(cle) ? String(valeurs[cle]) : echapper(valeurs[cle])
  })
}

export function validerInscription({ email, password } = {}) {
  return validerConversion({ email, password })
}

/** En-tête Content-Security-Policy des pages TexLib. */
export function politiqueSecurite(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join('; ')
}

/** Ajoute l'habillage TexLib à une page de l'éditeur (et la feuille visiteur si besoin). */
export function insererFeuilles(html, visiteur, version = '1') {
  const liens = `<link rel="stylesheet" href="/texlib/static/fork.css?v=${version}">` +
    `<link rel="stylesheet" href="/texlib/static/editeur.css?v=${version}">` +
    (visiteur ? `<link rel="stylesheet" href="/texlib/static/editeur-visiteur.css?v=${version}">` : '')
  // Raccourci jour / nuit : script autorisé par le nonce que le fork a déjà mis dans la page (sa CSP l'exige).
  const nonce = (html.match(/<script[^>]*\snonce="([\w+/=-]+)"/) || [])[1]
  const script = nonce ? `<script nonce="${nonce}" src="/texlib/static/editeur.js?v=${version}" defer></script>` : ''
  return html.includes('</head>') ? html.replace('</head>', liens + script + '</head>') : html
}

/** Pages de l'éditeur du fork, habillées par insererFeuilles ; les autres pages du fork par insererHabillageSite. */
export function estPageEditeur(chemin) {
  return /^\/project\/[a-f0-9]{24}\/?$/.test(chemin) || /^\/read\/[a-z]{12}\/?$/.test(chemin)
}

/**
 * Ajoute l'habillage TexLib aux autres pages du fork (connexion, mot de passe, erreurs, réglages) :
 * la feuille fork.css et le script fork.js (thème et bascules), autorisé par le nonce du fork.
 * Le script est placé en tête pour poser le thème avant l'affichage.
 */
export function insererHabillageSite(html, version = '1', source = '') {
  if (typeof html !== 'string' || !html.includes('</head>') || html.includes('/texlib/static/fork.css')) return html
  const nonce = (html.match(/<script[^>]*\snonce="([\w+/=-]+)"/) || [])[1]
  const script = nonce ? `<script nonce="${nonce}" src="/texlib/static/fork.js?v=${version}"></script>` : ''
  // Adresse de notre code source, pour le pied de page (réécrit par fork.js)
  const meta = /^https:\/\//.test(source) ? `<meta name="texlib-source" content="${echapper(source)}">` : ''
  return html.replace('</head>', meta + `<link rel="stylesheet" href="/texlib/static/fork.css?v=${version}">` + script + '</head>')
}

/**
 * Trace du filet de l'éditeur (editeur.js) : n'accepte qu'une action connue et un identifiant
 * de projet bien formé ; tout le reste est ignoré (rien de libre n'est écrit dans le journal).
 */
export function traceFilet(corps) {
  if (!corps || typeof corps !== 'object') return null
  const action = ['fichier', 'compilation'].includes(corps.action) ? corps.action : null
  const projet = typeof corps.projet === 'string' && /^[0-9a-f]{24}$/.test(corps.projet) ? corps.projet : null
  return action && projet ? { action, projet } : null
}
