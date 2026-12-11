// E-mails de TexLib en français : remplace, au chargement du module, les modèles anglais du logiciel
// d'origine (EmailBuilder.templates) et francise le cadre commun. Le cœur n'est pas modifié.
import _ from 'lodash'
import moment from 'moment'
import settings from '@overleaf/settings'
import EmailBuilder from '../../../../app/src/Features/Email/EmailBuilder.mjs'
import EmailMessageHelper from '../../../../app/src/Features/Email/EmailMessageHelper.mjs'
import SpamSafe from '../../../../app/src/Features/Email/SpamSafe.mjs'
import { francisePlain, franciseHtml, actionFr } from './EmailsFrRules.mjs'

const { templates, ctaTemplate, NoCTAEmailTemplate } = EmailBuilder
const nom = () => settings.appName || 'TexLib'
const contact = () => (settings.adminEmail ? ` Pour toute question, écrivez à ${settings.adminEmail}.` : '')

export function installerEmailsFr() {
  templates.registered = ctaTemplate({
    subject: () => `Activez votre compte ${nom()}`,
    title: () => 'Bienvenue sur TexLib',
    greeting: () => 'Bonjour,',
    message: opts => [
      `Un compte ${nom()} vient d'être créé pour l'adresse ${_.escape(opts.to)}.`,
      'Choisissez votre mot de passe pour l\'activer et vous connecter :',
    ],
    secondaryMessage: () => [`Ce lien est personnel ; ne le transmettez pas.${contact()}`],
    ctaText: () => 'Choisir mon mot de passe',
    ctaURL: opts => opts.setNewPasswordUrl,
  })

  templates.passwordResetRequested = ctaTemplate({
    subject: () => `Réinitialisation du mot de passe – ${nom()}`,
    title: () => 'Nouveau mot de passe',
    greeting: () => 'Bonjour,',
    message: () => [`Nous avons reçu une demande de réinitialisation de votre mot de passe ${nom()}.`],
    secondaryMessage: () => [
      'Si vous n\'avez rien demandé, ignorez ce message : votre mot de passe ne change pas.',
    ],
    ctaText: () => 'Choisir un nouveau mot de passe',
    ctaURL: opts => opts.setNewPasswordUrl,
  })

  templates.confirmCode = NoCTAEmailTemplate({
    greeting: () => '',
    subject: opts => `Confirmez votre adresse sur ${nom()} (${opts.confirmCode})`,
    title: () => 'Confirmez votre adresse',
    message: (opts, isPlainText) => {
      const msg = opts.welcomeUser
        ? [`Bienvenue sur ${nom()}.`, 'Saisissez ce code à 6 chiffres pour terminer l\'inscription.']
        : ['Saisissez ce code à 6 chiffres pour confirmer votre adresse.']
      if (isPlainText && opts.confirmCode) msg.push(opts.confirmCode)
      return msg
    },
    highlightedText: opts => opts.confirmCode,
  })

  templates.projectInvite = ctaTemplate({
    subject: opts => {
      const n = SpamSafe.isSafeProjectName(opts.project.name)
      const e = SpamSafe.isSafeEmail(opts.owner.email)
      if (n && e) return `« ${opts.project.name} » – partagé par ${_.escape(opts.owner.email)}`
      if (n) return `Un document ${nom()} est partagé avec vous – « ${_.escape(opts.project.name)} »`
      if (e) return `${_.escape(opts.owner.email)} partage un document ${nom()} avec vous`
      return `Un document ${nom()} est partagé avec vous`
    },
    title: () => 'Invitation à un document',
    greeting: () => '',
    message: (opts, isPlainText) => {
      const m = [`Vous êtes invité à collaborer sur un document ${nom()}.`]
      if (SpamSafe.isSafeProjectName(opts.project.name)) m.push('<br/> Document :', `<b>${_.escape(opts.project.name)}</b>`)
      if (SpamSafe.isSafeEmail(opts.owner.email)) m.push('<br/> Partagé par :', `<b>${_.escape(opts.owner.email)}</b>`)
      if (m.length === 1) m.push('<br/> Ouvrez le document pour en savoir plus.')
      return m.map(x => EmailMessageHelper.cleanHTML(x, isPlainText))
    },
    ctaText: () => 'Ouvrir le document',
    ctaURL: opts => opts.inviteUrl,
  })

  templates.securityAlert = NoCTAEmailTemplate({
    greeting: () => 'Bonjour,',
    subject: opts => `Sécurité de votre compte ${nom()} : ${actionFr(opts.action)}`,
    title: opts => { const a = actionFr(opts.action); return a.charAt(0).toUpperCase() + a.slice(1) },
    message: opts => {
      const quand = moment().utc().format('DD/MM/YYYY [à] HH:mm')
      return [
        `Une opération de sécurité a eu lieu sur votre compte le ${quand} (UTC) : ${actionFr(opts.action)}.`,
        'Si c\'est vous, ignorez ce message.',
        `Sinon, changez votre mot de passe sans attendre.${contact()}`,
      ]
    },
  })

  templates.testEmail = ctaTemplate({
    subject: () => `${nom()} – e-mail de test`,
    title: () => 'E-mail de test',
    greeting: () => 'Bonjour,',
    message: () => [`Ce message confirme que ${nom()} peut envoyer des e-mails.`],
    ctaText: () => `Ouvrir ${nom()}`,
    ctaURL: () => settings.siteUrl,
  })

  // Cadre commun (signature, lien de secours, langue du document).
  const buildEmail = EmailBuilder.buildEmail
  EmailBuilder.buildEmail = (type, opts) => {
    const email = buildEmail(type, opts)
    return { ...email, html: franciseHtml(email.html), text: francisePlain(email.text, nom(), settings.siteUrl) }
  }
}
