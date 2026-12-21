// ============================================================================
// Essai des anteriorites dans le PDF de resultats, sur un dossier FICTIF :
// NFS, cholesterol total, HDL, LDL calcule, ionogramme, PSA, serologie.
// Aucune base de donnees : tout est en memoire.
//
//   node scripts/essai-anteriorites.mjs [dossier-de-sortie]
//
// Controle : la geometrie du PDF, puis la presence de chaque anteriorite
// attendue dans la colonne « Antériorités » (et son absence quand le resultat
// precedent n'a pas la mesure).
// ============================================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'
import {
  scenarios,
  simple,
  dossier,
  remplissage,
  resetSeq,
} from './donnees-fictives.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir =
  process.argv[2] ||
  path.join(__dirname, '..', '..', 'apercu-resultats-pdf', 'anteriorites')
fs.mkdirSync(outDir, { recursive: true })

const COL_ANT = 173
const DATE_AVANT = '2026-10-02T09:00:00Z'
const clone = (o) => JSON.parse(JSON.stringify(o))

// Resultat precedent : memes blocs, valeurs decalees pour etre reconnaissables.
const decaler = (o, pas) => {
  if (!o || typeof o !== 'object') return
  for (const k of Object.keys(o)) {
    if (k === 'valeur' && typeof o[k] === 'number')
      o[k] = Math.round((o[k] + pas) * 100) / 100
    else decaler(o[k], pas)
  }
}
const avecAnteriorite = (t, o = {}) => {
  const exceptions = t.exceptions ? clone(t.exceptions) : undefined
  if (exceptions) decaler(exceptions, 1.11)
  return {
    ...t,
    dernierResultatAnterieur: {
      valeur: o.valeur,
      qualitatif: o.qualitatif,
      date: DATE_AVANT,
      identifiant: '261002007',
      exceptions,
    },
  }
}

const fictifs = scenarios.complet()
const prendre = (motif) => {
  const t = fictifs.find((x) => motif.test(x.testId.nom))
  if (!t) throw new Error('modele fictif introuvable : ' + motif)
  return clone(t)
}

const nfs = avecAnteriorite(prendre(/NFS/i))
// Le resultat precedent n'avait pas de plaquettes : pas d'anteriorite sur
// cette ligne.
delete nfs.dernierResultatAnterieur.exceptions.nfs.leucocytesEtFormules.plt
const ldl = avecAnteriorite(prendre(/cholest[ée]rol ldl/i))
const iono = avecAnteriorite(prendre(/ionogramme/i))
const psa = avecAnteriorite(prendre(/PSA/i))
const total = avecAnteriorite(
  simple('Cholestérol total', 'Biochimie', '2.10', '< 2,00 g/L'),
  { valeur: '1.87' }
)
const hdl = avecAnteriorite(
  simple('Cholestérol HDL', 'Biochimie', '0.52', '> 0,40 g/L'),
  { valeur: '0.47' }
)
const sero = avecAnteriorite(
  simple('Sérologie hépatite B (Ag HBs)', 'Sérologie', '', 'Négatif', {
    qualitatif: 'Négatif',
  }),
  { qualitatif: 'Négatif' }
)
// Sans resultat precedent : aucune anteriorite.
const glycemie = {
  ...simple('Glycémie à jeun', 'Biochimie', '0.92', '0,70 - 1,10 g/L'),
  dernierResultatAnterieur: null,
}

const invoice = dossier([nfs, total, hdl, ldl, iono, psa, sero, glycemie], {
  sansRevision: true,
})
const rendu = rendre(invoice)
const defauts = controler(rendu)
const fichier = path.join(outDir, 'anteriorites.pdf')
fs.writeFileSync(fichier, Buffer.from(rendu.doc.output('arraybuffer')))

// --- Lecture de la colonne « Antériorités »
const colonne = rendu.boxes.filter((b) => b.x0 >= COL_ANT - 0.5)
const textes = colonne.map((b) => b.s)
const ligneDe = (libelle) => {
  const l = rendu.boxes.find((b) => b.s.trim() === libelle)
  if (!l) return null
  return colonne
    .filter(
      (b) => b.page === l.page && b.y0 < l.y1 + 0.3 && b.y1 > l.y0 - 0.3
    )
    .map((b) => b.s)
}

