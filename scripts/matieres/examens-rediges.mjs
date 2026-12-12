// Jeux d'essai FICTIFS des examens rediges (vue "complexe" du formulaire :
// examen macroscopique, microscopique, biochimique, culture, antibiogramme,
// Gram, recherches de Chlamydia et de mycoplasmes). Profil 1 : examen normal,
// culture negative. Profil 2 : examen pathologique, germe et antibiogramme.

const STAPH = {
  nom: 'Staphylococcus aureus',
  antibiogramme: {
    Pénicilline: 'R',
    Oxacilline: 'S',
    Gentamicine: 'S',
    Erythromycine: 'I',
    Clindamycine: 'S',
    Cotrimoxazole: 'S',
    Vancomycine: 'S',
  },
}
const COLI = {
  nom: 'Escherichia coli',
  antibiogramme: {
    Ampicilline: 'R',
    'Amoxicilline + Acide Clavulanique': 'I',
    Céfixime: 'S',
    Ceftazidime: 'S',
    Imipénème: 'S',
    Gentamicine: 'S',
    Ciprofloxacine: 'R',
    Fosfomycine: 'S',
    Nitrofurantoine: 'S',
    Cotrimoxazole: 'R',
  },
}
const STREPTO_B = {
  nom: 'Streptococcus agalactiae',
  antibiogramme: {
    Pénicilline: 'S',
    Erythromycine: 'R',
    Clindamycine: 'S',
    Vancomycine: 'S',
  },
}
const NEG = { culture: 'Negatives', description: '' }

const urines = (p, culture) =>
  p === 1
    ? {
        macroscopique: ['Claires'],
        microscopique: {
          leucocytes: '2',
          hematies: '1',
          unite: 'champ',
          cellulesEpitheliales: 'Absence',
          elementsLevuriforme: 'Absence',
          cristaux: 'Absence',
          cylindres: 'Absence',
          parasites: 'Absence',
        },
        ...(culture
          ? {
              culture: { culture: 'Negatives', description: 'DGU < 1000/ml' },
              gram: 'Absence de germes',
            }
          : {}),
      }
    : {
        macroscopique: ['Troubles'],
        microscopique: {
          leucocytes: '45',
          hematies: '12',
          unite: 'champ',
          cellulesEpitheliales: 'Présence',
          elementsLevuriforme: 'Absence',
          cristaux: 'Présence',
          cristauxDetails: ['Oxalate de calcium'],
          cylindres: 'Absence',
          parasites: 'Absence',
        },
        ...(culture
          ? {
              culture: {
                culture: 'Positives',
                description: 'DGU > 100.000/ml',
                germes: [COLI],
              },
              gram: 'Bacilles Gram négatif',
            }
          : {}),
      }

const vaginal = (p, nom) => {
  const cx =
    p === 1
      ? {
          macroscopique: ['Blanchâtres', 'Peu abondantes'],
          microscopique: {
            leucocytes: '3',
            hematies: '0',
            unite: 'champ',
            cellulesEpitheliales: 'Présence',
            elementsLevuriforme: 'Absence',
            filamentsMyceliens: 'Absence',
            trichomonasVaginalis: 'Absence',
            clueCells: 'Absence',
            gardnerellaVaginalis: 'Absence',
            bacillesDeDoderlein: 'Présence',
            typeDeFlore: 'I',
            ph: '4,2',
            rechercheDeStreptocoqueB: 'Négatif',
          },
          culture: NEG,
          gram: 'Bacilles Gram positif',
        }
      : {
          macroscopique: ['Laiteuses', 'Abondantes', 'Fétides'],
          microscopique: {
            leucocytes: '30',
            hematies: '2',
            unite: 'champ',
            cellulesEpitheliales: 'Présence',
            elementsLevuriforme: 'Présence',
            filamentsMyceliens: 'Présence',
            trichomonasVaginalis: 'Absence',
            clueCells: 'Présence',
            gardnerellaVaginalis: 'Présence',
            bacillesDeDoderlein: 'Absence',
            typeDeFlore: 'IV',
            ph: '5,5',
            rechercheDeStreptocoqueB: 'Positif',
          },
          culture: {
            culture: 'Positives',
            description: '',
            germes: [{ nom: 'Candida albicans', antibiogramme: {} }, STREPTO_B],
          },
          gram: 'Levures',
        }
  if (/MYCOPLASME/i.test(nom)) cx.rechercheMycoplasmes = mycoplasmes(p)
  if (/CHLAMYDIA/i.test(nom)) cx.rechercheChlamydia = chlamydia(p)
  return cx
}
const mycoplasmes = (p) => ({
  naturePrelevement: 'Cervical',
  rechercheUreaplasmaUrealyticum: p === 1 ? 'Négative' : 'Positive',
  rechercheMycoplasmaHominis: 'Négative',
})
const chlamydia = (p) => ({
  naturePrelevement: 'Cervical',
  rechercheAntigeneChlamydiaTrochomatis: p === 1 ? 'Négative' : 'Positive',
})

