// Langue par personne pour tout le site, éditeur compris, sans modifier le fork.
// Le fork fixe une seule langue par nom de domaine (Translations.mjs, setLangBasedOnDomainMiddleware) ;
// ce middleware, placé après le sien, la remplace par celle du cookie « texlib-langue ».
// Les deux langues sont chargées par image/texlib-settings.js (i18n.subdomainLang, entrée masquée).
import Translations from '../../../../app/src/infrastructure/Translations.mjs'
import SafeHTMLSubstitution from '../../../../app/src/Features/Helpers/SafeHTMLSubstitution.mjs'
import { langueDemandee } from './LangueRules.mjs'

export function appliquerLangue(req, res, next) {
  const lang = langueDemandee(req.cookies, req.headers?.cookie)
  if (!lang || !req.i18n || req.i18n.language === lang) return next()
  const t = (key, vars, components) => {
    const texte = Translations.i18n.t(key, { lng: lang, ...(vars ?? {}) })
    return components ? SafeHTMLSubstitution.render(texte, components) : texte
  }
  req.i18n.language = lang
  req.i18n.translate = req.i18n.t = res.locals.t = t
  req.language = req.locale = req.lng = res.locals.currentLngCode = res.locals.language = lang
  delete res.locals.suggestedLanguageSubdomainConfig
  next()
}

export default { appliquerLangue }
