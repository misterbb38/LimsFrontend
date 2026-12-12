// Fabrique la fiche d'essai d'une matiere a partir du catalogue : pour chaque
// parametre, deux saisies FICTIVES deduites de sa valeur de reference ou de
// son tableau de seuils (profil 1 : resultats normaux sur la machine A ;
// profil 2 : resultats anormaux sur la machine B). Les parametres a champs
// speciaux (ionogramme, LDL calcule, DFG...) recoivent les donnees d'entree
// du formulaire, et la valeur calculee par le serveur est controlee avec la
// formule refaite ici.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { examenRedige } from './examens-rediges.mjs'
import { categorieSpeciale } from '../../src/utils/parametresSpeciaux.js'

// getTestCategory, repris du formulaire, appelle categorieSpeciale : la
// fonction evaluee ci-dessous la cherche dans la portee globale.
globalThis.categorieSpeciale = categorieSpeciale

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Le classement des parametres speciaux est celui du formulaire d'ajout.
const L = fs
  .readFileSync(
    path.join(
      __dirname,
      '..',
      '..',
      'src',
      'components',
      'AddResultatForm.jsx'
    ),
    'utf8'
  )
  .split(/\r?\n/)
const a = L.findLastIndex((l) => /^\s*function getTestCategory/.test(l))
let b = a
while (!/return 'normal'/.test(L[b])) b++
export const getTestCategory = (0, eval)(
  '(' + L.slice(a, b + 2).join('\n') + ')'
)

const num = (s) => Number(String(s).replace(',', '.'))
const decimales = (s) => (String(s).split(/[.,]/)[1] || '').length
const fmt = (x, d) => x.toFixed(d).replace('.', ',')
const arr = (x, d) => Number(x.toFixed(d))

// Valeur de reference -> [saisie normale, saisie anormale].
const depuisReference = (ref) => {
  const r = String(ref || '').trim()
  if (!r) return null
  let m
  if (/^n[ée]gati(f|ve)\s*:\s*<\s*1\/(\d+)/i.test(r)) {
    const t = Number(r.match(/1\/(\d+)/)[1])
    return [
      { qualitatif: 'Négatif' },
      { valeur: `1/${t * 4}`, qualitatif: 'Positif' },
    ]
  }
  if ((m = r.match(/^(n[ée]gati(f|ve))\b/i))) {
    const fem = /ve$/i.test(m[1])
    return [
      { qualitatif: fem ? 'Négative' : 'Négatif' },
      { qualitatif: fem ? 'Positive' : 'Positif' },
    ]
  }
  if ((m = r.match(/^(-?\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)/))) {
    const [lo, hi] = [num(m[1]), num(m[2])]
    const d = Math.max(decimales(m[1]), decimales(m[2]))
    return [
      { valeur: fmt(lo + (hi - lo) * 0.45, d) },
      { valeur: fmt(hi * 1.35, d) },
    ]
  }
  if ((m = r.match(/(<|>=?|≥|≤)\s*(\d+(?:[.,]\d+)?)/))) {
    const x = num(m[2])
    const d = decimales(m[2])
    const bas = fmt(x * 0.55, Math.max(d, x < 10 ? 2 : 0))
    const haut = fmt(x * 1.6, Math.max(d, x < 10 ? 2 : 0))
    return m[1] === '<' || m[1] === '≤'
      ? [{ valeur: bas }, { valeur: haut }]
      : [{ valeur: haut }, { valeur: bas }]
  }
  return null
}

