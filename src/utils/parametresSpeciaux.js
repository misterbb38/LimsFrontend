// Parametres a saisie particuliere, partages par les formulaires de saisie et
// le compte rendu PDF : anticorps antinucleaires solubles (ENA / ECT),
// HOMA-IR, electrophorese des proteines, electrophorese de l'hemoglobine.

// Anticorps du tableau "Overview" de la notice EUROIMMUN (maladies et
// prevalences), traduit en francais, dans l'ordre du tableau.
// [cle du modele, libelle, nom dans le commentaire, interpretations au choix,
//  fait partie des 7 anticorps du parametre ECT]
// Le parametre ECT rend les 7 premiers anticorps marques ; le parametre
// "ECT PROFIL" rend tout le tableau.
export const ECT_ANTICORPS = [
  [
    'rnpSm',
    'RNP/Sm',
    'nRNP/Sm',
    ['connectivite mixte, syndrome de Sharp (95 %)'],
    true,
  ],
  ['sm', 'Sm (Sm)', 'Sm', ['lupus érythémateux systémique (5 à 40 %)'], true],
  [
    'ssa',
    'SS-A native (SSA)',
    'SS-A',
    [
      'syndrome de Sjögren (40 à 95 %)',
      'lupus érythémateux systémique (20 à 60 %)',
      'lupus érythémateux néonatal (95 à 100 %)',
    ],
    true,
  ],
  [
    'ro52',
    'Ro-52 recombinant (52)',
    'Ro-52',
    [
      'syndrome de Sjögren (70 à 90 %)',
      'lupus érythémateux systémique (40 à 60 %)',
      'sclérodermie systémique (20 %)',
      'myopathie inflammatoire idiopathique (20 à 40 %)',
    ],
    true,
  ],
  [
    'ssb',
    'SS-B (SSB)',
    'SS-B',
    [
      'syndrome de Sjögren (40 à 95 %)',
      'lupus érythémateux systémique (10 à 20 %)',
      'lupus érythémateux néonatal (75 %)',
    ],
    true,
  ],
  [
    'scl70',
    'Scl-70 (Scl)',
    'Scl-70',
    [
      'sclérodermie systémique (25 à 75 %)',
      'sclérodermie systémique, forme diffuse (40 à 65 %)',
      'sclérodermie systémique, forme limitée (5 à 15 %)',
    ],
    true,
  ],
  [
    'pmScl',
    'PM-Scl',
    'PM-Scl',
    [
      'sclérodermie systémique, y compris syndrome de chevauchement (5 à 20 %)',
      'syndrome de chevauchement polymyosite / sclérodermie (18 %)',
      'sclérodermie systémique, anti-PM-Scl75 positifs (24 à 50 %)',
      'sclérodermie systémique, anti-PM-Scl100 positifs (7 %)',
    ],
    false,
  ],
  [
    'jo1',
    'Jo-1 (Jo)',
    'Jo-1',
    ['myosite : polymyosite / dermatomyosite (25 à 35 %)'],
    true,
  ],
  [
    'cenpA',
    'CENP A',
    'CENP A',
    [
      'sclérodermie systémique, forme limitée (80 à 95 %)',
      'sclérodermie systémique, forme diffuse (5 à 10 %)',
    ],
    false,
  ],
  [
    'cenpB',
    'CENP B',
    'CENP B',
    [
      'sclérodermie systémique, forme limitée (80 à 95 %)',
      'sclérodermie systémique, forme diffuse (8 %)',
      'cholangite biliaire primitive (10 à 30 %)',
    ],
    false,
  ],
  ['pcna', 'PCNA', 'PCNA', ['lupus érythémateux systémique (3 %)'], false],
  [
    'dsDna',
    'ADN double brin (dsDNA)',
    'ADN double brin',
    ['lupus érythémateux systémique (40 à 90 %)'],
    false,
  ],
  [
    'nucleosomes',
    'Nucléosomes',
    'nucléosomes',
    ['lupus érythémateux systémique (40 à 70 %)'],
    false,
  ],
  [
    'histones',
    'Histones',
    'histones',
    [
      'lupus induit par les médicaments (95 à 100 %)',
      'lupus érythémateux systémique (50 %)',
      'polyarthrite rhumatoïde (15 à 50 %)',
    ],
    false,
  ],
  [
    'ribP',
    'Protéine P ribosomale',
    'protéine P ribosomale',
    ['lupus érythémateux systémique (10 %)'],
    false,
  ],
  [
    'amaM2',
    'AMA M2',
    'mitochondries M2',
    [
      "cholangite biliaire primitive (jusqu'à 96 %)",
      'autres hépatopathies chroniques (30 %)',
      'sclérodermie systémique (7 à 25 %)',
    ],
    false,
  ],
  [
    'dfs70',
    'DFS70',
    'DFS70',
    ['dermatite atopique (4 à 10 %)', 'maladies rhumatismales (5 à 10 %)'],
    false,
  ],
  [
    'mi2a',
    'Mi-2 alpha',
    'Mi-2 alpha',
    ['dermatomyosite (environ 20 %)'],
    false,
  ],
  [
    'mi2b',
    'Mi-2 bêta',
    'Mi-2 bêta',
    [
      'dermatomyosite associée à une néoplasie, par exemple cancer du côlon ou du sein (environ 10 %)',
    ],
    false,
  ],
  [
    'ku',
    'Ku',
    'Ku',
    [
      "lupus érythémateux systémique (jusqu'à 10 %)",
      'myosite (40 %)',
      'sclérodermie systémique (5 %)',
    ],
    false,
  ],
  ['rp11', 'RP11', 'RP11', ['sclérodermie systémique (5 %)'], false],
  ['rp155', 'RP155', 'RP155', ['sclérodermie systémique (7 %)'], false],
  ['sp100', 'Sp100', 'Sp100', ['cholangite biliaire primitive (21 %)'], false],
  ['pml', 'PML', 'PML', ['cholangite biliaire primitive (13 %)'], false],
  ['gp210', 'gp210', 'gp210', ['cholangite biliaire primitive (26 %)'], false],
]

