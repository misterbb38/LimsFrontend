import { useState, useEffect } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFilePdf } from '@fortawesome/free-solid-svg-icons'
import jsPDF from 'jspdf'
import PropTypes from 'prop-types'
import logoLeft from '../images/bioramlogo.png'
import logoRight from '../images/logo2.png'
import { formatAgeSexe } from '../utils/age'

function GeneratePDFButton({ invoice }) {
  const [user, setUser] = useState({
    nom: '',
    prenom: '',
    adresse: '',
    email: '',
    telephone: '',
    devise: '',
    logo: '',
  })

  // const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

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
        console.log(data)
        setUser({
          nom: data.nom || '',
          prenom: data.prenom || '',
          adresse: data.adresse || '',
          email: data.email || '',
          telephone: data.telephone || '',
          devise: data.devise || '',
          logo: data.logo || '', // Initialiser avec le chemin de l'image stockée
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

  const getColorValue = (colorName) => {
    const colorMap = {
      rouge: '#FF0000', // Rouge
      vert: '#66CDAA', // Vert
      bleu: '#0000FF', // Bleu
      jaune: '#FFFF00', // Jaune
      orange: '#FFA500', // Orange
      violet: '#800080', // Violet
      rose: '#FFC0CB', // Rose
      marron: '#A52A2A', // Marron
      gris: '#808080', // Gris
      noir: '#000000', // Noir
    }

    return colorMap[colorName.toLowerCase()] || '#000000' // Retourne noir par défaut si la couleur n'est pas trouvée
  }

  const generatePDF = async () => {
    const doc = new jsPDF()
    const userColor = getColorValue('gris') // Obtenez la couleur hexadécimale

    // Fonction pour charger une image
    const loadImage = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = src
      })

    function addPageNumbers(doc) {
      const pageCount = doc.internal.getNumberOfPages() // Obtenir le nombre total de pages

      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i) // Définir la page courante sur laquelle le numéro de page sera ajouté
        doc.setFontSize(9) // Définir la taille de la police pour le numéro de page
        doc.setTextColor(0, 0, 0) // Définir la couleur du texte pour le numéro de page
        // Ajouter le numéro de page au centre du pied de page de chaque page
        doc.text(` ${i}/${pageCount}`, 185, 275, { align: 'center' })
      }
    }

    try {
      // Charger les images
      const [imgLeft, imgRight] = await Promise.all([
        loadImage(logoLeft),
        loadImage(logoRight),
      ])

      // Ajout des images
      const maxWidth = 30 // Exemple: 30 unités de largeur dans le PDF
      const leftHeight = maxWidth * (imgLeft.height / imgLeft.width)
      const rightHeight = maxWidth * (imgRight.height / imgRight.width)

      doc.addImage(imgLeft, 'PNG', 20, 5, maxWidth, leftHeight)
      // doc.addImage(imgRight, 'PNG', 160, 5, maxWidth, rightHeight)

      const addFooter = () => {
        const footerY = 277 // Y position for footer adjust if needed
        doc.setFillColor(userColor)

        doc.rect(20, footerY, 170, 0.5, 'F')
        doc.setFontSize(6)
        doc.setTextColor(0, 0, 0)
        doc.text(
          `Rufisque Ouest, rond-point SOCABEG vers cité SIPRES - Sortie 9 autoroute à péage Dakar Sénégal Aut. minist. n° 013545-28/03/19`,
          40,
          footerY + 6
        )
        doc.text(
          `Site web : www.bioram.org Tel. +221 78 601 09 09 email : contact@bioram.org`,
          60,
          footerY + 10
        )
        doc.text(
          `RC/SN-DKR-2019 B 13431 -NINEA 0073347059 2E2 `,
          80,
          footerY + 14
        )
      }

      // Ajouter le pied de page à la première page
      addFooter()

      doc.setFontSize(12)
      doc.setFont('helvetica')
      doc.text("LABORATOIRE D'ANALYSES MEDICALES", 65, 10)

      doc.setFontSize(7)
      doc.setFont('helvetica')
      doc.text(
        'Hématologie – Immuno-Hématologie – Biochimie – Immunologie – Bactériologie – Virologie – Parasitologie',
        52,
        15
      )
      doc.text('24H/24 7J/7', 98, 18)
      doc.text('Prélèvement à domicile sur rendez-vous', 85, 21)
      doc.text(
        'Tel. +221 78 601 09 09 / 33 836 99 98 email : contact@bioram.org',
        75,
        24
      )
      // doc.addImage(imgLeft, 'PNG', 20, 5, maxWidth, leftHeight)

      //doc.addImage(imgLeft, 'PNG', 20, 5, 35, 30)
      // doc.addImage(imgRight, 'PNG', 140, 5, 60, 30)

      doc.setFont('helvetica')
      doc.setTextColor(userColor)

      doc.setFontSize(14)
      doc.text('', 105, 30, null, null, 'center')

      doc.setFillColor(userColor) // Définit la couleur de remplissage
      doc.setLineWidth(0.5) // Définit l'épaisseur de la ligne à 1
      doc.rect(20, 30, 170, 0.5, 'F') // Position X, Position Y, Largeur, Hauteur, Type de remplissage
      doc.setTextColor(0, 0, 0) // Réinitialise la couleur du texte à noir

      // Informations du client
      let currentY = 40 // Mise à jour pour utiliser currentY pour la position initiale
      doc.setFontSize(12) // Titre FACTURE légèrement plus grand
      doc.setFont('helvetica', 'bold') // Définissez la police en Helvetica et le style en gras
      // Le mot FACTURE est placé un peu plus haut et centré sur la page
      doc.text('FACTURE', 105, currentY - 2, null, null, 'center')
      doc.setFontSize(8)
      // doc.text(`Informations du patient`, 130, currentY)
      doc.text(`Nº Dossier: ${invoice?.identifiant}`, 135, currentY + 7)
      doc.text(
        `Nom: ${String(invoice.userId?.prenom || '').toUpperCase()} ${String(invoice.userId?.nom || '').toUpperCase()}`,
        135,
        currentY + 12
      )

      // Type de tarif EFFECTIF : partenaire assurance/ipm/sococim, ou
      // 'clinique' si l'analyse est rattachee a une clinique partenaire
      // (sinon paf). Corrige la facture qui affichait "paf" et le tarif PAF
      // pour une analyse clinique.
      const effectiveType =
        invoice.partenaireId?.typePartenaire ||
        (invoice.cliniquePartenaireId ? 'clinique' : null)

      // Nom du partenaire a afficher dans "Nature" : nom de la clinique,
      // de l'assurance ou de l'IPM. 'paf' si aucun partenaire (patient direct).
      const partenaireNom =
        invoice.partenaireId?.nom ||
        invoice.cliniquePartenaireId?.nom ||
        'paf'

      // Age + sexe combines au format "27 ans / F" (sexe omis si
      // inconnu/absent, age omis si indisponible).
      const ageSexeDisplay = formatAgeSexe(
        invoice.userId.dateNaissance,
        invoice.userId.age,
        invoice.userId.sexe
      )

      doc.text(`Âge: ${ageSexeDisplay}`, 135, currentY + 17)

      doc.text(`Tel: ${invoice.userId.telephone || ''}`, 135, currentY + 22)

      // En-tête de la facture
      doc.setFontSize(9)
      doc.setFont('helvetica') // Définissez la police en Helvetica et le style en gras
      // doc.text(`${user.nomEntreprise}`, 30, currentY)
      // doc.text(`Informations generale`, 30, currentY)

      doc.text(`NIP: ${invoice?.userId.nip || ''}`, 35, currentY + 7)
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(8)
      doc.setFont('helvetica')
      const date = new Date(invoice?.createdAt)
      const formattedDate =
        date.getDate().toString().padStart(2, '0') +
        '/' +
        (date.getMonth() + 1).toString().padStart(2, '0') +
        '/' + // Les mois commencent à 0
        date.getFullYear()

      // Avant d'ajouter le texte, définissez la police sur 'bold' pour la partie "Date:"
      doc.setFont('helvetica')
      doc.text('Date: ', 35, currentY + 12)

      // Calculez la largeur du texte "Date:" pour positionner correctement la date elle-même
      const dateLabelWidth = doc.getTextWidth('Date: ')

      // Réinitialisez la police en style normal pour la date réelle
      doc.setFont('helvetica', 'bold')
      doc.text(formattedDate, 35 + dateLabelWidth, currentY + 12)

      doc.text(
        `Nature: ${partenaireNom} `,
        35,
        currentY + 17
      )
      doc.setFont('helvetica', 'normal')

      // En-tête des articles avec fond vert
      currentY += 37 // Adjust for marginBottom and header height
      doc.setFillColor(userColor)
      doc.rect(20, currentY, 170, 6, 'F')
      // Vérifie si 'typePartenaire' est 'ipm' ou 'assurance'
      if (
        effectiveType === 'ipm' ||
        effectiveType === 'assurance' ||
        effectiveType === 'sococim'
      ) {
        doc.setTextColor(255, 255, 255)
        doc.text('Analyse', 42, currentY + 4)
        doc.text('B', 110, currentY + 4) // Afficher si 'ipm' ou 'assurance'
        doc.text('Total', 166, currentY + 4)
        currentY += 10
      } else {
        // Ajustez l'affichage si 'typePartenaire' est différent de 'ipm' et 'assurance'
        doc.setTextColor(255, 255, 255)
        doc.text('Analyse', 42, currentY + 4)
        // Notez que 'Coeficiant B' n'est pas affiché dans ce cas
        doc.text('Total', 166, currentY + 4) // Ajuster la position si nécessaire
        currentY += 10
      }

      doc.setFontSize(8)
      doc.setTextColor(0, 0, 0)

      let totalCoefB = 0 // Initialiser le total des coeficiantB

      invoice?.tests.forEach((test, index) => {
        // Assurez-vous que test n'est pas undefined
        if (!test) return
        // Votre logique existante ici pour afficher les détails de chaque test...

        // Additionner les coeficiantB si le type de partenaire est "ipm" ou "assurance"....
        if (
          ['ipm', 'assurance', 'sococim'].includes(
            effectiveType
          )
        ) {
          totalCoefB += test.coeficiantB || 0 // Ajouter le coeficiantB à totalCoefB, en assumant 0 si non spécifié
        }

        const testTextHeight = doc.splitTextToSize(test.nom, 50).length * 3
        const testHeight = testTextHeight + 3 // Ajouter une marge

        if (currentY + testHeight > 250) {
          doc.addPage()
          currentY = 20 // Réinitialiser la position Y après l'ajout d'une page
          addFooter() // Fonction à définir pour ajouter un pied de page
        }

        const textY = currentY

        // Choix du prix selon le type de partenaire
        let prixChoisi = test.prixPaf // Valeur par défaut si aucune correspondance n'est trouvée
        let afficherCoefB = false // Détermine si le coefficient B doit être affiché

        if (
          effectiveType === 'assurance' &&
          test.prixAssurance !== undefined
        ) {
          prixChoisi = test.prixAssurance
          afficherCoefB = true // Afficher CoefB pour 'assurance'
        } else if (
          effectiveType === 'ipm' &&
          test.prixIpm !== undefined
        ) {
          prixChoisi = test.prixIpm
          afficherCoefB = true // Afficher CoefB pour 'ipm'
        } else if (
          effectiveType === 'sococim' &&
          test.prixSococim !== undefined
        ) {
          prixChoisi = test.prixSococim
          afficherCoefB = true // Afficher CoefB pour 'ipm'
        } else if (
          effectiveType === 'clinique' &&
          test.prixClinique !== undefined
        ) {
          prixChoisi = test.prixClinique
        } else if (test.PrixPaf !== undefined) {
          prixChoisi = test.prixPaf
        }

        prixChoisi = prixChoisi || 0 // S'assurer que prixChoisi a une valeur par défaut

        // Affichage des informations du test
        doc.setFontSize(8)
        doc.text(doc.splitTextToSize(test.nom, 50), 30, textY) // Nom du test

        if (afficherCoefB) {
          const coeficiantB = test.coeficiantB ?? '' // jamais « undefined » imprime
          doc.text(`${coeficiantB}`, 110, textY) // Afficher Coefficient B si afficherCoefB est true
        }

        // Calculer et afficher total
        if (
          ['ipm', 'assurance', 'sococim'].includes(
            effectiveType
          ) ||
          effectiveType == null
        ) {
          const total = prixChoisi * (test.coeficiantB || 1) // Assumer coeficiantB de 1 si non spécifié
          doc.text(`${total.toFixed(0)}`, 166, textY)
        } else {
          const total = prixChoisi
          doc.text(`${total.toFixed(0)}`, 166, textY)
        }

        currentY += testHeight // Mise à jour de Y pour le prochain test

        if (index < invoice.tests.length - 1) {
          doc.setDrawColor(0)
          // doc.line(20, currentY + 2, 190, currentY + 2) // Ligne de séparation
          currentY += 2 // Espacer pour le prochain test
        }
      })

      // Vérification pour l'ajout d'une page avant le total et les informations bancaires
      if (currentY > 250) {
        doc.addPage()
        currentY = 25 // Réinitialiser la position Y pour le contenu de la nouvelle page
        addFooter()
      }

      // Total
      doc.setFontSize(8)
      currentY += 5

      // === Déterminer à l'avance ce qu'il y a à afficher dans chaque bloc ===
      const pc1Count = invoice.pc1 > 0 ? Math.round(invoice.pc1 / 2000) : 0
      const pc2Count = invoice.pc2 > 0 ? Math.round(invoice.pc2 / 4000) : 0
      const hasDeplacement = invoice.deplacement > 0
      const isPartenaireB = (
        effectiveType === 'ipm' ||
        effectiveType === 'assurance' ||
        effectiveType === 'sococim'
      )
      const showTotalB = isPartenaireB
      const showMontantHT = !isPartenaireB
      // Montant HT affiche : pour une clinique, le patient ne paie rien au
      // guichet (prixPatient = 0), c'est la clinique qui regle la totalite.
      // On affiche donc le prix total. Sinon (patient direct/paf) on garde
      // la part patient.
      const montantHT =
        effectiveType === 'clinique' ? invoice.prixTotal : invoice.prixPatient
      // La remise n'est appliquee par le serveur que si son type est
      // renseigne, et jamais pour une clinique (part patient nulle) : ne pas
      // imprimer une remise qui n'a pas eu d'effet.
      const hasReduction =
        invoice.reduction > 0 &&
        !!invoice.typeReduction &&
        effectiveType !== 'clinique'

      const hasAjustements =
        pc1Count > 0 || pc2Count > 0 || hasDeplacement || showTotalB
      const hasTotaux = showMontantHT || hasReduction

      // === BLOC AJUSTEMENTS (PC1, PC2, Déplacement, Total B) ===
      // Les lignes d'encadrement ne sont tracées QUE si le bloc a du contenu
      if (hasAjustements) {
        doc.setDrawColor(0)
        doc.setLineWidth(0.1)
        doc.line(20, currentY, 190, currentY) // ligne du haut

        currentY += 5

        for (let i = 0; i < pc1Count; i++) {
          doc.text(`PC1: 2000 CFA`, 35, currentY)
          currentY += 5
        }

        for (let i = 0; i < pc2Count; i++) {
          doc.text(`PC2: 4000 CFA`, 35, currentY)
          currentY += 5
        }

        if (hasDeplacement) {
          doc.text(`Déplacement: ${invoice.deplacement} CFA`, 35, currentY)
          currentY += 5
        }

        if (showTotalB) {
          doc.text(`Total B: ${totalCoefB.toFixed(0)}`, 97, currentY)
          currentY += 5
        }

        currentY += 2
        doc.line(20, currentY, 190, currentY) // ligne du bas
        currentY += 2
      }

      // === BLOC TOTAUX (MONTANT TOTAL HT + Remise) ===
      // Idem : lignes tracées uniquement si le bloc a du contenu
      if (hasTotaux) {
        doc.setDrawColor(0)
        doc.setLineWidth(0.1)
        doc.line(20, currentY, 190, currentY) // ligne du haut

        currentY += 5

        if (showMontantHT) {
          doc.setFont('helvetica', 'bold')
          doc.text(
            `MONTANT TOTAL HT: ${montantHT.toFixed(0)} `,
            122,
            currentY
          )
        }

        doc.setFont('helvetica', 'normal')

        if (hasReduction) {
          const reductionSuffix =
            invoice.typeReduction === 'montant' ? 'CFA' : '%'
          const reductionText = `Remise: ${invoice.reduction.toFixed(0)} ${reductionSuffix}`
          doc.text(reductionText, 35, currentY)
        }

        currentY += 2
        doc.line(20, currentY, 190, currentY) // ligne du bas
        currentY += 2
      }
      // Dernière ligne verte
      // Place necessaire sous la liste : tableau des totaux (assurance, IPM,
      // Sococim) et lignes Reliquat / Acompte. Sans cette reserve, ils
      // s'imprimaient sur le pied de page des longues factures.
      const placeTotaux =
        (['ipm', 'assurance', 'sococim'].includes(effectiveType) ? 30 : 8) +
        (invoice.statusPayement === 'Reliquat' ? 12 : 0)
      if (currentY + placeTotaux > 272) {
        doc.addPage()
        currentY = 10
        addFooter()
      }

      // Vérifie si 'typePartenaire' est 'ipm' ou 'assurance'
      if (
        effectiveType === 'ipm' ||
        effectiveType === 'assurance' ||
        effectiveType === 'sococim'
      ) {
        // Coordonnées initiales
        let startX = 25 // Position de départ X
        let startY = currentY + 5 // Position de départ Y, ajusté selon votre description
        let tableWidth = 160 // Largeur totale du tableau
        let cellHeight = 6 // Hauteur de chaque ligne

        // Titres des colonnes pour la deuxième ligne
        let columnTitles = [
          'Total',
          'Prix total',
          'Part assureur',
          'Part patient',
        ]

        // Valeurs pour la troisième ligne
        let values = [
          'Total en Cfa (Xof)',
          `${(Number(invoice.prixTotal) || 0).toFixed(0)} `,
          `${(Number(invoice.prixPartenaire) || 0).toFixed(0)} `,
          `${(Number(invoice.prixPatient) || 0).toFixed(0)} `,
        ]

        // Largeur des colonnes (diviser la largeur totale par le nombre de colonnes)
        let columnWidth = tableWidth / columnTitles.length

        // Dessiner la première ligne du tableau avec "Total médical" centré
        doc.setFillColor(userColor) // Couleur de fond pour la première ligne
        doc.rect(startX, startY, tableWidth, cellHeight, 'F') // Rectangle de fond
        doc.setTextColor(255, 255, 255) // Texte en blanc
        doc.text(
          'Total actes médicaux',
          startX + tableWidth / 2,
          startY + cellHeight / 2,
          { align: 'center' }
        )
        doc.setTextColor(0, 0, 0) // Réinitialiser la couleur du texte pour le reste

        // Passer à la ligne suivante pour les titres
        startY += cellHeight

        // Dessiner les titres des colonnes
        columnTitles.forEach((title, index) => {
          doc.text(
            title,
            startX + columnWidth * index + columnWidth / 2,
            startY + cellHeight / 2,
            { align: 'center' }
          )
        })

        // Passer à la ligne suivante pour les valeurs
        startY += cellHeight

        // Dessiner les valeurs dans leurs colonnes respectives
        values.forEach((value, index) => {
          doc.text(
            value,
            startX + columnWidth * index + columnWidth / 2,
            startY + cellHeight / 2,
            { align: 'center' }
          )
        })

        // Mettre à jour currentY pour la position future dans le document
        currentY = startY + cellHeight

        // Mise à jour de startY pour la ligne de pourcentage pour éviter le chevauchement
        startY += cellHeight * 1.5 // Ajoutez un espace supplémentaire avant de dessiner les pourcentages

        // Dessiner la ligne des pourcentages sous les montants
        // La colonne pour 'Total' reste vide pour les pourcentages
        doc.text('', startX + columnWidth * 0.5, startY, { align: 'center' }) // Ajout de 'Pourcentage' sous 'Prix total'
        doc.text('100%', startX + columnWidth * 1.5, startY, {
          align: 'center',
        }) // Pourcentage du prix total
        doc.text(
          `${invoice.pourcentageCouverture}%`,
          startX + columnWidth * 2.5,
          startY,
          { align: 'center' }
        ) // Pourcentage de la part de l'assureur
        doc.text(
          `${100 - invoice.pourcentageCouverture}%`,
          startX + columnWidth * 3.5,
          startY,
          { align: 'center' }
        ) // Pourcentage de la part du patient

        // Ajustement de currentY pour continuer le document après cette ligne
        // Assurez-vous d'ajouter suffisamment d'espace après les pourcentages pour éviter tout chevauchement avec le contenu suivant
        currentY = startY + cellHeight / 2 + 10 // Ajoutez un espace supplémentaire après la ligne des pourcentages

        // Ajustement de currentY pour continuer le document après cette ligne
        currentY = startY + cellHeight
      }

      // Afficher le reliquat si l'état de la facture est "Reliquat"
      if (invoice.statusPayement === 'Reliquat') {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        currentY += 5 // Ajuster la position Y pour le reliquat
        doc.text(
          `Reliquat: ${(Number(invoice?.reliquat) || 0).toFixed(0)} CFA`,
          138,
          currentY
        )

        currentY += 5

        doc.text(
          `Acompte: ${(Number(invoice?.avance) || 0).toFixed(0)} CFA`,
          138,
          currentY
        )
      }
      currentY += 10

      // Statut "Facture Payée / Impayée / sous Reliquat" :
      // Dessiné comme un TAMPON OBLIQUE à l'intérieur du tableau,
      // centré entre les colonnes "B" (x=110) et "Total" (x=166),
      // toujours sur la PREMIÈRE page quelle que soit la longueur du tableau.
      const text =
        invoice.statusPayement === 'Prise en charge'
          ? 'Prise en charge' // partenaire a 100% : pas de prefixe "Facture"
          : invoice.statusPayement === 'Reliquat'
            ? `Facture sous ${invoice.statusPayement}`
            : `Facture ${invoice.statusPayement}`

      // Mémoriser la page courante pour y revenir ensuite
      const pageAvantStatut = doc.internal.getCurrentPageInfo().pageNumber
      doc.setPage(1)

      // Style tampon : grand, gras, gris pour effet filigrane
      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(150, 150, 150)

      // Position : centre entre B (x=110) et Total (x=166) => x=138
      // Y au milieu de la zone visible du tableau sur la 1ère page
      // Angle oblique de 30 degrés (anti-horaire)
      doc.text(text, 138, 150, { align: 'center', angle: 30 })

      // Réinitialiser la couleur et revenir sur la page courante
      doc.setTextColor(0, 0, 0)
      doc.setPage(pageAvantStatut)

      // (Ancien addPage si currentY > 250 supprime : il poussait la mise en
      // garde sur une page 2 vide. La logique ci-dessous decide elle-meme
      // si une nouvelle page est necessaire.)

      // Avant d'ajouter la mise en garde, assurez-vous qu'il y a assez d'espace pour elle et le pied de page
      // Calculez l'espace nécessaire pour la mise en garde
      // Conversion de la date de récupération au format souhaité

      let miseEnGarde = `Facture à ramener au retrait des résultats. `
      // Vérifier si le type de partenaire est différent de "clinique"
      if (effectiveType !== 'clinique') {
        // Vérifier si la date de récupération est définie
        if (invoice.dateDeRecuperation) {
          const dateDeRecuperation = new Date(invoice.dateDeRecuperation)
          const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
            hour12: false, // Utiliser le format 24h
          }
          const formattedDateDeRecuperation = dateDeRecuperation.toLocaleString(
            'fr-FR',
            options
          ) // Ajustez 'fr-FR' au besoin

          // Ajouter la date formatée avec l'heure à la mise en garde
          miseEnGarde += `\nRésultats à récupérer le ${formattedDateDeRecuperation}`
        }

        // Mise en garde : toujours sur la derniere page non-vide (jamais sur
        // une page blanche). On la place de preference juste au-dessus du pied
        // de page ; si le contenu est deja descendu trop bas, on l'inscrit
        // simplement sous ce contenu pour eviter de creer une page vide.
        doc.setFont('helvetica', 'bolditalic')
        doc.setFontSize(11) // Taille explicite pour lisibilité
        const miseEnGardeWrapped = doc.splitTextToSize(miseEnGarde, 180)
        const miseEnGardeHeight = miseEnGardeWrapped.length * 6 // ~6mm/ligne a fontSize 11

        // Position ideale : 5mm au-dessus du pied de page (~y=277)
        let miseEnGardeY = 277 - miseEnGardeHeight - 5

        // Si le contenu existant chevauche la zone ideale, on rabaisse juste
        // sous le contenu (toujours sur la page courante).
        if (currentY > miseEnGardeY) {
          miseEnGardeY = currentY + 3
        }

        // Cas extreme : si la mise en garde ne tient meme plus sur la page
        // courante, on en cree une nouvelle (rarissime).
        if (miseEnGardeY + miseEnGardeHeight > 275) {
          doc.addPage()
          addFooter()
          miseEnGardeY = 20
        }

        doc.text(miseEnGardeWrapped, 20, miseEnGardeY)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9) // Restaurer la taille par defaut
      }

      // Continuer avec la logique de création du PDF comme avant

      currentY += 20 // Espace avant les informations bancaires
      addPageNumbers(doc)
      const blob = doc.output('blob')
      // Créez une URL à partir du blob
      const url = URL.createObjectURL(blob)
      // Ouvrez le PDF dans un nouvel onglet
      if (!window.open(url, '_blank'))
        alert(
          'Le navigateur a bloqué l’ouverture du PDF : autorisez les fenêtres pop-up pour ce site.'
        )
      // Liberee plus tard : la liberer tout de suite pouvait donner un
      // onglet vide et empechait de recharger le PDF.
      setTimeout(() => URL.revokeObjectURL(url), 120000)
    } catch (error) {
      console.error('Erreur lors de la génération du PDF:', error)
      alert('Une erreur est survenue lors de la génération du PDF.')
    }
  }

  return <FontAwesomeIcon icon={faFilePdf} onClick={generatePDF} />
}

GeneratePDFButton.propTypes = {
  invoice: PropTypes.object.isRequired,
}

export default GeneratePDFButton
