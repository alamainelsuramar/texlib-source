// Règles pures des e-mails en français (testées sans démarrer l'application).

const ACTIONS = {
  'password changed': 'mot de passe modifié',
  'active sessions cleared': 'sessions ouvertes fermées',
  'account deleted': 'compte supprimé',
  'secondary email address added': 'adresse e-mail ajoutée',
  'change of primary email address': 'adresse e-mail principale modifiée',
}

export function actionFr(action) {
  return ACTIONS[String(action || '').toLowerCase()] || 'modification du compte'
}

export function francisePlain(texte, nom, url) {
  if (typeof texte !== 'string') return texte
  return texte.replace(/Regards,\r\nThe .* Team - .*/, `Bien cordialement,\r\nL'équipe ${nom} – ${url}`)
}

export function franciseHtml(html) {
  if (typeof html !== 'string') return html
  return html
    .replace('lang="en" xml:lang="en"', 'lang="fr" xml:lang="fr"')
    .replace(
      /If the button above does not appear, please copy and paste this link into your browser's address bar:/,
      'Si le bouton ne s\'affiche pas, copiez ce lien dans la barre d\'adresse de votre navigateur :'
    )
}
