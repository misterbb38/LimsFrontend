// Parametres a saisie particuliere, partages par les formulaires de saisie et
// le compte rendu PDF : anticorps antinucleaires solubles (ENA / ECT),
// HOMA-IR, electrophorese des proteines.

// [cle du modele, libelle, commentaire propose quand l'anticorps est positif]
// Les commentaires sont ceux de la fiche "Interprétations ECT" du laboratoire ;
// ils restent modifiables a la saisie.
export const ECT_ANTICORPS = [
  [
    'rnpSm',
    'RNP/Sm',
    "Anti-RNP : positifs chez plus de 95 % des individus atteints d'une connectivite mixte. Peuvent également être positifs dans le lupus érythémateux disséminé (LED) et dans la sclérodermie.",
  ],
  [
    'sm',
    'Sm (Sm)',
    'Anti-Sm : positifs chez environ 30 % des individus atteints de LED. Leur présence est cependant très spécifique pour cette maladie.',
  ],
  [
    'ssa',
    'SS-A native (SSA)',
    'Anti-SSA : positifs chez 75 % des patients atteints du syndrome de Sjögren (syndrome sec). Peuvent également être positifs dans le LED et la sclérodermie.',
  ],
  ['ro52', 'Ro-52 recombinant (52)', ''],
  [
    'ssb',
    'SS-B (SSB)',
    'Anti-SSB : positifs chez 60 % des patients atteints du syndrome de Sjögren (syndrome sec). Peuvent également être positifs dans le LED et la sclérodermie. Accompagnent généralement des anti-SSA positifs.',
  ],
  [
    'scl70',
    'Scl-70 (Scl)',
    'Anti-SCL 70 : positifs chez 60 % des individus atteints de sclérodermie. Marqueur très spécifique de cette maladie.',
  ],
  [
    'jo1',
    'Jo-1 (Jo)',
    'Anti-Jo-1 : positifs chez 30 % des individus avec polymyosite ; peuvent également être positifs dans la fibrose pulmonaire.',
  ],
]

export const ectVide = () =>
  Object.fromEntries(
    ECT_ANTICORPS.map(([cle]) => [cle, { statut: '', commentaire: '' }])
  )

// [cle du modele, libelle, debut du nom dans le catalogue, norme par defaut g/L]
export const ELECTRO_FRACTIONS = [
  ['albumine', 'Albumine', 'albumine', '38 - 51'],
  ['alpha1', 'Alpha-1 globulines', 'alpha1', '1 - 4'],
  ['alpha2', 'Alpha-2 globulines', 'alpha2', '5 - 11'],
  ['beta', 'Bêta globulines', 'beta', '6 - 13'],
  ['gamma', 'Gamma globulines', 'gamma', '8 - 16'],
]

export const electroVide = () => ({
  proteinesTotales: { valeur: '', unite: 'g/L' },
  ...Object.fromEntries(
    ELECTRO_FRACTIONS.map(([cle]) => [cle, { valeur: '', pourcentage: '' }])
  ),
  courbe: '',
})

export const homaVide = () => ({
  insuline: { valeur: '', unite: 'µUI/mL' },
  glycemie: { valeur: '', unite: 'g/L' },
  indice: { valeur: '', unite: '' },
})

const nombre = (v) => parseFloat(String(v ?? '').replace(',', '.'))

/**
 * HOMA-IR = insuline (µUI/mL) x glycemie (mmol/L) / 22,5, la glycemie etant
 * saisie en g/L (mmol/L = g/L / 0,18016). Meme calcul que le serveur, qui
 * fait foi ; ici il ne sert qu'a l'apercu pendant la saisie.
 */
export const homaIr = (insuline, glycemie) => {
  const i = nombre(insuline)
  const g = nombre(glycemie)
  if (!(i > 0) || !(g > 0)) return ''
  return ((i * (g / 0.18016)) / 22.5).toFixed(2)
}

/** Categorie de saisie particuliere d'un parametre, d'apres son nom. */
export const categorieSpeciale = (nom) => {
  const n = String(nom || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
  if (/\bhoma\b/.test(n)) return 'homa'
  if (/electrophorese/.test(n) && /proteine/.test(n))
    return 'electrophoreseProteines'
  if (/\b(ena|ect)\b/.test(n) || /antinucleaires? solubles/.test(n))
    return 'ect'
  return ''
}