const selles = (p, culture) =>
  p === 1
    ? {
        macroscopique: ['Moulées'],
        microscopique: {
          leucocytes: '0',
          hematies: '0',
          unite: 'champ',
          elementsLevuriforme: 'Absence',
          parasites: 'Absence',
        },
        ...(culture ? { culture: NEG } : {}),
      }
    : {
        macroscopique: ['Diarrhéiques', 'Glaireuses'],
        microscopique: {
          leucocytes: '15',
          hematies: '8',
          unite: 'champ',
          elementsLevuriforme: 'Présence',
          parasites: 'Présence',
          parasitesDetails: ['Kystes de Giardia intestinalis'],
        },
        ...(culture
          ? {
              culture: {
                culture: 'Positives',
                description: '',
                germes: [
                  {
                    nom: 'Salmonella spp',
                    antibiogramme: {
                      Ampicilline: 'R',
                      Céfotaxime: 'S',
                      Ciprofloxacine: 'S',
                      Cotrimoxazole: 'S',
                    },
                  },
                ],
              },
              gram: 'Bacilles Gram négatif',
            }
          : {}),
      }

const liquide = (p, nom, culture) => {
  const lcr = /LCR/i.test(nom)
  return p === 1
    ? {
        macroscopique: ['Claires'],
        microscopique: { leucocytes: '2', hematies: '1', unite: 'mm3' },
        chimie: lcr
          ? { proteinesArochies: '0,32 g/L', glycorachie: '0,58 g/L' }
          : { proteinesTotales: '18 g/L', LDH: '140 UI/L' },
        ...(culture ? { culture: NEG, gram: 'Absence de germes' } : {}),
      }
    : {
        macroscopique: ['Troubles'],
        microscopique: {
          leucocytes: '850',
          hematies: '40',
          unite: 'mm3',
          polynucleairesNeutrophilesAlterees: '80 %',
          polynucleairesNeutrophilesNonAlterees: '10 %',
          monocytes: '10 %',
        },
        chimie: lcr
          ? { proteinesArochies: '1,85 g/L', glycorachie: '0,21 g/L' }
          : {
              proteinesTotales: '42 g/L',
              LDH: '620 UI/L',
              acideUrique: '68 mg/L',
            },
        ...(culture
          ? {
              culture: {
                culture: 'Positives',
                description: '',
                germes: [
                  {
                    nom: 'Streptococcus pneumoniae',
                    antibiogramme: {
                      Pénicilline: 'S',
                      Céfotaxime: 'S',
                      Erythromycine: 'R',
                      Vancomycine: 'S',
                    },
                  },
                ],
              },
              gram: 'Cocci Gram positif',
            }
          : {}),
      }
}

const autre = (p, nom) => {
  const sang = /HEMOCULTURE/i.test(nom)
  return p === 1
    ? {
        ...(sang ? {} : { microscopique: { leucocytes: '2', unite: 'champ' } }),
        culture: NEG,
        gram: 'Absence de germes',
      }
    : {
        ...(sang
          ? {}
          : {
              macroscopique: ['Jaunâtres', 'Épaisses'],
              microscopique: {
                leucocytes: '25',
                hematies: '3',
                unite: 'champ',
              },
            }),
        culture: { culture: 'Positives', description: '', germes: [STAPH] },
        gram: 'Cocci Gram positif',
      }
}

