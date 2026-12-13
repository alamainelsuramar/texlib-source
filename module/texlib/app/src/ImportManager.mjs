// Import d'un document : conversion par le service du fork (conteneur jetable, image texlib/pandoc),
// puis modèle TexLib, rapport de conversion, création du projet. Aucune modification du cœur :
// on enchaîne des fonctions publiques du fork (DocumentConversionManager, ArchiveManager, ProjectUploadManager).
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import archiver from 'archiver'
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import DocumentConversionManager from '../../../../app/src/Features/Uploads/DocumentConversionManager.mjs'
import ArchiveManager from '../../../../app/src/Features/Uploads/ArchiveManager.mjs'
import ProjectUploadManager from '../../../../app/src/Features/Uploads/ProjectUploadManager.mjs'
import ProjectOptionsHandler from '../../../../app/src/Features/Project/ProjectOptionsHandler.mjs'
import { appliquerModele, BIB_VIDE, codeErreur, corrigerTex, lireCommande, nomDepuisTitre, nomProjet, PAQUET_IMPORT, rapport, typeFork } from './ImportRules.mjs'

const ICI = Path.dirname(fileURLToPath(import.meta.url))
const DOSSIER_MODELES = process.env.TEXLIB_TEMPLATES_DIR || Path.resolve(ICI, '../../templates')

export class ErreurImport extends Error {
  constructor(code, cause) { super(code); this.code = code; this.cause = cause }
}

async function lireModele(modele, langue) {
  if (modele === 'tel-quel') return ''
  const fr = Path.join(DOSSIER_MODELES, modele, 'main.tex')
  const en = Path.join(DOSSIER_MODELES, modele, 'en', 'main.tex')
  const chemin = langue === 'en' && fs.existsSync(en) ? en : fr
  return await fsp.readFile(chemin, 'utf8')
}

function zipper(dossier, destination) {
  return new Promise((resolve, reject) => {
    const sortie = fs.createWriteStream(destination)
    const archive = archiver('zip')
    sortie.on('close', resolve)
    archive.on('error', reject)
    archive.pipe(sortie)
    archive.directory(dossier, false)
    archive.finalize()
  })
}

/**
 * Convertit le fichier envoyé et crée le projet.
 * @returns {{ projectId, rapport: { converti, verifier, langue } }}
 */
export async function importer({ userId, chemin, nomFichier, format, modele }) {
  let zip
  try {
    zip = await DocumentConversionManager.promises.convertDocumentToLaTeXZipArchive(chemin, userId, typeFork(format))
  } catch (err) {
    if (err?.name === 'FileTooLargeError') throw new ErreurImport('trop_gros', err)
    throw new ErreurImport(codeErreur(err?.message), err)
  }
  const travail = Path.join(Settings.path.dumpFolder, `texlib-import-${crypto.randomUUID()}`)
  const zip2 = `${travail}.zip`
  try {
    await ArchiveManager.promises.extractZipArchive(zip, travail)
    const principal = Path.join(travail, 'main.tex')
    let stats = {}
    try { stats = JSON.parse(await fsp.readFile(Path.join(travail, 'conversion.json'), 'utf8')) } catch {}
    await fsp.rm(Path.join(travail, 'conversion.json'), { force: true })

    const bib = fs.existsSync(Path.join(travail, 'references.bib'))
    const texModele = await lireModele(modele, stats.langue)
    const { tex, bibVide, paquet } = appliquerModele(await fsp.readFile(principal, 'utf8'), texModele, { modele, bib })
    const corrige = corrigerTex(tex, { langue: stats.langue })
    stats.images_illisibles = corrige.imagesIllisibles
    stats.vide = corrige.vide
    await fsp.writeFile(principal, corrige.tex)
    if (paquet) await fsp.writeFile(Path.join(travail, 'texlib-import.sty'), PAQUET_IMPORT)
    if (bibVide) await fsp.writeFile(Path.join(travail, 'references.bib'), BIB_VIDE)
    const r = rapport(stats, { format, modele, nomFichier })
    await fsp.writeFile(Path.join(travail, 'CONVERSION.md'), r.markdown)

    await zipper(travail, zip2)
    // Nom choisi ici (titre nettoyé ou nom du fichier) : le fork prendrait le \title brut, qui peut contenir « \ ».
    const nom = nomDepuisTitre(lireCommande(corrige.tex, 'title'), nomFichier)
    // Cette fonction du fork rend { project, fileEntries, docEntries }, pas le projet lui-même.
    const { project: projet } = await ProjectUploadManager.promises.createProjectFromZipArchiveWithName(userId, nom, zip2)
    await ProjectOptionsHandler.promises.setCompiler(projet._id, 'lualatex')
    logger.info({ userId, projectId: projet._id, format, modele }, 'texlib: document importé')
    return { projectId: projet._id, rapport: { converti: r.converti, verifier: r.verifier, langue: r.langue } }
  } finally {
    for (const p of [zip, zip2]) await fsp.rm(p, { force: true }).catch(() => {})
    await fsp.rm(travail, { recursive: true, force: true }).catch(() => {})
  }
}

export default { importer, ErreurImport }
