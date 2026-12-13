

import {
  useState,
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
} from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faDownload, faFileWord } from '@fortawesome/free-solid-svg-icons'
import jsPDF from 'jspdf'
import PropTypes from 'prop-types'
import logoLeft from '../images/bioramlogo.png'
import { formatAgeSexe } from '../utils/age'
import {
  renderResultatPdf,
  getValidation,
  sortResultsByCategory,
  upperNoAccent,
  GERMES,
  GERMES_REGEX,
} from '../utils/resultatPdf'

/**
 * Composant pour générer un PDF de résultat d'analyse médicale.
 *
 * Modes d'utilisation :
 *  1. Standard (par defaut) : affiche un bouton, clic = ouvre le PDF dans un onglet.
 *  2. Programmatique : passer une ref, appeler `ref.current.generatePdfBlob()`
 *     pour recuperer un Blob et le partager (WhatsApp, email...).
 *     Utilise par <ShareResultatButton/>. Le bouton reste visible quand meme.
 */
const GenerateResultatButton = forwardRef(function GenerateResultatButton(
  { invoice: invoiceRecu },
  ref
) {
  // La page Analyses ne recoit plus qu'une liste legere (sans le detail des
  // resultats) : dans ce cas le dossier complet est charge au clic, puis
  // garde en memoire tant que la ligne n'a pas change.
  const completRef = useRef({ source: null, dossier: null })
  const dossierComplet = async () => {
    if (!invoiceRecu?.listeLegere) return invoiceRecu
    if (completRef.current.source === invoiceRecu && completRef.current.dossier)
      return completRef.current.dossier
    const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
    const token = JSON.parse(localStorage.getItem('userInfo') || '{}')?.token
    const reponse = await fetch(`${apiUrl}/api/analyse/${invoiceRecu._id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const corps = await reponse.json()
    if (!reponse.ok || !corps.success || !corps.data)
      throw new Error(corps.message || 'Dossier introuvable')
    completRef.current = { source: invoiceRecu, dossier: corps.data }
    return corps.data
  }
  const [user, setUser] = useState({
    nom: '',
    prenom: '',
    adresse: '',
    email: '',
    telephone: '',
    devise: '',
    logo: '',
    site: '',
    Type: '',
    nomEntreprise: '',
    couleur: '',
  })

  useEffect(() => {
    const fetchUserProfile = async () => {
      const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token

      try {
        const response = await fetch(`${apiUrl}/api/user/profile`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          throw new Error('Failed to fetch user profile')
        }

        const data = await response.json()
        setUser({
          nom: data.nom || '',
          prenom: data.prenom || '',
          adresse: data.adresse || '',
          email: data.email || '',
          telephone: data.telephone || '',
          devise: data.devise || '',
          logo: data.logo || '',
          site: data.site || '',
          Type: user.Type || '',
          nomEntreprise: data.nomEntreprise || '',
          couleur: data.couleur || '',
        })
      } catch (error) {
        console.error('Erreur lors de la récupération du profil:', error)
      }
    }

    fetchUserProfile()
  }, [])


  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return (
      date.getDate().toString().padStart(2, '0') +
      '/' +
      (date.getMonth() + 1).toString().padStart(2, '0') +
      '/' +
      date.getFullYear()
    )
  }

  const formatDateAndTime = (dateString) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  const loadImage = (src) =>
    new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    })

  // Charge le profil labo (logo, couleur, nom, etc.) une fois.
  // Si l'utilisateur clique avant la fin du fetch, on relance la requete
  // pour eviter un PDF avec entete vide (le bug observe sur le partage
  // WhatsApp : le composant cache de ShareResultatButton n'avait pas
  // toujours fini de charger le profil au moment du clic).
  const ensureUserLoaded = async () => {
    if (user && (user.nomEntreprise || user.logo || user.nom)) return user
    try {
      const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/user/profile`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      if (!response.ok) return user
      const data = await response.json()
      const fresh = {
        nom: data.nom || '',
        prenom: data.prenom || '',
        adresse: data.adresse || '',
        email: data.email || '',
        telephone: data.telephone || '',
        devise: data.devise || '',
        logo: data.logo || '',
        site: data.site || '',
        Type: user.Type || '',
        nomEntreprise: data.nomEntreprise || '',
        couleur: data.couleur || '',
      }
      setUser(fresh)
      return fresh
    } catch (err) {
      console.warn('[PDF] echec rechargement profil :', err)
      return user
    }
  }

  // Construit le PDF en memoire et retourne un Blob.
  // Toute la mise en page est dans utils/resultatPdf.js (moteur a flux
  // mesure, module pur). Ce composant ne fait que charger les images.
  const buildPdfBlob = async () => {
    const invoice = await dossierComplet()
    // S'assure que le profil labo est charge AVANT de generer le PDF.
    await ensureUserLoaded()
    const doc = new jsPDF()

    const asAsset = (img) => ({ data: img, width: img.width, height: img.height })

    // Le logo est un PNG a fond transparent : certaines imprimantes et
    // visionneuses rendent la transparence en noir. On l'aplatit sur blanc.
    const surFondBlanc = (img) => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth || img.width
        canvas.height = img.naturalHeight || img.height
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        return {
          data: canvas.toDataURL('image/jpeg', 0.95),
          format: 'JPEG',
          width: canvas.width,
          height: canvas.height,
        }
      } catch (e) {
        return asAsset(img)
      }
    }

    // Telecharge une image puis la relit localement : une image d'un autre
    // domaine ne peut pas etre analysee pixel par pixel sans cela.
    const enLocal = async (url) => {
      const blob = await (await fetch(url)).blob()
      const data = await new Promise((resolve, reject) => {
        const lecteur = new FileReader()
        lecteur.onload = () => resolve(lecteur.result)
        lecteur.onerror = reject
        lecteur.readAsDataURL(blob)
      })
      return loadImage(data)
    }

    // Retire les marges vides (transparentes ou blanches) autour d'une
    // signature, pour qu'elle soit placee au plus pres du cachet.
    const rogner = (img) => {
      const w = img.naturalWidth || img.width
      const h = img.naturalHeight || img.height
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, w, h)
      const px = ctx.getImageData(0, 0, w, h).data
      let x0 = w
      let y0 = h
      let x1 = -1
      let y1 = -1
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          const vide =
            px[i + 3] < 16 ||
            (px[i] > 240 && px[i + 1] > 240 && px[i + 2] > 240)
          if (vide) continue
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
      if (x1 < x0 || y1 < y0) return asAsset(img)
      const m = 2
      x0 = Math.max(0, x0 - m)
      y0 = Math.max(0, y0 - m)
      x1 = Math.min(w - 1, x1 + m)
      y1 = Math.min(h - 1, y1 + m)
      const sortie = document.createElement('canvas')
      sortie.width = x1 - x0 + 1
      sortie.height = y1 - y0 + 1
      sortie
        .getContext('2d')
        .drawImage(canvas, x0, y0, sortie.width, sortie.height, 0, 0, sortie.width, sortie.height)
      return {
        data: sortie.toDataURL('image/png'),
        format: 'PNG',
        width: sortie.width,
        height: sortie.height,
      }
    }

    let logo = null
    try {
      logo = surFondBlanc(await loadImage(logoLeft))
    } catch (error) {
      console.error('Erreur lors du chargement du logo :', error)
    }

    // Signature / cachet du biologiste validant (validation finale seule).
    let signature = null
    const validation = getValidation(invoice)
    if (validation && !validation.isTechnical && validation.validator.logo) {
      try {
        const rawPath = String(validation.validator.logo).replace(/\\/g, '/')
        const fullLogoPath = rawPath.startsWith('http')
          ? rawPath
          : `${import.meta.env.VITE_APP_API_BASE_URL}/${rawPath}`
        try {
          signature = rogner(await enLocal(fullLogoPath))
        } catch (e) {
          // Image non analysable : elle est utilisee telle quelle.
          signature = asAsset(await loadImage(fullLogoPath))
        }
      } catch (error) {
        console.error('Erreur lors du chargement de la signature :', error)
      }
    }

    // Courbes d'electrophorese jointes aux resultats. L'image est telechargee
    // puis relue localement : jsPDF ne peut pas lire directement une image
    // d'un autre domaine.
    const courbes = {}
    for (const r of invoice?.resultat || []) {
      const url =
        r?.exceptions?.electrophoreseProteines?.courbe ||
        r?.exceptions?.electrophoreseHemoglobine?.courbe
      if (!url) continue
      try {
        courbes[String(r._id)] = surFondBlanc(await enLocal(url))
      } catch (error) {
        console.error('Erreur lors du chargement de la courbe :', error)
      }
    }

    renderResultatPdf(doc, invoice, { logo, signature, courbes })
    return doc.output('blob')
  }

  // Comportement standard du bouton : ouvrir le PDF dans un onglet.
  const generatePDF = async () => {
    try {
      const blob = await buildPdfBlob()
      const url = URL.createObjectURL(blob)
      window.open(`/pdf-viewer?pdfBlobUrl=${encodeURIComponent(url)}`, '_blank')
    } catch (error) {
      console.error('Erreur lors de la génération du PDF:', error)
      alert('Une erreur est survenue lors de la génération du PDF.')
    }
  }

  // ============================================================
  // EXPORT WORD (.docx) — voir generateWord plus bas (librairie docx).
  // L'ancienne approche HTML/MHTML a ete remplacee : elle dupliquait
  // l'en-tete/pied en bas de la derniere page dans Word.
  // ============================================================

  // Telecharge le resultat au format Word (.docx) genere avec la
  // librairie docx : VRAI document Word, avec en-tete et pied de page
  // repetes sur chaque page SANS duplication (contrairement au MHTML),
  // et images embarquees proprement.
  const generateWord = async () => {
    try {
      const invoice = await dossierComplet()
      await ensureUserLoaded()
      const {
        Document, Packer, Paragraph, TextRun, ImageRun, Header, Footer,
        Table, TableRow, TableCell, AlignmentType, BorderStyle, WidthType,
        PageNumber, TabStopType, UnderlineType, convertMillimetersToTwip,
      } = await import('docx')

      const FONT = 'Courier New'
      const SERIF = 'Times New Roman'
      const CENTER = AlignmentType.CENTER
      const RIGHT_TAB = convertMillimetersToTwip(174) // largeur utile

      const sanitize = (v) =>
        v == null ? '' : String(v).replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/(\d)\.(\d)/g, '$1,$2')
      const safe = (v) => {
        if (v == null) return ''
        const s = String(v).trim()
        return s === '' || s === 'null' || s === 'undefined' ? '' : s
      }

      // Decoupe un texte et met les germes latins en italique (comme le PDF).
      const runs = (text, opts = {}) =>
        String(sanitize(text))
          .split(GERMES_REGEX)
          .filter((p) => p !== '')
          .map(
            (p) =>
              new TextRun({
                text: p,
                italics: opts.italics || GERMES.includes(p),
                bold: opts.bold,
                font: opts.font || FONT,
                size: opts.size || 18,
              })
          )
      const tr = (text, opts = {}) =>
        new TextRun({
          text: String(text),
          bold: opts.bold,
          italics: opts.italics,
          font: opts.font || FONT,
          size: opts.size || 18,
          underline: opts.underline,
        })
      const par = (children, opts = {}) =>
        new Paragraph({
          children,
          alignment: opts.align,
          spacing: opts.spacing,
          border: opts.border,
          tabStops: opts.tabStops,
          indent: opts.indent,
        })

      // Recupere une image -> { data, type, width, height } en gardant le ratio.
      const fetchImg = async (src, targetW) => {
        try {
          const res = await fetch(src)
          const blob = await res.blob()
          const data = new Uint8Array(await blob.arrayBuffer())
          const objUrl = URL.createObjectURL(blob)
          const im = await loadImage(objUrl)
          URL.revokeObjectURL(objUrl)
          const ratio = im.height && im.width ? im.height / im.width : 1
          const type = /png/i.test(blob.type) ? 'png' : /jpe?g/i.test(blob.type) ? 'jpg' : 'png'
          return { data, type, width: targetW, height: Math.max(1, Math.round(targetW * ratio)) }
        } catch {
          return null
        }
      }
      const imgPara = (img, align) =>
        new Paragraph({
          alignment: align,
          children: [
            new ImageRun({ data: img.data, type: img.type, transformation: { width: img.width, height: img.height } }),
          ],
        })

      // ---- EN-TETE (repete sur chaque page) ----
      // Espacement de paragraphe a 0 (HSP) pour compacter l'en-tete :
      // sinon les espacements par defaut le rendent haut et il remplit
      // toute la marge, ne laissant aucun espace avant le contenu.
      const HSP = { before: 0, after: 0 }
      const logoImg = await fetchImg(logoLeft, 62)
      const headLine = (text, opts) =>
        new Paragraph({ alignment: CENTER, spacing: HSP, children: [tr(text, opts)] })
      const headerChildren = []
      if (logoImg)
        headerChildren.push(
          new Paragraph({
            alignment: CENTER,
            spacing: HSP,
            children: [new ImageRun({ data: logoImg.data, type: logoImg.type, transformation: { width: logoImg.width, height: logoImg.height } })],
          })
        )
      headerChildren.push(headLine("LABORATOIRE D'ANALYSES MEDICALES", { bold: true, font: SERIF, size: 24 }))
      headerChildren.push(headLine('Hématologie – Immuno-Hématologie – Biochimie – Immunologie – Bactériologie – Virologie – Parasitologie', { font: SERIF, size: 14 }))
      headerChildren.push(headLine('24H/24 7J/7 — Prélèvement à domicile sur rendez-vous', { font: SERIF, size: 14 }))
      headerChildren.push(headLine('Tel. 78 601 09 09 / 33 836 99 98 — email : contact@bioram.org', { font: SERIF, size: 14 }))

      // ---- PIED (repete) avec numero de page ----
      const footerChildren = [
        par([tr('Rufisque Ouest, rond-point SOCABEG vers cité SIPRES - Sortie 9 autoroute à péage Dakar Sénégal Aut. minist. n° 013545-28/03/19', { font: SERIF, size: 14 })], { align: CENTER }),
        par([tr('Site web : www.bioram.org   Tel. 78 601 09 09   email : contact@bioram.org', { font: SERIF, size: 14 })], { align: CENTER }),
        new Paragraph({
          alignment: CENTER,
          children: [
            tr('RC/SN-DKR-2019 B 13431 - NINEA 0073347059 2E2   —   Page ', { font: SERIF, size: 14 }),
            new TextRun({ children: [PageNumber.CURRENT], font: SERIF, size: 14 }),
          ],
        }),
      ]

      // ---- DONNEES PATIENT ----
      const u = invoice.userId
      const nomComplet = `${(u.prenom || '').toUpperCase()} ${(u.nom || '').toUpperCase()}`.trim()
      // Age : gere les nouveau-nes (mois/jours) via la date de naissance.
      // Age + sexe combines : "27 ans / F".
      const ageSexeDisplay = formatAgeSexe(u.dateNaissance, u.age, u.sexe)
      const formatTel = (raw) => {
        if (!raw) return ''
        let d = String(raw).replace(/\D/g, '')
        if (d.startsWith('221')) d = d.slice(3)
        if (d.length !== 9) return raw
        return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`
      }
      const dateDossier = formatDate(invoice?.createdAt)

      const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
      const noBorders = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER }
      const infoCell = (lines, w) =>
        new TableCell({
          width: { size: w, type: WidthType.PERCENTAGE },
          borders: noBorders,
          children: lines.map((ln) => par([tr(ln, { bold: true, size: 20 })])),
        })

      const children = []
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: noBorders,
          rows: [
            new TableRow({
              children: [
                infoCell(
                  [
                    `NIP: ${safe(u.nip)}`,
                    `Date: ${dateDossier}`,
                    ...(invoice?.prescripteur
                      ? [`Prescripteur: ${sanitize(invoice.prescripteur)}`]
                      : []),
                  ],
                  50
                ),
                infoCell([`Nº Dossier: ${safe(invoice?.identifiant)}`, `Nom: ${nomComplet}`, `Âge: ${ageSexeDisplay}`, `Tel: ${formatTel(u.telephone)}`], 50),
              ],
            }),
          ],
        })
      )

      // ---- helpers de rendu ----
      const sectionBanner = (txt) =>
        par([tr(upperNoAccent(txt), { bold: true, size: 24 })], {
          align: CENTER,
          spacing: { before: 200, after: 80 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' } },
        })
      const kv = (k, v) => par([tr(k + ' ', { size: 18 }), tr(sanitize(v), { size: 18 })])
      const kvGermes = (label, v) => par([...runs(label, { size: 18 }), tr(' ' + sanitize(v), { size: 18 })])
      const bactTitle = (txt) => par([tr(txt, { bold: true, size: 18 })], { spacing: { before: 100 } })
      const tCell = (txt, opts = {}) =>
        new TableCell({ children: [par([tr(txt, { bold: opts.bold, size: 18 })], { align: opts.align })] })

      const interpretationParas = (test) => {
        const out = []
        if (!test?.statutInterpretation) return out
        const it = test.statutMachine ? test.testId.interpretationA : test.testId.interpretationB
        if (!it) return out
        const content = it.content || {}
        const textBody = typeof content === 'string' ? content : content.text || ''
        const hasText = typeof textBody === 'string' && textBody.trim() !== ''
        const cols = Array.isArray(content.columns) ? content.columns : []
        const rows = Array.isArray(content.rows) ? content.rows : []
        const hasTable =
          cols.length > 0 && rows.length > 0 &&
          (cols.some((c) => c && String(c).trim() !== '') || rows.some((r) => Array.isArray(r) && r.some((c) => c && String(c).trim() !== '')))
        if (!hasText && !hasTable) return out
        out.push(par([tr('Interprétation:', { bold: true, size: 22 })], { spacing: { before: 60 } }))
        if (hasTable) {
          out.push(
            new Table({
              rows: [
                new TableRow({ children: cols.map((c) => tCell(sanitize(c), { bold: true })) }),
                ...rows.map((r) => new TableRow({ children: (Array.isArray(r) ? r : []).map((c) => tCell(sanitize(c))) })),
              ],
            })
          )
        }
        if (hasText) String(textBody).split(/\n/).forEach((line) => out.push(par(runs(line, { font: SERIF, size: 20 }))))
        return out
      }

      const observationParas = (test) => {
        const out = []
        if (test?.gram) {
          out.push(bactTitle('EXAMEN APRES COLORATION DE GRAM'))
          out.push(par([tr('Gram: ', { size: 18 }), tr(sanitize(test.gram), { size: 18 })]))
        }
        if (test?.culture) {
          const { culture, germeIdentifie, description } = test.culture
          const hasC = culture || (Array.isArray(germeIdentifie) && germeIdentifie.length > 0) || description
          if (hasC) {
            out.push(bactTitle('CULTURES SUR MILIEUX SPECIFIQUES:'))
            if (culture) out.push(kv('Cultures:', culture))
            if (Array.isArray(germeIdentifie) && germeIdentifie.length > 0)
              out.push(par([tr('Germe(s) Identifié(s): ', { size: 18 }), tr(germeIdentifie.map((g) => g.nom).join(', '), { italics: true, size: 18 })]))
            if (description) out.push(kv('Numeration:', description))
          }
        }
        const ch = test?.observations?.rechercheChlamydia
        if (ch && (ch.naturePrelevement || ch.rechercheAntigeneChlamydiaTrochomatis)) {
          out.push(bactTitle('RECHERCHE DE CHLAMYDIA'))
          if (ch.naturePrelevement) out.push(kv('Nature du prélèvement:', ch.naturePrelevement))
          if (ch.rechercheAntigeneChlamydiaTrochomatis) out.push(kvGermes("Recherche d'antigène de Chlamydia trachomatis:", ch.rechercheAntigeneChlamydiaTrochomatis))
        }
        const my = test?.observations?.rechercheMycoplasmes
        if (my && (my.naturePrelevement || my.rechercheUreaplasmaUrealyticum || my.rechercheMycoplasmaHominis)) {
          out.push(bactTitle('RECHERCHE DE MYCOPLASMES'))
          if (my.naturePrelevement) out.push(kv('Nature du prélèvement:', my.naturePrelevement))
          if (my.rechercheUreaplasmaUrealyticum) out.push(kvGermes("Recherche d'Ureaplasma urealyticum:", my.rechercheUreaplasmaUrealyticum))
          if (my.rechercheMycoplasmaHominis) out.push(kvGermes('Recherche de Mycoplasma hominis:', my.rechercheMycoplasmaHominis))
        }
        if (test?.conclusion) {
          out.push(par([tr('CONCLUSION', { bold: true, size: 22 })], { spacing: { before: 100 } }))
          out.push(par(runs(test.conclusion, { bold: true, font: SERIF, size: 22 })))
        }
        const germes = test?.culture?.germeIdentifie
        if (Array.isArray(germes)) {
          germes.forEach((g) => {
            const entries = Object.entries(g?.antibiogramme || {})
            if (!entries.length) return
            out.push(par([tr('ANTIBIOGRAMME : ', { bold: true, size: 22 }), tr(g.nom || '', { bold: true, italics: true, size: 22 })], { align: CENTER, spacing: { before: 120 } }))
            out.push(
              new Table({
                width: { size: 80, type: WidthType.PERCENTAGE },
                rows: [
                  new TableRow({ children: [tCell('Antibiotique', { bold: true }), tCell('Sensibilité', { bold: true, align: CENTER })] }),
                  ...entries.map(([a, s]) => new TableRow({ children: [tCell(String(a)), tCell(String(s), { align: CENTER })] })),
                ],
              })
            )
            out.push(par([tr('S : Sensible    I : Intermédiaire     R : Résistant', { size: 18 })], { align: CENTER }))
          })
        }
        return out
      }

      // ---- Examen macroscopique / microscopique / chimie + valeurs
      // specialisees (NFS, groupe sanguin, ionogramme, spermogramme...) ----
      const LIBELLES = {
        gr: 'Hématies', hgb: 'Hémoglobine', hct: 'Hématocrite', vgm: 'VGM',
        tcmh: 'TCMH', ccmh: 'CCMH', idrCv: 'IDR-CV', gb: 'Leucocytes',
        plt: 'Plaquettes', vmp: 'VMP', na: 'Sodium (Na+)', k: 'Potassium (K+)',
        cl: 'Chlore (Cl-)', ca: 'Calcium (Ca2+)', mg: 'Magnésium (Mg2+)',
        abo: 'Groupe ABO', rhesus: 'Rhésus', nfs: 'Numération formule sanguine',
        hgpo: 'HGPO', qbc: 'QBC', hpv: 'HPV', dfg: 'DFG',
        ph: 'pH', LDH: 'LDH',
      }
      const libelle = (cle) => {
        if (LIBELLES[cle]) return LIBELLES[cle]
        const mots = String(cle)
          .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
          .replace(/_/g, ' ')
          .toLowerCase()
        return mots.charAt(0).toUpperCase() + mots.slice(1)
      }
      const META = ['unite', 'reference', 'referenceValeur', 'referencePourcentage', 'flag', '_id']
      const rempli = (v) => {
        if (v == null) return false
        if (Array.isArray(v)) return v.some(rempli)
        if (typeof v === 'object') {
          if ('valeur' in v || 'pourcentage' in v) return safe(v.valeur) !== '' || safe(v.pourcentage) !== ''
          return Object.entries(v).some(([k, x]) => !META.includes(k) && rempli(x))
        }
        return safe(v) !== ''
      }
      const ligneValeur = (nom, v, retrait) => {
        let texte = ''
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const morceaux = []
          if (safe(v.valeur) !== '') morceaux.push(`${sanitize(v.valeur)} ${safe(v.unite)}`.trim())
          if (safe(v.pourcentage) !== '') morceaux.push(`${sanitize(v.pourcentage)} %`)
          texte = morceaux.join('   ')
          const ref = safe(v.referenceValeur) || safe(v.reference)
          if (ref) texte += `   (${sanitize(ref)})`
        } else if (Array.isArray(v)) {
          texte = v.filter((x) => safe(x) !== '').map(sanitize).join(', ')
        } else {
          texte = sanitize(v)
        }
        return par(
          [tr(`${nom} : `, { size: 18 }), tr(texte, { bold: true, size: 18 })],
          { indent: { left: convertMillimetersToTwip(retrait) } }
        )
      }
      const parcourir = (obj, out, retrait) => {
        Object.entries(obj || {}).forEach(([cle, v]) => {
          if (META.includes(cle) || !rempli(v)) return
          const feuille =
            typeof v !== 'object' || Array.isArray(v) || 'valeur' in v || 'pourcentage' in v
          if (feuille) out.push(ligneValeur(libelle(cle), v, retrait))
          else {
            out.push(
              par([tr(libelle(cle), { bold: true, size: 18 })], {
                spacing: { before: 60 },
                indent: { left: convertMillimetersToTwip(retrait) },
              })
            )
            parcourir(v, out, retrait + 5)
          }
        })
      }
      const detailParas = (test) => {
        const out = []
        const obs = test?.observations || {}
        if (Array.isArray(obs.macroscopique) && obs.macroscopique.some((x) => safe(x) !== '')) {
          out.push(bactTitle('EXAMEN MACROSCOPIQUE'))
          out.push(par([tr(obs.macroscopique.filter((x) => safe(x) !== '').map(sanitize).join(', '), { size: 18 })]))
        }
        if (rempli(obs.microscopique)) {
          out.push(bactTitle('EXAMEN MICROSCOPIQUE'))
          const unite = safe(obs.microscopique.unite)
          Object.entries(obs.microscopique).forEach(([cle, v]) => {
            if (cle === 'unite' || META.includes(cle) || !rempli(v)) return
            const avecUnite = ['leucocytes', 'hematies'].includes(cle) && unite
            out.push(ligneValeur(libelle(cle), avecUnite && !Array.isArray(v) ? `${v} ${unite}` : v, 0))
          })
        }
        if (rempli(obs.chimie)) {
          out.push(bactTitle('EXAMEN BIOCHIMIQUE'))
          parcourir(obs.chimie, out, 0)
        }
        if (rempli(test?.exceptions)) parcourir(test.exceptions, out, 0)
        return out
      }

      // ---- CORPS : categories -> tests ----
      for (const group of sortResultsByCategory(invoice?.resultat || [])) {
        children.push(sectionBanner(group.category))
        for (const test of group.results) {
          if (!test || !test.testId) continue
          children.push(par([tr('● ' + upperNoAccent(test.testId.nom), { bold: true, size: 20 })], { spacing: { before: 80 } }))
          const hasMacro = test?.observations?.macroscopique?.length > 0
          if (!hasMacro) {
            const fd = formatDateAndTime(test?.datePrelevement)
            if (test?.typePrelevement) children.push(par([tr(`Prélèvement : ${fd}, ${sanitize(test.typePrelevement)}`, { size: 18 })]))
            const machineText = test?.statutMachine ? test?.testId?.machineA : test?.testId?.machineB
            const machineValue = test?.statutMachine ? test?.testId?.valeurMachineA : test?.testId?.valeurMachineB
            const mr = []
            if (machineText) mr.push(tr(sanitize(machineText), { italics: true, size: 18 }))
            if (test?.methode) mr.push(tr(` (${sanitize(test.methode)})`, { italics: true, size: 18 }))
            if (safe(machineValue)) {
              mr.push(tr('\t', { size: 18 }))
              mr.push(tr(`Réf: ${sanitize(machineValue)}`, { size: 18 }))
            }
            if (mr.length) children.push(new Paragraph({ children: mr, tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }] }))
            if (safe(test?.valeur)) {
              let vt = sanitize(test.valeur)
              if (safe(test?.qualitatif)) vt += ` (${sanitize(test.qualitatif)})`
              children.push(par([tr(vt, { bold: true, size: 22 })], { align: CENTER, spacing: { before: 40, after: 40 } }))
            }
            if (safe(test?.remarque)) children.push(par([tr(`Commentaires: ${sanitize(test.remarque)}`, { italics: true, font: SERIF, size: 18 })]))
            interpretationParas(test).forEach((x) => children.push(x))
          }
          detailParas(test).forEach((x) => children.push(x))
          observationParas(test).forEach((x) => children.push(x))
        }
      }

      // ---- VALIDATION ----
      const finalV = invoice.historiques?.find((h) => h.status === 'Validé')
      const techV = invoice.historiques?.find((h) => h.status === 'Validation technique')
      const validation = finalV || techV
      if (validation && validation.updatedBy) {
        if (!finalV && techV) {
          children.push(par([tr('Validation technique', { bold: true, size: 24, underline: { type: UnderlineType.SINGLE } })], { align: CENTER, spacing: { before: 400 } }))
        } else {
          const val = validation.updatedBy
          children.push(par([tr(`${val.prenom || ''} ${val.nom || ''}`.trim(), { bold: true, font: SERIF, size: 20 })], { align: CENTER, spacing: { before: 500 } }))
          String(val.profil || '')
            .split(/\r?\n/)
            .filter((l) => l.trim() !== '')
            .forEach((l) => children.push(par([tr(l.trim(), { italics: true, font: SERIF, size: 20 })], { align: CENTER })))
          if (val.logo) {
            const raw = String(val.logo).replace(/\\/g, '/')
            const full = raw.startsWith('http') ? raw : `${import.meta.env.VITE_APP_API_BASE_URL}/${raw}`
            const sig = await fetchImg(full, 110)
            if (sig) children.push(imgPara(sig, CENTER))
          }
        }
      }

      // ---- DOCUMENT : en-tete/pied repetes via headers/footers ----
      const doc = new Document({
        sections: [
          {
            properties: {
              page: {
                size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
                margin: {
                  // Marge haute large : laisse un espace net entre l'en-tete
                  // (logo + labo) et le debut du contenu, sur chaque page.
                  top: convertMillimetersToTwip(46),
                  bottom: convertMillimetersToTwip(22),
                  left: convertMillimetersToTwip(18),
                  right: convertMillimetersToTwip(18),
                  header: convertMillimetersToTwip(8),
                  footer: convertMillimetersToTwip(8),
                },
              },
            },
            headers: { default: new Header({ children: headerChildren }) },
            footers: { default: new Footer({ children: footerChildren }) },
            children,
          },
        ],
      })

      const blob = await Packer.toBlob(doc)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const nom = `${invoice?.userId?.nom || 'patient'}`.replace(/\s+/g, '_')
      a.href = url
      a.download = `Resultat_${nom}_${invoice?.identifiant || ''}.docx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Erreur lors de la génération du Word:', error)
      alert('Une erreur est survenue lors de la génération du Word.')
    }
  }

  // API imperative pour les composants externes (ShareResultatButton).
  useImperativeHandle(ref, () => ({ generatePdfBlob: buildPdfBlob }))

  return (
    <div className="flex gap-1">
      <button
        className="btn btn-primary btn-sm"
        onClick={generatePDF}
        title="Télécharger le PDF"
        aria-label="Télécharger le PDF"
      >
        <FontAwesomeIcon icon={faDownload} />
      </button>
      <button
        className="btn btn-outline btn-sm"
        onClick={generateWord}
        title="Télécharger le Word éditable"
        aria-label="Télécharger le Word éditable"
      >
        <FontAwesomeIcon icon={faFileWord} />
      </button>
    </div>
  )
})

GenerateResultatButton.propTypes = {
  invoice: PropTypes.object.isRequired,
}

export default GenerateResultatButton