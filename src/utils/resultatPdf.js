// ============================================================================
// Rendu PDF du compte rendu de resultats d'analyses (jsPDF).
//
// Module PUR : aucune dependance a React, au DOM ou a import.meta. Il recoit
// un document jsPDF deja cree, le dossier (`invoice`) et les images deja
// chargees. Il peut donc etre execute tel quel sous Node pour les controles
// de mise en page (voir scripts/verifier-resultat-pdf.mjs).
//
// Principe de mise en page : MOTEUR A FLUX MESURE.
//  - Rien n'est dessine a une position Y codee en dur. Chaque element est une
//    "feuille" { h, draw(y) } dont la hauteur est MESUREE (retours a la ligne
//    compris) avant d'etre dessinee.
//  - Les feuilles sont regroupees ; un groupe qui tient dans la place restante
//    est dessine d'un bloc, un petit groupe qui ne tient pas passe entier a la
//    page suivante, un grand groupe est coupe ENTRE deux lignes en gardant le
//    titre avec ses premieres lignes et en repetant l'en-tete sur la suite.
//  - Une seule grille de colonnes pour tout le document (voir COL).
// ============================================================================
import { formatAgeSexe } from './age.js'
import { ordonnerPaires } from './serologiePaires.js'
import {
  ECT_ANTICORPS,
  ECT_MENTION,
  ELECTRO_FRACTIONS,
  HB_FRACTIONS,
  categorieSpeciale,
  ectCommente,
  rapportAG,
} from './parametresSpeciaux.js'

// ------------------------------- Geometrie ---------------------------------
const PAGE = {
  LEFT: 20,
  RIGHT: 190,
  FOOTER_Y: 277, // filet du pied de page
  BOTTOM: 272, // limite basse du contenu
  TOP_NEXT: 22, // debut du contenu sur les pages 2+
}

// Grille unique : Parametre | Resultat | Unite | Valeurs de reference | Anteriorite
const COL = {
  TITLE: 21, // titre du test et ligne "technique"
  LABEL: 25, // libelle d'un parametre
  LABEL_END: 86,
  VAL_L: 89, // resultat textuel : aligne a gauche ici
  VAL_R: 107.5, // resultat numerique : aligne a droite ici
  UNIT: 110,
  UNIT_END: 134,
  REF: 136,
  ANT: 173,
  END: 190,
}

// Un groupe plus petit que cette hauteur n'est jamais coupe entre deux pages.
const KEEP_MAX = 55
// Une fin de bloc plus courte que cette hauteur (mm) ne part jamais seule sur
// la page suivante (couvre aussi le bloc de validation avec signature).
const TAIL_MIN = 48
// Un sous-bloc insecable plus petit que cette hauteur reste entier avec le
// titre qui le precede ; plus grand, il est coupe apres ses premieres lignes.
const LEAD_BLOCK_MAX = 35
// Un petit bloc et la fin courte qui le suit passent ensemble a la page
// suivante tant que leur hauteur totale ne depasse pas cette valeur.
const KEEP_TAIL_MAX = 60

const PT = 0.3528 // 1 point en mm
const LH = (size) => size * PT * 1.3 // interligne
const ASC = (size) => size * PT * 0.8 // distance haut de ligne -> ligne de base

// ------------------------------ Texte / donnees ----------------------------
/** Valeur affichable : '' pour null / undefined / 'null' / 'undefined'. */
export const clean = (v) => {
  if (v === null || v === undefined) return ''
  const s = String(v).trim()
  return s === 'null' || s === 'undefined' ? '' : s
}

// Les polices standard du PDF n'ont pas les signes "superieur ou egal" et
// "inferieur ou egal". Ils sont representes dans le texte par deux caracteres
// de meme largeur que ">" (jamais utilises dans un compte rendu), puis
// dessines pour de bon au moment de l'ecriture (voir ecrireSignes).
const GE = '¬'
const LE = '¤'
const SIGNES = /([¬¤])/

/**
 * Prepare un texte pour les polices standard du PDF (WinAnsi) :
 *  - decimales a la francaise ("2.4" -> "2,4") ;
 *  - symboles absents de ces polices remplaces par un equivalent lisible.
 * Applique AVANT la mesure pour que mesure et rendu portent sur le meme texte.
 */
