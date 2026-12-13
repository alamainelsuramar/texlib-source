// Module TexLib : mode visiteur (sans compte), garde-fou de cloisonnement, purge quotidienne.
import logger from '@overleaf/logger'
import { verifierCloisonnement, lireConfig } from './app/src/VisitorRules.mjs'
import { verifierConversions } from './app/src/ImportRules.mjs'

// Refus de démarrer : en accès public, la compilation cloisonnée est obligatoire ; la conversion
// de documents (Pandoc) n'est permise que dans les mêmes conditions (docs/PLAN-CONVERSION.md).
let controle = verifierCloisonnement(process.env)
if (controle.ok) controle = verifierConversions(process.env)
if (!controle.ok) {
  logger.fatal({ raison: controle.raison }, 'texlib: démarrage refusé')
  // eslint-disable-next-line no-console
  console.error(`TexLib : démarrage refusé — ${controle.raison}`)
  process.exit(1)
}

// E-mails en français (modèles du logiciel d'origine remplacés).
const { installerEmailsFr } = await import('./app/src/EmailsFr.mjs')
installerEmailsFr()

const config = lireConfig()
let TexlibModule = { name: 'texlib' }

if (config.actif) {
  const { default: router } = await import('./app/src/VisitorRouter.mjs')
  const { default: VisitorManager } = await import('./app/src/VisitorManager.mjs')

  // Purge quotidienne, à l'heure choisie (une seule instance web en Community Edition).
  if (process.env.TEXLIB_VISITOR_PURGE !== 'false' && !process.env.MOCHA_GREP) {
    VisitorManager.preparerIndex().catch(err => logger.error({ err }, 'texlib: index non créés'))
    const planifier = () => {
      const maintenant = new Date()
      const prochaine = new Date(maintenant)
      prochaine.setHours(config.heurePurge, 0, 0, 0)
      if (prochaine <= maintenant) prochaine.setDate(prochaine.getDate() + 1)
      setTimeout(async () => {
        try { await VisitorManager.purger() } catch (err) { logger.error({ err }, 'texlib: purge échouée') }
        planifier()
      }, prochaine - maintenant).unref()
    }
    planifier()
  }

  const { default: pages } = await import('./app/src/PageRouter.mjs')
  const { default: imports } = await import('./app/src/ImportRouter.mjs')
  const { default: stats } = await import('./app/src/StatsRouter.mjs')
  TexlibModule = {
    name: 'texlib',
    router: {
      apply(webRouter, privateApiRouter, publicApiRouter) {
        router.apply(webRouter, privateApiRouter, publicApiRouter)
        imports.apply(webRouter)
        stats.apply(webRouter)
        pages.apply(webRouter, privateApiRouter, publicApiRouter)
      },
    },
  }
}

export default TexlibModule
