import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFilePdf } from '@fortawesome/free-solid-svg-icons'
import jsPDF from 'jspdf'
import PropTypes from 'prop-types'
import { montantEnLettres } from '../utils/nombreEnLettres'
import logoLeft from '../images/bioramlogo.png'

const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

const getMonthName = (n) => {
  const m = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']
  return m[n - 1] || ''
}
const fmtNumber = (n) => {
  const v = Math.round(Number(n) || 0)
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}
const fmtCFA = (n) => fmtNumber(n) + ' CFA'
// Formatteur date ASCII pur (jsPDF ne rend pas correctement certains
// caracteres Unicode comme les espaces insecables fines).
const fmtDate = (d) => {
  if (!d) return '-'
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return '-'
  const dd = String(dt.getDate()).padStart(2, '0')
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const yyyy = dt.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}


const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/**
 * PDF d'une demande de paiement adressee a un partenaire.
 * Template proche de la facture standard avec en-tete et pied de page
 * identiques. Centre : tableau des analyses incluses dans la demande.
 */
function GenerateDemandePayementPDF({ demandeId }) {
  const generatePDF = async () => {
    try {
      // Fetch detail demande (avec etiquettes + analyses + users)
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(
        `${apiUrl}/api/demande-payement/${demandeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      const data = await response.json()
      if (!data.success) {
        alert('Impossible de récupérer les détails de la demande.')
        return
      }
      const demande = data.data

      const doc = new jsPDF()
      const userColor = '#808080'
      const imgLeft = await loadImage(logoLeft)
      const maxWidth = 30
      const leftHeight = maxWidth * (imgLeft.height / imgLeft.width)
      doc.addImage(imgLeft, 'PNG', 20, 5, maxWidth, leftHeight)

      const addFooter = () => {
        const footerY = 277
        doc.setFillColor(userColor)
        doc.rect(20, footerY, 170, 0.5, 'F')
        doc.setFontSize(6)
        doc.setTextColor(0, 0, 0)
        doc.text(
          `Rufisque Ouest, rond-point SOCABEG vers cité SIPRES - Sortie 9 autoroute à péage Dakar Sénégal Aut. minist. n° 013545-28/03/19`,
          40, footerY + 6
        )
        doc.text(
          `Site web : www.bioram.org Tel. 78 601 09 09 email : contact@bioram.org`,
          60, footerY + 10
        )
        doc.text(`RC/SN-DKR-2019 B 13431 -NINEA 0073347059 2E2`, 80, footerY + 14)
      }
      addFooter()

      doc.setFontSize(12).setFont('helvetica')
      doc.text("LABORATOIRE D'ANALYSES MEDICALES", 65, 10)
      doc.setFontSize(7)
      doc.text('Hématologie – Immuno-Hématologie – Biochimie – Immunologie – Bactériologie – Virologie – Parasitologie', 52, 15)
      doc.text('24H/24 7J/7', 98, 18)
      doc.text('Prélèvement à domicile sur rendez-vous', 85, 21)
      doc.text('Tel. 78 601 09 09 / 33 836 99 98 email : contact@bioram.org', 75, 24)

      doc.setFillColor(userColor).setLineWidth(0.5)
      doc.rect(20, 40, 170, 0.5, 'F')

      // Titre + meta
      let currentY = 50
      doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(0, 0, 0)
      doc.text('DEMANDE DE PAIEMENT', 80, currentY - 3)

      doc.setFontSize(10).setFont('helvetica', 'normal')
      doc.text(`PARTENAIRE : ${demande.partenaireId?.nom || ''}`, 20, currentY + 2)
      doc.setFontSize(8)
      doc.text(`Référence : ${demande.reference || '-'}`, 20, currentY + 7)
      doc.text(
        `Période : du ${fmtDate(demande.dateDebut)} au ${fmtDate(demande.dateFin)}`,
        20, currentY + 12
      )
      doc.text(`Nombre de factures : ${demande.nombreFactures}`, 20, currentY + 17)
      doc.text(
        `Statut : ${demande.statusPayement}${demande.datePayement ? ' le ' + fmtDate(demande.datePayement) : ''}`,
        20, currentY + 22
      )
      doc.text(`Date d'édition : ${fmtDate(new Date())}`, 170, currentY + 7)

      currentY += 32

      // Tableau entete
      doc.setFillColor(userColor).rect(20, currentY, 170, 7, 'F')
      doc.setTextColor(255, 255, 255).setFontSize(9).setFont('helvetica', 'bold')
      doc.text('Date', 25, currentY + 5)
      doc.text('N° Dossier', 55, currentY + 5)
      doc.text('Patient', 95, currentY + 5)
      doc.text('Couverture', 140, currentY + 5)
      doc.text('Somme', 185, currentY + 5, { align: 'right' })
      currentY += 11

      doc.setTextColor(0, 0, 0).setFont('helvetica', 'normal').setFontSize(8)
      // Etiquettes encore existantes (une etiquette supprimee depuis la
      // creation de la demande revient vide).
      const etiquettes = (demande.etiquettes || []).filter(Boolean)
      etiquettes.forEach((e) => {
        if (currentY > 250) {
          doc.addPage()
          addFooter()
          currentY = 30
        }
        const a = e.analyseId
        const patient = a?.userId
          ? `${a.userId.nom || ''} ${a.userId.prenom || ''}`.trim()
          : '-'
        const couv = a?.pourcentageCouverture
        doc.text(fmtDate(e.createdAt), 25, currentY)
        doc.text(String(a?.identifiant || '-'), 55, currentY)
        doc.text(patient.substring(0, 30), 95, currentY)
        doc.text(couv !== undefined && couv !== null ? `${couv}%` : '-', 140, currentY)
        doc.text(fmtCFA(e.sommeAPayer), 185, currentY, { align: 'right' })
        currentY += 7
      })

      // Le bloc total tient sur la meme page (il s'imprimait sur le pied).
      if (currentY + 35 > 270) {
        doc.addPage()
        addFooter()
        currentY = 30
      }
      // Ligne separation totale
      currentY += 3
      doc.setLineWidth(0.5).line(20, currentY, 190, currentY)
      currentY += 8

      // Total
      const total = Number(demande.sommeTotale) || 0
      // Le total et le nombre de factures sont figes a la creation de la
      // demande : prevenir si les factures ont change depuis.
      const sommeLignes = etiquettes.reduce(
        (s, e) => s + (Number(e.sommeAPayer) || 0),
        0
      )
      if (
        etiquettes.length !== Number(demande.nombreFactures) ||
        Math.round(sommeLignes) !== Math.round(total)
      ) {
        alert(
          `Attention : les factures de cette demande ont été modifiées depuis sa création.\n` +
            `Total enregistré : ${fmtCFA(total)} pour ${demande.nombreFactures} facture(s).\n` +
            `Lignes actuelles : ${fmtCFA(sommeLignes)} pour ${etiquettes.length} facture(s).\n` +
            `Le PDF garde le total enregistré.`
        )
      }
      doc.setFont('helvetica', 'bold').setFontSize(12)
      doc.text('TOTAL A PAYER', 25, currentY)
      doc.text(fmtCFA(total), 185, currentY, { align: 'right' })

      currentY += 12
      doc.setFont('helvetica', 'normal').setFontSize(10)
      doc.text(
        doc.splitTextToSize(
          `Arrêtée à la somme de : ${montantEnLettres(total)}`,
          170
        ),
        20,
        currentY
      )

      // Pagination
      const pageCount = doc.internal.getNumberOfPages()
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(9).setTextColor(0, 0, 0)
        doc.text(`${i}/${pageCount}`, 185, 275, { align: 'center' })
      }

      const blob = doc.output('blob')
      const url = URL.createObjectURL(blob)
      if (!window.open(url, '_blank'))
        alert(
          'Le navigateur a bloqué l’ouverture du PDF : autorisez les fenêtres pop-up pour ce site.'
        )
      // Liberee plus tard : la liberer tout de suite pouvait donner un
      // onglet vide et empechait de recharger le PDF.
      setTimeout(() => URL.revokeObjectURL(url), 120000)
    } catch (e) {
      console.error('Erreur génération PDF demande :', e)
      alert("Erreur lors de la génération du PDF.")
    }
  }

  // Bouton : zone tactile de 44px sous 1024px ; sur ordinateur, l'icone
  // seule comme avant.
  return (
    <button
      type="button"
      onClick={generatePDF}
      title="Imprimer la demande de paiement"
      aria-label="Imprimer la demande de paiement"
      className="max-lg:inline-flex max-lg:h-11 max-lg:w-11 max-lg:items-center max-lg:justify-center max-lg:rounded-lg max-lg:border max-lg:border-base-300 max-lg:text-lg"
    >
      <FontAwesomeIcon icon={faFilePdf} />
    </button>
  )
}

GenerateDemandePayementPDF.propTypes = {
  demandeId: PropTypes.string.isRequired,
}

export default GenerateDemandePayementPDF