// Tableau de seuils de l'interpretation -> [saisie premiere ligne, saisie
// derniere ligne], avec le qualitatif lu dans le libelle de la ligne.
const depuisSeuils = (it) => {
  const rows = it?.content?.rows
  if (!Array.isArray(rows) || rows.length < 2) return null
  // Un seuil est "< 4", ">= 6" ou "4 - 6" ; dans un tableau par age ou par
  // sexe, il est dans la derniere colonne.
  const SEUIL =
    /^\s*(?:[<>≤≥]=?\s*)?\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?\s*%?\s*$/
  const lire = (row, sens) => {
    const cellules = Array.isArray(row) ? row.map((c) => String(c || '')) : []
    const seuil = SEUIL.test(cellules[0])
      ? cellules[0]
      : cellules
          .slice(1)
          .reverse()
          .find((c) => SEUIL.test(c)) || ''
    const m = seuil.match(/(\d+(?:[.,]\d+)?)/g)
    if (!m) return null
    const x = num(sens < 0 ? m[0] : m[m.length - 1])
    const d = Math.max(decimales(m[0]), x < 10 ? 1 : 0)
    const bas = /[<≤]/.test(seuil)
    const valeur = fmt(sens < 0 ? (bas ? x * 0.4 : x * 1.2) : x * 2.5, d)
    const lib = String(row?.[1] || '')
    const q = (lib.match(
      /^(N[ée]gati(?:f|ve)|Positi(?:f|ve)|Douteu(?:x|se))/i
    ) || [])[1]
    return {
      valeur,
      ...(q
        ? { qualitatif: q[0].toUpperCase() + q.slice(1).toLowerCase() }
        : {}),
    }
  }
  const p1 = lire(rows[0], -1)
  const p2 = lire(rows[rows.length - 1], 1)
  return p1 && p2 ? [p1, p2] : null
}

// Parametres sans reference au catalogue : resultat qualitatif pour une
// recherche d'anticorps ou d'antigene, valeur chiffree pour un dosage.
const QUALITATIF =
  /^(HLA B|MUTATION|COQUELUCHE|ENTEROVIRUS|NEISSERIA|TRICHOMONAS|RECHERCHE|PHADIATOP|TROPHATOP|AC |ANTI|ANTICO|ANTIGENE|SEROLOGIE|SYPHILIS|DOT |ANCA|BW|RPR|TPHA|ANTIPHOSPHO|IMMUNOFIXATION|TEST |LEUCOCYTURIE|TOXOPLASMOSE)/i

// Parametres dont le resultat est un texte redige dans le champ "valeur".
const TEXTES = [
  [
    /CARYOTYPE|TRISOMIE/i,
    '46,XX. Caryotype féminin normal.',
    '47,XY,+21. Trisomie 21 libre et homogène, retrouvée sur les 20 mitoses analysées. Un conseil génétique est recommandé.',
  ],
  [
    /FCV|FROTTIS/i,
    'Frottis satisfaisant. Absence de lésion malpighienne intra-épithéliale ou de signe de malignité (NILM).',
    'Frottis satisfaisant. Lésion malpighienne intra-épithéliale de bas grade (LSIL), avec koïlocytes. Un contrôle colposcopique est conseillé.',
  ],
  [
    /M[ée]dullogramme/i,
    'Moelle de richesse normale. Les trois lignées sont représentées, sans excès de blastes.',
    'Moelle riche. Lignée granuleuse hyperplasique avec 28 % de blastes de taille moyenne, à cytoplasme basophile. Lignées érythroblastique et mégacaryocytaire diminuées. Aspect en faveur d’une leucémie aiguë.',
  ],
  [
    /MYCOLOGIQUE|MYCETOME|LEISHMANIES/i,
    'Examen direct négatif. Culture stérile après 3 semaines d’incubation.',
    'Examen direct : présence de filaments mycéliens septés. Culture positive sur milieu de Sabouraud : Trichophyton rubrum.',
  ],
  [
    /BRCA|CFTR|FISH|BCR ABL|IMMUNOHENOTYPAGE|HLA I et II|GENOTYPAGE/i,
    'Absence d’anomalie détectée dans les limites de la technique utilisée.',
    'Anomalie détectée à l’état hétérozygote. Résultat à confronter au contexte clinique et familial ; une consultation de génétique est recommandée.',
  ],
]
const depuisTexte = (t) => {
  const anapath = t.categories === 'ANATOMO-PATHOLOGIE'
  const m = TEXTES.find(([re]) => re.test(t.nom))
  if (m) return [{ valeur: m[1] }, { valeur: m[2] }]
  if (anapath)
    return [
      {
        valeur:
          'Fragment biopsique de 0,6 cm, inclus en totalité. Absence de signe histologique de malignité.',
      },
      {
        valeur:
          'Deux fragments biopsiques de 0,8 cm et 0,5 cm, inclus en totalité. Muqueuse siège d’un infiltrat inflammatoire chronique modéré, avec quelques polynucléaires neutrophiles. Absence de dysplasie et de signe de malignité.',
      },
    ]
  return null
}

