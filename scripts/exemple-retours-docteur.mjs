// Comptes rendus d'exemple (resultats FICTIFS, catalogue reel lu dans un
// export local) pour les retours du docteur sur l'auto-immunite et la
// biochimie : ECT a 7 anticorps, rubrique "Commentaires", "Résultat contrôlé",
// HOMA IR calcule, clairance, unite des normes, calcium corrige,
// electrophorese des proteines avec sa courbe.
//
// Usage : node scripts/exemple-retours-docteur.mjs <catalogue.json> [courbe.png] [sortie]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'
import { dossier } from './donnees-fictives.mjs'
import { ECT_ANTICORPS } from '../src/utils/parametresSpeciaux.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const catalogue = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const fichierCourbe = process.argv[3]
const sortie =
  process.argv[4] ||
  path.join(
    __dirname,
    '..',
    '..',
    'exemples-docteur',
    'Matières',
    'Retours auto-immunité et biochimie'
  )
const logo = {
  data:
    'data:image/jpeg;base64,' +
    fs.readFileSync(path.join(__dirname, 'logo-blanc.jpg')).toString('base64'),
  format: 'JPEG',
  width: 500,
  height: 500,
}
const png = (file) => {
  const buf = fs.readFileSync(file)
  return {
    data: 'data:image/png;base64,' + buf.toString('base64'),
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    format: 'PNG',
  }
}
const du = (re) => {
  const t = catalogue.find((c) => re.test(c.nom))
  if (!t) throw new Error('test absent du catalogue : ' + re)
  return t
}
const base = {
  statutMachine: true,
  statutInterpretation: true,
  observations: { macroscopique: [] },
  typePrelevement: 'Sérum',
  datePrelevement: '2026-12-05T08:20:00',
}
const commentaire = (cle) => ECT_ANTICORPS.find(([k]) => k === cle)[2]

const DOSSIERS = [
  {
    fichier: 'Auto-immunité - ECT positif, commentaires, résultat contrôlé',
    patient: { prenom: 'Awa', nom: 'Sow', age: 41, sexe: 'femme' },
    resultats: [
      {
        ...base,
        _id: 'a1',
        testId: du(/ANTINUCLEAIRES \(AAN/i),
        valeur: '86',
        qualitatif: 'Positif',
        controle: true,
      },
      {
        ...base,
        _id: 'a2',
        testId: du(/ANTI DNA NATIF/i),
        valeur: '22',
        qualitatif: 'Positif',
        conclusion: 'Lupus érythémateux systémique : 40-98%',
      },
      {
        ...base,
        _id: 'a3',
        testId: du(/ANTINUCLEAIRES SOLUBLES/i),
        statutInterpretation: false,
        qualitatif: 'Positif',
        exceptions: {
          ect: {
            rnpSm: { statut: 'Négatif' },
            sm: { statut: 'Négatif' },
            ssa: { statut: 'Positif', commentaire: commentaire('ssa') },
            ro52: { statut: 'Positif' },
            ssb: { statut: 'Positif', commentaire: commentaire('ssb') },
            scl70: { statut: 'Négatif' },
            jo1: { statut: 'Négatif' },
          },
        },
      },
    ],
  },
  {
    fichier:
      'Biochimie - HOMA IR, clairance, créatinine, calcium corrigé, électrophorèse',
    patient: { prenom: 'Ousmane', nom: 'Diallo', age: 58, sexe: 'homme' },
    resultats: [
      {
        ...base,
        _id: 'b1',
        testId: du(/^HOMA/i),
        exceptions: {
          homa: {
            insuline: { valeur: 14.2, unite: 'µUI/mL' },
            glycemie: { valeur: 1.04, unite: 'g/L' },
            indice: { valeur: 3.64, unite: '' },
          },
        },
      },
      {
        ...base,
        _id: 'b2',
        testId: du(/^CLAIRANCE CREATININE/i),
        exceptions: {
          clairanceCreatinine: {
            age: { valeur: 58 },
            poids: { valeur: 78 },
            sexe: 'M',
            creatinineMgL: { valeur: 11, unite: 'mg/L' },
            clairance: { valeur: 80.9, unite: 'mL/min' },
          },
        },
      },
      {
        ...base,
        _id: 'b3',
        testId: du(/^CREATININE$/i),
        valeur: '11',
        controle: true,
      },
      {
        ...base,
        _id: 'b4',
        testId: du(/^CALCIUM CORRIGE/i),
        statutInterpretation: false,
        exceptions: {
          calciumCorrige: {
            calciumMesure: { valeur: 92, unite: 'mg/L' },
            albumine: { valeur: 34, unite: 'g/L' },
            calciumCorrige: { valeur: 2.45, unite: 'mmol/L' },
          },
        },
      },
      {
        ...base,
        _id: 'b5',
        testId: du(/^ELECTROPHORESE PROTEINES/i),
        remarque: 'Profil électrophorétique sans anomalie décelable.',
        exceptions: {
          electrophoreseProteines: {
            proteinesTotales: { valeur: 72 },
            albumine: { valeur: 43.1, pourcentage: 59.9 },
            alpha1: { valeur: 2.6, pourcentage: 3.6 },
            alpha2: { valeur: 7.3, pourcentage: 10.1 },
            beta: { valeur: 8.4, pourcentage: 11.7 },
            gamma: { valeur: 10.6, pourcentage: 14.7 },
            courbe: 'courbe-fictive',
          },
        },
      },
    ],
  },
]

fs.mkdirSync(sortie, { recursive: true })
let alertes = 0
DOSSIERS.forEach((p, i) => {
  const invoice = dossier(p.resultats, { sansRevision: true, ...p.patient })
  invoice.identifiant = `BA-261205-00${i + 1}`
  invoice.createdAt = '2026-12-05T08:45:00'
  Object.assign(invoice.userId, {
    nip: `0181${i + 3}`,
    age: p.patient.age,
    sexe: p.patient.sexe,
  })
  invoice.resultat.forEach((r) => {
    r.createdAt = r.updatedAt = '2026-12-05T15:10:00'
  })
  invoice.historiques[0].date = '2026-12-05T16:00:00'
  const courbes = fichierCourbe ? { b5: png(fichierCourbe) } : {}
  const r = rendre(invoice, { logo, signature: null, courbes })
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