export const ECT_STATUTS = ['Négatif', 'Douteux', 'Positif']

// Phrase imprimee apres la liste des qu'un anticorps est positif ou douteux.
export const ECT_MENTION =
  "Résultats à confronter au contexte clinique et à l'ensemble du bilan auto-immun."

/** Anticorps saisis : les 7 du parametre ECT, ou tout le tableau (profil). */
export const ectAnticorps = (complet) =>
  complet ? ECT_ANTICORPS : ECT_ANTICORPS.filter((a) => a[4])

/** Un anticorps positif ou douteux porte un commentaire. */
export const ectCommente = (statut) => /^(pos|dout)/i.test(String(statut || ''))

/** Interpretations proposees pour un anticorps (maladie et prevalence). */
export const ectOptions = (cle) =>
  (ECT_ANTICORPS.find(([k]) => k === cle) || [])[3] || []

/**
 * Commentaire d'un anticorps positif ou douteux, construit avec les
 * interpretations retenues (toutes par defaut).
 */
export const commentaireEct = (cle, statut, choix) => {
  if (!ectCommente(statut)) return ''
  const a = ECT_ANTICORPS.find(([k]) => k === cle)
  if (!a) return ''
  const retenus = a[3].filter((o) => !choix || choix.includes(o))
  if (!retenus.length) return ''
  const debut = /^dout/i.test(statut)
    ? `Anticorps anti-${a[2]} douteux`
    : `Présence d'anticorps anti-${a[2]}`
  return `${debut} : ${retenus.join(' ; ')}.`
}

/** Interpretations presentes dans un commentaire deja enregistre. */
export const choixEct = (cle, commentaire) =>
  ectOptions(cle).filter((o) => String(commentaire || '').includes(o))

export const ectVide = (complet) =>
  Object.fromEntries(
    ectAnticorps(complet).map(([cle]) => [cle, { statut: '', commentaire: '' }])
  )

// [cle du modele, libelle, normes en %, normes en concentration (g/L)]
// Normes imprimees par l'appareil (Hydrasys 2 Scan, Sebia) : elles ne
// changent pas d'un patient a l'autre.
export const ELECTRO_FRACTIONS = [
  ['albumine', 'Albumine', '60,0 - 71,0', '34,0 - 42,0'],
  ['alpha1', 'Alpha 1', '1,4 - 2,9', '1,0 - 3,0'],
  ['alpha2', 'Alpha 2', '7,0 - 11,0', '6,0 - 9,0'],
  ['beta', 'Bêta', '8,0 - 13,0', '4,0 - 9,0'],
  ['gamma', 'Gamma', '9,0 - 16,0', '6,0 - 13,0'],
]