// Le PDF ecrit les nombres avec une virgule.
const fr = (v) => String(v).replace('.', ',')
let ko = 0
const verifier = (nom, ok, detail = '') => {
  if (!ok) ko++
  console.log(`${ok ? 'OK    ' : 'DEFAUT'} ${nom}${detail ? ' : ' + detail : ''}`)
}

const h = nfs.dernierResultatAnterieur.exceptions.nfs.hematiesEtConstantes
const l = nfs.dernierResultatAnterieur.exceptions.nfs.leucocytesEtFormules
const attendus = [
  ['Hématies (GR)', h.gr.valeur],
  ['Hémoglobine (HGB)', h.hgb.valeur],
  ['Hématocrite (HCT)', h.hct.valeur],
  ['VGM', h.vgm.valeur],
  ['TCMH', h.tcmh.valeur],
  ['CCMH', h.ccmh.valeur],
  ['Leucocytes (GB)', l.gb.valeur],
  ['Neutrophiles', l.neut.valeur],
  ['Lymphocytes', l.lymph.valeur],
]
for (const [libelle, valeur] of attendus) {
  const vus = ligneDe(libelle)
  verifier(
    `NFS ${libelle}`,
    !!vus && vus.some((t) => t.trim() === fr(valeur)),
    `attendu ${valeur}, lu ${JSON.stringify(vus)}`
  )
}
const plt = ligneDe('Plaquettes (PLT)')
verifier(
  'NFS Plaquettes : pas de mesure precedente, pas d\'anteriorite',
  !!plt && plt.length === 0,
  `lu ${JSON.stringify(plt)}`
)
verifier('Cholestérol total', textes.includes('1,87'))
verifier('Cholestérol HDL', textes.includes('0,47'))
const ldlAvant = ldl.dernierResultatAnterieur.exceptions.cholesterolLdl.ldl.valeur
verifier('Cholestérol LDL calculé', textes.includes(fr(ldlAvant)), `attendu ${ldlAvant}`)
verifier('Sérologie (résultat qualitatif)', textes.includes('Négatif'))
const gly = ligneDe('0.92')
verifier('Glycémie : aucun résultat précédent', !gly || gly.length === 0)
const dates = textes.filter((t) => /02\/10\/2026/.test(t)).length
// Une date par test ayant une anteriorite (7 tests), jamais une par ligne.
verifier('Date de l\'antériorité écrite une fois par analyse', dates === 7, `${dates} dates`)
verifier('Géométrie du PDF', defauts.length === 0, defauts.slice(0, 5).join(' | '))

// --- Tous les types de resultat, chacun avec une anteriorite, a toutes les
// positions de saut de page : la colonne ne doit jamais chevaucher la
// reference ni sortir de la page.
let rendus = 0
let mauvais = 0
for (let n = 0; n <= 24; n++) {
  resetSeq()
  const tous = [...remplissage(n), ...scenarios.complet()].map((t) =>
    avecAnteriorite(t, {
      valeur: t.valeur ? '12.34' : undefined,
      qualitatif: t.qualitatif || undefined,
    })
  )
  const r = rendre(dossier(tous, { sansRevision: true }))
  const d = controler(r)
  rendus++
  if (d.length) {
    mauvais++
    if (mauvais <= 3) console.log(`  remplissage ${n} : ${d.slice(0, 3).join(' | ')}`)
  }
}
verifier(
  'Géométrie, tous types de résultat avec antériorité',
  mauvais === 0,
  `${rendus - mauvais}/${rendus} rendus conformes`
)

if (process.env.DETAIL) console.log(colonne.map((b) => `p${b.page} y${b.y0.toFixed(0)} ${b.s}`).join('\n'))
console.log(`\n${rendu.pages} page(s) -> ${fichier}`)
process.exit(ko ? 1 : 0)
