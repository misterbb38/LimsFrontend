// Matiere "Serologie hepatite" : comptes rendus d'exemple avec TOUS les
// parametres du catalogue reel (noms, automates, valeurs de reference et
// interpretations tels que saisis dans l'application) et des resultats
// FICTIFS. Le catalogue est lu dans un export local (lecture seule de la
// base) ; rien n'est ecrit en base.
//
// Usage : node scripts/exemple-matiere-hepatite.mjs <catalogue.json> [sortie]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'
import { dossier } from './donnees-fictives.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const catalogue = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const sortie =
  process.argv[3] ||
  path.join(
    __dirname,
    '..',
    '..',
    'exemples-docteur',
    'Matières',
    '01 - Sérologie hépatite'
  )

const logo = {
  data:
    'data:image/jpeg;base64,' +
    fs.readFileSync(path.join(__dirname, 'logo-blanc.jpg')).toString('base64'),
  format: 'JPEG',
  width: 500,
  height: 500,
}

// Ordre de lecture clinique : hepatite A, B, C, D puis E.
const ORDRE = [
  [/HAV IgM/i, 'havM'],
  [/HAV\s+IgG/i, 'havG'],
  [/HAV TOTAUX/i, 'havT'],
  [/ANTIGENE HBS/i, 'agHbs'],
  [/ANTI HBS/i, 'acHbs'],
  [/HBC IgM/i, 'hbcM'],
  [/HBC IgG/i, 'hbcG'],
  [/HBC TOTAUX/i, 'hbcT'],
  [/ANTIGENE HBE/i, 'agHbe'],
  [/ANTI HBE/i, 'acHbe'],
  [/ANTI HCV/i, 'hcv'],
  [/VHD/i, 'vhd'],
  [/ANTI HEPATITE E/i, 'vhe'],
  [/VHE IGG/i, 'vheG'],
  [/VHE IGM/i, 'vheM'],
]

// [valeur, qualitatif, anteriorite ?]
const PROFILS = [
  {
    fichier: 'Profil 1 - Hépatite B chronique (Maglumi)',
    machineA: false,
    methode: 'CLIA',
    patient: { prenom: 'Mamadou', nom: 'Ba', age: 44, sexe: 'homme' },
    v: {
      havM: ['0,3', 'Négatif'],
      havG: ['', 'Positif'],
      havT: ['86', 'Positif'],
      agHbs: ['250', 'Positif', ['310', '2026-05-12']],
      acHbs: ['2,1', 'Négatif'],
      hbcM: ['0,4', 'Négatif'],
      hbcG: ['', 'Positif'],
      hbcT: ['8,6', 'Positif'],
      agHbe: ['0,8', 'Négatif', ['22,4', '2026-05-12']],
      acHbe: ['20,3', 'Positif'],
      hcv: ['', 'Négatif'],
      vhd: ['', 'Négatif'],
      vhe: ['', 'Négatif'],
      vheG: ['', 'Négatif'],
      vheM: ['', 'Négatif'],
    },
  },
  {
    fichier: 'Profil 2 - Sujet vacciné, sérologies négatives (Minividas)',
    machineA: true,
    methode: 'ELFA',
    patient: { prenom: 'Khady', nom: 'Faye', age: 29, sexe: 'femme' },
    v: {
      havM: ['0,2', 'Négatif'],
      havG: ['', 'Négatif'],
      havT: ['6', 'Négatif'],
      agHbs: ['0,12', 'Négatif'],
      acHbs: ['186', 'Positif', ['240', '2025-11-03']],
      hbcM: ['1,2', 'Négatif'],
      hbcG: ['', 'Négatif'],
      hbcT: ['2,1', 'Négatif'],
      agHbe: ['0,02', 'Négatif'],
      acHbe: ['1,3', 'Négatif'],
      hcv: ['', 'Négatif'],
      vhd: ['', 'Négatif'],
      vhe: ['', 'Négatif'],
      vheG: ['', 'Négatif'],
      vheM: ['', 'Négatif'],
    },
  },
]

fs.mkdirSync(sortie, { recursive: true })
let alertes = 0
PROFILS.forEach((p, i) => {
  const resultats = ORDRE.map(([re, cle]) => {
    const t = catalogue.find((c) => re.test(c.nom))
    if (!t) throw new Error('test absent du catalogue : ' + re)
    const [valeur, qualitatif, ant] = p.v[cle]
    return {
      _id: `h${i}-${cle}`,
      testId: t,
      valeur,
      qualitatif,
      statutMachine: p.machineA,
      statutInterpretation: true,
      methode: p.methode,
      observations: { macroscopique: [] },
      typePrelevement: 'Sérum',
      datePrelevement: '2026-12-03T08:20:00',
      ...(ant
        ? { dernierResultatAnterieur: { valeur: ant[0], date: ant[1] } }
        : {}),
    }
  })
  const invoice = dossier(resultats, { sansRevision: true, ...p.patient })
  invoice.identifiant = `BA-261203-00${i + 1}`
  invoice.createdAt = '2026-12-03T08:45:00'
  Object.assign(invoice.userId, {
    nip: `0178${i + 3}`,
    age: p.patient.age,
    sexe: p.patient.sexe,
  })
  invoice.resultat.forEach((r) => {
    r.createdAt = r.updatedAt = '2026-12-03T15:10:00'
  })
  invoice.historiques[0].date = '2026-12-03T16:00:00'

  const r = rendre(invoice, { logo, signature: null })
  const errs = [
    ...new Set(
      controler(r, { sautVoulu: true }).filter((e) =>
        /chevauchement|hors marges|pied de page/.test(e)
      )
    ),
  ]
  if (errs.length) {
    alertes++
    console.log(`A REVOIR ${p.fichier}`)
    errs.slice(0, 8).forEach((e) => console.log('   - ' + e))
  }
  fs.writeFileSync(
    path.join(sortie, `${p.fichier}.pdf`),
    Buffer.from(r.doc.output('arraybuffer'))
  )
  console.log(`${p.fichier} : ${r.pages} page(s)`)
})
console.log(`\nSortie : ${sortie} | a revoir : ${alertes}`)