export const electroVide = () => ({
  proteinesTotales: { valeur: '', unite: 'g/L' },
  ...Object.fromEntries(
    ELECTRO_FRACTIONS.map(([cle]) => [cle, { valeur: '', pourcentage: '' }])
  ),
  courbe: '',
})

// Electrophorese de l'hemoglobine : [cle du modele, libelle, valeurs de
// reference en %]. Seules Hb A, Hb A2 et Hb F ont une reference (fixees par
// le biologiste) ; les autres fractions sont normalement absentes.
export const HB_FRACTIONS = [
  ['hbA', 'Hb A', '96,0 - 99,0'],
  ['hbA2', 'Hb A2', '≤ 3,5'],
  ['hbF', 'Hb F', '< 1'],
  ['hbS', 'Hb S', ''],
  ['hbC', 'Hb C', ''],
  ['hbE', 'Hb E', ''],
]

// Commentaires proposes ; le texte reste modifiable a la saisie.
export const HB_COMMENTAIRES = [
  'Profil normal',
  'Profil hétérozygote de type AS',
  'Profil homozygote de type SS',
  'Profil de type SS (patient probablement transfusé)',
  'Profil de type SC',
  'Profil de type AC',
  'Profil de type CC',
  'S bêta+ thalassémie',
  'S bêta 0 thalassémie',
]

export const hbVide = () => ({
  ...Object.fromEntries(
    HB_FRACTIONS.map(([cle]) => [cle, { pourcentage: '' }])
  ),
  commentaire: '',
  courbe: '',
})

/** Somme des fractions saisies (controle de saisie : proche de 100 %). */
export const totalHb = (hb) => {
  const xs = HB_FRACTIONS.map(([cle]) => nombre(hb?.[cle]?.pourcentage)).filter(
    (x) => x >= 0
  )
  return xs.length ? xs.reduce((s, x) => s + x, 0).toFixed(1) : ''
}

export const homaVide = () => ({
  insuline: { valeur: '', unite: 'µUI/mL' },
  glycemie: { valeur: '', unite: 'g/L' },
  indice: { valeur: '', unite: '' },
})

const nombre = (v) => parseFloat(String(v ?? '').replace(',', '.'))

/** Concentration (g/L) d'une fraction = % x proteines totales / 100. */
export const concFraction = (pourcentage, proteinesTotales) => {
  const p = nombre(pourcentage)
  const t = nombre(proteinesTotales)
  if (!(p >= 0) || !(t > 0)) return ''
  return ((p * t) / 100).toFixed(1)
}

/** Rapport albumine / globulines, comme l'imprime l'appareil. */
export const rapportAG = (el) => {
  const p = nombre(el?.albumine?.pourcentage)
  if (p > 0 && p < 100) return (p / (100 - p)).toFixed(2)
  const a = nombre(el?.albumine?.valeur)
  const t = nombre(el?.proteinesTotales?.valeur)
  if (a > 0 && t > a) return (a / (t - a)).toFixed(2)
  return ''
}

/**
 * HOMA-IR = insuline (µUI/mL) x glycemie (g/L) / 4,05. C'est la formule
 * classique insuline x glycemie (mmol/L) / 22,5 ecrite pour une glycemie en
 * g/L (22,5 x 0,18 = 4,05). Meme calcul que le serveur, qui fait foi ; ici il
 * ne sert qu'a l'apercu pendant la saisie.
 */
export const homaIr = (insuline, glycemie) => {
  const i = nombre(insuline)
  const g = nombre(glycemie)
  if (!(i > 0) || !(g > 0)) return ''
  return ((i * g) / 4.05).toFixed(2)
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
  if (/electrophorese/.test(n) && /hemoglobine/.test(n))
    return 'electrophoreseHemoglobine'
  if (/\b(ena|ect)\b/.test(n) || /antinucleaires? solubles/.test(n))
    return /profil/.test(n) ? 'ectProfil' : 'ect'
  return ''
}