const methodeDe = (machine) =>
  /minividas/i.test(machine)
    ? 'ELFA'
    : /maglumi/i.test(machine)
      ? 'CLIA'
      : /balio|cbs/i.test(machine)
        ? 'Colorimétrie'
        : ''
const prelevementDe = (nom) =>
  /URINAIRE|\bU$|24\s*H/i.test(nom)
    ? 'Urines'
    : /FECALE|SELLES/i.test(nom)
      ? 'Selles'
      : 'Sérum'

// --- Parametres a champs speciaux : entrees du formulaire, sorties attendues.
const v = (valeur, unite) => ({ valeur, unite })
const SPECIAUX = {
  electrophoreseHemoglobine: (p) => ({
    exceptions: {
      electrophoreseHemoglobine:
        p === 1
          ? {
              hbA: { pourcentage: '97,3' },
              hbA2: { pourcentage: '2,7' },
              commentaire: 'Profil normal',
            }
          : {
              hbF: { pourcentage: '17,2' },
              hbS: { pourcentage: '79,5' },
              hbA2: { pourcentage: '3,3' },
              commentaire:
                'Profil homozygote de type SS avec présence d’hémoglobine fœtale',
            },
    },
    pdf:
      p === 1
        ? ['Hb A', '97,3', '96,0 - 99,0', 'Hb A2', '2,7', 'Profil normal']
        : [
            'Hb F',
            '17,2',
            'Hb S',
            '79,5',
            '3,3',
            'Profil homozygote de type SS',
          ],
  }),
  widal: (p) => ({
    exceptions: {
      widal: Object.fromEntries(
        ['ao', 'ah', 'bo', 'bh', 'co', 'ch', 'to', 'th'].map((k, i) => [
          k,
          p === 1 || i % 3
            ? { statut: 'Négative', titre: '' }
            : { statut: 'Positive', titre: i ? '1/160' : '1/320' },
        ])
      ),
    },
    pdf: p === 1 ? [] : ['1/320', '1/160'],
  }),
  psaRapport: (p) => {
    const [l, t] = p === 1 ? [0.92, 3.1] : [0.71, 7.9]
    return {
      exceptions: {
        psaRapport: {
          psaLibre: v(l, 'ng/mL'),
          psaTotal: v(t, 'ng/mL'),
          rapport: v('', '%'),
        },
      },
      calcul: [['psaRapport.rapport.valeur', arr((l / t) * 100, 2)]],
    }
  },
  dfg: (p, patient) => {
    const creat = p === 1 ? 9.2 : 21.5
    const f = patient.sexe === 'femme'
    const [k, al] = f ? [0.7, -0.329] : [0.9, -0.411]
    const ratio = creat / 10 / k
    const dfg =
      141 *
      Math.min(ratio, 1) ** al *
      Math.max(ratio, 1) ** -1.209 *
      0.993 ** patient.age *
      (f ? 1.018 : 1)
    return {
      exceptions: {
        dfg: {
          creatinineMgL: v(creat, 'mg/L'),
          age: v(patient.age, 'années'),
          sexe: f ? 'F' : 'M',
          dfgValue: v('', 'mL/min/1.73m²'),
        },
      },
      calcul: [['dfg.dfgValue.valeur', arr(dfg, 2)]],
    }
  },
  clairanceCreatinine: (p, patient) => {
    const creat = p === 1 ? 9.2 : 21.5
    const poids = 72
    const f = patient.sexe === 'femme'
    return {
      exceptions: {
        clairanceCreatinine: {
          age: v(patient.age, 'années'),
          poids: v(poids, 'kg'),
          sexe: f ? 'F' : 'M',
          creatinineMgL: v(creat, 'mg/L'),
          clairance: v('', 'mL/min'),
        },
      },
      calcul: [
        [
          'clairanceCreatinine.clairance.valeur',
          arr(
            ((140 - patient.age) * poids * (f ? 1.04 : 1.23)) / (creat * 8.84),
            2
          ),
        ],
      ],
    }
  },
  ionogramme: (p) => ({
    exceptions: {
      ionogramme:
        p === 1
          ? { na: '139', k: '4,1', cl: '102', ca: '2,34', mg: '0,84' }
          : { na: '128', k: '5,9', cl: '94', ca: '2,02', mg: '0,62' },
    },
    pdf: p === 1 ? ['139', '4,1', '102'] : ['128', '5,9', '94'],
  }),
  hgpo: (p) => ({
    exceptions: {
      hgpo:
        p === 1
          ? { t0: '0,86', t60: '1,42', t120: '1,18' }
          : { t0: '1,12', t60: '2,05', t120: '1,78' },
    },
    pdf: p === 1 ? ['0,86', '1,42', '1,18'] : ['1,12', '2,05', '1,78'],
  }),
  calciumCorrige: (p) => {
    const [ca, alb] = p === 1 ? [94, 41] : [82, 26]
    return {
      exceptions: {
        calciumCorrige: {
          calciumMesure: v(ca, 'mg/L'),
          albumine: v(alb, 'g/L'),
          calciumCorrige: v('', 'mmol/L'),
        },
      },
      calcul: [
        [
          'calciumCorrige.calciumCorrige.valeur',
          arr(ca * 0.025 + 0.025 * (40 - alb), 3),
        ],
      ],
    }
  },
  cholesterolLdl: (p) => {
    const [ct, hdl, tg] = p === 1 ? [1.82, 0.52, 0.95] : [2.64, 0.36, 2.1]
    return {
      exceptions: {
        cholesterolLdl: {
          cholesterolTotal: v(ct, 'g/L'),
          hdl: v(hdl, 'g/L'),
          triglycerides: v(tg, 'g/L'),
          ldl: v('', 'g/L'),
        },
      },
      calcul: [['cholesterolLdl.ldl.valeur', arr(ct - hdl - tg / 5, 3)]],
    }
  },
  lipidesTotaux: (p) => {
    const [ct, tg] = p === 1 ? [1.82, 0.95] : [2.64, 2.1]
    return {
      exceptions: {
        lipidesTotaux: {
          cholesterolTotal: v(ct, 'g/L'),
          triglycerides: v(tg, 'g/L'),
          phospholipides: v('', 'g/L'),
          lipidesTotaux: v('', 'g/L'),
        },
      },
      calcul: [['lipidesTotaux.lipidesTotaux.valeur', arr(ct * 2.5 + tg, 3)]],
    }
  },
  bilirubineIndirecte: (p) => {
    const [t, d] = p === 1 ? [8.4, 2.1] : [26.5, 6.3]
    return {
      exceptions: {
        bilirubineIndirecte: {
          bilirubineTotale: v(t, 'mg/L'),
          bilirubineDirecte: v(d, 'mg/L'),
          bilirubineIndirecte: v('', 'mg/L'),
        },
      },
      calcul: [
        ['bilirubineIndirecte.bilirubineIndirecte.valeur', arr(t - d, 2)],
      ],
    }
  },
  microalbuminurie24h: (p) => {
    const [alb, vol] = p === 1 ? [12, 1.5] : [85, 1.8]
    return {
      exceptions: {
        microalbuminurie24h: {
          albumineUrinaire: v(alb, 'mg/L'),
          volumeUrinaire24h: v(vol, 'L'),
          microalbuminurie: v('', 'mg/24h'),
        },
      },
      calcul: [
        ['microalbuminurie24h.microalbuminurie.valeur', arr(alb * vol, 2)],
      ],
    }
  },
  proteinurie24h: (p) => {
    const [prot, vol] = p === 1 ? [60, 1.5] : [420, 1.8]
    return {
      exceptions: {
        proteinurie24h: {
          proteinesUrinaires: v(prot, 'mg/L'),
          volumeUrinaire24h: v(vol, 'L'),
          proteinurie: v('', 'mg/24h'),
        },
      },
      calcul: [['proteinurie24h.proteinurie.valeur', arr(prot * vol, 2)]],
    }
  },
  rapportAlbuminurie: (p) => {
    const [alb, creat] = p === 1 ? [14, 1.1] : [96, 0.8]
    return {
      exceptions: {
        rapportAlbuminurie: {
          albumineUrinaire: v(alb, 'mg/L'),
          creatinineUrinaire: v(creat, 'g/L'),
          rapport: v('', 'mg/g'),
        },
      },
      calcul: [['rapportAlbuminurie.rapport.valeur', arr(alb / creat, 2)]],
    }
  },
  rapportProteines: (p) => {
    const [prot, creat] = p === 1 ? [9, 95] : [88, 70]
    return {
      exceptions: {
        rapportProteines: {
          proteinesUrinaires: v(prot, 'mg/dL'),
          creatinineUrinaire: v(creat, 'mg/dL'),
          rapport: v('', 'mg/mg'),
        },
      },
      calcul: [['rapportProteines.rapport.valeur', arr(prot / creat, 3)]],
    }
  },
  gazDuSang: (p) => {
    const g =
      p === 1
        ? ['7,41', '39', '93', '0,6', '25', '24', '97']
        : ['7,28', '56', '61', '-4,5', '31', '19', '88']
    const cles = ['ph', 'pco2', 'po2', 'excesDeBase', 'tco2', 'hco3', 'sao2']
    return {
      exceptions: {
        gazDuSang: Object.fromEntries(
          cles.map((k, i) => [k, { valeur: g[i] }])
        ),
      },
      pdf: g,
    }
  },
  groupeSanguin: (p) => ({
    exceptions: {
      groupeSanguin:
        p === 1
          ? { abo: 'O', rhesus: 'Positif' }
          : { abo: 'AB', rhesus: 'Négatif' },
    },
    pdf: p === 1 ? ['Positif'] : ['AB', 'Négatif'],
  }),
  reticulocytes: (p) => {
    const [pct, gr] = p === 1 ? [1.2, 4600000] : [4.8, 3100000]
    return {
      exceptions: {
        reticulocytes: {
          pourcentage: v(pct, '%'),
          gbRouges: v(gr, '/µL'),
          valeurAbsolue: v('', '/µL'),
          pourcentageCalcule: v('', '%'),
        },
      },
      calcul: [
        ['reticulocytes.valeurAbsolue.valeur', arr((pct / 100) * gr, 0)],
      ],
    }
  },
  nfs: (p) => {
    const [gr, hgb, hct, gb, plt] =
      p === 1 ? [4.6, 13.4, 40.5, 6.8, 265] : [3.1, 8.2, 26.4, 14.6, 96]
    const formule =
      p === 1
        ? { neut: 58, lymph: 31, mono: 7, eo: 3, baso: 1 }
        : { neut: 81, lymph: 11, mono: 5, eo: 2, baso: 1 }
    const R = {
      neut: ['1.50-7.50', '37.0-72.0'],
      lymph: ['1.50-4.00', '20.0-50.0'],
      mono: ['0.10-1.00', '0.0-14.0'],
      eo: ['0.01-0.50', '0.0-6.0'],
      baso: ['0.00-0.10', '0.0-1.0'],
    }
    const h = (valeur, unite, reference) => ({ valeur, unite, reference })
    return {
      exceptions: {
        nfs: {
          hematiesEtConstantes: {
            gr: h(gr, '10^6/uL', '3.80-5.90'),
            hgb: h(hgb, 'g/dL', '11.5-16.0'),
            hct: h(hct, '%', '34.0-48.0'),
            vgm: h('', 'fL', '80.0-97.0'),
            tcmh: h('', 'pg', '26.0-32.0'),
            ccmh: h('', 'g/dL', '30.0-36.0'),
            idr_cv: h(p === 1 ? 13.1 : 17.4, '%', '11.0-16.0'),
          },
          leucocytesEtFormules: {
            gb: { ...h(gb, '10^3/uL', '4.00-10.00'), flag: '' },
            ...Object.fromEntries(
              Object.entries(formule).map(([k, pct]) => [
                k,
                {
                  valeur: '',
                  unite: '10^3/uL',
                  pourcentage: pct,
                  referenceValeur: R[k][0],
                  referencePourcentage: R[k][1],
                  flag: '',
                },
              ])
            ),
            plt: { ...h(plt, '10^3/uL', '150-450'), flag: '' },
          },
        },
      },
      calcul: [
        ['nfs.hematiesEtConstantes.vgm.valeur', arr((hct / gr) * 10, 2)],
        ['nfs.hematiesEtConstantes.tcmh.valeur', arr((hgb / gr) * 10, 2)],
        ['nfs.hematiesEtConstantes.ccmh.valeur', arr((hgb / hct) * 100, 2)],
        ...Object.entries(formule).map(([k, pct]) => [
          `nfs.leucocytesEtFormules.${k}.valeur`,
          arr((gb * pct) / 100, 2),
        ]),
      ],
    }
  },
  tauxProthrombine: (p) => {
    const [tp, inr] = p === 1 ? ['85', '1,05'] : ['42', '2,10']
    return {
      exceptions: {
        tauxProthrombine: { tp: { valeur: tp }, inr: { valeur: inr } },
      },
      pdf: [tp, inr, 'INR'],
    }
  },
  qbc: (p) => ({
    typePrelevement: 'Sang total',
    exceptions: {
      qbc:
        p === 1
          ? {
              positivite: 'Négatif',
              nombreCroix: 0,
              densiteParasitaire: '',
              especes: [],
            }
          : {
              positivite: 'Positif',
              nombreCroix: 2,
              densiteParasitaire: '1200',
              especes: ['Plasmodium falciparum'],
            },
    },
    pdf: p === 1 ? ['Négatif'] : ['Positif', '1200', 'Plasmodium falciparum'],
  }),
  chargeVirale: (p) => ({
    valeur: p === 1 ? '15' : '125000',
    exceptions: { chargeVirale: { log: p === 1 ? '1,18' : '5,10' } },
    pdf: [p === 1 ? '1,18' : '5,10', 'log'],
  }),
  hpv: (p) => ({
    titre: 'POTENTIELLEMENT ONCOGENES',
    exceptions: {
      hpv:
        p === 1
          ? {
              hpv16: 'Négative',
              hpv18et45: 'Négative',
              autresHpv: 'Négative',
              indication: 'Dépistage',
            }
          : {
              hpv16: 'Positive',
              hpv18et45: 'Négative',
              autresHpv: 'Positive',
              indication: 'Contrôle',
            },
    },
    pdf:
      p === 1
        ? ['HPV 16', 'Négative', 'Dépistage']
        : ['HPV 16', 'Positive', 'Contrôle'],
  }),
  compteAddis: (p) => {
    const [gb, gr, duree] =
      p === 1 ? [108000, 54000, 180] : [1260000, 918000, 180]
    return {
      typePrelevement: 'Urines',
      exceptions: {
        compteAddis: {
          leucocytesParMinute: v('', 'éléments/minute'),
          leucocytesTotaux: v(gb, 'éléments'),
          hematiesParMinute: v('', 'éléments/minute'),
          hematiesTotales: v(gr, 'éléments'),
          dureeRecueil: v(duree, 'minutes'),
        },
      },
      calcul: [
        ['compteAddis.leucocytesParMinute.valeur', Math.round(gb / duree)],
        ['compteAddis.hematiesParMinute.valeur', Math.round(gr / duree)],
      ],
    }
  },
  spermogramme: (p) => {
    const n = p === 1
    const [vol, num] = n ? ['2,8', 64000000] : ['1,2', 6500000]
    const m = (count, pourcentage) => ({ count, pourcentage })
    return {
      titre: 'SPERMOGRAMME',
      typePrelevement: 'Sperme',
      exceptions: {
        spermogramme: {
          dureeAbstinence: { valeur: n ? '4' : '3' },
          modePrelevement: 'au laboratoire',
          volume: { valeur: vol },
          ph: { valeur: n ? '7,8' : '8,1' },
          viscosite: n ? 'normale' : 'élevée',
          aspect: n ? 'normal' : 'opalescent',
          numeration: { valeur: num },
          ejaculatTotal: { valeur: '' },
          agglutinatsSpontanes: n ? 'absents' : 'quelques',
          leucocytes: n ? 'Rares' : 'Nombreuses',
          hematies: 'absentes',
          cellulesRondes: n ? 'rares' : 'nombreuses',
          spermatozoidesVivants: { valeur: n ? '68' : '41' },
          mobiliteProgressive: { valeur: n ? '46' : '18' },
          mobiliteNonProgressive: { valeur: n ? '14' : '12' },
          immobiles: { valeur: n ? '40' : '70' },
          morphoNormal: n ? m('12', '6') : m('4', '2'),
          morphoAnormal: n ? m('188', '94') : m('196', '98'),
          defautsTete: n ? m('150', '75') : m('176', '88'),
          defautsPieceInter: n ? m('46', '23') : m('82', '41'),
          defautsFlagelle: n ? m('30', '15') : m('64', '32'),
          resteCytoplasmique: n ? m('6', '3') : m('14', '7'),
          indexAnomaliesMultiples: { valeur: n ? '1,23' : '1,71' },
          conclusionSpermogramme: n
            ? 'Normozoospermie'
            : 'Oligo-Asthénozoospermie',
          conclusionSpermocytogramme: n ? 'Normal' : 'Tératospermie modérée',
          commentaires: n ? [] : ['Contrôle à 3 mois recommandé'],
        },
      },
      calcul: [
        [
          'spermogramme.ejaculatTotal.valeur',
          Math.round(num * vol.replace(',', '.')),
        ],
      ],
      pdf: n
        ? ['2,8', '7,8', 'Normozoospermie', '1,23', 'au laboratoire']
        : [
            '1,2',
            '8,1',
            'Oligo-Asthénozoospermie',
            'Tératospermie modérée',
            'Contrôle à 3 mois recommandé',
            '1,71',
          ],
    }
  },
  saturationTransferrine: (p) => {
    const [fer, tf] = p === 1 ? [105, 2.6] : [31, 3.9]
    return {
      exceptions: {
        saturationTransferrine: {
          ferSerique: v(fer, 'µg/dL'),
          transferrine: v(tf, 'g/L'),
          ctff: v('', 'µmol/L'),
          coefficient: v('', '%'),
        },
      },
      calcul: [
        ['saturationTransferrine.ctff.valeur', arr(tf * 25, 2)],
        [
          'saturationTransferrine.coefficient.valeur',
          arr(((fer * 0.179) / (tf * 25)) * 100, 2),
        ],
      ],
    }
  },
}

