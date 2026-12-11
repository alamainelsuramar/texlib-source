// Réglages TexLib : reprend ceux de l'image et ajoute le module « texlib »,
// sans modifier le cœur. Chargé via OVERLEAF_CONFIG (voir image/Dockerfile).
const Path = require('node:path')
const settings = require('/etc/overleaf/settings.js')

// Seul le service web charge des modules ; ailleurs, on ne touche à rien.
const script = process.argv[1] || ''
if (script.includes('/services/web/') || Path.basename(process.cwd()) === 'web') {
  const defauts = require('/overleaf/services/web/config/settings.defaults.js')
  const sequence = [...(settings.moduleImportSequence || defauts.moduleImportSequence || [])]
  if (!sequence.includes('texlib')) sequence.push('texlib')
  settings.moduleImportSequence = sequence
}

// Langues : le fork n'en charge qu'une par nom de domaine. On charge aussi l'autre (entrée masquée,
// hôte jamais atteint) ; le module choisit ensuite la langue de chaque requête (cookie « texlib-langue »).
if (settings.i18n) {
  const langues = { ...(settings.i18n.subdomainLang || {}) }
  const codes = Object.values(langues).map(l => l.lngCode)
  for (const code of ['fr', 'en']) {
    if (!codes.includes(code)) langues[`texlib-${code}`] = { lngCode: code, url: `https://${code}.texlib.invalid`, hide: true }
  }
  settings.i18n = { ...settings.i18n, subdomainLang: langues }
}

// Service de compilation : une compilation qui a échoué ne doit pas bloquer les suivantes.
// Sans cela, latexmk garde « errors on a previous run » dans output.fdb_latexmk et refuse de
// recompiler tant que le source n'a pas changé : « Pas de PDF » jusqu'au vidage du cache.
// -g force au moins une passe. Ajouté en fin de commande par un préfixe (option
// clsi.latexmkCommandPrefix, services/clsi/app/js/LatexRunner.js), sans modifier le cœur.
if (script.includes('/services/clsi/')) {
  settings.clsi = {
    ...(settings.clsi || {}),
    latexmkCommandPrefix: ['sh', '-c', 'exec "$@" -g', 'texlib-latexmk'],
  }
}

module.exports = settings
