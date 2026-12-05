// Exemples de comptes rendus (style en service) a soumettre au biologiste :
// 20 dossiers FICTIFS, patients et resultats tous differents.
//
// Usage : node scripts/exemples-moderne.mjs [dossier de sortie]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'
import {
  scenarios,
  dossier,
  test,
  simple,
  cell,
  antibiogramme,
} from './donnees-fictives.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sortie =
  process.argv[2] ||
  path.join(__dirname, '..', '..', 'exemples-docteur', 'Moderne - 20 exemples')

// Logo aplati sur fond blanc (le PNG transparent sort en noir a l'impression).
const logo = {
  data:
    'data:image/jpeg;base64,' +
    fs.readFileSync(path.join(__dirname, 'logo-blanc.jpg')).toString('base64'),
  format: 'JPEG',
  width: 500,
  height: 500,
}

const BIO = 'Biochimie sanguine'
const HEMA = 'Hématologie'
const HORM = 'Hormonologie'
const SERO = 'Immunologie - Sérologie'
const ant = (valeur, date) => ({ dernierResultatAnterieur: { valeur, date } })
const s = (nom, cat, valeur, ref, extra, tf) =>
  simple(nom, cat, valeur, ref, extra, tf)
const sero = (nom, qualitatif, extra = {}, tf = {}) =>
  test(
    nom,
    SERO,
    { qualitatif, methode: 'CLIA', ...extra },
    { machineA: 'Maglumi', ...tf }
  )

const nfs = (v, remarque) =>
  test('Numération Formule Sanguine (NFS)', HEMA, {
    methode: 'Impédance / cytométrie en flux',
    exceptions: {
      nfs: {
        hematiesEtConstantes: {
          gr: cell(v.gr, '10^6/mm3', '4,00 - 5,50'),
          hgb: cell(v.hgb, 'g/dL', '12,0 - 16,0'),
          hct: cell(v.hct, '%', '37 - 47'),
          vgm: cell(v.vgm, 'fL', '80 - 100'),
          tcmh: cell(v.tcmh, 'pg', '27 - 32'),
          ccmh: cell(v.ccmh, 'g/dL', '32 - 36'),
          idr_cv: cell(v.idr, '%', '11,5 - 14,5'),
        },
        leucocytesEtFormules: {
          gb: cell(v.gb, '10^3/mm3', '4,00 - 10,00'),
          ...Object.fromEntries(
            [
              ['neut', v.neut, '1,80 - 7,50'],
              ['lymph', v.lymph, '1,00 - 4,00'],
              ['mono', v.mono, '0,20 - 1,00'],
              ['eo', v.eo, '0,04 - 0,50'],
              ['baso', v.baso, '< 0,10'],
            ].map(([k, pct, ref]) => [
              k,
              {
                valeur: Math.round(v.gb * pct) / 100,
                unite: '10^3/mm3',
                pourcentage: pct,
                referenceValeur: ref,
              },
            ])
          ),
          plt: cell(v.plt, '10^3/mm3', '150 - 400'),
        },
      },
    },
    ...(remarque ? { remarque } : {}),
  })
const NFS_NORMALE = {
  gr: 4.68,
  hgb: 13.6,
  hct: 41.2,
  vgm: 88,
  tcmh: 29.1,
  ccmh: 33,
  idr: 12.8,
  gb: 6.4,
  neut: 58,
  lymph: 32,
  mono: 6.5,
  eo: 3,
  baso: 0.5,
  plt: 268,
}

const INTERP_GLY = {
  type: 'mixed',
  content: {
    columns: ['Catégorie', 'Valeur (g/L)', 'Conduite à tenir'],
    rows: [
      ['Normal', '< 1,10', 'Aucune'],
      ['Hyperglycémie modérée à jeun', '1,10 - 1,25', 'Contrôle à distance'],
      ['Diabète', '>= 1,26', 'Confirmer par un second dosage'],
    ],
    text: 'Le diagnostic de diabète repose sur deux glycémies à jeun supérieures ou égales à 1,26 g/L.',
  },
}
const INTERP_HBA1C = {
  type: 'text',
  content:
    'Objectif HbA1c <= 7 % pour la plupart des patients diabétiques de type 2.\n' +
    'Objectif <= 8 % chez le sujet âgé fragile ou en cas de comorbidité grave.',
}
const INTERP_HAV = {
  type: 'mixed',
  content: {
    columns: ['Seuil (AU/mL)', ''],
    rows: [
      ['< 0,8', "Négatif - Pas d'infection récente"],
      ['0,8 - 1,2', 'Douteux'],
      ['≥ 1,2', 'Positif - Hépatite A aiguë'],
    ],
    text: '',
  },
}

