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
import {
  ECT_ANTICORPS,
  commentaireEct,
  ectOptions,
} from '../src/utils/parametresSpeciaux.js'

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
const commentaire = (cle) => commentaireEct(cle, 'Positif')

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
            ssa: { statut: 'Négatif' },
            // Deux interpretations retenues sur les quatre proposees.
            ro52: {
              statut: 'Positif',
              commentaire: commentaireEct(
                'ro52',
                'Positif',
                ectOptions('ro52').slice(0, 2)
              ),
            },
            ssb: {
              statut: 'Douteux',
              commentaire: commentaireEct('ssb', 'Douteux'),
            },
            scl70: { statut: 'Positif', commentaire: commentaire('scl70') },
            jo1: { statut: 'Négatif' },
          },
        },
      },
      // Profil complet : tout le tableau de la notice, deux positifs.
      {
        ...base,
        _id: 'a4',
        testId: {
          ...du(/ANTINUCLEAIRES SOLUBLES/i),
          _id: 'ect-profil',
          nom: 'ECT PROFIL 23',
          interpretationA: undefined,
          interpretationB: undefined,
        },
        statutInterpretation: false,
        qualitatif: 'Positif',
        exceptions: {
          ect: {
            ...Object.fromEntries(
              ECT_ANTICORPS.map(([k]) => [k, { statut: 'Négatif' }])
            ),
            dsDna: { statut: 'Positif', commentaire: commentaire('dsDna') },
            histones: {
              statut: 'Positif',
              commentaire: commentaireEct(
                'histones',
                'Positif',
                ectOptions('histones').slice(1, 2)
              ),
            },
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
        conclusion: 'Profil dans les limites des valeurs usuelles.',
        exceptions: {
          electrophoreseProteines: {
            proteinesTotales: { valeur: 68 },
            albumine: { valeur: 41.5, pourcentage: 61 },
            alpha1: { valeur: 1.8, pourcentage: 2.7 },
            alpha2: { valeur: 6.8, pourcentage: 10 },
            beta: { valeur: 7.5, pourcentage: 11 },
            gamma: { valeur: 10.4, pourcentage: 15.3 },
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