export const sanitize = (v) =>
  String(v ?? '')
    .replace(/>=|≥/g, GE)
    .replace(/<=|≤/g, LE)
    .replace(/≠/g, '<>')
    .replace(/[→➔]/g, '->')
    .replace(/μ/g, 'µ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'Oe')
    .replace(/α/g, 'alpha')
    .replace(/β/g, 'beta')
    .replace(/γ/g, 'gamma')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    // (sauf dans le nom des marqueurs "CA 15.3", "CA 19.9", "CA 72.4", et
    // dans un denombrement de germes ou le point separe les milliers :
    // "DGU > 100.000/ml")
    .replace(
      /(?<!\bCA\s?\d*)(\d)\.(?!\d{3}(?:\.\d{3})*\s*\/\s*ml\b)(\d)/gi,
      '$1,$2'
    )

/** MAJUSCULES SANS ACCENT (convention du laboratoire pour les titres). */
export const upperNoAccent = (s) =>
  String(s || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

const formatDate = (d) => {
  if (!d) return ''
  const date = new Date(d)
  if (isNaN(date.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${p(date.getDate())}/${p(date.getMonth() + 1)}/${date.getFullYear()}`
}

// Date suivie de l'heure : "28/11/2026 à 08h45".
const formatDateHeure = (d) => {
  if (!d) return ''
  const date = new Date(d)
  if (isNaN(date.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${formatDate(date)} à ${p(date.getHours())}h${p(date.getMinutes())}`
}

const formatTel = (raw) => {
  if (!raw) return ''
  const brut = String(raw).trim()
  let digits = brut.replace(/\D/g, '')
  // Indicatif du Senegal retire (+221, 00221, ou 221 devant un numero complet).
  if (/^\s*(\+|00)\s*221/.test(brut)) digits = digits.replace(/^(00)?221/, '')
  else if (digits.startsWith('221') && digits.length === 12)
    digits = digits.slice(3)
  if (!digits) return ''
  // Numero incomplet ou etranger : affiche tel quel, sans l'indicatif.
  if (digits.length !== 9) return digits
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`
}

const formatThousand = (raw) => {
  const n = parseFloat(
    String(raw ?? '')
      .replace(/\s/g, '')
      .replace(',', '.')
  )
  if (!Number.isFinite(n)) return String(raw)
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export const sortResultsByCategory = (results) => {
  const grouped = (results || []).reduce((acc, r) => {
    const category = r?.testId?.categories || 'Autres'
    if (!acc[category]) acc[category] = []
    acc[category].push(r)
    return acc
  }, {})
  return Object.keys(grouped)
    .sort()
    .map((key) => ({ category: key, results: grouped[key] }))
}

// Binomes latins rendus en italique (convention medicale internationale).
export const GERMES = [
  // Bacteries Gram negatif
  'Escherichia coli',
  'Klebsiella pneumoniae ssp pneumoniae I',
  'Klebsiella pneumoniae ssp pneumoniae II',
  'Klebsiella pneumoniae',
  'Klebsiella oxytoca',
  'Citrobacter freundii',
  'Citrobacter koseri',
  'Enterobacter cloacae',
  'Enterobacter aerogenes',
  'Proteus mirabilis',
  'Proteus vulgaris',
  'Pseudomonas aeruginosa',
  'Acinetobacter baumannii',
  'Salmonella typhi',
  'Salmonella enterica',
  'Salmonella paratyphi',
  'Shigella flexneri',
  'Shigella sonnei',
  'Shigella dysenteriae',
  'Haemophilus influenzae',
  'Neisseria gonorrhoeae',
  'Neisseria meningitidis',
  'Helicobacter pylori',
  'Moraxella catarrhalis',
  'Serratia marcescens',
  // Bacteries Gram positif
  'Staphylococcus aureus',
  'Staphylococcus epidermidis',
  'Staphylococcus saprophyticus',
  'Streptococcus pneumoniae',
  'Streptococcus agalactiae',
  'Streptococcus pyogenes',
  'Streptococcus viridans',
  'Enterococcus faecalis',
  'Enterococcus faecium',
  'Listeria monocytogenes',
  'Bacillus cereus',
  'Clostridium difficile',
  'Clostridium perfringens',
  // Mycobacteries / spirochetes
  'Mycobacterium tuberculosis',
  'Treponema pallidum',
  'Borrelia burgdorferi',
  'Leptospira interrogans',
  // Mycoplasmes / chlamydies
  'Mycoplasma hominis',
  'Mycoplasma pneumoniae',
  'Ureaplasma urealyticum',
  'Chlamydia trachomatis',
  'Chlamydiae trachomatis',
  'Chlamydia pneumoniae',
  'Gardnerella vaginalis',
  'Mobiluncus spp',
  'Mobiluncus',
  // Champignons / levures
  'Candida albicans',
  'Candida tropicalis',
  'Candida glabrata',
  'Candida kefyr',
  'Candida krusei',
  'Candida parapsilosis',
  'Candida spp',
  'Cryptococcus neoformans',
  'Aspergillus fumigatus',
  'Aspergillus niger',
  // Parasites
  'Trichomonas vaginalis',
  'Giardia lamblia',
  'Giardia intestinalis',
  'Entamoeba histolytica',
  'Entamoeba coli',
  'Plasmodium falciparum',
  'Plasmodium vivax',
  'Plasmodium ovale',
  'Plasmodium malariae',
  'Schistosoma mansoni',
  'Schistosoma haematobium',
  'Toxoplasma gondii',
  'Leishmania donovani',
]
// Tri par longueur decroissante : le nom le plus long doit matcher d'abord.
export const GERMES_REGEX = new RegExp(
  '(' +
    [...GERMES]
      .sort((a, b) => b.length - a.length)
      .map((g) => g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') +
    ')',
  'g'
)

/** Validation a afficher : finale (biologiste) sinon technique. */
export const getValidation = (invoice) => {
  const hist = Array.isArray(invoice?.historiques) ? invoice.historiques : []
  const finalV = hist.find((h) => h.status === 'Validé')
  const techV = hist.find((h) => h.status === 'Validation technique')
  const validation = finalV || techV
  if (!validation || !validation.updatedBy) return null
  return { isTechnical: !finalV, validator: validation.updatedBy }
}

/**
 * Separe unite et reference pour les colonnes Unite / Valeurs de reference.
 * L'unite n'est jamais affichee deux fois ni perdue :
 *  - la reference se termine par l'unite ("35 - 45 mmHg") -> on la retire ;
 *  - la reference contient l'unite ailleurs -> reference laissee telle quelle,
 *    colonne Unite vide ;
 *  - sinon les deux sont affichees.
 */
const splitRef = (reference, unite) => {
  const ref = clean(reference)
  const unit = clean(unite)
  if (!unit || !ref) return { ref, unit }
  const norm = (s) =>
    sanitize(s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/²/g, '2')
      .replace(/³/g, '3')
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .trim()
  const r = norm(ref)
  const u = norm(unit)
  const idx = r.indexOf(u)
  if (idx === -1) return { ref, unit }
  const before = idx === 0 ? ' ' : r[idx - 1]
  const after = idx + u.length >= r.length ? ' ' : r[idx + u.length]
  const isToken = /[\s\d]/.test(before) && /[\s)]/.test(after)
  if (!isToken) return { ref, unit }
  if (ref.endsWith(unit)) {
    return { ref: ref.slice(0, ref.length - unit.length).trim(), unit }
  }
  // Unite au milieu de la reference ("> 30 % a 1h") : la reference reste
  // entiere et le resultat garde son unite.
  return { ref, unit }
}

/**
 * Unite portee par une valeur de reference simple ("< 2,00 g/L" -> "g/L",
 * "70 - 100 %" -> "%"). Renvoie '' des que le texte n'a pas exactement la forme
 * [operateur] nombre [- nombre] unite : on ne devine jamais.
 */
const unitFromRef = (reference) => {
  const r = sanitize(clean(reference)).trim()
  const num = '\\d[\\d.,]*'
  const m = r.match(
    new RegExp(
      '^(?:(?:[<>]=?|[¬¤])\\s*)?' +
        num +
        '(?:\\s*(?:-|à)\\s*' +
        num +
        ')?\\s+([A-Za-zµ%°][^\\s]*)$'
    )
  )
  return m ? m[1] : ''
}

const isNumericLike = (s, maxLen = 9) =>
  s.length <= maxLen && /^(?:[<>=]{0,2}|[¬¤])\s?[-+]?\d[\d\s.,]*\s?%?$/.test(s)

// ============================================================================
// Rendu principal
// ============================================================================
/**
 * @param {jsPDF} doc     document jsPDF A4 (unite mm) deja cree
 * @param {object} invoice dossier d'analyse peuple (GET /api/analyse)
 * @param {object} assets  { logo: {data,width,height}, signature: {data,width,height}|null }
 */
// Styles de compte rendu. "moderne" est le style en service, retenu par le
// biologiste ; les deux autres restent disponibles (assets.style = nom).
//   polices   : remplacement des polices du moteur
//   bump      : agrandissement des tailles de la grille (pt)
//   identite  : 'libre' (sans cadre) | 'cadre'
//   categorie : 'filet' (centre, filet dessous) | 'couleur' (a gauche, colore)
//   puce      : 'rond' | 'carre'
export const STYLES = {
  classique: {
    nom: 'Classique',
    polices: {},
    bump: 1.5,
    identite: 'libre',
    categorie: 'filet',
    puce: 'rond',
    accent: '#000000',
  },
  tradition: {
    nom: 'Tradition',
    polices: { Times: 'Courier' },
    fine: 'Times',
    bump: 0,
    identite: 'libre',
    categorie: 'filet',
    puce: 'rond',
    accent: '#000000',
  },
  moderne: {
    nom: 'Moderne',
    polices: { Times: 'Helvetica', Courier: 'Helvetica' },
    fine: 'Helvetica',
    bump: 0.5,
    identite: 'cadre',
    tailleIdentite: 9.5,
    tailleHeure: 7.5,
    categorie: 'couleur',
    puce: 'carre',
    accent: '#1F5FA8',
  },
}

export function renderResultatPdf(doc, invoice, assets = {}) {
  const T = {
    ...STYLES.moderne,
    ...(typeof assets.style === 'string'
      ? STYLES[assets.style] || {}
      : assets.style || {}),
  }
  // Un nom suivi de "!" impose la police telle quelle (petits caracteres du
  // pied de page et de l'en-tete de colonnes, trop larges en Courier).
  const police = (f) =>
    f && f.endsWith('!')
      ? f.slice(0, -1)
      : T.polices[f || 'Times'] || f || 'Times'
  const FINE = `${T.fine || 'Times'}!`
  // Ecriture du texte : les signes >= et <= sont dessines (un chevron releve
  // et une barre dessous) a l'emplacement de leur caractere de remplacement.
  const ecrireBrut = doc.text
  const ecrireSignes = (t, x, y, o) => {
    if (typeof t !== 'string' || !SIGNES.test(t))
      return ecrireBrut.call(doc, t, x, y, o)
    const em = doc.getFontSize() * PT
    const total = doc.getTextWidth(t)
    let cx =
      o?.align === 'right'
        ? x - total
        : o?.align === 'center'
          ? x - total / 2
          : x
    t.split(SIGNES).forEach((seg) => {
      if (!seg) return
      const w = doc.getTextWidth(seg)
      if (seg === GE || seg === LE) {
        const g = seg === GE ? '>' : '<'
        ecrireBrut.call(
          doc,
          g,
          cx + (w - doc.getTextWidth(g)) / 2,
          y - em * 0.13
        )
        doc.setDrawColor(doc.getTextColor())
        doc.setLineWidth(em * 0.06)
        doc.line(cx + w * 0.1, y - em * 0.02, cx + w * 0.9, y - em * 0.02)
        doc.setDrawColor(0)
      } else ecrireBrut.call(doc, seg, cx, y)
      cx += w
    })
    return doc
  }
  doc.text = ecrireSignes

  // ----------------------------- Primitives --------------------------------
  // Les tailles historiques de la grille (9 pt en Courier) sont agrandies de
  // BUMP points en Times ; `raw: true` donne une taille exacte.
  const BUMP = T.bump
  const fsz = (c) => (c.size || 9) + (c.raw ? 0 : BUMP)
  const setFont = (c) => {
    doc.setFont(police(c.font), c.style || 'normal')
    doc.setFontSize(fsz(c))
  }

  /** Decoupe le texte d'une cellule a sa largeur, avec SA police. */
  const wrap = (c) => {
    setFont(c)
    const out = []
    sanitize(c.t)
      .split(/\r?\n/)
      .forEach((p) => {
        const ls = doc.splitTextToSize(p, c.w)
        out.push(...(Array.isArray(ls) ? ls : [ls]))
      })
    return out
  }

  /** Ecrit une ligne en mettant les noms de germes en italique. */
  const drawWithGermes = (line, x, y, c) => {
    const base = c.style || 'normal'
    const ital = /bold/.test(base) ? 'bolditalic' : 'italic'
    let cx = x
    String(line)
      .split(GERMES_REGEX)
      .forEach((part) => {
        if (!part) return
        doc.setFont(police(c.font), GERMES.includes(part) ? ital : base)
        doc.text(part, cx, y)
        cx += doc.getTextWidth(part)
      })
    doc.setFont(police(c.font), base)
    return cx
  }

  /**
   * Feuille "ligne de cellules". Chaque cellule { t, x, w, align, font, style,
   * size, color, germes } est renvoyee a la ligne dans sa largeur ; la hauteur
   * de la ligne est celle de la cellule la plus haute.
   */
  const block = (cells, o = {}) => {
    const padT = o.padT ?? 0.5
    const padB = o.padB ?? 0.5
    const prepared = cells
      .filter((c) => c && clean(c.t) !== '')
      .map((c) => ({ ...c, size: fsz(c), raw: true, lines: wrap(c) }))
    const maxSize =
      prepared.reduce((m, c) => Math.max(m, c.size), o.minSize || 0) || 9 + BUMP
    const textH = prepared.reduce(
      (m, c) => Math.max(m, c.lines.length * LH(c.size)),
      0
    )
    const h = padT + Math.max(textH, o.minH || 0) + padB
    return {
      h,
      draw: (y) => {
        if (o.before) o.before(y, h)
        const base = y + padT + ASC(maxSize)
        prepared.forEach((c) => {
          setFont(c)
          doc.setTextColor(c.color || '#000000')
          c.lines.forEach((ln, i) => {
            const yy = base + i * LH(c.size)
            if (c.align === 'right')
              doc.text(ln, c.x + c.w, yy, { align: 'right' })
            else if (c.align === 'center')
              doc.text(ln, c.x + c.w / 2, yy, { align: 'center' })
            else if (c.germes) drawWithGermes(ln, c.x, yy, c)
            else doc.text(ln, c.x, yy)
          })
        })
        doc.setTextColor('#000000')
        if (o.after) o.after(y, h)
      },
    }
  }

  const gap = (mm) => ({ gap: mm })
  const pageBreak = (o = {}) => ({ pageBreak: true, ...o })
  const group = (children, o = {}) => ({
    children: children.filter(Boolean),
    ...o,
  })

  /** Paragraphe coupable : une feuille par ligne (saut de page possible entre deux lignes). */
  const paragraph = (text, c) => {
    const lines = wrap({ ...c, t: text })
    return lines.map((ln) => block([{ ...c, t: ln }], { padT: 0, padB: 0 }))
  }

  // ------------------------- Lignes de la grille ---------------------------
  /**
   * Ligne standard de la grille :
   * Parametre | Resultat | Unite | Valeurs de reference | Anteriorite
   */
  const gridRow = (r) => {
    const size = r.size || 9
    const value = clean(r.value)
    let unit = clean(r.unit)
    const ref = clean(r.ref)
    const ant = clean(r.ant)
    const valueSize = r.valueSize || size
    const valueStyle = r.bold || r.valueBold ? 'bold' : 'normal'
    const labelX = r.labelX ?? COL.LABEL
    const labelEnd = r.labelEnd ?? COL.LABEL_END
    const refEnd = ant ? COL.ANT - 2 : COL.END

    const cells = [
      {
        t: r.label,
        x: labelX,
        w: labelEnd - labelX,
        size: r.labelSize || size,
        style: r.labelStyle || (r.bold ? 'bold' : 'normal'),
        germes: r.germes,
      },
    ]
    if (clean(r.pct)) {
      cells.push({
        t: r.pct,
        x: 68,
        w: COL.LABEL_END - 68,
        size,
        align: 'right',
      })
    }

    if (value) {
      setFont({ size: valueSize, style: valueStyle })
      const numeric =
        isNumericLike(sanitize(value)) &&
        doc.getTextWidth(sanitize(value)) <= COL.VAL_R - COL.VAL_L
      if (numeric) {
        cells.push({
          t: value,
          x: COL.VAL_L,
          w: COL.VAL_R - COL.VAL_L,
          size: valueSize,
          style: valueStyle,
          align: 'right',
        })
      } else {
        // Resultat textuel : aligne a gauche, il s'etend sur les colonnes
        // libres a sa droite ; l'unite eventuelle est accolee au texte.
        const text = unit ? `${value} ${unit}` : value
        unit = ''
        const end = ref ? COL.REF - 2 : refEnd
        cells.push({
          t: text,
          x: COL.VAL_L,
          w: end - COL.VAL_L,
          size: valueSize,
          style: valueStyle,
          germes: r.germes,
        })
      }
    }
    if (unit)
      cells.push({
        t: unit,
        x: COL.UNIT,
        w: COL.UNIT_END - COL.UNIT,
        size: Math.min(size, 8),
      })
    if (ref) cells.push({ t: ref, x: COL.REF, w: refEnd - COL.REF, size })
    if (ant) {
      const antText = clean(r.antDate) ? `${ant}\n${r.antDate}` : ant
      cells.push({ t: antText, x: COL.ANT, w: COL.END - COL.ANT, size: 8 })
    }
    return block(cells, { minSize: size })
  }

  // Anteriorites des blocs detailles (NFS, LDL, ionogramme...) : pendant la
  // construction d'un test, associe chaque cellule { valeur, ... } du resultat
  // a la meme cellule du resultat precedent du patient.
  let antCellules = null
  let antDateRestante = ''
  const preparerAnteriorites = (test) => {
    antCellules = new WeakMap()
    antDateRestante = formatDate(test?.dernierResultatAnterieur?.date)
    const lier = (a, b) => {
      if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return
      antCellules.set(a, b)
      for (const k of Object.keys(a)) lier(a[k], b[k])
    }
    lier(test?.exceptions, test?.dernierResultatAnterieur?.exceptions)
  }
  /**
   * { ant, antDate } depuis la mesure precedente (cellule { valeur } ou valeur
   * brute) ; la date n'est ecrite qu'une fois par test.
   */
  const antDepuis = (avant) => {
    const v = avant !== null && typeof avant === 'object' ? avant.valeur : avant
    if (v === undefined || v === null || String(v).trim() === '') return {}
    const antDate = antDateRestante
    antDateRestante = ''
    return { ant: String(v), antDate }
  }
  /** Idem, pour la cellule du resultat precedent qui correspond a `cell`. */
  const antDe = (cell) =>
    antDepuis(
      cell && typeof cell === 'object' && antCellules
        ? antCellules.get(cell)
        : undefined
    )

  /** Ligne construite depuis une cellule { valeur, unite, reference } du modele. */
  const cellRow = (label, cell, fb = {}, o = {}) => {
    const isObj = cell !== null && typeof cell === 'object'
    const raw = isObj ? cell.valeur : cell
    const value = o.value !== undefined ? o.value : raw
    const { ref, unit } = splitRef(
      (isObj && clean(cell.reference)) || fb.reference || '',
      o.noUnit ? '' : (isObj && clean(cell.unite)) || fb.unite || ''
    )
    return gridRow({
      label,
      value,
      unit,
      ref,
      bold: o.bold,
      valueBold: o.valueBold,
      ...(o.avant !== undefined ? antDepuis(o.avant) : antDe(cell)),
    })
  }

  const subTitle = (text, o = {}) =>
    block(
      [
        {
          t: text,
          x: o.x ?? COL.TITLE,
          w: COL.END - (o.x ?? COL.TITLE),
          size: o.size || 9,
          style: 'bold',
          font: o.font,
        },
      ],
      { padT: o.padT ?? 1.5, padB: 1 }
    )

  const note = (text, o = {}) =>
    block([
      {
        t: text,
        x: o.x ?? COL.LABEL,
        w: COL.END - (o.x ?? COL.LABEL),
        size: 8,
        style: 'italic',
        font: o.font,
      },
    ])

  // ------------------------------ Exceptions -------------------------------
  const filled = (v) => v !== undefined && v !== null && String(v).trim() !== ''
  const electroRenseignee = (test) => {
    const el = test?.exceptions?.electrophoreseProteines
    return (
      !!el &&
      ELECTRO_FRACTIONS.some(
        ([k]) => filled(el[k]?.valeur) || filled(el[k]?.pourcentage)
      )
    )
  }

  const hbRenseignee = (test) => {
    const hb = test?.exceptions?.electrophoreseHemoglobine
    return !!hb && HB_FRACTIONS.some(([k]) => filled(hb[k]?.pourcentage))
  }
  /** Courbe de l'appareil jointe a un resultat (electrophoreses). */
  const courbeNodes = (test) => {
    const img = assets.courbes?.[String(test._id)]
    if (!img || !img.width || !img.height) return []
    const echelle = Math.min(90 / img.width, 55 / img.height)
    const w = img.width * echelle
    const h = img.height * echelle
    return [
      {
        h: h + 2,
        draw: (y) => {
          try {
            doc.addImage(img.data, img.format || 'PNG', COL.LABEL, y + 1, w, h)
          } catch (e) {
            // Image illisible : le compte rendu reste valide sans la courbe.
          }
        },
      },
      gap(1.5),
    ]
  }

  const exceptionNodes = (test, dateDejaEcrite = false) => {
    const ex = test.exceptions
    const out = []
    if (!ex) return out
    preparerAnteriorites(test)
    // La ligne principale porte deja la date de l'anteriorite.
    if (dateDejaEcrite) antDateRestante = ''
    const push = (rows, o = {}) => {
      const list = rows.filter(Boolean)
      if (list.length) out.push(group(list, o), gap(o.gapAfter ?? 1.5))
    }

    // QBC
    if (ex.qbc && ex.qbc.positivite) {
      const q = ex.qbc
      push([
        gridRow({
          label: 'Statut parasitaire',
          value: q.positivite,
          bold: true,
        }),
        typeof q.nombreCroix === 'number' && q.nombreCroix > 0
          ? gridRow({
              label: "Niveau d'infestation",
              value: '+ '.repeat(q.nombreCroix).trim(),
            })
          : null,
        clean(q.densiteParasitaire)
          ? gridRow({
              label: 'Densité parasitaire',
              value: q.densiteParasitaire,
            })
          : null,
        Array.isArray(q.especes) && q.especes.filter(Boolean).length
          ? gridRow({
              label: 'Espèce(s)',
              value: q.especes.filter(Boolean).join(', '),
              germes: true,
            })
          : null,
      ])
    }

    // Groupe sanguin
    if (ex.groupeSanguin && (ex.groupeSanguin.abo || ex.groupeSanguin.rhesus)) {
      push([
        ex.groupeSanguin.abo
          ? gridRow({
              label: 'Groupe sanguin ABO',
              value: ex.groupeSanguin.abo,
              valueBold: true,
              valueSize: 11,
            })
          : null,
        ex.groupeSanguin.rhesus
          ? gridRow({
              label: 'Rhésus',
              value: ex.groupeSanguin.rhesus,
              valueBold: true,
              valueSize: 11,
            })
          : null,
      ])
    }

    // HGPO : unites et references OMS figees
    if (ex.hgpo && (ex.hgpo.t0 || ex.hgpo.t60 || ex.hgpo.t120)) {
      const rows = [
        ['Glycémie à jeun', ex.hgpo.t0, '< 0,92'],
        ['Glycémie après 1 heure', ex.hgpo.t60, '< 1,80'],
        ['Glycémie après 2 heures', ex.hgpo.t120, '< 1,53'],
      ]
      push(
        rows
          .filter((r) => clean(r[1]))
          .map((r) =>
            gridRow({
              label: r[0],
              value: r[1],
              unit: 'g/L',
              ref: r[2],
              valueBold: true,
            })
          )
      )
    }

    // Ionogramme : chaines plates (na: "135.6") ou objets { valeur, ... }
    if (ex.ionogramme) {
      const rows = [
        ['na', 'Sodium (Na+)', { reference: '135 - 145', unite: 'mmol/L' }],
        ['k', 'Potassium (K+)', { reference: '3,5 - 5,0', unite: 'mmol/L' }],
        ['cl', 'Chlore (Cl-)', { reference: '95 - 105', unite: 'mmol/L' }],
        ['ca', 'Calcium (Ca++)', { reference: '2,15 - 2,55', unite: 'mmol/L' }],
        ['mg', 'Magnésium (Mg++)', { reference: '0,7 - 1,1', unite: 'mmol/L' }],
      ]
      push(
        rows.map(([key, label, fb]) => {
          const cell = ex.ionogramme[key]
          const val =
            cell !== null && typeof cell === 'object' ? cell.valeur : cell
          // Valeurs plates ("135.6") : l'anteriorite est lue par sa cle.
          const avant =
            test.dernierResultatAnterieur?.exceptions?.ionogramme?.[key]
          return filled(val)
            ? cellRow(label, cell, fb, {
                valueBold: true,
                avant: avant === undefined ? null : avant,
              })
            : null
        })
      )
    }

    // Widal et Felix : genre en italique, statut, titre si positif
    if (ex.widal) {
      const antigenes = [
        ['ao', 'Paratyphi', 'AO'],
        ['ah', 'Paratyphi', 'AH'],
        ['bo', 'Paratyphi', 'BO'],
        ['bh', 'Paratyphi', 'BH'],
        ['co', 'Paratyphi', 'CO'],
        ['ch', 'Paratyphi', 'CH'],
        ['to', 'Typhi', 'TO'],
        ['th', 'Typhi', 'TH'],
      ]
      push(
        antigenes.map(([key, genre, code]) => {
          const cell = ex.widal[key]
          if (!cell?.statut) return null
          const titre =
            cell.statut === 'Positive' && cell.titre ? cell.titre : ''
          return block([
            { t: genre, x: COL.LABEL, w: 22, style: 'italic' },
            { t: `(${code})`, x: COL.LABEL + 22, w: 20 },
            {
              t: cell.statut,
              x: COL.VAL_L,
              w: COL.REF - 2 - COL.VAL_L,
              style: 'bold',
            },
            { t: titre, x: COL.REF, w: COL.END - COL.REF },
          ])
        })
      )
    }

    // Anticorps antinucleaires solubles (ENA / ECT) : un anticorps par ligne,
    // le commentaire d'interpretation juste apres chaque positif.
    if (ex.ect) {
      let aCommenter = false
      ECT_ANTICORPS.forEach(([key, label]) => {
        const c = ex.ect[key]
        if (!clean(c?.statut)) return
        const positif = ectCommente(clean(c.statut))
        aCommenter = aCommenter || positif
        const rows = [
          gridRow({
            label,
            value: c.statut,
            valueBold: /^pos/i.test(clean(c.statut)),
          }),
        ]
        if (positif && clean(c.commentaire))
          rows.push(
            ...paragraph(c.commentaire, {
              x: COL.LABEL + 4,
              w: COL.END - COL.LABEL - 4,
              font: 'Courier',
              size: 8.5,
            }),
            gap(1)
          )
        push(rows, { gapAfter: 0.3 })
      })
      if (aCommenter)
        push(
          paragraph(ECT_MENTION, {
            x: COL.LABEL,
            w: COL.END - COL.LABEL,
            font: 'Courier',
            size: 8.5,
          })
        )
    }

    // HOMA-IR : insuline et glycemie affichees, indice calcule
    if (ex.homa?.indice?.valeur) {
      const h = ex.homa
      push([
        h.insuline?.valeur
          ? cellRow('Insuline totale', h.insuline, {
              unite: 'µUI/mL',
              reference: '2,7 - 24,8 µUI/mL',
            })
          : null,
        h.glycemie?.valeur
          ? cellRow('Glycémie', h.glycemie, {
              unite: 'g/L',
              reference: '0,70 - 1,10 g/L',
            })
          : null,
        cellRow('HOMA-IR', h.indice, {}, { bold: true }),
      ])
    }

    // Electrophorese des proteines : 5 fractions (% et g/L), normes du
    // catalogue, puis la courbe de l'appareil.
    if (electroRenseignee(test)) {
      const el = ex.electrophoreseProteines
      // Meme tableau que l'appareil : %, normes %, concentration, normes.
      const X = { PCT: 78, NPCT: 84, CONC: 127, NCONC: 136 }
      const un = (n) =>
        filled(n) && Number.isFinite(Number(n))
          ? Number(n).toFixed(1).replace('.', ',')
          : clean(n)
      const ligne = (label, pct, nPct, conc, nConc, o = {}) =>
        block(
          [
            { t: label, x: COL.LABEL, w: 40, size: o.size || 9, style: 'bold' },
            {
              t: pct,
              x: X.PCT - 16,
              w: 16,
              size: o.size || 9,
              style: 'bold',
              align: 'right',
            },
            { t: nPct, x: X.NPCT, w: 26, size: o.size || 9, style: o.style },
            {
              t: conc,
              x: X.CONC - 16,
              w: 16,
              size: o.size || 9,
              style: 'bold',
              align: 'right',
            },
            { t: nConc, x: X.NCONC, w: 36, size: o.size || 9, style: o.style },
          ],
          { minSize: o.size || 9 }
        )
      const fractions = ELECTRO_FRACTIONS.map(([key, label, nPct, nConc]) => {
        const c = el[key]
        if (!c || !(filled(c.valeur) || filled(c.pourcentage))) return null
        return ligne(
          label,
          un(c.pourcentage),
          filled(c.pourcentage) ? nPct : '',
          un(c.valeur),
          filled(c.valeur) ? nConc : ''
        )
      })
      const ag = rapportAG(el)
      const rows = [
        ligne('Fractions', '%', 'Normes %', 'Conc. g/L', 'Normes conc.', {
          size: 8,
          style: 'bold',
        }),
        ...fractions,
        gap(1),
        ag
          ? gridRow({ label: 'Rapport A/G', value: ag.replace('.', ',') })
          : null,
        filled(el.proteinesTotales?.valeur)
          ? gridRow({
              label: 'Protéines totales',
              value: el.proteinesTotales.valeur,
              unit: 'g/L',
            })
          : null,
      ]
      push(rows)
      out.push(...courbeNodes(test))
    }

    // Electrophorese de l'hemoglobine : fractions presentes (%), references
    // pour Hb A, Hb A2 et Hb F, courbe de l'appareil, puis le commentaire.
    if (hbRenseignee(test)) {
      const hb = ex.electrophoreseHemoglobine
      const un = (n) =>
        Number.isFinite(Number(n))
          ? Number(n).toFixed(1).replace('.', ',')
          : clean(n)
      push(
        HB_FRACTIONS.map(([key, label, reference]) =>
          filled(hb[key]?.pourcentage)
            ? gridRow({
                label,
                labelStyle: 'bold',
                value: un(hb[key].pourcentage),
                unit: '%',
                ref: reference,
                valueBold: true,
              })
            : null
        )
      )
      out.push(...courbeNodes(test))
      if (clean(hb.commentaire))
        out.push(
          group(
            [
              subTitle('COMMENTAIRES', { size: 10, font: 'Courier' }),
              ...paragraph(hb.commentaire, {
                x: COL.TITLE,
                w: COL.END - COL.TITLE,
                style: 'bold',
                font: 'Courier',
                size: 8.5,
              }),
            ],
            { head: 3 }
          ),
          gap(2)
        )
    }

    // HPV
    if (ex.hpv && (ex.hpv.hpv16 || ex.hpv.hpv18et45 || ex.hpv.autresHpv)) {
      push(
        [
          ['hpv16', 'HPV 16'],
          ['hpv18et45', 'HPV 18 et 45'],
          ['autresHpv', 'Autres HPV'],
        ].map(([key, label]) =>
          ex.hpv[key]
            ? gridRow({ label, value: ex.hpv[key], valueBold: true })
            : null
        )
      )
    }

    // NFS
    if (ex.nfs) {
      const h = ex.nfs.hematiesEtConstantes
      const l = ex.nfs.leucocytesEtFormules
      if (h) {
        const rows = [
          ['gr', 'Hématies (GR)'],
          ['hgb', 'Hémoglobine (HGB)'],
          ['hct', 'Hématocrite (HCT)'],
          ['vgm', 'VGM'],
          ['tcmh', 'TCMH'],
          ['ccmh', 'CCMH'],
          ['idr_cv', 'IDR (CV)'],
        ]
          .filter(([key]) => h[key]?.valeur)
          .map(([key, label]) =>
            gridRow({
              label,
              value: h[key].valeur,
              unit: h[key].unite,
              ref: h[key].reference,
              ...antDe(h[key]),
            })
          )
        if (rows.length)
          push(
            [
              subTitle('HÉMATIES ET CONSTANTES', { x: COL.LABEL, size: 10 }),
              ...rows,
            ],
            { head: 3 }
          )
      }
      if (l) {
        const simple = (key, label) =>
          l[key]?.valeur
            ? gridRow({
                label,
                value: l[key].valeur,
                unit: l[key].unite,
                ref: l[key].reference,
                ...antDe(l[key]),
              })
            : null
        const formule = (key, label) => {
          const c = l[key]
          if (!c || !(c.valeur || c.pourcentage)) return null
          return gridRow({
            label,
            labelEnd: 67,
            pct: c.pourcentage ? `${c.pourcentage}%` : '',
            value: c.valeur,
            unit: c.unite,
            ref: c.referenceValeur,
            ...antDe(c),
          })
        }
        const rows = [
          simple('gb', 'Leucocytes (GB)'),
          formule('neut', 'Neutrophiles'),
          formule('lymph', 'Lymphocytes'),
          formule('mono', 'Monocytes'),
          formule('eo', 'Éosinophiles'),
          formule('baso', 'Basophiles'),
          simple('plt', 'Plaquettes (PLT)'),
          // Blastes / cellules immatures : seulement si saisis
          formule('proerythroblastes', 'Proérythroblastes'),
          formule('erythroblastes', 'Érythroblastes'),
          formule('myeloblastes', 'Myéloblastes'),
          formule('promyelocytes', 'Promyélocytes'),
          formule('myelocytes', 'Myélocytes'),
          formule('metamyelocytes', 'Métamyélocytes'),
          formule('monoblastes', 'Monoblastes'),
          formule('lymphoblastes', 'Lymphoblastes'),
        ].filter(Boolean)
        if (rows.length)
          push(
            [
              subTitle('LEUCOCYTES ET FORMULE', { x: COL.LABEL, size: 10 }),
              ...rows,
            ],
            { head: 3 }
          )
      }
    }

    // PSA libre / total
    if (ex.psaRapport?.rapport?.valeur) {
      const p = ex.psaRapport
      push([
        p.psaLibre?.valeur ? cellRow('PSA libre', p.psaLibre) : null,
        p.psaTotal?.valeur ? cellRow('PSA total', p.psaTotal) : null,
        cellRow(
          'Rapport',
          p.rapport,
          { reference: 'N : > 15 %' },
          { bold: true }
        ),
      ])
    }

    // Reticulocytes
    if (ex.reticulocytes?.valeurAbsolue?.valeur) {
      const r = ex.reticulocytes
      const pct = r.pourcentage?.valeur ? r.pourcentage : r.pourcentageCalcule
      const abs = String(r.valeurAbsolue.valeur).replace(
        /\B(?=(\d{3})+(?!\d))/g,
        ' '
      )
      const ref = '0,5 - 1,5 % (20 000 - 120 000 /mm³)'
      push([
        pct?.valeur
          ? gridRow({
              label: 'Taux',
              value: `${String(pct.valeur).replace('.', ',')}%, soit ${abs}`,
              ref,
              bold: true,
            })
          : gridRow({
              label: 'Valeur absolue',
              value: `${abs} ${clean(r.valeurAbsolue.unite)}`.trim(),
              ref,
              bold: true,
            }),
      ])
    }

    // Clairance de la creatinine
    if (ex.clairanceCreatinine?.clairance?.valeur) {
      const c = ex.clairanceCreatinine
      const creat = c.creatininemie?.valeur ? c.creatininemie : c.creatinineMgL
      push([
        creat?.valeur ? cellRow('Créatininémie', creat) : null,
        c.creatininurie?.valeur
          ? cellRow('Créatininurie', c.creatininurie)
          : null,
        c.volume?.valeur ? cellRow('Volume', c.volume) : null,
        cellRow(
          'Clairance',
          c.clairance,
          {
            reference: interpretationNodes(test).length ? '' : '> 90 mL/min',
          },
          { bold: true }
        ),
      ])
    }

    // DFG
    if (ex.dfg?.dfgValue?.valeur) {
      const d = ex.dfg
      const creat = d.creatininemie?.valeur ? d.creatininemie : d.creatinineMgL
      push([
        creat?.valeur ? cellRow('Créatininémie', creat) : null,
        cellRow('DFG', d.dfgValue, { reference: '>= 90' }, { bold: true }),
      ])
    }

    // Saturation de la transferrine
    if (ex.saturationTransferrine?.coefficient?.valeur) {
      const s = ex.saturationTransferrine
      const fer = s.fer?.valeur ? s.fer : s.ferSerique
      const ctf = s.ctf?.valeur ? s.ctf : s.ctff
      push([
        fer?.valeur ? cellRow('Fer sérique', fer) : null,
        ctf?.valeur ? cellRow('Capacité totale de fixation', ctf) : null,
        cellRow(
          'Coefficient de saturation',
          s.coefficient,
          { reference: '20 - 40 %' },
          { bold: true }
        ),
      ])
    }

    // Compte d'Addis
    if (ex.compteAddis) {
      const a = ex.compteAddis
      push([
        a.leucocytesTotaux?.valeur
          ? cellRow('Leucocytes', a.leucocytesTotaux, {
              reference: '< 1000/minute',
            })
          : null,
        a.hematiesTotales?.valeur
          ? cellRow('Hématies', a.hematiesTotales, {
              reference: '< 500/minute',
            })
          : null,
      ])
    }

    if (ex.calciumCorrige?.calciumCorrige?.valeur) {
      // Les deux valeurs saisies sont affichees avant le resultat calcule.
      push([
        ex.calciumCorrige.calciumMesure?.valeur
          ? cellRow('Calcium mesuré', ex.calciumCorrige.calciumMesure, {
              unite: 'mg/L',
            })
          : null,
        ex.calciumCorrige.albumine?.valeur
          ? cellRow('Albumine', ex.calciumCorrige.albumine, { unite: 'g/L' })
          : null,
        cellRow(
          'Calcium corrigé',
          ex.calciumCorrige.calciumCorrige,
          { reference: '2,20 - 2,60 mmol/L' },
          { bold: true }
        ),
      ])
    }

    if (ex.rapportAlbuminurie?.rapport?.valeur) {
      const r = ex.rapportAlbuminurie
      push([
        r.albumineUrinaire?.valeur
          ? cellRow('Albumine urinaire', r.albumineUrinaire)
          : null,
        r.creatinineUrinaire?.valeur
          ? cellRow('Créatinine urinaire', r.creatinineUrinaire)
          : null,
        cellRow(
          'Rapport',
          r.rapport,
          { reference: 'N : < 30 mg/g' },
          { bold: true }
        ),
      ])
    }

    if (ex.rapportProteines?.rapport?.valeur) {
      const r = ex.rapportProteines
      push([
        r.proteinesUrinaires?.valeur
          ? cellRow('Protéines urinaires', r.proteinesUrinaires)
          : null,
        r.creatinineUrinaire?.valeur
          ? cellRow('Créatinine urinaire', r.creatinineUrinaire)
          : null,
        cellRow(
          'Rapport',
          r.rapport,
          { reference: 'N : < 150 mg/g' },
          { bold: true }
        ),
      ])
    }

    // LDL dose : la valeur remplace la valeur principale (masquee plus haut)
    if (ex.cholesterolLdl?.ldl?.valeur) {
      const c = ex.cholesterolLdl.ldl
      // Le calcul n'enregistre pas de reference : on prend celle du catalogue.
      const refCatalogue = clean(
        test.statutMachine
          ? test.testId?.valeurMachineA
          : test.testId?.valeurMachineB
      )
      const { ref, unit } = splitRef(c.reference || refCatalogue, c.unite)
      push([
        gridRow({
          label: '',
          value: c.valeur,
          unit,
          ref,
          valueBold: true,
          valueSize: 11,
          ...antDe(c),
        }),
        note(
          '* Calculé selon la formule de Friedewald - valable si triglycérides < 3,5 g/L',
          {
            font: 'Times',
          }
        ),
      ])
    }

    if (ex.lipidesTotaux?.lipidesTotaux?.valeur) {
      // Reference du catalogue en priorite (celle du laboratoire).
      const refCatalogue = clean(
        test.statutMachine
          ? test.testId?.valeurMachineA
          : test.testId?.valeurMachineB
      )
      push([
        cellRow(
          'Lipides totaux',
          ex.lipidesTotaux.lipidesTotaux,
          { reference: refCatalogue || '2 - 10 g/L' },
          { bold: true }
        ),
      ])
    }

    if (ex.microalbuminurie24h?.microalbuminurie?.valeur) {
      const m = ex.microalbuminurie24h
      push([
        m.volumeUrinaire24h?.valeur
          ? cellRow('Diurèse', m.volumeUrinaire24h)
          : null,
        cellRow(
          'Microalbuminurie',
          m.microalbuminurie,
          { reference: '< 30 mg/24h' },
          { bold: true }
        ),
      ])
    }

    if (ex.proteinurie24h?.proteinurie?.valeur) {
      const p = ex.proteinurie24h
      push([
        p.volumeUrinaire24h?.valeur
          ? cellRow('Diurèse', p.volumeUrinaire24h)
          : null,
        cellRow(
          'Protéinurie',
          p.proteinurie,
          { reference: '< 150 mg/24h' },
          { bold: true }
        ),
      ])
    }

    if (ex.bilirubineIndirecte?.bilirubineIndirecte?.valeur) {
      push([
        cellRow(
          'Bilirubine indirecte',
          ex.bilirubineIndirecte.bilirubineIndirecte,
          { reference: '< 10 mg/L' },
          { bold: true }
        ),
      ])
    }

    // Gaz du sang : seules les lignes renseignees
    if (ex.gazDuSang) {
      const rows = [
        ['ph', 'pH'],
        ['pco2', 'pCO2'],
        ['po2', 'pO2'],
        ['excesDeBase', 'Excès de base'],
        ['tco2', 'tCO2'],
        ['hco3', 'HCO3'],
        ['sao2', 'Saturation en O2 (SaO2)'],
      ]
        .filter(([key]) => filled(ex.gazDuSang[key]?.valeur))
        .map(([key, label]) =>
          cellRow(label, ex.gazDuSang[key], {}, { valueBold: true })
        )
      if (rows.length)
        push([subTitle('GAZ DU SANG', { x: COL.LABEL, size: 10 }), ...rows], {
          head: 3,
        })
    }

    // Taux de prothrombine + INR, avec seuils de detection de l'analyseur
    if (ex.tauxProthrombine) {
      push(
        [
          ['tp', 'Taux de Prothrombine'],
          ['inr', 'INR'],
        ].map(([key, label]) => {
          const cell = ex.tauxProthrombine[key]
          if (!filled(cell?.valeur)) return null
          let value = String(cell.valeur)
          const n = Number(value.replace(',', '.'))
          if (Number.isFinite(n)) {
            if (key === 'tp' && n < 5) value = '< 5'
            if (key === 'inr' && n > 10) value = '> 10'
          }
          return cellRow(label, cell, {}, { value, bold: true })
        })
      )
    }

    return out
  }

  // ----------------------------- Interpretation ----------------------------
  const interpDe = (test) =>
    test.statutMachine
      ? test.testId.interpretationA
      : test.testId.interpretationB
  const estNorme = (c) =>
    /^[<>=¬¤\s]*\d[\d\s.,]*(?:(?:-|à)\s*\d[\d\s.,]*)?\S{0,12}$/.test(
      sanitize(clean(c)).trim()
    )
  /**
   * Tableau d'interpretation "critere | Norme (unite)" (ex. Sexe | Norme
   * (mg/L)) : le mot "Norme" n'est pas imprime et l'unite est posee a cote du
   * resultat, dans la colonne des unites. Renvoie { unite } ou null.
   */
  const normesDe = (test) => {
    if (!test.statutInterpretation) return null
    const content = interpDe(test)?.content || {}
    const cols = Array.isArray(content.columns) ? content.columns : []
    const rows = Array.isArray(content.rows) ? content.rows : []
    const n = Math.max(
      cols.length,
      ...rows.map((r) => (Array.isArray(r) ? r.length : 0))
    )
    if (n !== 2 || !rows.length) return null
    if (!rows.every((r) => !Array.isArray(r) || !clean(r[1]) || estNorme(r[1])))
      return null
    // En-tete "Norme (unite)" ou seulement "(unite)" (tableaux des hormones).
    if (
      !cols.some((c) => /norme/i.test(clean(c))) &&
      !/^\([^)]+\)$/.test(clean(cols[1]))
    )
      return null
    const m = clean(cols[1]).match(/\(([^)]+)\)/)
    return { unite: m ? m[1].trim() : '' }
  }

  const interpretationNodes = (test) => {
    if (!test.statutInterpretation) return []
    const it = interpDe(test)
    if (!it) return []
    // Detection tolerante : on se fie a la structure reelle du contenu.
    const content = it.content || {}
    const textBody = typeof content === 'string' ? content : content.text || ''
    const cols = Array.isArray(content.columns) ? content.columns : []
    const rows = Array.isArray(content.rows) ? content.rows : []
    // Gaz du sang, HGPO : un tableau "Paramètre | Valeur normale" ou
    // "Temps | Seuil" ne ferait que repeter les valeurs de reference deja
    // imprimees sur chaque ligne.
    const gaz = test.exceptions?.gazDuSang
    const hgpo = test.exceptions?.hgpo
    const repetition =
      ((!!gaz && Object.values(gaz).some((c) => filled(c?.valeur))) ||
        (!!hgpo && [hgpo.t0, hgpo.t60, hgpo.t120].some((v) => clean(v)))) &&
      cols.some((c) => /normale?s?|norme|r[ée]f[ée]rence|seuil/i.test(clean(c)))
    // Un reste de saisie d'une ou deux lettres ("À") sous un tableau non
    // imprime n'est pas une interpretation.
    const hasText =
      typeof textBody === 'string' &&
      textBody.trim().length > (repetition ? 2 : 0)
    const hasTable =
      !repetition &&
      cols.length > 0 &&
      rows.length > 0 &&
      (cols.some((c) => clean(c)) ||
        rows.some((r) => Array.isArray(r) && r.some((c) => clean(c))))
    if (!hasText && !hasTable) return []

    const X = COL.LABEL
    const W = COL.END - X
    // Police "machine a ecrire" des comptes rendus d'origine, identique pour
    // le titre, les tableaux de seuils et le texte libre.
    const POLICE = 'Courier'
    const TAILLE = 8.5
    const children = [
      subTitle('Interprétation :', { x: X, size: 10, padT: 1, font: POLICE }),
    ]
    let repeat

    if (hasTable) {
      // Colonnes de largeur egale sur toute la largeur utile ; chaque cellule
      // est renvoyee a la ligne dans SA colonne (plus de debordement).
      const n = Math.max(
        cols.length,
        ...rows.map((r) => (Array.isArray(r) ? r.length : 0))
      )
      const cw = W / n
      // Tableau "critere | norme" (ex. Sexe | Norme) : la norme est posee dans
      // la colonne "Valeurs de reference" de la grille, alignee avec les
      // references des autres analyses.
      const normes =
        n === 2 &&
        rows.every((r) => !Array.isArray(r) || !clean(r[1]) || estNorme(r[1]))
      // Largeur des colonnes proportionnelle a leur contenu (le Courier est
      // large : a largeur egale, les mots longs etaient coupes).
      setFont({ font: POLICE, size: TAILLE, style: 'bold' })
      const naturel = Array.from({ length: n }, (_, i) =>
        Math.max(
          ...[cols, ...rows].map((r) =>
            Array.isArray(r) ? doc.getTextWidth(sanitize(clean(r[i]))) : 0
          ),
          0
        )
      )
      const MINI = Math.min(22, cw)
      const voulu = naturel.map((v) => Math.max(MINI, v + 4))
      const totalVoulu = voulu.reduce((t, v) => t + v, 0)
      // Trop large : les colonnes courtes (seuils) gardent leur largeur, les
      // plus longues se partagent le reste a parts egales et sont renvoyees
      // a la ligne.
      let larg = voulu
      if (totalVoulu > W) {
        let plafond = W / n
        for (let k = 0; k < n; k++) {
          const courtes = voulu.filter((v) => v <= plafond)
          const reste = W - courtes.reduce((t, v) => t + v, 0)
          const longues = n - courtes.length
          if (!longues) break
          const nouveau = reste / longues
          if (Math.abs(nouveau - plafond) < 0.01) break
          plafond = nouveau
        }
        larg = voulu.map((v) => Math.min(v, plafond))
      }
      const debuts = larg.map((_, i) =>
        larg.slice(0, i).reduce((t, v) => t + v, X)
      )
      const xs = normes ? [X, COL.REF] : debuts
      const ws = normes
        ? [COL.REF - X - 4, COL.END - COL.REF]
        : larg.map((v) => v - 2)
      const tableRow = (cells, style) =>
        block(
          Array.from({ length: n }, (_, i) => ({
            t: clean(cells[i]),
            x: xs[i],
            w: ws[i],
            style,
            font: POLICE,
            size: TAILLE,
          }))
        )
      // En-tete "Norme (unite)" : ni le mot "Norme" ni l'unite (deja a cote
      // du resultat) ; s'il ne reste rien dans la colonne, pas d'en-tete.
      const sansNorme = normes && !!normesDe(test)
      const enTete = sansNorme
        ? cols.map((c) =>
            clean(c)
              .replace(/normes?\s*(adulte)?\s*:?/i, '')
              .replace(/\([^)]*\)/, '')
              .trim()
          )
        : cols
      const header =
        enTete.some((c) => clean(c)) && !(sansNorme && !clean(enTete[1]))
          ? tableRow(enTete, 'bold')
          : null
      if (header) {
        children.push(header)
        repeat = () => [header]
      }
      rows.forEach((r) => {
        if (Array.isArray(r) && r.some((c) => clean(c)))
          children.push(tableRow(r, 'normal'))
      })
      if (hasText) children.push(gap(1.5))
    }

    if (hasText) {
      children.push(
        ...paragraph(textBody, {
          x: X,
          w: W,
          font: POLICE,
          size: TAILLE,
          germes: true,
        })
      )
    }

    return [gap(1), group(children, { head: 3, repeat }), gap(1)]
  }

  // ---------------- Compte rendu redige (charte des rendus du labo) --------
  // Les examens de bacteriologie / parasitologie sont rendus comme le labo les
  // redige : une phrase par constat ("Absence de cristaux"), sous-titres gras
  // soulignes, conclusion en gras, antibiogramme en tableau S / I / R sur une
  // page a part.
  const TXT = {
    x: PAGE.LEFT + 2,
    w: PAGE.RIGHT - PAGE.LEFT - 4,
    size: 12,
    raw: true,
  }

  /** Ligne(s) de texte courant ; noms de germes en italique. */
  const texte = (t, o = {}) => paragraph(t, { ...TXT, germes: true, ...o })

  /** Sous-titre gras souligne ("Examen macroscopique"). */
  const sousTitre = (t, o = {}) => {
    const c = { ...TXT, style: 'bold', ...o, t }
    setFont(c)
    const w = doc.getTextWidth(sanitize(t))
    const padT = o.padT ?? 3.2
    return block([c], {
      padT,
      padB: 1.4,
      after: (y) => {
        const yb = y + padT + ASC(fsz(c)) + 0.9
        doc.setDrawColor(0)
        doc.setLineWidth(0.25)
        doc.line(c.x, yb, c.x + w, yb)
      },
    })
  }

  /** Sous-sous-titre a losange ("Etat Frais", "Gram"). */
  const puce = (t) => {
    const c = { ...TXT, x: TXT.x + 10, w: TXT.w - 10, style: 'bold', t }
    return block([c], {
      padT: 1,
      padB: 0.6,
      before: (y) => {
        const cx = TXT.x + 6
        const cy = y + 1 + ASC(fsz(c)) - 1.5
        const r = 1.25
        doc.setFillColor(0, 0, 0)
        doc.triangle(cx - r, cy, cx, cy - r, cx + r, cy, 'F')
        doc.triangle(cx - r, cy, cx, cy + r, cx + r, cy, 'F')
      },
    })
  }

  /** Ligne a styles melanges : [{ t, style }]. Trop longue : texte simple. */
  const riche = (parts, o = {}) => {
    const c0 = { ...TXT, ...o }
    const ps = parts
      .filter((p) => p && clean(p.t) !== '')
      .map((p) => ({ ...c0, ...p, t: sanitize(p.t) }))
    if (!ps.length) return []
    let total = 0
    ps.forEach((p) => {
      setFont(p)
      total += doc.getTextWidth(p.t)
    })
    if (total > c0.w) return texte(ps.map((p) => p.t).join(''), o)
    return [
      {
        h: LH(fsz(c0)),
        draw: (y) => {
          let x = c0.x
          ps.forEach((p) => {
            setFont(p)
            x = drawWithGermes(p.t, x, y + ASC(fsz(c0)), p)
          })
        },
      },
    ]
  }

  /** Titre d'examen : encadre, centre, gras, sur fond gris. */
  const titreExamen = (nom, suite) =>
    block(
      [
        {
          t: upperNoAccent(nom) + (suite ? ' (suite)' : ''),
          x: PAGE.LEFT + 4,
          w: PAGE.RIGHT - PAGE.LEFT - 8,
          size: 14,
          raw: true,
          style: 'bold',
          align: 'center',
        },
      ],
      {
        padT: 2.4,
        padB: 5.4,
        before: (y, h) => {
          doc.setFillColor(217, 217, 217)
          doc.setDrawColor(0)
          doc.setLineWidth(0.3)
          doc.rect(PAGE.LEFT, y, PAGE.RIGHT - PAGE.LEFT, h - 3.4, 'FD')
        },
      }
    )

  /** Un champ contient-il une valeur saisie ? (sous-documents vides exclus) */
  const renseigne = (v) => {
    if (v === null || v === undefined) return false
    if (Array.isArray(v)) return v.some(renseigne)
    if (typeof v === 'object')
      return Object.entries(v).some(
        ([k, x]) => k !== '_id' && k !== 'unite' && renseigne(x)
      )
    return clean(v) !== ''
  }

  /** Examen rendu en compte rendu redige (ECBU, PV, pus, selles, LCR...). */
  const isNarrative = (test) => {
    const obs = test?.observations || {}
    return (
      renseigne(obs.macroscopique) ||
      renseigne(obs.microscopique) ||
      renseigne(obs.chimie) ||
      renseigne(obs.rechercheChlamydia) ||
      renseigne(obs.rechercheMycoplasmes) ||
      renseigne(test?.gram) ||
      renseigne(test?.culture)
    )
  }

  const majResultat = (v) => {
    const s = clean(v)
    if (/^n[ée]gati/i.test(s)) return 'NEGATIVE'
    if (/^positi/i.test(s)) return 'POSITIVE'
    return upperNoAccent(s)
  }

  /** Tableau d'antibiogramme : ANTIBIOTIQUES | S | I | R, une croix par ligne. */
  const antibiogrammeNode = (germe) => {
    const entries = Object.entries(germe?.antibiogramme || {}).filter(([a]) =>
      clean(a)
    )
    if (!entries.length) return null
    const W = [82, 14, 14, 14]
    const X0 = 105 - (W[0] + W[1] + W[2] + W[3]) / 2
    const XS = [X0, X0 + W[0], X0 + W[0] + W[1], X0 + W[0] + W[1] + W[2]]
    const ligne = (cells) =>
      block(cells, {
        padT: 1.7,
        padB: 1.7,
        after: (y, h) => {
          doc.setDrawColor(0)
          doc.setLineWidth(0.2)
          W.forEach((w, i) => doc.rect(XS[i], y, w, h))
        },
      })
    const col = (i, t, style) => ({
      t,
      x: XS[i],
      w: W[i],
      size: 9.5,
      raw: true,
      align: 'center',
      style,
    })
    const header = ligne([
      col(0, 'ANTIBIOTIQUES'),
      col(1, 'S'),
      col(2, 'I'),
      col(3, 'R'),
    ])
    const titre = (suite) => {
      const a = { ...TXT, size: 13, style: 'bold', t: 'ANTIBIOGRAMME :  ' }
      const b = {
        ...TXT,
        size: 12,
        style: 'bolditalic',
        t: sanitize(clean(germe.nom) + (suite ? ' (suite)' : '')),
      }
      setFont(a)
      const wa = doc.getTextWidth(a.t)
      setFont(b)
      const wb = doc.getTextWidth(b.t)
      const x = Math.max(PAGE.LEFT, 105 - (wa + wb) / 2)
      return {
        h: 10,
        draw: (y) => {
          setFont(a)
          doc.text(a.t, x, y + 6)
          setFont(b)
          doc.text(b.t, x + wa, y + 6)
        },
      }
    }
    const rows = entries.map(([antibiotique, sensibilite]) => {
      const s = clean(sensibilite).toUpperCase()
      const i = s.startsWith('S')
        ? 1
        : s.startsWith('I')
          ? 2
          : s.startsWith('R')
            ? 3
            : 0
      const cells = [
        { t: antibiotique, x: XS[0] + 2, w: W[0] - 4, size: 9.5, raw: true },
      ]
      if (i) cells.push(col(i, 'X', i === 3 ? 'bold' : 'normal'))
      // Valeur autre que S / I / R : ecrite telle quelle, jamais perdue.
      else if (s) cells.push({ ...col(2, clean(sensibilite)), size: 8 })
      return ligne(cells)
    })
    const legende = block(
      [
        {
          t: 'S : sensible     I : intermédiaire     R : résistant',
          x: X0,
          w: W[0] + W[1] + W[2] + W[3],
          size: 9,
          raw: true,
          align: 'center',
        },
      ],
      { padT: 2.5 }
    )
    return group([titre(false), header, ...rows, legende], {
      keepMax: 212,
      head: 4,
      repeat: () => [titre(true), header],
    })
  }

  /**
   * Corps d'un examen redige. Renvoie le noeud de l'examen et, a part, les
   * tableaux d'antibiogramme (places chacun sur une nouvelle page).
   */
  const buildExam = (test) => {
    const obs = test.observations || {}
    const micro = obs.microscopique || {}
    const out = []
    const section = (title, rows) => {
      const list = rows.flat().filter(Boolean)
      if (list.length) out.push(group([sousTitre(title), ...list], { head: 3 }))
    }
    const libre = (label, v) =>
      clean(v) ? texte(`${label} : ${clean(v)}`) : null
    const resultat = (label, v) =>
      clean(v)
        ? riche([{ t: `${label} : ` }, { t: majResultat(v), style: 'bold' }])
        : null

    const origine = [clean(test.typePrelevement), clean(test.lieuPrelevement)]
      .filter(Boolean)
      .join(' : ')
    if (origine) out.push(...texte(origine))

    // Un resultat chiffre ou qualitatif saisi en plus n'est jamais perdu.
    const direct = [
      clean(test.valeur),
      clean(test.qualitatif) ? `(${clean(test.qualitatif)})` : '',
    ]
      .filter(Boolean)
      .join(' ')
    if (direct)
      out.push(...riche([{ t: 'Résultat : ' }, { t: direct, style: 'bold' }]))

    // --- Examen macroscopique (ancien format : une simple chaine)
    const valeurs = []
      .concat(obs.macroscopique || [])
      .map((o) => (typeof o === 'string' ? o : o?.valeur))
      .filter((v) => typeof v === 'string' && v.trim())
      // "Laiteuses, abondantes et fétides" : une seule majuscule, en tete.
      .map((v, i) => (i ? v.charAt(0).toLowerCase() + v.slice(1) : v))
    let macro = ''
    if (valeurs.length === 1) macro = valeurs[0]
    else if (valeurs.length === 2) macro = valeurs.join(' et ')
    else if (valeurs.length > 2)
      macro = `${valeurs.slice(0, -1).join(', ')} et ${valeurs[valeurs.length - 1]}`
    section('Examen macroscopique', macro ? texte(macro) : [])

    // --- Examen microscopique : une phrase par constat, absences comprises
    const unite = clean(micro.unite)
      ? `/${clean(micro.unite).replace(/mm3/i, 'mm³')}`
      : ''
    const nombre = (label, v) => {
      const s = clean(v).replace(/mm3/gi, 'mm³')
      if (!s) return null
      return texte(`${label} : ${s}${s.includes('/') ? '' : unite}`)
    }
    const constat = (v, de, nom, details) => {
      const s = clean(v)
      if (!s) return null
      const d = Array.isArray(details) ? details.filter(Boolean) : []
      const suf = d.length ? ` (${d.join(', ')})` : ''
      if (/^absence$/i.test(s)) return texte(`Absence ${de}${nom}`)
      if (/^pr[ée]sence$/i.test(s)) return texte(`Présence ${de}${nom}${suf}`)
      return texte(`${nom.charAt(0).toUpperCase()}${nom.slice(1)} : ${s}${suf}`)
    }
    const flore = clean(micro.typeDeFlore).replace(
      /des[ée]quilibr[ée]e?/i,
      'déséquilibrée'
    )
    const etatFrais = [
      nombre('Leucocytes', micro.leucocytes),
      nombre('Hématies', micro.hematies),
      libre(
        'Polynucléaires neutrophiles altérés',
        micro.polynucleairesNeutrophilesAlterees
      ),
      libre(
        'Polynucléaires neutrophiles non altérés',
        micro.polynucleairesNeutrophilesNonAlterees
      ),
      libre('Monocytes', micro.monocytes),
      libre('Éosinophiles', micro.eosinophiles),
      libre('Basophiles', micro.basophiles),
      constat(micro.cellulesEpitheliales, 'de ', 'cellules épithéliales'),
      constat(micro.elementsLevuriforme, "d'", 'éléments levuriformes'),
      constat(micro.filamentsMyceliens, 'de ', 'filaments mycéliens'),
      constat(micro.trichomonasVaginalis, 'de ', 'Trichomonas vaginalis'),
      constat(micro.trichomonasIntestinales, 'de ', 'Trichomonas intestinalis'),
      constat(micro.parasites, 'de ', 'parasites', micro.parasitesDetails),
      constat(micro.oeufsDeBilharzies, "d'", 'oeufs de Bilharzies'),
      constat(micro.cristaux, 'de ', 'cristaux', micro.cristauxDetails),
      constat(micro.cylindres, 'de ', 'cylindres'),
      constat(micro.bacillesDeDoderlein, 'de ', 'bacilles de Döderlein'),
      constat(micro.gardnerellaVaginalis, 'de ', 'Gardnerella vaginalis'),
      constat(micro.clueCells, 'de ', 'Clue cells'),
      // Champs d'anciens resultats
      libre('Filaments de mucus', micro.filamentMucus),
      libre('Levures', micro.levures),
      libre('Spermatozoïdes', micro.spermatozoides),
      libre('Bactéries', micro.bacterie),
      libre('Germes', micro.germe),
      libre('pH', micro.ph),
      flore
        ? riche([
            { t: 'Type de flore : ', style: 'bold' },
            { t: /^(I|II|III|IV)$/.test(flore) ? `Type ${flore}` : flore },
          ])
        : null,
      clean(micro.rechercheDeStreptocoqueB)
        ? riche([
            {
              t: `Recherche de streptocoque B : ${majResultat(micro.rechercheDeStreptocoqueB)}`,
              style: 'bold',
            },
          ])
        : null,
    ]
      .flat()
      .filter(Boolean)
    const gram = clean(test.gram)
    const gramLignes = gram
      ? texte(
          /^(bacilles|cocci|coccobacilles|diplocoques|levures)/i.test(gram)
            ? `Présence de ${gram}`
            : gram
        )
      : []
    const microRows = []
    if (etatFrais.length) microRows.push(puce('Etat Frais'), ...etatFrais)
    if (gramLignes.length) microRows.push(puce('Gram'), ...gramLignes)
    section('Examen microscopique', microRows)

    // --- Examen biochimique (liquides de ponction, LCR, bandelette)
    const chimie = obs.chimie || {}
    section(
      'Examen biochimique',
      [
        ['albumine', 'Albumine'],
        ['sucre', 'Sucre'],
        ['corpscetoniques', 'Corps cétoniques'],
        ['pigmentsbiliaire', 'Pigments biliaires'],
        ['urobilinogene', 'Urobilinogène'],
        ['sang', 'Sang'],
        ['leucocytes', 'Leucocytes'],
        ['nitrites', 'Nitrites'],
        ['ph', 'pH'],
        ['proteinesTotales', 'Protéines totales'],
        ['proteinesArochies', 'Protéinorachie'],
        ['glycorachie', 'Glycorachie'],
        ['acideUrique', 'Acide urique'],
        ['LDH', 'LDH'],
      ].map(([key, label]) => libre(label, chimie[key]))
    )

    // --- Culture
    const germes = Array.isArray(test.culture?.germeIdentifie)
      ? test.culture.germeIdentifie.filter((g) => g && clean(g.nom))
      : []
    if (test.culture) {
      const etat = clean(test.culture.culture)
      const lignes = []
      if (clean(test.culture.description))
        lignes.push(clean(test.culture.description))
      if (germes.length) {
        germes.forEach((g) => {
          const nom = clean(g.nom)
          lignes.push(
            `Isolement d'une souche ${/^[aeiouyhéèê]/i.test(nom) ? "d'" : 'de '}${nom}`
          )
        })
      } else if (/^n[ée]gati/i.test(etat)) lignes.push('Culture négative')
      else if (/non contrib/i.test(etat)) lignes.push('Non contributive')
      else if (etat) lignes.push(etat)
      section(
        'Culture :',
        lignes.map((l) => texte(`-   ${l}`, { x: TXT.x + 7, w: TXT.w - 7 }))
      )
    }

    // --- Recherches specifiques
    const ch = obs.rechercheChlamydia || {}
    section('RECHERCHE DE CHLAMYDIAE', [
      libre('Nature du prélèvement', ch.naturePrelevement),
      resultat(
        "Recherche d'antigène de Chlamydiae trachomatis",
        ch.rechercheAntigeneChlamydiaTrochomatis
      ),
    ])
    const my = obs.rechercheMycoplasmes || {}
    section('RECHERCHE DE MYCOPLASMES', [
      libre('Nature du prélèvement', my.naturePrelevement),
      resultat(
        "Recherche d'Ureaplasma urealyticum",
        my.rechercheUreaplasmaUrealyticum
      ),
      resultat(
        'Recherche de Mycoplasma hominis',
        my.rechercheMycoplasmaHominis
      ),
    ])

    // --- Conclusion et commentaire
    if (clean(test.conclusion))
      section('Conclusion', [texte(test.conclusion, { style: 'bold' })])
    if (clean(test.remarque))
      out.push(
        gap(2),
        group(texte(test.remarque, { style: 'italic', size: 11 }))
      )

    const nom = test.testId.nom
    return {
      node: group([titreExamen(nom, false), ...out], {
        keepMax: 0,
        head: 4,
        repeat: () => [titreExamen(nom, true)],
      }),
      antibiogrammes: germes.map(antibiogrammeNode).filter(Boolean),
    }
  }

  /** Conclusion d'une analyse de la grille (hors examens rediges). */
  /** Statut serologique d'une paire IgG + IgM, place apres les deux. */
  const statutSerologiqueNode = (texte) =>
    group(
      [
        subTitle('STATUT SÉROLOGIQUE (IgG + IgM)', {
          size: 10,
          font: 'Courier',
        }),
        ...paragraph(texte, {
          x: COL.TITLE,
          w: COL.END - COL.TITLE,
          style: 'bold',
          font: 'Courier',
          size: 8.5,
        }),
        gap(2),
      ],
      { head: 3 }
    )

  const conclusionNodes = (test) =>
    clean(test.conclusion)
      ? [
          group(
            [
              // Auto-immunite : la rubrique s'appelle "Commentaires".
              subTitle(
                /auto-?\s?immun/i.test(clean(test.testId?.categories)) ||
                  /^electrophorese/.test(categorieSpeciale(test.testId?.nom))
                  ? 'COMMENTAIRES'
                  : 'CONCLUSION',
                { size: 10, font: 'Courier' }
              ),
              ...paragraph(test.conclusion, {
                x: COL.TITLE,
                w: COL.END - COL.TITLE,
                style: 'bold',
                font: 'Courier',
                size: 8.5,
                germes: true,
              }),
            ],
            { head: 3 }
          ),
          gap(2),
        ]
      : []

  // ------------- Gabarits dedies : spermogramme, HPV, AMH ------------------
  // Ces examens ont, dans les rendus du labo, leur propre page et leur propre
  // presentation. Chaque gabarit renvoie une liste de "parties" ; chacune
  // commence sur une nouvelle page, sous le cadre d'identite.

  /** Technique d'un test : automate (selon le choix A/B) et methode. */
  // "Automate (Methode)" ; la methode seule s'ecrit sans parentheses.
  const techniqueDe = (test) => {
    const machine = clean(
      test.statutMachine ? test.testId.machineA : test.testId.machineB
    )
    const methode = clean(test.methode)
    if (!machine) return methode
    return methode ? `${machine} (${methode})` : machine
  }

  /** Ligne centree (technique, mention). */
  const centre = (t, o = {}) =>
    block(
      [
        {
          t,
          x: PAGE.LEFT,
          w: PAGE.RIGHT - PAGE.LEFT,
          size: 11,
          raw: true,
          align: 'center',
          style: 'bolditalic',
          ...o,
        },
      ],
      { padT: 0.6, padB: 0.6 }
    )

  /** Bandeau pleine largeur (titre de gabarit). */
  const bandeau = (t, o = {}) =>
    block(
      [
        {
          t,
          x: PAGE.LEFT + 3,
          w: PAGE.RIGHT - PAGE.LEFT - 6,
          size: o.size || 12,
          raw: true,
          font: 'Helvetica',
          style: 'bold',
          align: 'center',
          color: o.color || '#000000',
        },
      ],
      {
        padT: 1.8,
        padB: 4,
        before: (y, h) => {
          doc.setFillColor(...(o.fill || [200, 200, 200]))
          doc.rect(PAGE.LEFT, y, PAGE.RIGHT - PAGE.LEFT, h - 2.6, 'F')
        },
      }
    )

  /** Lignes communes en fin de gabarit : anteriorite, commentaire. */
  const complements = (test) => {
    const out = []
    const ant =
      clean(test.dernierResultatAnterieur?.valeur) ||
      clean(test.dernierResultatAnterieur?.qualitatif)
    if (ant) {
      const d = formatDate(test.dernierResultatAnterieur?.date)
      out.push(gap(2), ...texte(`Antériorités : ${ant}${d ? ` (${d})` : ''}`))
    }
    if (clean(test.remarque))
      out.push(
        gap(2),
        group(texte(test.remarque, { style: 'italic', size: 11 }))
      )
    return out
  }

  // --- Spermogramme (page 1) et spermocytogramme (page 2)
  const buildSpermogramme = (test) => {
    const sp = test.exceptions?.spermogramme || {}
    const S = { size: 11.5, raw: true }
    const X = { label: TXT.x, val: 104, unit: 136, norm: 156 }
    const hasVal = (cell) =>
      !!cell && filled(cell.valeur ?? cell.count ?? cell.pourcentage)
    const hasText = (s) => typeof s === 'string' && s.trim() !== ''
    // Ecriture des nombres du labo : "04" jours, "09,38" %, "00" formes.
    const deux = (v) => {
      const n = Number(v)
      return clean(v) !== '' && Number.isInteger(n) && n >= 0 && n < 100
        ? String(n).padStart(2, '0')
        : clean(v)
    }
    const pct = (v) => {
      const n = Number(v)
      if (clean(v) === '' || !Number.isFinite(n) || n < 0) return clean(v)
      const [ent, dec] = n.toFixed(2).split('.')
      return `${ent.padStart(2, '0')},${dec}`
    }
    const row = (label, value, unit, norm) =>
      block(
        [
          { ...S, t: label, x: X.label, w: X.val - X.label - 2 },
          { ...S, t: `: ${clean(value)}`, x: X.val, w: X.unit - X.val - 2 },
          { ...S, t: unit, x: X.unit, w: X.norm - X.unit - 2 },
          {
            ...S,
            t: clean(norm) ? `(${clean(norm)})` : '',
            x: X.norm,
            w: PAGE.RIGHT - X.norm,
          },
        ],
        { padT: 0.9, padB: 0.9 }
      )
    const mesure = (label, cell, o = {}) => {
      if (!hasVal(cell)) return null
      const { ref, unit } = splitRef(cell.reference, cell.unite || o.unite)
      return row(label, o.value ?? cell.valeur, unit, ref)
    }
    const constat = (label, s) => (hasText(s) ? row(label, s, '', '') : null)
    const rubrique = (t) =>
      block([{ ...TXT, t: upperNoAccent(t), size: 11.5, style: 'bold' }], {
        padT: 2.2,
        padB: 1,
      })
    const section = (title, rows, sous) => {
      const list = rows.filter(Boolean)
      if (!list.length) return []
      return [
        group([rubrique(title), ...(sous ? [sous] : []), ...list], { head: 3 }),
      ]
    }
    const technique = techniqueDe(test)
    const enTete = () => (technique ? [centre(technique)] : [])

    // ---- Page 1 : spermogramme
    const mode = clean(sp.modePrelevement)
    const intro = [
      hasVal(sp.dureeAbstinence)
        ? texte(`Durée d'abstinence : ${deux(sp.dureeAbstinence.valeur)} jours`)
        : [],
      mode
        ? texte(
            /apport/i.test(mode)
              ? 'Sperme apporté au laboratoire'
              : /labo/i.test(mode)
                ? 'Sperme émis au laboratoire'
                : `Mode de prélèvement : ${mode}`
          )
        : [],
    ].flat()
    const corps = [
      ...section('Caractères généraux', [
        mesure('Volume', sp.volume),
        mesure('pH', sp.ph),
        constat('Viscosité', sp.viscosite),
        constat('Aspect', sp.aspect),
      ]),
      ...section('Numération des spermatozoïdes', [
        mesure('Numération', sp.numeration, {
          value: hasVal(sp.numeration)
            ? formatThousand(sp.numeration.valeur)
            : '',
        }),
        mesure('Soit/éjaculat', sp.ejaculatTotal, {
          value: hasVal(sp.ejaculatTotal)
            ? formatThousand(sp.ejaculatTotal.valeur)
            : '',
        }),
        constat('Agglutinats spontanés', sp.agglutinatsSpontanes),
        constat('Leucocytes', sp.leucocytes),
        constat('Hématies', sp.hematies),
        constat('Cellules rondes', sp.cellulesRondes),
      ]),
      ...section(
        'Étude de la vitalité des spermatozoïdes',
        [
          mesure('Spermatozoïdes vivants', sp.spermatozoidesVivants, {
            value: pct(sp.spermatozoidesVivants?.valeur),
          }),
        ],
        block(
          [
            {
              ...TXT,
              t: "(Test de Williams : effectué 1 heure après l'émission)",
              size: 8.5,
            },
          ],
          { padT: 0, padB: 0.8 }
        )
      ),
      ...section('Étude de la mobilité des spermatozoïdes', [
        mesure(
          'Spermatozoïdes à mobilité progressive',
          sp.mobiliteProgressive,
          {
            value: pct(sp.mobiliteProgressive?.valeur),
          }
        ),
        mesure(
          'Spermatozoïdes à mobilité non progressive',
          sp.mobiliteNonProgressive,
          { value: pct(sp.mobiliteNonProgressive?.valeur) }
        ),
        mesure('Spermatozoïdes immobiles', sp.immobiles, {
          value: pct(sp.immobiles?.valeur),
        }),
      ]),
    ]
    const page1 = []
    if (intro.length || corps.length) {
      page1.push(
        bandeau('F E C O N D I T E'),
        ...enTete(),
        block(
          [
            {
              ...S,
              t: 'Valeurs normales',
              x: X.norm - 10,
              w: PAGE.RIGHT - X.norm + 10,
              align: 'right',
            },
          ],
          { padT: 0.5, padB: 0 }
        ),
        group([sousTitre('SPERMOGRAMME', { padT: 0.5 }), ...intro], {
          head: 3,
        }),
        ...corps
      )
    }

    // ---- Page 2 : spermocytogramme
    const MX = { total: [104, 124], pct: [134, 156], norme: 164 }
    const grise = (cells) =>
      block(cells, {
        padT: 1.4,
        padB: 1.4,
        before: (y, h) => {
          doc.setFillColor(231, 230, 230)
          doc.rect(PAGE.LEFT, y, PAGE.RIGHT - PAGE.LEFT, h, 'F')
        },
      })
    const colonnes = (withNormes) =>
      block(
        [
          {
            ...S,
            t: 'Total',
            x: MX.total[0],
            w: MX.total[1] - MX.total[0],
            style: 'bold',
            align: 'right',
          },
          {
            ...S,
            t: '%',
            x: MX.pct[0],
            w: MX.pct[1] - MX.pct[0],
            style: 'bold',
            align: 'right',
          },
          withNormes
            ? { ...S, t: 'Normes', x: MX.norme, w: 24, style: 'bold' }
            : null,
        ],
        { padT: 1.5, padB: 1 }
      )
    const morpho = (label, cell, norme) =>
      block(
        [
          { ...S, t: label, x: X.label, w: MX.total[0] - X.label - 2 },
          {
            ...S,
            t: deux(cell?.count),
            x: MX.total[0],
            w: MX.total[1] - MX.total[0],
            align: 'right',
          },
          {
            ...S,
            t: pct(cell?.pourcentage),
            x: MX.pct[0],
            w: MX.pct[1] - MX.pct[0],
            align: 'right',
          },
          { ...S, t: norme, x: MX.norme, w: 24 },
        ],
        { padT: 0.9, padB: 0.9 }
      )
    const tableau = (titre, lignes, withNormes) => {
      const list = lignes.filter(([k]) => hasVal(sp[k]))
      if (!list.length) return []
      return [
        group(
          [
            grise([{ ...S, t: titre, x: X.label + 4, w: 100, style: 'bold' }]),
            colonnes(withNormes),
            ...list.map(([k, label]) =>
              morpho(
                label,
                sp[k],
                withNormes && k === 'morphoNormal'
                  ? clean(sp.morphoNormal?.reference) || '>= 4'
                  : ''
              )
            ),
          ],
          { head: 3 }
        ),
        gap(2),
      ]
    }
    const cyto = [
      ...tableau(
        'Morphologie',
        [
          ['morphoNormal', 'Normal'],
          ['morphoAnormal', 'Anormal'],
        ],
        true
      ),
      ...tableau(
        'Classification basique',
        [
          ['morphoNormal', 'Normal'],
          ['defautsTete', 'Défauts de la tête'],
          ['defautsPieceInter', 'Défauts de la pièce intermédiaire'],
          ['defautsFlagelle', 'Défauts du flagelle'],
          ['resteCytoplasmique', 'Reste cytoplasmique'],
        ],
        false
      ),
    ]
    if (hasVal(sp.indexAnomaliesMultiples)) {
      cyto.push(
        grise([
          {
            ...S,
            t: 'Index anomalies multiples',
            x: X.label,
            w: MX.total[0] - X.label - 2,
            style: 'bold',
          },
          {
            ...S,
            t: clean(sp.indexAnomaliesMultiples.valeur),
            x: MX.total[0],
            w: MX.total[1] - MX.total[0],
            align: 'right',
          },
          {
            ...S,
            t: clean(sp.indexAnomaliesMultiples.reference)
              ? `(${clean(sp.indexAnomaliesMultiples.reference)})`
              : '',
            x: MX.norme,
            w: 24,
          },
        ]),
        gap(2)
      )
    }

    // ---- Commentaires et conclusion (a la suite de la derniere page)
    const fin = []
    const commentaires = Array.isArray(sp.commentaires)
      ? sp.commentaires.filter(Boolean)
      : []
    if (commentaires.length) {
      fin.push(
        group(
          [
            sousTitre('Commentaires'),
            ...commentaires.flatMap((c) =>
              texte(`-   ${c}`, { x: TXT.x + 4, w: TXT.w - 4 })
            ),
          ],
          { head: 3 }
        )
      )
    }
    const concl = (label, s) =>
      hasText(s) ? riche([{ t: `${label} : `, style: 'bold' }, { t: s }]) : []
    const conclusions = [
      ...concl('Spermogramme', sp.conclusionSpermogramme),
      ...(hasText(sp.conclusionSpermogramme) &&
      hasText(sp.conclusionSpermocytogramme)
        ? [gap(1.5)]
        : []),
      ...concl('Spermocytogramme', sp.conclusionSpermocytogramme),
    ]
    if (conclusions.length)
      fin.push(group([sousTitre('CONCLUSION'), ...conclusions], { head: 3 }))
    fin.push(...complements(test))

    const parts = []
    const partie = (children, repeat) =>
      group(children, { keepMax: 0, head: 4, repeat })
    if (page1.length)
      parts.push(
        partie(cyto.length ? page1 : [...page1, ...fin], () => [
          sousTitre('SPERMOGRAMME (suite)', { padT: 0.5 }),
        ])
      )
    if (cyto.length)
      parts.push(
        partie(
          [
            ...enTete(),
            sousTitre('SPERMOCYTOGRAMME', { padT: 2 }),
            gap(2),
            ...cyto,
            ...fin,
          ],
          () => [sousTitre('SPERMOCYTOGRAMME (suite)', { padT: 0.5 })]
        )
      )
    if (!parts.length && fin.length)
      parts.push(partie([bandeau('F E C O N D I T E'), ...fin]))
    return parts
  }

  // --- Recherche d'ADN de papillomavirus (HPV)
  const hpvRenseigne = (test) => {
    const h = test?.exceptions?.hpv
    return !!h && (!!h.hpv16 || !!h.hpv18et45 || !!h.autresHpv)
  }
  const buildHpv = (test) => {
    const h = test.exceptions.hpv
    const S = { ...TXT, font: 'Helvetica', size: 11.5 }
    const maj = (v) => {
      const s = clean(v)
      if (/^n[ée]gati/i.test(s)) return 'NEGATIF'
      if (/^positi/i.test(s)) return 'POSITIF'
      return upperNoAccent(s)
    }
    const lignes = [
      ['hpv16', 'HPV 16'],
      ['hpv18et45', 'HPV 18 et 45'],
      ['autresHpv', 'Autres HPV'],
    ].filter(([k]) => clean(h[k]))
    const technique = techniqueDe(test)
    const children = [
      bandeau(
        "RECHERCHE D'ADN DE PAPILLOMAVIRUS HUMAINS GENITAUX POTENTIELLEMENT ONCOGENES",
        { size: 10.5, color: '#FFFFFF', fill: [47, 84, 150] }
      ),
    ]
    if (technique)
      children.push(
        centre(/^\(/.test(technique) ? technique : `(${technique})`, {
          font: 'Helvetica',
          style: 'italic',
          size: 10,
        }),
        gap(2)
      )
    if (clean(test.typePrelevement))
      children.push(
        ...texte(`Type d'échantillon : ${clean(test.typePrelevement)}`, S),
        gap(3)
      )
    if (clean(h.indication))
      children.push(
        ...riche(
          [
            { t: 'Indication', style: 'bold' },
            { t: ` : ${clean(h.indication)}` },
          ],
          S
        ),
        gap(3)
      )
    children.push(
      group(
        [
          block([{ ...S, t: 'Résultats', x: TXT.x + 50, w: 60, size: 13 }], {
            padT: 2,
            padB: 1.5,
          }),
          ...lignes.map(([k, label]) =>
            block(
              [
                { ...S, t: label, x: TXT.x + 2, w: 46 },
                { ...S, t: maj(h[k]), x: TXT.x + 50, w: 80, style: 'bold' },
              ],
              { padT: 1.3, padB: 1.3 }
            )
          ),
        ],
        { head: 4 }
      )
    )
    // Conclusion saisie ; a defaut, la phrase du labo quand tout est negatif.
    const toutNegatif =
      lignes.length === 3 && lignes.every(([k]) => maj(h[k]) === 'NEGATIF')
    const conclusion =
      clean(test.conclusion) ||
      (toutNegatif
        ? "Absence de détection d'un Papillomavirus humain correspondant aux amorces et sondes utilisées."
        : '')
    if (conclusion) {
      const lab = { ...S, t: 'Conclusion : ', style: 'bold' }
      setFont(lab)
      const lw = doc.getTextWidth(lab.t)
      children.push(
        gap(6),
        block(
          [
            { ...lab, w: lw + 2 },
            { ...S, t: conclusion, x: TXT.x + lw, w: TXT.w - lw, germes: true },
          ],
          { padT: 0.5, padB: 0.5 }
        )
      )
    }
    children.push(...interpretationNodes(test), ...complements(test))
    return [
      group(children, {
        keepMax: 0,
        head: 4,
        repeat: () => [
          bandeau('RECHERCHE DE PAPILLOMAVIRUS (suite)', {
            size: 10.5,
            color: '#FFFFFF',
            fill: [47, 84, 150],
          }),
        ],
      }),
    ]
  }

  // --- Hormone anti-mullerienne (AMH)
  const estAmh = (test) =>
    /\bAMH\b|ANTI[- ]?MULLERIEN/.test(upperNoAccent(test?.testId?.nom || '')) &&
    clean(test?.valeur) !== ''
  const buildAmh = (test) => {
    const technique = techniqueDe(test)
    const refBrute = clean(
      test.statutMachine
        ? test.testId.valeurMachineA
        : test.testId.valeurMachineB
    )
    const valeur = sanitize(clean(test.valeur))
    const uniteRef = isNumericLike(valeur) ? unitFromRef(refBrute) : ''
    // A defaut d'unite dans la valeur de reference, celle ecrite dans le
    // tableau d'interpretation du catalogue ("(ng/mL)") ; sinon aucune.
    const it = test.statutMachine
      ? test.testId.interpretationA
      : test.testId.interpretationB
    const texteInterp = [
      ...(Array.isArray(it?.content?.columns) ? it.content.columns : []),
      typeof it?.content === 'string' ? it.content : it?.content?.text || '',
    ].join(' ')
    const uniteInterp = texteInterp.match(
      /(ng|pg|µg|pmol|nmol)[ ]*[/][ ]*(mL|dL|L)/i
    )
    const unite = !isNumericLike(valeur)
      ? ''
      : uniteRef || (uniteInterp ? `${uniteInterp[1]}/${uniteInterp[2]}` : '')
    // Nom du catalogue : il distingue par exemple "AMH" et "AMH HOMME".
    const nom = {
      ...TXT,
      size: 14,
      style: 'bold',
      t: clean(test.testId.nom),
    }
    const tech = { ...TXT, size: 10, t: technique ? ` (${technique}) :` : ' :' }
    const val = { ...TXT, size: 14, style: 'bold' }
    setFont(nom)
    const wn = doc.getTextWidth(sanitize(nom.t))
    setFont(tech)
    const wt = doc.getTextWidth(sanitize(tech.t))
    const XV = 128
    // Une technique tres longue passe sous le nom plutot que sous la valeur.
    const surDeuxLignes = TXT.x + wn + wt > XV - 4
    const ligne = {
      h: LH(14) + (surDeuxLignes ? LH(10) : 0) + 6,
      draw: (y) => {
        const yb = y + 3 + ASC(14)
        setFont(nom)
        doc.text(sanitize(nom.t), TXT.x, yb)
        setFont(tech)
        if (surDeuxLignes) doc.text(sanitize(tech.t).trim(), TXT.x, yb + LH(10))
        else doc.text(sanitize(tech.t), TXT.x + wn, yb)
        setFont(val)
        // Un resultat redige trop long est reduit pour tenir dans la marge.
        const dispo = PAGE.RIGHT - XV
        const large = doc.getTextWidth(valeur)
        if (!unite && large > dispo)
          doc.setFontSize(Math.max(9, (doc.getFontSize() * dispo) / large))
        doc.text(valeur, XV, yb)
        if (unite)
          doc.text(sanitize(unite), XV + doc.getTextWidth(valeur) + 6, yb)
      },
    }
    const titre = (suite) => {
      const c = {
        ...TXT,
        t: `HORMONOLOGIE${suite ? ' (suite)' : ''}`,
        x: PAGE.LEFT,
        w: PAGE.RIGHT - PAGE.LEFT,
        size: 16,
        style: 'bold',
        align: 'center',
      }
      setFont(c)
      const w = doc.getTextWidth(c.t)
      return block([c], {
        padT: 4,
        padB: 6,
        after: (y) => {
          const yb = y + 4 + ASC(16) + 1
          doc.setDrawColor(0)
          doc.setLineWidth(0.3)
          doc.line(105 - w / 2, yb, 105 + w / 2, yb)
        },
      })
    }
    const children = [titre(false), ligne]
    if (clean(test.qualitatif))
      children.push(
        ...texte(`(${clean(test.qualitatif)})`, { x: XV, w: PAGE.RIGHT - XV })
      )
    if (refBrute)
      children.push(gap(2), ...texte(`Valeurs de référence : ${refBrute}`))
    // Tableau de reference (par age) dans un cadre, comme sur le rendu du labo.
    const interp = interpretationNodes(test)
    const tableau = interp.find(isGroup)
    if (tableau) {
      const H = height(tableau)
      tableau.keepMax = 150
      tableau.children.unshift({
        h: 0,
        draw: (y) => {
          doc.setDrawColor(0)
          doc.setLineWidth(0.25)
          doc.rect(PAGE.LEFT, y - 1, PAGE.RIGHT - PAGE.LEFT, H + 4)
        },
      })
    }
    children.push(
      gap(3),
      ...interp,
      gap(3),
      ...conclusionNodes(test),
      ...complements(test)
    )
    return [
      group(children, { keepMax: 0, head: 3, repeat: () => [titre(true)] }),
    ]
  }

  /** Le spermogramme contient-il au moins une valeur saisie ? */
  const spermoRenseigne = (test) => {
    const walk = (v) => {
      if (v === null || v === undefined) return false
      if (Array.isArray(v)) return v.some(walk)
      if (typeof v === 'object')
        return Object.entries(v).some(
          ([k, x]) =>
            k !== '_id' && k !== 'unite' && k !== 'reference' && walk(x)
        )
      return clean(v) !== ''
    }
    return walk(test?.exceptions?.spermogramme)
  }

  /** Gabarit dedie d'un test, ou null s'il reste dans la grille. */
  const gabaritDe = (test) => {
    if (isNarrative(test)) return 'examen'
    if (spermoRenseigne(test)) return 'spermogramme'
    if (hpvRenseigne(test)) return 'hpv'
    if (estAmh(test)) return 'amh'
    return null
  }

  // --------------------------------- Test ----------------------------------
  // Un test a-t-il une exception REELLEMENT remplie ? (Mongoose initialise
  // les sous-schemas vides : Object.keys().length > 0 serait trop permissif.)
  const hasMeaningfulException = (obj) => {
    if (!obj || typeof obj !== 'object') return false
    for (const k of Object.keys(obj)) {
      const v = obj[k]
      if (v == null) continue
      if (typeof v === 'object') {
        if (
          'valeur' in v &&
          v.valeur != null &&
          v.valeur !== '' &&
          v.valeur !== 0
        )
          return true
        if (hasMeaningfulException(v)) return true
      } else if (v !== '' && v !== 0 && k === 'valeur') {
        return true
      }
    }
    return false
  }

  const testTitle = (test, suite) => {
    const brut = /^\s*homa\s*(\(\s*indice\s*\))?\s*$/i.test(
      clean(test.testId.nom)
    )
      ? 'HOMA IR'
      : test.testId.nom
    const nom = upperNoAccent(brut) + (suite ? ' (suite)' : '')
    return block(
      [
        {
          t: nom,
          x: COL.TITLE,
          w: COL.END - COL.TITLE,
          size: 10,
          font: 'Courier',
          style: 'bold',
        },
      ],
      {
        padT: 1,
        padB: 0.8,
        before: (y) => {
          doc.setFillColor(T.accent)
          const yc = y + 1 + ASC(10 + BUMP) - 1.2
          if (T.puce === 'carre') doc.rect(17.2, yc - 1, 2, 2, 'F')
          else doc.circle(18.2, yc, 0.9, 'F')
          doc.setFillColor(0, 0, 0)
        },
      }
    )
  }

  const buildTest = (test) => {
    const children = [testTitle(test, false)]
    let grid = false
    let tete = 3

    {
      const ex = test.exceptions
      const iono = ex?.ionogramme
      const hasIonogramme =
        !!iono &&
        ['na', 'k', 'cl', 'ca', 'mg'].some((k) => {
          const c = iono[k]
          return c !== null && typeof c === 'object' ? !!c.valeur : !!c
        })
      const hasWidal =
        !!ex?.widal &&
        ['ao', 'ah', 'bo', 'bh', 'co', 'ch', 'to', 'th'].some(
          (k) => !!ex.widal[k]?.statut
        )
      const hasHpv =
        !!ex?.hpv &&
        (!!ex.hpv.hpv16 || !!ex.hpv.hpv18et45 || !!ex.hpv.autresHpv)
      const hasExceptions =
        hasIonogramme || hasWidal || hasHpv || hasMeaningfulException(ex)

      if (clean(test.typePrelevement)) {
        const detail = [
          formatDateHeure(test.datePrelevement),
          clean(test.typePrelevement),
        ]
          .filter(Boolean)
          .join(', ')
        children.push(
          block([
            {
              t: `Prélèvement : ${detail}`,
              x: COL.TITLE,
              w: COL.END - COL.TITLE,
            },
          ])
        )
      }

      // Ligne principale : technique | resultat | reference | anteriorite
      const technique = techniqueDe(test)
      const refGlobale = clean(
        test.statutMachine
          ? test.testId.valeurMachineA
          : test.testId.valeurMachineB
      )

      // LDL dose saisi : il remplace le LDL calcule (un seul LDL affiche).
      const ldlDose = ex?.cholesterolLdl?.ldl?.valeur
      const hideMainValue =
        /cholest[eé]rol\s*ldl/i.test(test.testId.nom || '') &&
        ldlDose !== undefined &&
        ldlDose !== '' &&
        ldlDose !== null

      // Resultat qualitatif seul ("Négatif") : il prend la place du resultat,
      // sur la meme ligne que la valeur de reference. Avec une valeur
      // chiffree, il reste entre parentheses sur la ligne suivante.
      const qualitatif = hideMainValue ? '' : clean(test.qualitatif)
      const qualitatifSeul = !clean(test.valeur) && qualitatif !== ''
      const value = hideMainValue
        ? ''
        : qualitatifSeul
          ? qualitatif
          : clean(test.valeur)
      const ant =
        clean(test.dernierResultatAnterieur?.valeur) ||
        clean(test.dernierResultatAnterieur?.qualitatif)
      // L'unite ecrite dans la valeur de reference ("< 2,00 g/L") est affichee
      // a cote du resultat ; la reference garde ses bornes dans sa colonne.
      const refBrute = hasExceptions ? '' : refGlobale
      const uniteRef =
        value && isNumericLike(sanitize(value)) ? unitFromRef(refBrute) : ''
      const { ref, unit: uniteValeur } = uniteRef
        ? splitRef(refBrute, uniteRef)
        : { ref: refBrute, unit: '' }
      if (technique || value || ref || ant) {
        children.push(
          gridRow({
            label: technique,
            labelX: COL.TITLE,
            labelStyle: 'italic',
            labelSize: 8.5,
            value,
            valueSize: 11,
            valueBold: true,
            unit:
              uniteValeur ||
              (value && isNumericLike(sanitize(value))
                ? normesDe(test)?.unite || ''
                : ''),
            ref,
            ant,
            antDate: formatDate(test.dernierResultatAnterieur?.date),
          })
        )
        grid = true
      }
      if (qualitatif && !qualitatifSeul) {
        children.push(
          gridRow({
            label: '',
            value: `(${clean(test.qualitatif)})`,
            valueBold: true,
            valueSize: 10,
          })
        )
      }
      if (clean(ex?.chargeVirale?.log)) {
        children.push(
          gridRow({
            label: '',
            value: `${clean(ex.chargeVirale.log)} log UI/mL`,
            valueBold: true,
            valueSize: 10,
          })
        )
      }

      const exNodes = exceptionNodes(test, !!ant)
      if (exNodes.length) {
        // Titre, prelevement et technique ne restent jamais seuls en bas de
        // page : ils emmenent le debut du premier tableau de resultats.
        tete = Math.max(
          tete,
          children.filter((c) => c.gap === undefined).length + 1
        )
        children.push(gap(0.5), ...exNodes)
        grid = true
      }

      if (test.controle) {
        // Sans lignes specialisees, la mention suit le resultat : elle ne
        // doit pas partir seule sur la page suivante.
        if (!exNodes.length) tete = Math.min(children.length + 1, 6)
        children.push(
          block([
            {
              t: 'Résultat contrôlé',
              x: COL.VAL_L,
              w: COL.END - COL.VAL_L,
              size: 8,
              style: 'italic',
            },
          ])
        )
      }

      if (clean(test.remarque)) {
        children.push(
          gap(0.5),
          group(
            paragraph(`Commentaires: ${test.remarque}`, {
              x: COL.TITLE,
              w: COL.END - COL.TITLE,
              font: 'Times',
              style: 'italic',
              size: 9.5,
              germes: true,
            })
          )
        )
      }

      // Les electrophoreses portent leurs propres valeurs de reference : le
      // tableau du catalogue ferait double emploi.
      if (!electroRenseignee(test) && !hbRenseignee(test))
        children.push(...interpretationNodes(test))
    }

    children.push(...conclusionNodes(test))

    // Les espaces en fin de test ne servent a rien (l'espace entre deux
    // tests est gere par l'appelant).
    while (children.length && children[children.length - 1].gap !== undefined)
      children.pop()

    return {
      node: group(children, {
        head: tete,
        repeat: () => [testTitle(test, true)],
      }),
      grid,
    }
  }

  // ----------------------------- Categories --------------------------------
  const categoryBanner = (name) =>
    T.categorie === 'couleur'
      ? block(
          [
            {
              t: upperNoAccent(name),
              x: PAGE.LEFT + 5,
              w: PAGE.RIGHT - PAGE.LEFT - 5,
              size: 12,
              font: 'Courier',
              style: 'bold',
              color: T.accent,
            },
          ],
          {
            padT: 1,
            padB: 3.5,
            before: (y) => {
              doc.setFillColor(T.accent)
              doc.rect(PAGE.LEFT, y + 1.6, 2.6, 2.6, 'F')
              doc.setFillColor(0, 0, 0)
            },
            after: (y, h) => {
              doc.setDrawColor(T.accent)
              doc.setLineWidth(0.4)
              doc.line(PAGE.LEFT, y + h - 2.5, PAGE.RIGHT, y + h - 2.5)
              doc.setDrawColor(0)
            },
          }
        )
      : categoryBannerFilet(name)
  const categoryBannerFilet = (name) =>
    block(
      [
        {
          t: upperNoAccent(name),
          x: PAGE.LEFT,
          w: PAGE.RIGHT - PAGE.LEFT,
          size: 12,
          font: 'Courier',
          style: 'bold',
          align: 'center',
        },
      ],
      {
        padT: 1,
        padB: 3.5,
        after: (y, h) => {
          doc.setDrawColor(0)
          doc.setLineWidth(0.3)
          doc.line(PAGE.LEFT, y + h - 2.5, PAGE.RIGHT, y + h - 2.5)
        },
      }
    )

  const columnHeader = () => {
    const c = (t, x, w, align) => ({
      t,
      x,
      w,
      size: 7,
      color: '#555555',
      align,
      font: FINE,
    })
    return block(
      [
        c('Valeurs de référence', COL.REF, 35),
        c('Antériorités', COL.ANT, COL.END - COL.ANT),
      ],
      { padT: 0, padB: 1.2 }
    )
  }

  // --------------------------- Validation / signature ----------------------
  const validationNode = () => {
    const v = getValidation(invoice)
    if (!v) return null
    const W = 80
    const signataire = v.validator || {}
    const nomSignataire =
      `${signataire.prenom || ''} ${signataire.nom || ''}`.trim()
    setFont({ font: 'Times', style: 'bold', size: 11 })
    let largeur = doc.getTextWidth(sanitize(nomSignataire))
    setFont({ font: 'Times', style: 'italic', size: 9.5 })
    String(signataire.profil || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l) => {
        largeur = Math.max(largeur, doc.getTextWidth(sanitize(l)))
      })
    if (v.isTechnical) {
      setFont({ size: 12, style: 'bold' })
      largeur = Math.max(largeur, doc.getTextWidth('Validation technique'))
    }
    const CADRE_W = Math.min(W, Math.max(40, largeur + 2))
    const X_CENTER = PAGE.RIGHT - CADRE_W / 2
    const X = X_CENTER - W / 2

    if (v.isTechnical) {
      // Validation technique seule : mention soulignee, sans nom ni signature.
      return block(
        [
          {
            t: 'Validation technique',
            x: X,
            w: W,
            size: 12,
            style: 'bold',
            align: 'center',
          },
        ],
        {
          padT: 2,
          padB: 2,
          after: (y, h) => {
            setFont({ size: 12, style: 'bold' })
            const w = doc.getTextWidth('Validation technique')
            doc.setLineWidth(0.3)
            doc.line(
              X_CENTER - w / 2,
              y + h - 1.5,
              X_CENTER + w / 2,
              y + h - 1.5
            )
          },
        }
      )
    }

    const validator = v.validator
    const fullName = `${validator.prenom || ''} ${validator.nom || ''}`.trim()
    const profil = String(validator.profil || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    // Cachet a l'encre bleue : nom en gras, titres en italique, sans cadre.
    const ENCRE = '#1B3F9C'
    const nameBlock = block(
      [
        {
          t: fullName,
          x: X,
          w: W,
          font: 'Times',
          style: 'bold',
          size: 11,
          color: ENCRE,
          align: 'center',
        },
      ],
      { padT: 2.6, padB: 0.3 }
    )
    const profilBlock = profil.length
      ? block(
          [
            {
              t: profil.join('\n'),
              x: X,
              w: W,
              font: 'Times',
              style: 'italic',
              size: 9.5,
              color: ENCRE,
              align: 'center',
            },
          ],
          { padT: 0, padB: 0 }
        )
      : { h: 0, draw: () => {} }
    const CADRE_BAS = 2.4 // air sous la derniere ligne

    // Signature / cachet : largeur 40 mm, hauteur bornee, remontee de quelques
    // mm pour absorber le blanc en haut de l'image.
    const sig = assets.signature
    const SIG_W_MAX = 40
    const SIG_H_MAX = 28
    // (juste sous les titres du cachet, sans air supplementaire)
    const SIG_OVERLAP = 0
    let sigW = 0
    let sigH = 0
    if (sig && sig.width && sig.height) {
      const scale = Math.min(SIG_W_MAX / sig.width, SIG_H_MAX / sig.height)
      sigW = sig.width * scale
      sigH = sig.height * scale
    }
    const textH = nameBlock.h + profilBlock.h + CADRE_BAS
    const h = textH + Math.max(0, sigH - SIG_OVERLAP) + 1
    return {
      h,
      sigH,
      draw: (y) => {
        // Image d'abord, texte ensuite : meme si le cachet a un fond opaque,
        // le nom et le titre du biologiste restent lisibles par-dessus.
        if (sigH) {
          try {
            doc.addImage(
              sig.data,
              sig.format || 'PNG',
              X_CENTER - sigW / 2,
              y + textH - SIG_OVERLAP,
              sigW,
              sigH
            )
          } catch (e) {
            // Image illisible : le compte rendu reste valide sans le cachet.
          }
        }
        nameBlock.draw(y)
        profilBlock.draw(y + nameBlock.h)
      },
    }
  }

  // ------------------------------ Page : decor -----------------------------
  const centered = (t, y, size, font = 'Times', style = 'normal') => {
    doc.setFont(police(font), style)
    doc.setFontSize(size)
    doc.text(sanitize(t), 105, y, { align: 'center' })
  }

  const drawFooter = () => {
    doc.setFillColor(0, 0, 0)
    doc.rect(PAGE.LEFT, PAGE.FOOTER_Y, PAGE.RIGHT - PAGE.LEFT, 0.25, 'F')
    doc.setTextColor('#000000')
    centered(
      'Rufisque Ouest, rond-point SOCABEG vers cité SIPRES - Sortie 9 autoroute à péage Dakar Sénégal Aut. minist. n° 013545-28/03/19',
      PAGE.FOOTER_Y + 5,
      7,
      FINE
    )
    centered(
      'Site web : www.bioram.org   Tel. 78 601 09 09   email : contact@bioram.org',
      PAGE.FOOTER_Y + 9,
      7,
      FINE
    )
    centered(
      'RC/SN-DKR-2019 B 13431 - NINEA 0073347059 2E2',
      PAGE.FOOTER_Y + 13,
      7,
      FINE
    )
  }

  const patient = invoice?.userId || {}
  const nomComplet = `${clean(patient.prenom)} ${clean(patient.nom)}`
    .trim()
    .toUpperCase()
  const dateDossier = invoice?.createdAt

  const tousResultats = (
    Array.isArray(invoice?.resultat) ? invoice.resultat : []
  ).filter(Boolean)
  const plusRecent = (champ) =>
    tousResultats
      .map((r) => new Date(r[champ]).getTime())
      .filter((t) => !isNaN(t))
      .reduce((m, t) => Math.max(m, t), 0)
  // "Édité le" : date de saisie des resultats (la derniere saisie).
  const dateEdition = plusRecent('createdAt') || null
  // "Transmis par" : la clinique partenaire qui a adresse le dossier, sinon
  // le laboratoire lui-meme.
  const transmisPar = clean(invoice?.cliniquePartenaireId?.nom) || 'Bioram'
  // "Résultats révisés" : un resultat deja saisi, puis modifie apres la
  // validation du dossier. Une premiere saisie faite apres la validation
  // (dossier valide trop tot) n'est pas une revision.
  const dateValidation = (
    Array.isArray(invoice?.historiques) ? invoice.historiques : []
  )
    .filter((h) => h && h.status === 'Validé')
    .map((h) => new Date(h.date || h.createdAt).getTime())
    .filter((t) => !isNaN(t))
    .reduce((m, t) => (m === 0 ? t : Math.min(m, t)), 0)
  const derniereModif = tousResultats
    .map((r) => [
      new Date(r.createdAt).getTime(),
      new Date(r.updatedAt).getTime(),
    ])
    .filter(([c, u]) => !isNaN(c) && !isNaN(u) && u > c + 60 * 1000)
    .reduce((m, [, u]) => Math.max(m, u), 0)
  const dateRevision =
    dateValidation && derniereModif > dateValidation + 60 * 1000
      ? formatDateHeure(derniereModif)
      : ''

  /**
   * En-tete du laboratoire, identique sur toutes les pages (comme l'en-tete
   * des rendus Word du labo). Retourne le Y de debut du contenu.
   */
  const drawHeader = () => {
    const logo = assets.logo
    if (logo && logo.width && logo.height) {
      const w = 26
      const h = Math.min(26, w * (logo.height / logo.width))
      try {
        doc.addImage(logo.data, logo.format || 'PNG', PAGE.LEFT, 6, w, h)
      } catch (e) {
        // Logo illisible : on continue sans.
      }
    }
    doc.setTextColor('#000000')
    const CX = 120
    const cx = (t, y, size, style = 'normal') => {
      const s = sanitize(t)
      doc.setFont('Helvetica', style)
      let fs = size
      doc.setFontSize(fs)
      // Une ligne trop longue est reduite plutot que de toucher le logo.
      while (doc.getTextWidth(s) > 138 && fs > 6) {
        fs -= 0.25
        doc.setFontSize(fs)
      }
      doc.text(s, CX, y, { align: 'center' })
    }
    cx("LABORATOIRE D'ANALYSES MEDICALES", 13, 17, 'bold')
    cx(
      'Hématologie - Immuno-Hématologie - Biochimie - Immunologie - Bactériologie - Virologie - Parasitologie',
      18.5,
      8
    )
    cx('Mycologie - Allergologie - Spermogramme', 22, 8)
    cx('24H/24 7J/7 - Prélèvement à domicile sur rendez-vous', 25.5, 8)
    cx('Tel. 78 601 09 09 / 33 836 99 98   Email : contact@bioram.org', 29, 8)
    doc.setFillColor(0, 0, 0)
    doc.rect(PAGE.LEFT, 34, PAGE.RIGHT - PAGE.LEFT, 0.3, 'F')
    return 38
  }

  /** Rappel d'identite des pages de suite (identite sur chaque page). */
  const drawIdentityStrip = (y0) => {
    const c = { size: 10, raw: true }
    const parts = [
      ['N° de Dossier : ', clean(invoice?.identifiant)],
      clean(patient.nip) ? ['NIP : ', clean(patient.nip)] : null,
      ['Prénom-nom : ', nomComplet],
    ].filter(Boolean)
    let x = PAGE.LEFT
    const y = y0 + ASC(10)
    parts.forEach(([label, value]) => {
      setFont(c)
      doc.text(sanitize(label), x, y)
      x += doc.getTextWidth(sanitize(label))
      setFont({ ...c, style: 'bold' })
      // Un nom tres long est coupe a la largeur restante (il figure en
      // entier dans le cadre d'identite).
      const max = PAGE.RIGHT - x
      let v = sanitize(value)
      if (doc.getTextWidth(v) > max) {
        while (v.length > 1 && doc.getTextWidth(v + '...') > max)
          v = v.slice(0, -1)
        v += '...'
      }
      doc.text(v, x, y)
      x += doc.getTextWidth(v) + 7
    })
    return y0 + LH(10) + 3.5
  }

  /**
   * Cadre d'identite du patient (charte des rendus du labo) : dates et
   * prescripteur a gauche, dossier / nom / sexe / age / telephone a droite.
   * Seuls le numero de dossier et le nom sont en gras.
   */
  // Courier gras 11, sans cadre, deux colonnes : la disposition d'origine des
  // comptes rendus, completee des dates (avec l'heure) et de "Transmis par".
  const identite = (datePrelevement) => {
    const XL = PAGE.LEFT + 5
    const XR = PAGE.LEFT + (PAGE.RIGHT - PAGE.LEFT) * 0.56
    const WL = XR - XL - 3
    const WR = PAGE.RIGHT - XR
    const c = {
      size: T.tailleIdentite || 11,
      raw: true,
      font: 'Courier',
      style: 'bold',
    }
    const ligne = (label, value, x, w) => {
      setFont(c)
      const lw = doc.getTextWidth(sanitize(label))
      return block(
        [
          { ...c, t: label, x, w: lw + 2 },
          { ...c, t: value, x: x + lw, w: w - lw },
        ],
        { padT: 1.6, padB: 1.6 }
      )
    }
    // Date en taille normale, heure en plus petit (allege le bloc).
    const ligneDate = (label, d) => {
      const jour = formatDate(d)
      if (!jour) return null
      const heure = formatDateHeure(d).slice(jour.length)
      setFont(c)
      const lw = doc.getTextWidth(sanitize(label))
      const jw = doc.getTextWidth(jour)
      const petit = { ...c, size: T.tailleHeure || 8 }
      return block(
        [
          { ...c, t: label, x: XL, w: lw + 2 },
          { ...c, t: jour, x: XL + lw, w: jw + 2 },
          { ...petit, t: heure, x: XL + lw + jw, w: WL - lw - jw },
        ],
        { padT: 1.6, padB: 1.6 }
      )
    }
    const left = [
      ligne('NIP: ', clean(patient.nip), XL, WL),
      ligneDate('Enregistré le: ', dateDossier),
      ligneDate('Édité le: ', dateEdition),
      ligneDate('Prélèvement du: ', datePrelevement),
      ligne('Transmis par: ', transmisPar, XL, WL),
    ].filter(Boolean)
    const ageSexe = formatAgeSexe(
      patient.dateNaissance,
      patient.age,
      patient.sexe
    )
    const right = [
      ligne('Nº Dossier: ', clean(invoice?.identifiant), XR, WR),
      ligne('Prénom et nom: ', nomComplet, XR, WR),
      ageSexe ? ligne('Âge: ', ageSexe, XR, WR) : null,
      formatTel(patient.telephone)
        ? ligne('Tel: ', formatTel(patient.telephone), XR, WR)
        : null,
      // Le prescripteur passe a droite : cinq lignes de chaque cote.
      clean(invoice?.prescripteur)
        ? ligne('Prescripteur: ', clean(invoice.prescripteur), XR, WR)
        : null,
    ].filter(Boolean)
    const sum = (rows) => rows.reduce((t, r) => t + r.h, 0)
    const inner = Math.max(sum(left), sum(right))
    const HAUT = 2.5 // air sous le filet de l'en-tete
    return {
      h: HAUT + inner + 9,
      draw: (y0) => {
        const y = y0 + HAUT
        if (T.identite === 'cadre') {
          doc.setFillColor('#F2F5F9')
          doc.setDrawColor(T.accent)
          doc.setLineWidth(0.3)
          doc.roundedRect(
            PAGE.LEFT,
            y0 + 0.6,
            PAGE.RIGHT - PAGE.LEFT,
            inner + HAUT + 1.4,
            1.5,
            1.5,
            'FD'
          )
          doc.setDrawColor(0)
          doc.setFillColor(0, 0, 0)
        }
        let yl = y
        left.forEach((r) => {
          r.draw(yl)
          yl += r.h
        })
        let yr = y
        right.forEach((r) => {
          r.draw(yr)
          yr += r.h
        })
      },
    }
  }

  // ------------------------------ Moteur a flux ----------------------------
  const isGap = (n) => n.gap !== undefined
  const isBreak = (n) => n.pageBreak === true
  const isGroup = (n) => Array.isArray(n.children)
  const height = (n) => {
    if (isGap(n)) return n.gap
    if (isBreak(n)) return Infinity
    if (isGroup(n)) return n.children.reduce((s, c) => s + height(c), 0)
    return n.h
  }
  const leafCount = (n) =>
    isGap(n) || isBreak(n)
      ? 0
      : isGroup(n)
        ? n.children.reduce((s, c) => s + leafCount(c), 0)
        : 1
  // Le bloc qui porte le cachet : ses seuils sont releves de la hauteur de
  // l'image, pour qu'il se pagine comme s'il n'y avait que le nom.
  const bonusDe = (n) =>
    fin.noeud && isGroup(n) && n.children.includes(fin.noeud) ? fin.bonus : 0
  /**
   * Sous-bloc qui reste entier avec le titre qui le precede : il est court,
   * ou il a trop peu de lignes pour etre coupe proprement.
   */
  const wholeWithTitle = (n) => {
    const H = height(n)
    const b = bonusDe(n)
    const max = (n.keepMax ?? KEEP_MAX) + b
    // Un petit bloc qui porte le cachet reste entier avec lui.
    if (fin.noeud && isGroup(n) && n.children.includes(fin.noeud))
      return H <= max
    return (
      H <= Math.min(max, LEAD_BLOCK_MAX + b) ||
      (H <= max && leafCount(n) <= (n.head ?? 3) + 1)
    )
  }
  /** Hauteur des k premieres feuilles d'un noeud (titre + premieres lignes). */
  const leadHeight = (n, k) => {
    let h = 0
    let count = 0
    const walk = (node) => {
      if (count >= k || isBreak(node)) return false
      if (isGap(node)) {
        h += node.gap
        return true
      }
      if (isGroup(node)) {
        // Un sous-bloc insecable compte en entier : sinon le titre resterait
        // seul en bas de page pendant que le sous-bloc passe a la suivante.
        // Au-dela de LEAD_BLOCK_MAX, le sous-bloc sera coupe apres ses
        // propres premieres lignes (voir place) : on ne reserve que celles-ci.
        if (node !== n) {
          h += wholeWithTitle(node)
            ? height(node)
            : leadHeight(node, node.head ?? 3)
          count = k
          return false
        }
        for (const c of node.children) if (!walk(c)) return false
        return true
      }
      h += node.h
      count += 1
      return count < k
    }
    walk(n)
    return h
  }

  const st = { y: 0, fresh: false, stack: [], pages: 0, leaves: 0 }
  // Bloc de validation et hauteur de l'image du cachet. Une fin de bloc qui
  // contient le cachet peut depasser les seuils de cette hauteur : le cachet
  // n'est jamais reporte seul sur une page, il emmene ce qui le precede.
  const fin = { noeud: null, bonus: 0 }
  const rem = () => PAGE.BOTTOM - st.y

  const breakPage = (plain = false) => {
    doc.addPage()
    st.pages += 1
    drawFooter()
    st.y = drawHeader()
    // Page de suite : rappel d'identite. Debut d'examen (plain) : le cadre
    // d'identite complet suit, le rappel serait un doublon.
    if (!plain) st.y = drawIdentityStrip(st.y)
    st.fresh = true
    // En-tetes de continuation des groupes en cours (exterieur -> interieur).
    st.stack.forEach((fn) => {
      fn().forEach((leaf) => {
        leaf.draw(st.y)
        st.y += leaf.h
      })
    })
  }
  const drawLeaf = (n) => {
    n.draw(st.y)
    st.y += n.h
    st.fresh = false
    st.leaves += 1
  }
  const drawAll = (n) => {
    if (isGap(n)) {
      if (!st.fresh) st.y += n.gap
    } else if (isGroup(n)) n.children.forEach(drawAll)
    else drawLeaf(n)
  }
  /**
   * Place un noeud dans le flux. `after` = hauteur de ce qui suit le noeud
   * dans son parent et qui doit rester avec sa fin (fin de test, validation).
   */
  const place = (n, after = 0, force = false, afterSig = false) => {
    if (!n) return
    if (isGap(n)) {
      if (!st.fresh) st.y = Math.min(st.y + n.gap, PAGE.BOTTOM)
      return
    }
    if (isBreak(n)) {
      if (!st.fresh) {
        // Saut voulu (nouvel examen, antibiogramme) : le blanc qu'il laisse en
        // bas de page est normal ; les scripts de controle s'en servent.
        doc.__sautsVoulus = (doc.__sautsVoulus || []).concat(
          doc.internal.getNumberOfPages()
        )
        breakPage(n.plain === true)
      }
      return
    }
    if (!isGroup(n)) {
      if (n.h + after > rem() && !st.fresh) breakPage()
      drawLeaf(n)
      return
    }
    const H = height(n)
    if (H + after <= rem()) return drawAll(n)
    const bonusFin = afterSig ? fin.bonus : bonusDe(n)
    // Petit groupe : passe entier a la page suivante plutot que d'etre coupe.
    // (S'il tient ici mais pas avec la fin qu'il doit emmener, et que le tout
    // laisserait un trop grand blanc, il est coupe comme un grand groupe.)
    if (
      !force &&
      H <= (n.keepMax ?? KEEP_MAX) + bonusDe(n) &&
      !st.fresh &&
      (H > rem() || H + after <= KEEP_TAIL_MAX + bonusFin)
    ) {
      breakPage()
      return drawAll(n)
    }
    // Grand groupe : coupe entre deux lignes. Le titre reste avec ses
    // premieres lignes ; une fin de bloc trop courte (moins de TAIL_MIN) ne
    // part jamais seule sur la page suivante : elle emmene ce qui la precede.
    // (un bloc tout entier contenu dans ses premieres lignes emmene aussi la
    // fin courte qui le suit)
    const lead = leadHeight(n, n.head ?? 3)
    const leadNeed =
      !force &&
      H - lead + after <= TAIL_MIN + bonusFin &&
      H + after <= KEEP_TAIL_MAX + bonusFin
        ? H + after
        : lead
    if (leadNeed > rem() && !st.fresh) breakPage()
    if (n.repeat) st.stack.push(n.repeat)
    const ch = n.children
    // Lignes de ce groupe deja posees sur la page courante.
    let page = st.pages
    let drawn = 0
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i]
      if (isGap(c) || isBreak(c)) {
        place(c)
        continue
      }
      if (st.pages !== page) {
        page = st.pages
        drawn = n.head ?? 3
      }
      const rest = ch.slice(i + 1)
      const hasBreak = rest.some(isBreak)
      const R = hasBreak
        ? Infinity
        : rest.reduce((s, x) => s + height(x), 0) + after
      // Tant que les premieres lignes du bloc ne sont pas posees, rien n'est
      // reporte a la page suivante : le titre ne doit pas rester seul.
      const started = drawn >= (n.head ?? 3) || st.fresh
      const avecSig =
        !hasBreak && (afterSig || (!!fin.noeud && rest.includes(fin.noeud)))
      const bonus = avecSig ? fin.bonus : 0
      // Dernier contenu avant le cachet : il l'accompagne toujours, pour que
      // le cachet ne soit jamais seul sur une page.
      const dernier = avecSig && rest.every((x) => isGap(x) || x === fin.noeud)
      const carry = dernier || (R <= TAIL_MIN + bonus && started) ? R : 0
      if (isGroup(c)) {
        // Juste apres le titre, un sous-bloc qui ne tient pas est coupe apres
        // ses premieres lignes au lieu de laisser le titre seul en bas de page.
        const before = st.leaves
        place(
          c,
          carry,
          drawn < (n.head ?? 3) && !st.fresh && !wholeWithTitle(c),
          avecSig && carry > 0
        )
        drawn += st.leaves - before
        continue
      }
      // (la ligne n'emmene la fin que si le blanc laisse reste raisonnable)
      // ni si cela laissait le titre du bloc seul en bas de page.
      const need =
        dernier || (c.h + carry <= KEEP_MAX + bonus && drawn >= (n.head ?? 3))
          ? c.h + carry
          : c.h
      if (need > rem() && !st.fresh) breakPage()
      drawLeaf(c)
      drawn += 1
    }
    if (n.repeat) st.stack.pop()
  }

  // ------------------------------- Assemblage ------------------------------
  doc.setTextColor('#000000')
  drawFooter()
  st.y = drawHeader()
  st.fresh = true

  // Un resultat dont le test n'existe plus au catalogue reste affiche (un
  // resultat saisi ne doit jamais disparaitre du compte rendu).
  const resultats = (Array.isArray(invoice?.resultat) ? invoice.resultat : [])
    .filter(Boolean)
    .map((t) =>
      t.testId && typeof t.testId === 'object'
        ? t
        : { ...t, testId: { nom: 'Analyse (libellé indisponible)' } }
    )
  const premiereDate = (tests) =>
    tests.map((t) => t.datePrelevement).find((d) => formatDate(d)) || null

  // Une "section" commence par le cadre d'identite. La premiere regroupe les
  // analyses de la grille ; chaque examen redige (bacteriologie...) forme
  // ensuite sa propre section sur une nouvelle page, et chaque antibiogramme
  // une page a part, comme dans les rendus du laboratoire.
  const sections = []

  const grille = resultats.filter((t) => !gabaritDe(t))
  const categories = sortResultsByCategory(grille)
    .map((g) => ({
      name: g.category,
      // IgG et IgM d'une meme serologie cote a cote, suivis du statut deduit
      // des deux resultats.
      tests: ordonnerPaires(g.results).flatMap((r) => {
        const t = buildTest(r)
        return r.statutSerologique
          ? [t, { node: statutSerologiqueNode(r.statutSerologique) }]
          : [t]
      }),
    }))
    .filter((c) => c.tests.length)
  if (categories.length) {
    const nodes = []
    categories.forEach((cat, ci) => {
      const hasGrid = cat.tests.some((t) => t.grid)
      const children = [categoryBanner(cat.name)]
      if (hasGrid) children.push(columnHeader())
      cat.tests.forEach((t, ti) => {
        if (ti > 0) children.push(gap(3))
        children.push(t.node)
      })
      if (ci > 0) nodes.push(gap(6))
      nodes.push(
        group(children, {
          keepMax: 0,
          head: hasGrid ? 5 : 4,
          repeat: hasGrid ? () => [columnHeader()] : undefined,
        })
      )
    })
    const derniere = categories[categories.length - 1].tests
    sections.push({
      date: premiereDate(grille),
      nodes,
      cible: derniere[derniere.length - 1].node,
    })
  }

  sortResultsByCategory(resultats.filter(gabaritDe)).forEach((g) => {
    g.results.forEach((t) => {
      const type = gabaritDe(t)
      if (type === 'examen') {
        const exam = buildExam(t)
        sections.push({
          date: t.datePrelevement,
          nodes: [exam.node],
          cible: exam.node,
        })
        exam.antibiogrammes.forEach((a) =>
          sections.push({ suite: true, nodes: [a], cible: a })
        )
        return
      }
      const parts =
        type === 'spermogramme'
          ? buildSpermogramme(t)
          : type === 'hpv'
            ? buildHpv(t)
            : buildAmh(t)
      parts.forEach((node) =>
        sections.push({ date: t.datePrelevement, nodes: [node], cible: node })
      )
    })
  })

  // La validation est attachee au dernier bloc : elle ne se retrouve jamais
  // seule en haut d'une page et suit immediatement le contenu.
  const cachet = validationNode()
  const signature = cachet && {
    h: cachet.h,
    draw: (y) =>
      cachet.draw(
        Math.max(y, PAGE.BOTTOM - cachet.h - (dateRevision ? 4.5 : 0.5))
      ),
  }
  if (signature) {
    fin.noeud = signature
    fin.bonus = cachet.sigH || 0
  }
  let signaturePlaced = false
  if (signature && sections.length) {
    sections[sections.length - 1].cible.children.push(gap(7), signature)
    signaturePlaced = true
  }

  const flux = []
  if (!sections.length) flux.push(identite(null))
  sections.forEach((s, i) => {
    if (i > 0) flux.push(pageBreak({ plain: !s.suite }))
    if (!s.suite) flux.push(identite(s.date))
    flux.push(...s.nodes)
  })
  place(group(flux, { keepMax: 0 }))

  if (signature && !signaturePlaced) {
    place(gap(7))
    place(signature)
  }

  // Numerotation "Page x/y" dans le pied de page.
  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFont(police(FINE), 'normal')
    doc.setFontSize(8)
    doc.setTextColor('#000000')
    doc.text(`Page ${i}/${pageCount}`, PAGE.RIGHT, PAGE.FOOTER_Y + 13, {
      align: 'right',
    })
    if (dateRevision) {
      doc.setFont(police('Times'), 'bolditalic')
      doc.setFontSize(9)
      doc.text(
        sanitize(`Résultats révisés le ${dateRevision}`),
        PAGE.RIGHT,
        PAGE.FOOTER_Y - 1.5,
        { align: 'right' }
      )
    }
  }

  doc.text = ecrireBrut
  return doc
}