const [ecbu, pv, lcr] = [0, 1, 2].map((i) => () => scenarios.bacteriologie()[i])

// p : patient et dossier ; r : resultats.
const EXEMPLES = [
  {
    titre: 'Bilan biochimique standard',
    p: ['Mamadou', 'Ba', 52, 'M', '+221771234501', 'Dr Cheikh Fall'],
    r: () => [
      s(
        'Glycémie à jeun',
        BIO,
        '0.92',
        '0,70 - 1,10 g/L',
        ant('0.97', '2026-02-10')
      ),
      s('Créatinine', BIO, '10.4', '6 - 13 mg/L', ant('9.9', '2026-02-10')),
      s('Urée', BIO, '0.29', '0,15 - 0,45 g/L'),
      s('Acide urique', BIO, '78', '35 - 72 mg/L', ant('74', '2026-02-10')),
      s('Cholestérol total', BIO, '2.31', '< 2,00 g/L'),
      s('Cholestérol HDL', BIO, '0.44', '> 0,40 g/L'),
      s('Triglycérides', BIO, '1.62', '< 1,50 g/L'),
      test('Cholestérol LDL', BIO, {
        methode: 'Calcul (Friedewald)',
        exceptions: {
          cholesterolLdl: {
            ldl: { valeur: 1.55, unite: 'g/L', reference: '< 1,60 g/L' },
          },
        },
      }),
      s('Transaminases ASAT (TGO)', BIO, '24', '< 40 UI/L'),
      s('Transaminases ALAT (TGP)', BIO, '31', '< 41 UI/L'),
    ],
  },
  {
    titre: 'Suivi de diabète',
    p: ['Aïssatou', 'Sow', 61, 'F', '+221762345602', 'Dr Ousmane Diagne'],
    o: { revision: true },
    r: () => [
      s(
        'Glycémie à jeun',
        BIO,
        '1.84',
        '0,70 - 1,10 g/L',
        { ...ant('1.67', '2026-08-04'), statutInterpretation: true },
        { interpretationA: INTERP_GLY }
      ),
      s(
        'Hémoglobine glyquée (HbA1c)',
        BIO,
        '8.6',
        '4,0 - 6,0 %',
        {
          ...ant('8.1', '2026-08-04'),
          statutInterpretation: true,
          methode: 'HPLC',
          remarque: 'Équilibre glycémique insuffisant.',
        },
        { interpretationA: INTERP_HBA1C }
      ),
      s('Créatinine', BIO, '11.8', '6 - 13 mg/L'),
      test('DFG (CKD-EPI)', BIO, {
        exceptions: {
          dfg: {
            creatinineMgL: { valeur: 11.8, unite: 'mg/L' },
            dfgValue: { valeur: 49, unite: 'mL/min/1.73m²' },
          },
        },
      }),
      test('Microalbuminurie des 24 heures', 'Biochimie urinaire', {
        exceptions: {
          microalbuminurie24h: {
            volumeUrinaire24h: { valeur: 1.8, unite: 'L' },
            microalbuminurie: { valeur: 86, unite: 'mg/24h' },
          },
        },
      }),
    ],
  },
  {
    titre: 'Bilan rénal',
    p: ['Abdoulaye', 'Ndiaye', 70, 'M', '+221703456703', 'Dr Mariama Sy'],
    o: { clinique: 'Clinique du Cap' },
    r: () => [
      s('Créatinine', BIO, '21.5', '7 - 13 mg/L', ant('18.9', '2026-09-15')),
      s('Urée', BIO, '0.88', '0,15 - 0,45 g/L', ant('0.74', '2026-09-15')),
      test('Clairance de la créatinine (Cockcroft-Gault)', BIO, {
        exceptions: {
          clairanceCreatinine: {
            creatinineMgL: { valeur: 21.5, unite: 'mg/L' },
            clairance: { valeur: 34, unite: 'mL/min' },
          },
        },
      }),
      test('Ionogramme sanguin', BIO, {
        exceptions: {
          ionogramme: {
            na: '136',
            k: '5.4',
            cl: '104',
            ca: '2.18',
            mg: '0.91',
          },
        },
      }),
      test('Protéinurie des 24 heures', 'Biochimie urinaire', {
        exceptions: {
          proteinurie24h: {
            volumeUrinaire24h: { valeur: 1.4, unite: 'L' },
            proteinurie: { valeur: 640, unite: 'mg/24h' },
          },
        },
      }),
      test('Rapport protéinurie / créatininurie', 'Biochimie urinaire', {
        exceptions: {
          rapportProteines: {
            proteinesUrinaires: { valeur: 46, unite: 'mg/dL' },
            creatinineUrinaire: { valeur: 95, unite: 'mg/dL' },
            rapport: { valeur: 484, unite: 'mg/g' },
          },
        },
      }),
    ],
  },
  {
    titre: 'Bilan hépatique',
    p: ['Ibrahima', 'Gueye', 45, 'M', '+221774567804', 'Dr Awa Cissé'],
    r: () => [
      s(
        'Transaminases ASAT (TGO)',
        BIO,
        '112',
        '< 40 UI/L',
        ant('68', '2026-10-02')
      ),
      s(
        'Transaminases ALAT (TGP)',
        BIO,
        '146',
        '< 41 UI/L',
        ant('83', '2026-10-02')
      ),
      s('Gamma GT', BIO, '95', '< 60 UI/L'),
      s('Phosphatases alcalines', BIO, '128', '40 - 129 UI/L'),
      s('Bilirubine totale', BIO, '14.2', '< 12 mg/L'),
      s('Bilirubine directe (conjuguée)', BIO, '4.1', '< 3 mg/L'),
      test('Bilirubine indirecte', BIO, {
        exceptions: {
          bilirubineIndirecte: {
            bilirubineIndirecte: { valeur: 10.1, unite: 'mg/L' },
          },
        },
      }),
      s('Albumine', BIO, '38', '35 - 52 g/L'),
      s('Protéines totales', BIO, '71', '64 - 83 g/L', {
        remarque:
          'Cytolyse hépatique : un contrôle à quinze jours est conseillé.',
      }),
    ],
  },
  {
    titre: 'Hémogramme normal et groupe sanguin',
    p: ['Khady', 'Faye', 28, 'F', '+221785678905', 'Dr Aminata Ndiaye'],
    r: () => [
      nfs(NFS_NORMALE),
      s('Vitesse de sédimentation (1re heure)', HEMA, '8', '< 20 mm', {
        methode: 'Westergren',
      }),
      test('Groupe sanguin ABO - Rhésus', HEMA, {
        methode: 'Hémagglutination',
        exceptions: { groupeSanguin: { abo: 'O', rhesus: 'Positif' } },
      }),
    ],
  },
  {
    titre: 'Bilan anémie',
    p: ['Ndèye', 'Diallo', 36, 'F', '+221766789006', 'Dr Papa Samba Thiam'],
    o: { revision: true },
    r: () => [
      nfs(
        {
          ...NFS_NORMALE,
          gr: 3.92,
          hgb: 8.9,
          hct: 28.4,
          vgm: 72.4,
          tcmh: 22.7,
          ccmh: 31.3,
          idr: 17.1,
          plt: 412,
        },
        'Anémie microcytaire hypochrome.'
      ),
      test('Réticulocytes', HEMA, {
        exceptions: {
          reticulocytes: {
            pourcentage: { valeur: 0.8, unite: '%' },
            valeurAbsolue: { valeur: 31360, unite: '/mm3' },
          },
        },
      }),
      s('Ferritine', BIO, '6', '13 - 150 ng/mL', {
        methode: 'Électrochimiluminescence',
        ...ant('9', '2026-06-20'),
      }),
      test('Coefficient de saturation de la transferrine', BIO, {
        exceptions: {
          saturationTransferrine: {
            ferSerique: { valeur: 31, unite: 'µg/dL' },
            ctff: { valeur: 84, unite: 'µmol/L' },
            coefficient: { valeur: 6.6, unite: '%' },
          },
        },
      }),
    ],
  },
  {
    titre: 'Paludisme (enfant)',
    p: ['Moussa', 'Kane', 7, 'M', '+221707890107', 'Dr Fatou Bintou Sarr'],
    o: { clinique: 'Centre de santé Keur Massar' },
    r: () => [
      test('Goutte épaisse / QBC', HEMA, {
        exceptions: {
          qbc: {
            positivite: 'Positif',
            nombreCroix: 2,
            densiteParasitaire: '4 800 parasites/µL',
            especes: ['Plasmodium falciparum'],
          },
        },
      }),
      nfs({
        ...NFS_NORMALE,
        gr: 4.05,
        hgb: 10.4,
        hct: 31.8,
        gb: 11.9,
        neut: 71,
        lymph: 21,
        mono: 6,
        eo: 1.5,
        plt: 96,
      }),
      s('Protéine C réactive (CRP)', BIO, '64', '< 6 mg/L', {
        methode: 'Immunoturbidimétrie',
      }),
    ],
  },
  {
    titre: 'Bilan préopératoire',
    p: ['Cheikh', 'Mbaye', 58, 'M', '+221778901208', 'Dr Alioune Badara Lo'],
    o: { clinique: 'Clinique de la Madeleine' },
    r: () => [
      test('Taux de Prothrombine', 'Hémostase', {
        exceptions: {
          tauxProthrombine: {
            tp: cell(92, '%', '> 70'),
            inr: cell(1.05, '', '0,9 - 1,2'),
          },
        },
      }),
      s('Temps de céphaline activée (TCA)', 'Hémostase', '31', '25 - 38 s', {
        methode: 'Chronométrie',
        remarque: 'Témoin : 30 s. Ratio : 1,03.',
      }),
      s('Fibrinogène', 'Hémostase', '3.4', '2,0 - 4,0 g/L', {
        methode: 'Chronométrie',
      }),
      nfs({ ...NFS_NORMALE, hgb: 14.8, hct: 44.1, gr: 5.02, plt: 231 }),
      test('Groupe sanguin ABO - Rhésus', HEMA, {
        methode: 'Hémagglutination',
        exceptions: { groupeSanguin: { abo: 'B', rhesus: 'Négatif' } },
      }),
      s('Glycémie à jeun', BIO, '1.01', '0,70 - 1,10 g/L'),
      s('Créatinine', BIO, '9.6', '7 - 13 mg/L'),
    ],
  },
  {
    titre: 'Bilan thyroïdien',
    p: ['Mariama', 'Seck', 41, 'F', '+221769012309', 'Dr Souleymane Diouf'],
    r: () => [
      s('TSH ultra-sensible', HORM, '8.74', '0,27 - 4,20 µUI/mL', {
        methode: 'Électrochimiluminescence (ECLIA)',
        ...ant('6.12', '2026-07-22'),
      }),
      s('T4 libre (FT4)', HORM, '9.8', '12,0 - 22,0 pmol/L', {
        methode: 'Électrochimiluminescence (ECLIA)',
        ...ant('11.4', '2026-07-22'),
      }),
      s('T3 libre (FT3)', HORM, '3.6', '3,1 - 6,8 pmol/L', {
        methode: 'Électrochimiluminescence (ECLIA)',
      }),
      s(
        'Anticorps anti-thyroperoxydase (anti-TPO)',
        HORM,
        '312',
        '< 34 UI/mL',
        {
          methode: 'Électrochimiluminescence (ECLIA)',
          remarque:
            'Profil en faveur d’une hypothyroïdie d’origine auto-immune.',
        }
      ),
    ],
  },
  {
    titre: 'Bilan de fertilité féminine',
    p: ['Sokhna', 'Niang', 32, 'F', '+221780123410', 'Dr Rokhaya Dieng'],
    r: () => [
      s('FSH', HORM, '6.8', 'Phase folliculaire : 3,5 - 12,5 mUI/mL', {
        methode: 'ELFA',
        remarque: 'Prélèvement au 3e jour du cycle.',
      }),
      s('LH', HORM, '5.1', 'Phase folliculaire : 2,4 - 12,6 mUI/mL', {
        methode: 'ELFA',
      }),
      s('Œstradiol (E2)', HORM, '48', 'Phase folliculaire : 12 - 166 pg/mL', {
        methode: 'ELFA',
      }),
      s('Prolactine', HORM, '31.2', 'Femme non enceinte : 4,8 - 23,3 ng/mL', {
        methode: 'ELFA',
        ...ant('27.5', '2026-05-18'),
      }),
      scenarios.biochimie().find((t) => t.testId.nom.startsWith('AMH')),
    ],
  },
  {
    titre: 'Sérologies hépatites et VIH',
    p: ['Ousmane', 'Sarr', 30, 'M', '+221771234511', 'Dr Cheikh Fall'],
    r: () => [
      sero(
        'Anticorps anti HAV IgM',
        'Négatif',
        { statutInterpretation: true },
        { interpretationA: INTERP_HAV }
      ),
      sero(
        'Anticorps anti HAV IgG',
        'Positif',
        { statutInterpretation: true },
        {
          interpretationA: {
            type: 'text',
            content:
              "Un résultat positif traduit la présence d'IgG anti-VHA : guérison d'une infection passée ou vaccination réussie. Immunité généralement acquise à vie.",
          },
        }
      ),
      sero(
        'Antigène HBs',
        'Négatif',
        { valeur: '0.21', ...ant('0.19', '2026-04-08') },
        { valeurMachineA: '< 1,00 Index' }
      ),
      sero(
        'Anticorps anti-HBs',
        'Positif',
        { valeur: '186' },
        { valeurMachineA: '> 10 mUI/mL' }
      ),
      sero('Anticorps anti-VHC', 'Négatif', {}, { valeurMachineA: 'Négatif' }),
      sero(
        'Sérologie VIH 1 et 2 (Ag p24 + anticorps)',
        'Négatif',
        {},
        { machineA: 'Minividas', valeurMachineA: 'Négatif' }
      ),
    ],
  },
  {
    titre: 'Bilan prénatal',
    p: ['Coumba', 'Thiam', 26, 'F', '+221762345612', 'Dr Rokhaya Dieng'],
    o: { clinique: 'Maternité Sainte-Anne' },
    r: () => [
      test('Groupe sanguin ABO - Rhésus', HEMA, {
        methode: 'Hémagglutination',
        exceptions: { groupeSanguin: { abo: 'AB', rhesus: 'Positif' } },
      }),
      sero(
        'Sérologie Toxoplasmose IgG',
        'Positif',
        {
          valeur: '145',
          remarque: 'Immunité ancienne probable.',
        },
        { valeurMachineA: '< 4 UI/mL' }
      ),
      sero(
        'Sérologie Toxoplasmose IgM',
        'Négatif',
        {},
        { valeurMachineA: 'Négatif' }
      ),
      sero(
        'Sérologie Rubéole IgG',
        'Positif',
        { valeur: '62' },
        { valeurMachineA: '> 10 UI/mL' }
      ),
      sero(
        'Sérologie syphilitique TPHA',
        'Négatif',
        { methode: 'Hémagglutination' },
        { valeurMachineA: 'Négatif' }
      ),
      sero(
        'Sérologie syphilitique VDRL',
        'Négatif',
        { methode: 'Agglutination' },
        { valeurMachineA: 'Négatif' }
      ),
      sero(
        'Antigène HBs',
        'Négatif',
        { valeur: '0.14' },
        { valeurMachineA: '< 1,00 Index' }
      ),
      s('Glycémie à jeun', BIO, '0.81', '0,70 - 0,92 g/L'),
      test('HGPO (hyperglycémie provoquée par voie orale)', BIO, {
        exceptions: { hgpo: { t0: '0.81', t60: '1.52', t120: '1.31' } },
      }),
    ],
  },
  {
    titre: 'Virologie',
    p: ['Astou', 'Fall', 38, 'F', '+221703456713', 'Dr Awa Cissé'],
    r: () => [
      s('Charge virale VHB', 'Virologie', '2450', '< 10 UI/mL', {
        methode: 'PCR en temps réel',
        exceptions: { chargeVirale: { log: '3.39' } },
        ...ant('18600', '2026-05-30'),
        remarque: 'Diminution de la charge virale sous traitement.',
      }),
      test('HPV (Papillomavirus) - génotypage', 'Virologie', {
        exceptions: {
          hpv: {
            hpv16: 'Positive',
            hpv18et45: 'Négative',
            autresHpv: 'Négative',
            indication: 'Dépistage',
          },
        },
      }),
    ],
  },
  {
    titre: 'Bilan prostatique',
    p: ['El Hadji', 'Diouf', 66, 'M', '+221774567814', 'Dr Mamadou Lamine Sow'],
    r: () => [
      test('PSA libre / PSA total', 'Marqueurs tumoraux', {
        exceptions: {
          psaRapport: {
            psaLibre: { valeur: 0.71, unite: 'ng/mL' },
            psaTotal: { valeur: 7.9, unite: 'ng/mL' },
            rapport: { valeur: 9, unite: '%' },
          },
        },
        remarque: 'Rapport inférieur à 15 % : avis urologique conseillé.',
      }),
      s('Créatinine', BIO, '12.1', '7 - 13 mg/L'),
      s('Urée', BIO, '0.41', '0,15 - 0,45 g/L'),
      test("Compte d'Addis (HLM)", 'Biochimie urinaire', {
        exceptions: {
          compteAddis: {
            leucocytesTotaux: { valeur: 1200, unite: '' },
            hematiesTotales: { valeur: 6400, unite: '' },
          },
        },
      }),
    ],
  },
  {
    titre: 'ECBU positif avec antibiogramme',
    p: ['Rokhaya', 'Cissé', 54, 'F', '+221785678915', 'Dr Ousmane Diagne'],
    r: () => {
      const t = ecbu()
      t.culture.germeIdentifie = [
        { nom: 'Escherichia coli', antibiogramme: antibiogramme(18) },
      ]
      t.conclusion =
        "Infection urinaire à Escherichia coli. Antibiothérapie à adapter à l'antibiogramme ci-dessous."
      return [t]
    },
  },
  {
    titre: 'ECBU stérile',
    p: ['Bineta', 'Lo', 23, 'F', '+221766789016', 'Dr Mariama Sy'],
    r: () => {
      const t = ecbu()
      t.observations.macroscopique = ['Urines limpides', 'jaune clair']
      t.observations.microscopique = {
        leucocytes: '3 000',
        hematies: '1 000',
        unite: 'mL',
        cellulesEpitheliales: 'Rares',
        cristaux: 'Absence',
        cylindres: 'Absence',
        parasites: 'Absence',
        elementsLevuriforme: 'Absence',
      }
      t.gram = 'Absence de germe'
      t.culture = { culture: 'Stérile après 48 heures' }
      t.conclusion = "Absence d'infection urinaire."
      delete t.remarque
      return [t]
    },
  },
  {
    titre: 'Prélèvement vaginal',
    p: ['Adama', 'Sy', 29, 'F', '+221707890117', 'Dr Rokhaya Dieng'],
    r: () => [pv()],
  },
  {
    titre: 'Liquide céphalo-rachidien (enfant)',
    p: ['Babacar', 'Dieng', 3, 'M', '+221778901218', 'Dr Fatou Bintou Sarr'],
    o: { clinique: 'Hôpital pour enfants de Diamniadio' },
    r: () => {
      const t = lcr()
      t.observations.macroscopique = ['Liquide trouble']
      t.observations.microscopique = {
        leucocytes: '1 850',
        hematies: '12',
        unite: 'mm3',
        polynucleairesNeutrophilesAlterees: 'Nombreux',
      }
      t.observations.chimie = {
        proteinesArochies: '1,84 g/L',
        glycorachie: '0,18 g/L',
        LDH: '96 UI/L',
      }
      t.gram = 'Cocci à Gram positif en diplocoques'
      t.culture = {
        culture: 'Positive',
        germeIdentifie: [
          { nom: 'Streptococcus pneumoniae', antibiogramme: antibiogramme(8) },
        ],
      }
      t.conclusion = 'Méningite bactérienne à Streptococcus pneumoniae.'
      return [t, s('Protéine C réactive (CRP)', BIO, '148', '< 6 mg/L')]
    },
  },
  {
    titre: 'Spermogramme',
    p: ['Modou', 'Samb', 35, 'M', '+221769012319', 'Dr Mamadou Lamine Sow'],
    r: () => scenarios.spermogramme(),
  },
  {
    titre: 'Bilan complet',
    p: ['Pape', 'Sène', 48, 'M', '+221780123420', 'Dr Souleymane Diouf'],
    o: { revision: true },
    r: () => [
      s(
        'Glycémie à jeun',
        BIO,
        '1.18',
        '0,70 - 1,10 g/L',
        ant('1.12', '2026-01-14')
      ),
      s('Créatinine', BIO, '10.9', '7 - 13 mg/L', ant('10.2', '2026-01-14')),
      s(
        'Cholestérol total',
        BIO,
        '2.64',
        '< 2,00 g/L',
        ant('2.48', '2026-01-14')
      ),
      s('Triglycérides', BIO, '2.05', '< 1,50 g/L', ant('1.80', '2026-01-14')),
      test('Calcium corrigé', BIO, {
        exceptions: {
          calciumCorrige: { calciumCorrige: { valeur: 2.36, unite: 'mmol/L' } },
        },
      }),
      test('Ionogramme sanguin', BIO, {
        exceptions: {
          ionogramme: {
            na: '141',
            k: '4.3',
            cl: '102',
            ca: '2.34',
            mg: '0.82',
          },
        },
      }),
      nfs({
        ...NFS_NORMALE,
        hgb: 15.1,
        hct: 45,
        gr: 5.12,
        gb: 8.9,
        eo: 9,
        neut: 52,
      }),
      s('Vitesse de sédimentation (1re heure)', HEMA, '26', '< 15 mm', {
        methode: 'Westergren',
      }),
      test('Sérologie de Widal et Félix', SERO, {
        exceptions: {
          widal: {
            ao: { statut: 'Négative' },
            ah: { statut: 'Négative' },
            bo: { statut: 'Négative' },
            bh: { statut: 'Négative' },
            to: { statut: 'Positive', titre: '1/160' },
            th: { statut: 'Positive', titre: '1/320' },
          },
        },
      }),
      s('TSH ultra-sensible', HORM, '1.96', '0,27 - 4,20 µUI/mL', {
        methode: 'Électrochimiluminescence (ECLIA)',
      }),
      s('PSA total', 'Marqueurs tumoraux', '1.4', '< 4,0 ng/mL', {
        methode: 'Électrochimiluminescence (ECLIA)',
      }),
    ],
  },
]