/**
 * @param {object} o { dossier, categorie, hors?, patients?: [p1, p2] }
 * @returns definition avec construire(catalogue de la categorie)
 */
export const matiereAuto = (o) => ({
  ...o,
  construire(tests) {
    const patients = o.patients || [
      { prenom: 'Aminata', nom: 'Sow', age: 34, sexe: 'femme' },
      { prenom: 'Ibrahima', nom: 'Gueye', age: 58, sexe: 'homme' },
    ]
    const tri = [...tests].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
    const parametres = tri.map((t, i) => ({ id: t._id, cle: 'p' + i }))
    const nonTraites = []
    const profils = [1, 2].map((p) => {
      const machineA = p === 1
      const saisie = {}
      const modifs = {}
      let nbModifs = 0
      tri.forEach((t, i) => {
        const cle = 'p' + i
        const cat = getTestCategory(t.nom)
        const machine = machineA ? t.machineA : t.machineB
        const base = {
          methode: methodeDe(machine || ''),
          typePrelevement: prelevementDe(t.nom),
        }
        if (cat !== 'normal') {
          if (!SPECIAUX[cat]) {
            if (p === 1) nonTraites.push(`${t.nom} (${cat})`)
            saisie[cle] = { ...base, qualitatif: 'Négatif' }
          } else
            saisie[cle] = {
              ...base,
              special: cat,
              ...SPECIAUX[cat](p, patients[p - 1]),
            }
          return
        }
        // Examen redige : saisi dans la vue complexe du formulaire.
        const redige = examenRedige(t, p)
        if (redige) {
          saisie[cle] = { ...redige }
          if (p === 2 && (t.conclusions || []).length)
            saisie[cle].conclusion = String(
              t.conclusions.find(
                (c) => !/absence|normal|n[ée]gati|st[ée]rile/i.test(c)
              ) || t.conclusions[0]
            )
              .trim()
              .slice(0, 30)
          if (nbModifs < 4 && i % 6 === 2) {
            nbModifs++
            modifs[cle] = { remarque: 'Résultat contrôlé.' }
          }
          return
        }
        const ref = machineA ? t.valeurMachineA : t.valeurMachineB
        const it = machineA ? t.interpretationA : t.interpretationB
        const paire =
          depuisReference(ref) ||
          depuisSeuils(it) ||
          depuisTexte(t) ||
          (QUALITATIF.test(t.nom.trim())
            ? [{ qualitatif: 'Négatif' }, { qualitatif: 'Positif' }]
            : [
                { valeur: fmt(12.4 + (i % 7) * 3.1, 1) },
                { valeur: fmt(86.5 + (i % 5) * 7.3, 1) },
              ])
        saisie[cle] = { ...base, ...paire[p - 1] }
        if (p === 2 && (t.conclusions || []).length)
          saisie[cle].conclusion = String(t.conclusions[0]).trim().slice(0, 30)
        // Anteriorite et valeur modifiee : pour un resultat chiffre seulement.
        const chiffre = /^-?\d+(?:[.,]\d+)?$/.test(saisie[cle].valeur || '')
        if (i % 5 === 0 && chiffre)
          saisie[cle].ant = fmt(
            num(saisie[cle].valeur) * 0.9,
            decimales(saisie[cle].valeur)
          )
        // Quelques modifications par profil (formulaire "Modifier").
        if (nbModifs < 4 && i % 6 === 2) {
          nbModifs++
          modifs[cle] = chiffre
            ? {
                valeur: fmt(
                  num(saisie[cle].valeur) * 1.04,
                  decimales(saisie[cle].valeur) || 1
                ),
                remarque: 'Résultat contrôlé.',
              }
            : { remarque: 'Résultat contrôlé sur un second prélèvement.' }
        }
      })
      return {
        fichier:
          p === 1
            ? 'Profil 1 - Résultats normaux (machine A)'
            : 'Profil 2 - Résultats anormaux (machine B)',
        patient: patients[p - 1],
        machineA,
        methode: '',
        datePrelevement: p === 1 ? '2026-12-04T08:10' : '2026-12-04T09:25',
        saisie,
        modifs,
      }
    })
    return { parametres, profils, nonTraites }
  },
})
