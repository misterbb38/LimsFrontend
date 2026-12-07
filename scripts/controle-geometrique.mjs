// Controle geometrique partage par verifier-resultat-pdf.mjs (donnees
// fictives) et verifier-resultat-pdf-reel.mjs (dossiers reels, lecture seule).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { jsPDF } from 'jspdf'
import { renderResultatPdf } from '../src/utils/resultatPdf.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ------------------------------- Images ------------------------------------
const png = (file) => {
  const buf = fs.readFileSync(path.join(__dirname, '..', 'src', 'images', file))
  return {
    data: 'data:image/png;base64,' + buf.toString('base64'),
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    format: 'PNG',
  }
}
export const assets = {
  logo: png('bioramlogo.png'),
  signature: png('logo2.png'),
}
// CACHET_MAX=1 : cachet aux dimensions maximales (40 x 28 mm), cas le plus
// defavorable pour la fin du compte rendu.
if (process.env.CACHET_MAX)
  Object.assign(assets.signature, { width: 400, height: 280 })

// --------------------------- Controle geometrique --------------------------
const PT = 0.3528
const LIMITS = { left: 16.5, right: 190.6, bottom: 272.6, footer: 277 }
// Blanc maximal tolere en bas d'une page non finale (hors saut de page voulu).
// Borne = rubrique + titre + premier bloc insecable gardes ensemble (cas le
// plus defavorable : une petite rubrique entiere reportee a la page suivante
// plutot que de separer un titre de son tableau).
const MAX_BLANC = 74

export function rendre(invoice, extra = {}) {
  const doc = new jsPDF()
  const boxes = []
  const images = []
  const page = () => doc.internal.getCurrentPageInfo().pageNumber
  const text0 = doc.text.bind(doc)
  doc.text = (text, x, y, options) => {
    const lines = Array.isArray(text) ? text : [text]
    const fs = doc.getFontSize()
    const police = doc.getFont()
    lines.forEach((ln, i) => {
      const s = String(ln)
      if (!s.trim()) return
      const w = doc.getTextWidth(s)
      const align = options?.align
      const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
      const yy = y + i * fs * PT * 1.15
      boxes.push({
        page: page(),
        x0,
        x1: x0 + w,
        y0: yy - fs * PT * 0.7,
        y1: yy + fs * PT * 0.2,
        s,
        // Titre d'analyse : gras, en capitales, 10,5 pt en Helvetica (style
        // moderne) ou 11,5 pt en Courier (classique), ou 14 pt (examen
        // redige, encadre).
        titre:
          police.fontStyle === 'bold' &&
          s === s.toUpperCase() &&
          ((/helvetica/i.test(police.fontName) && fs === 10.5) ||
            (/courier/i.test(police.fontName) && fs === 11.5) ||
            (/times|helvetica/i.test(police.fontName) && fs === 14)),
      })
    })
    return text0(text, x, y, options)
  }
  const img0 = doc.addImage.bind(doc)
  doc.addImage = (data, fmt, x, y, w, h) => {
    images.push({ page: page(), x0: x, x1: x + w, y0: y, y1: y + h })
    return img0(data, fmt, x, y, w, h)
  }
  renderResultatPdf(doc, invoice, { ...assets, ...extra })
  return { doc, boxes, images, pages: doc.internal.getNumberOfPages() }
}

export function controler({ doc, boxes, images, pages }, { sautVoulu } = {}) {
  // Pages terminees par un saut voulu (nouvel examen, antibiogramme sur une
  // page a part) : le blanc en bas de ces pages est normal.
  const sauts = new Set(doc?.__sautsVoulus || [])
  const errs = []
  const E = 0.25 // tolerance (mm)
  for (let p = 1; p <= pages; p++) {
    const bs = boxes.filter((b) => b.page === p)
    const contenu = bs.filter((b) => b.y0 < LIMITS.footer - 1)
    for (const b of contenu) {
      if (b.x0 < LIMITS.left || b.x1 > LIMITS.right)
        errs.push(
          `p${p} hors marges [${b.x0.toFixed(1)} ; ${b.x1.toFixed(1)}] : "${b.s}"`
        )
      // La mention "Résultats révisés" est posee volontairement au-dessus du
      // filet du pied de page ; ses chevauchements restent controles.
      if (b.y1 > LIMITS.bottom && !/^Résultats révisés/.test(b.s))
        errs.push(
          `p${p} dans le pied de page (y=${b.y1.toFixed(1)}) : "${b.s}"`
        )
    }
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i]
        const b = bs[j]
        if (
          a.x0 + E < b.x1 &&
          b.x0 + E < a.x1 &&
          a.y0 + E < b.y1 &&
          b.y0 + E < a.y1
        )
          errs.push(`p${p} chevauchement : "${a.s}" / "${b.s}"`)
      }
    }
    for (const im of images.filter((m) => m.page === p && m.y0 > 45)) {
      if (im.y1 > LIMITS.bottom)
        errs.push(
          `p${p} signature dans le pied de page (y=${im.y1.toFixed(1)})`
        )
    }
    // Titre orphelin : un titre repris avec "(suite)" a la page suivante ne
    // doit pas etre dans les deux dernieres lignes de cette page.
    if (p < pages && contenu.length) {
      const bas = Math.max(...contenu.map((b) => b.y1))
      const suites = boxes
        .filter((b) => b.page === p + 1 && b.s.endsWith(' (suite)'))
        .map((b) => b.s.slice(0, -' (suite)'.length))
      for (const b of contenu) {
        if (suites.includes(b.s) && b.y1 > bas - 9)
          errs.push(`p${p} titre seul en bas de page : "${b.s}"`)
      }
    }
    if (p < pages) {
      const bas = Math.max(...contenu.map((b) => b.y1))
      const blanc = LIMITS.bottom - bas
      if (blanc > MAX_BLANC && !sautVoulu && !sauts.has(p))
        errs.push(`p${p} grand blanc en bas de page : ${blanc.toFixed(0)} mm`)
    }
  }
  // La validation ou une fin d'analyse ne doit jamais etre seule sur la
  // derniere page. (Une analyse entiere, avec son titre, y est a sa place.)
  const derniere = boxes.filter(
    (b) => b.page === pages && b.y0 < LIMITS.footer - 1 && b.y0 > 20
  )
  const analyseEntiere = derniere.some(
    (b) => b.titre && !b.s.endsWith(' (suite)')
  )
  if (
    pages > 1 &&
    derniere.length > 0 &&
    derniere.length <= 3 &&
    !analyseEntiere
  ) {
    errs.push(
      `derniere page presque vide (${derniere.map((b) => b.s).join(' | ')})`
    )
  }
  // Le cachet (nom du biologiste + image) ne doit jamais etre seul sur sa
  // page : au moins une ligne de resultat ou de commentaire le precede.
  const cachet = images.filter((m) => m.page === pages && m.y0 > 45).pop()
  if (pages > 1 && cachet) {
    const avant = boxes.filter(
      (b) =>
        b.page === pages &&
        b.y0 > 44 &&
        b.y1 < cachet.y0 - 22 &&
        !b.s.endsWith(' (suite)') &&
        !/^(Valeurs de référence|Antériorités)$/.test(b.s.trim())
    )
    if (!avant.length) errs.push('cachet seul sur la derniere page')
  }
  return errs
}