const PRELEVEMENTS = [
  [/LCR/i, 'LCR'],
  [/PLEURAL/i, 'Liquide pleural'],
  [/ASCITE/i, "Liquide d'ascite"],
  [/ARTICULAIRE/i, 'Liquide articulaire'],
  [/PONCTION/i, 'Liquide de ponction'],
  [/AURICULAIRE/i, 'Prélèvement auriculaire'],
  [/GORGE/i, 'Prélèvement de gorge'],
  [/NASAL/i, 'Prélèvement nasal'],
  [/OCCULAIRE/i, 'Prélèvement oculaire'],
  [/URETRAL/i, 'Prélèvement urétral'],
  [/VAGINAL|CHLAMYDIA|MYCOPLASME/i, 'Prélèvement vaginal'],
  [/VULVAIRE/i, 'Prélèvement vulvaire'],
  [/PUS/i, 'Pus'],
  [/SPERMO/i, 'Sperme'],
  [/HEMOCULTURE/i, 'Sang'],
  [/COPRO|KAOP/i, 'Selles'],
  [/URINAIRE|SONDE/i, 'Urines'],
  [/CATHETER/i, 'Cathéter'],
]

/** Textes que le compte rendu doit porter pour cette saisie. */
const attendus = (cx) => {
  const m = cx.microscopique || {}
  const fr = (v) => String(v).replace(/(\d)\.(\d)/g, '$1,$2')
  return [
    ...(cx.macroscopique || []),
    ...['leucocytes', 'hematies'].filter((k) => m[k]).map((k) => `: ${m[k]}`),
    ...(m.cristauxDetails || []),
    ...(m.parasitesDetails || []),
    ...[
      m.polynucleairesNeutrophilesAlterees,
      m.ph,
      ...Object.values(cx.chimie || {}),
    ]
      .filter(Boolean)
      .map(fr),
    ...(m.typeDeFlore ? ['Type de flore'] : []),
    ...(m.rechercheDeStreptocoqueB ? ['streptocoque B'] : []),
    ...(cx.culture?.description ? [cx.culture.description] : []),
    ...(cx.culture?.germes || []).flatMap((g) => [
      g.nom,
      ...Object.keys(g.antibiogramme),
    ]),
    ...(cx.culture?.germes?.some((g) => Object.keys(g.antibiogramme).length)
      ? ['ANTIBIOGRAMME']
      : []),
    ...(cx.culture?.culture === 'Negatives' ? ['Culture négative'] : []),
    ...(cx.gram ? [cx.gram] : []),
    ...(cx.rechercheChlamydia ? ['Chlamydiae trachomatis'] : []),
    ...(cx.rechercheMycoplasmes
      ? ['Ureaplasma urealyticum', 'Mycoplasma hominis']
      : []),
  ]
}

/**
 * Saisie en vue complexe d'un examen redige, ou null si le parametre se
 * saisit en vue simple.
 */
export const examenRedige = (t, p) => {
  const nom = t.nom
  const bacterio = t.categories === 'INFECTIOLOGIE - BACTERIOLOGIE'
  let cx = null
  if (/^RECHERCHE DE CHLAMYDIA/i.test(nom))
    cx = { rechercheChlamydia: chlamydia(p) }
  else if (/^RECHERCHE DE MYCOPLASMES/i.test(nom))
    cx = { rechercheMycoplasmes: mycoplasmes(p) }
  else if (/VAGINAL|VULVAIRE/i.test(nom)) cx = vaginal(p, nom)
  else if (/^KAOP/i.test(nom)) cx = selles(p, false)
  else if (/COPROCULTURE/i.test(nom)) cx = selles(p, true)
  else if (/CULOT URINAIRE/i.test(nom)) cx = urines(p, false)
  else if (/URINAIRE|SONDE/i.test(nom) && bacterio) cx = urines(p, true)
  else if (/LCR|LIQUIDE|PLEURAL|PONCTION/i.test(nom))
    cx = liquide(p, nom, /CYTO ?BACT|CYTBACT/i.test(nom))
  else if (bacterio) cx = autre(p, nom)
  if (!cx) return null
  return {
    complexe: cx,
    typePrelevement: (PRELEVEMENTS.find(([re]) => re.test(nom)) || [
      ,
      'Prélèvement',
    ])[1],
    pdf: attendus(cx),
  }
}