const p2 = (n) => String(n).padStart(2, '0')
const nomFichier = (t) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

fs.mkdirSync(sortie, { recursive: true })
let alertes = 0
EXEMPLES.forEach((ex, i) => {
  const n = i + 1
  const [prenom, nom, age, sexe, telephone, prescripteur] = ex.p
  const o = ex.o || {}
  // Dates propres a chaque dossier : prelevement le matin, saisie l'apres-midi.
  const jour = `2026-11-${p2(3 + n)}`
  const hPrel = `${jour}T${p2(7 + (n % 4))}:${p2((n * 13) % 60)}:00`
  const hEnr = `${jour}T${p2(8 + (n % 4))}:${p2((n * 7 + 5) % 60)}:00`
  const hEdit = `${jour}T${p2(14 + (n % 4))}:${p2((n * 11) % 60)}:00`
  const invoice = dossier(ex.r().filter(Boolean), {
    sansRevision: true,
    prenom,
    nom,
    prescripteur,
    clinique: o.clinique,
  })
  invoice.identifiant = `BA-2611${p2(3 + n)}-${String(((n * 7) % 23) + 1).padStart(3, '0')}`
  invoice.createdAt = hEnr
  Object.assign(invoice.userId, {
    nip: String(1500 + n * 37).padStart(5, '0'),
    age,

    telephone,
  })
  invoice.resultat.forEach((r) => {
    r.datePrelevement = hPrel
    r.createdAt = hEdit
    r.updatedAt = o.revision ? `2026-11-${p2(4 + n)}T10:${p2(n * 2)}:00` : hEdit
  })
  invoice.historiques[0].date = `${jour}T${p2(15 + (n % 4))}:30:00`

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
    console.log(`A REVOIR ${n} ${ex.titre}`)
    errs.slice(0, 6).forEach((e) => console.log('   - ' + e))
  }
  fs.writeFileSync(
    path.join(sortie, `${p2(n)} - ${nomFichier(ex.titre)}.pdf`),
    Buffer.from(r.doc.output('arraybuffer'))
  )
})
console.log(
  `\n${EXEMPLES.length} PDF ecrits dans ${sortie} | a revoir : ${alertes}`
)
