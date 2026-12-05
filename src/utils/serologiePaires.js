// Serologies a deux parametres IgG + IgM (Toxoplasmose, Rubeole, CMV...).
// Module pur : il sert a la saisie groupee (une seule page pour les deux
// resultats) et au compte rendu (statut serologique deduit des deux).

const plat = (s) =>
  String(s || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** 'G', 'M' ou null. Les parametres doubles ("IgG/M", "IgG, IgM") et les
 * avidites ne sont pas des membres de paire. */
export const typeIg = (nom) => {
  const n = plat(nom)
  if (/AVIDITE/.test(n)) return null
  if (/IG ?G\s*[/,]|IG ?G ?\/ ?A|[/,]\s*IG ?M|IG ?G\/M/.test(n)) return null
  if (/\bIG ?G\b/.test(n)) return 'G'
  if (/\bIG ?M\b/.test(n)) return 'M'
  return null
}

/** Nom sans la mention IgG/IgM : deux parametres de meme base forment une
 * paire ("ANTICORPS ANTI VHE IGG" et "AC ANTI VHE IGM" compris). */
export const baseSerologie = (nom) =>
  plat(nom)
    .replace(/\bIG ?[GM]\b/g, ' ')
    .replace(/^AC\b/, 'ANTICORPS')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Paires IgG/IgM presentes dans une liste (tests du catalogue ou resultats).
 * @param {Array} items
 * @param {(x) => object} testDe  donne le test ({ nom, categories })
 * @returns {Array<{ base, G, M }>} G et M sont des elements de `items`
 */
export const trouverPaires = (items, testDe = (x) => x) => {
  const groupes = new Map()
  for (const item of items || []) {
    const t = testDe(item)
    const type = typeIg(t?.nom)
    const base = baseSerologie(t?.nom)
    if (!type || !base) continue
    const cle = `${plat(t?.categories)}|${base}`
    if (!groupes.has(cle)) groupes.set(cle, { base })
    const g = groupes.get(cle)
    if (!g[type]) g[type] = item
  }
  return [...groupes.values()].filter((g) => g.G && g.M)
}

/** 'P' positif, 'N' negatif, 'D' douteux, '' inconnu. */
export const sensQualitatif = (q) => {
  const n = plat(q)
  if (/^POSITI/.test(n)) return 'P'
  if (/^NEGATI/.test(n)) return 'N'
  if (/^DOUTEU/.test(n)) return 'D'
  return ''
}

// Textes par defaut. Les conclusions saisies au catalogue pour le parametre
// (liste "Conclusions") passent avant : le biologiste garde la main.
const DEFAUT = {
  NN: "IgG et IgM négatifs : absence d'immunisation.",
  PN: 'IgG positifs et IgM négatifs : immunisation ancienne.',
  NP: "IgG négatifs et IgM positifs : début d'infection possible. Un nouveau contrôle est nécessaire 2 à 3 semaines plus tard.",
  PP: 'IgG positifs et IgM positifs : infection récente ou en cours.',
  D: 'Résultat douteux : à contrôler sur un nouveau prélèvement dans 3 à 4 semaines.',
}
const MOTIFS = {
  NN: /^IGG ET IGM NEGATIFS|^IGG NEGATIFS ET IGM NEGATIFS/,
  PN: /^IGG POSITIFS ET IGM NEGATIFS/,
  NP: /^IGG NEGATIFS ET IGM POSITIFS/,
  PP: /^IGG ET IGM POSITIFS|^IGG POSITIFS ET IGM POSITIFS/,
  D: /DOUTEUX/,
}

/**
 * Statut serologique deduit des deux resultats qualitatifs.
 * @param {string} qualitatifG
 * @param {string} qualitatifM
 * @param {string[]} conclusionsCatalogue conclusions des deux parametres
 * @returns {string} '' si l'un des deux resultats manque
 */
export const statutSerologique = (
  qualitatifG,
  qualitatifM,
  conclusionsCatalogue = []
) => {
  const g = sensQualitatif(qualitatifG)
  const m = sensQualitatif(qualitatifM)
  if (!g || !m) return ''
  const cas = g === 'D' || m === 'D' ? 'D' : g + m
  const duCatalogue = (conclusionsCatalogue || [])
    .map((c) => String(c || '').trim())
    .find((c) => MOTIFS[cas].test(plat(c)))
  return duCatalogue || DEFAUT[cas]
}

/**
 * Pour le compte rendu : met IgG puis IgM cote a cote (a la place du premier
 * des deux) et attache le statut serologique au resultat IgM. Une conclusion
 * choisie a la main sur l'un des deux resultats remplace le statut calcule.
 * @returns {Array} copie ordonnee ; l'IgM d'une paire porte `statutSerologique`
 */
export const ordonnerPaires = (resultats) => {
  const liste = [...(resultats || [])]
  const paires = trouverPaires(liste, (r) => r?.testId)
  if (!paires.length) return liste
  const out = []
  const places = new Set()
  for (const r of liste) {
    if (places.has(r)) continue
    const p = paires.find((x) => x.G === r || x.M === r)
    if (!p) {
      out.push(r)
      continue
    }
    places.add(p.G)
    places.add(p.M)
    const manuel =
      String(p.G.conclusion || '').trim() || String(p.M.conclusion || '').trim()
    const statut = manuel
      ? ''
      : statutSerologique(p.G.qualitatif, p.M.qualitatif, [
          ...(p.G.testId?.conclusions || []),
          ...(p.M.testId?.conclusions || []),
        ])
    out.push(p.G, statut ? { ...p.M, statutSerologique: statut } : p.M)
  }
  return out
}
