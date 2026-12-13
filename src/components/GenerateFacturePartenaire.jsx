// import { useState, useEffect } from 'react';
// import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
// import { faFilePdf } from '@fortawesome/free-solid-svg-icons';
// import jsPDF from 'jspdf';
// import PropTypes from 'prop-types';
// import logoLeft from '../images/bioramlogo.png';
// import logoRight from '../images/logo2.png';

// function GenerateFacturePartenaire({ partner, mois, annee }) {
//   const [user, setUser] = useState({
//     nom: '',
//     prenom: '',
//     adresse: '',
//     email: '',
//     telephone: '',
//     devise: '',
//     logo: '',
//   });

//   const getColorValue = (colorName) => {
//     const colorMap = {
//       rouge: '#FF0000',
//       vert: '#66CDAA',
//       bleu: '#0000FF',
//       jaune: '#FFFF00',
//       orange: '#FFA500',
//       violet: '#800080',
//       rose: '#FFC0CB',
//       marron: '#A52A2A',
//       gris: '#808080',
//       noir: '#000000',
//     };

//     return colorMap[colorName.toLowerCase()] || '#000000';
//   };

//   const getMonthName = (monthNumber) => {
//     const monthNames = [
//       'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
//       'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
//     ];
//     return monthNames[monthNumber - 1] || '';
//   };

//   const generatePDF = async () => {
//     const doc = new jsPDF();
//     const userColor = getColorValue('gris');

//     const loadImage = (src) =>
//       new Promise((resolve, reject) => {
//         const img = new Image();
//         img.onload = () => resolve(img);
//         img.onerror = reject;
//         img.src = src;
//       });

//       function addPageNumbers(doc) {
//         const pageCount = doc.internal.getNumberOfPages() // Obtenir le nombre total de pages

//         for (let i = 1; i <= pageCount; i++) {
//           doc.setPage(i) // Définir la page courante sur laquelle le numéro de page sera ajouté
//           doc.setFontSize(9) // Définir la taille de la police pour le numéro de page
//           doc.setTextColor(0, 0, 0); // Définir la couleur du texte pour le numéro de page
//           // Ajouter le numéro de page au centre du pied de page de chaque page
//           doc.text(` ${i}/${pageCount}`, 185, 275, { align: 'center' })
//         }
//       }

//       const numberToWords = (num) => {
//         const belowTwenty = [
//           'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
//           'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'
//         ];
//         const tens = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];

//         if (num < 20) return belowTwenty[num];
//         if (num < 100) {
//           const unit = num % 10;
//           const ten = Math.floor(num / 10);
//           return tens[ten] + (unit ? '-' + belowTwenty[unit] : '');
//         }
//         if (num < 1000) {
//           const hundred = Math.floor(num / 100);
//           const remainder = num % 100;
//           return belowTwenty[hundred] + ' cent' + (remainder ? ' ' + numberToWords(remainder) : '');
//         }
//         if (num < 1000000) {
//           const thousand = Math.floor(num / 1000);
//           const remainder = num % 1000;
//           return numberToWords(thousand) + ' mille' + (remainder ? ' ' + numberToWords(remainder) : '');
//         }
//         return num.toString();
//       };

//     try {
//       const [imgLeft, imgRight] = await Promise.all([
//         loadImage(logoLeft),
//         loadImage(logoRight),
//       ]);

//       const maxWidth = 30;
//       const leftHeight = maxWidth * (imgLeft.height / imgLeft.width);
//       const rightHeight = maxWidth * (imgRight.height / imgRight.width);

//       doc.addImage(imgLeft, 'PNG', 20, 5, maxWidth, leftHeight);

//       const addFooter = () => {
//         const footerY = 277;
//         doc.setFillColor(userColor);

//         doc.rect(20, footerY, 170, 0.5, 'F');
//         doc.setFontSize(6);
//         doc.setTextColor(0, 0, 0);
//         doc.text(
//           `Rufisque Ouest, rond-point SOCABEG vers cité SIPRES - Sortie 9 autoroute à péage Dakar Sénégal Aut. minist. n° 013545-28/03/19`,
//           40,
//           footerY + 6
//         );
//         doc.text(
//           `Site web : www.bioram.org Tel. +221 78 601 09 09 email : contact@bioram.org`,
//           60,
//           footerY + 10
//         );
//         doc.text(
//           `RC/SN-DKR-2019 B 13431 -NINEA 0073347059 2E2 `,
//           80,
//           footerY + 14
//         );
//       };

//       addFooter();

//       doc.setFontSize(12);
//       doc.setFont('helvetica');
//       doc.text("LABORATOIRE D'ANALYSES MEDICALES", 65, 10);

//       doc.setFontSize(7);
//       doc.setFont('helvetica');
//       doc.text(
//         'Hématologie – Immuno-Hématologie – Biochimie – Immunologie – Bactériologie – Virologie – Parasitologie',
//         52,
//         15
//       );
//       doc.text('24H/24 7J/7', 98, 18);
//       doc.text('Prélèvement à domicile sur rendez-vous', 85, 21);
//       doc.text(
//         'Tel. +221 78 601 09 09 / 33 836 99 98 email : contact@bioram.org',
//         75,
//         24
//       );

//       doc.setFont('helvetica');
//       doc.setTextColor(userColor);

//       doc.setFontSize(14);
//       doc.text('', 105, 30, null, null, 'center');

//       doc.setFillColor(userColor);
//       doc.setLineWidth(0.5);
//       doc.rect(20, 40, 170, 0.5, 'F');
//       doc.setTextColor(0, 0, 0);

//       let currentY = 50;
//       doc.setFontSize(10);
//       doc.setFont('helvetica', 'bold');
//       doc.text(`PARTENAIRE: ${partner.partenaire || ''}`, 20, currentY);
//       doc.setFontSize(8);
//       doc.text(`Nombre de factures: ${partner.count || ''}`, 20, currentY + 10);

//       if (mois && annee) {
//         const moisNom = getMonthName(parseInt(mois, 10));
//         doc.text(`Période: ${moisNom} ${annee}`, 20, currentY + 15);
//       }

//       currentY += 25;

//       doc.setFillColor(userColor);
//       doc.rect(20, currentY, 170, 6, 'F');
//       doc.setTextColor(255, 255, 255);
//       doc.text('Date', 25, currentY + 4);
//       doc.text('Numero Dossier', 50, currentY + 4);
//       doc.text('Couverture', 140, currentY + 4);
//       doc.text('Nom', 80, currentY + 4);
//       doc.text('Prenom', 110, currentY + 4);
//       doc.text('Somme', 175, currentY + 4, { align: 'right' });
//       currentY += 10;

//       doc.setFontSize(8);
//       doc.setTextColor(0, 0, 0);

//       partner.etiquettes.forEach((etiquette) => {
//         if (currentY > 250) {
//           doc.addPage();
//           currentY = 20;
//           addFooter();
//         }
//         const formattedDate = new Date(etiquette.createdAt).toLocaleDateString('fr-FR');
//         doc.text(formattedDate || '', 25, currentY);
//         doc.text(etiquette.analyse.identifiant || '', 50, currentY);
//         doc.text(`${etiquette.pourcentageCouverture || ''}%`, 140, currentY); // Ajout du pourcentage de couverture
//         doc.text(etiquette.analyse.user.nom || '', 80, currentY);
//         doc.text(etiquette.analyse.user.prenom || '', 110, currentY);
//         doc.text(`${etiquette.sommeAPayer || ''}CFA`, 175, currentY, { align: 'right' });
//         currentY += 10;
//       });

//       doc.rect(20, currentY, 170, 0.5, 'F'); // Dessiner une ligne horizontale

//       doc.text(`TOTAL SOMME HT: ${partner.totalSomme || ''}CFA`, 140, currentY + 5);

//       addPageNumbers(doc)
//       const blob = doc.output('blob');
//       const url = URL.createObjectURL(blob);
//       window.open(url, '_blank');
//       URL.revokeObjectURL(url);
//       console.log(partner);
//     } catch (error) {
//       console.error('Erreur lors de la génération du PDF:', error);
//       alert('Une erreur est survenue lors de la génération du PDF.');
//     }
//   };

//   return <FontAwesomeIcon icon={faFilePdf} onClick={generatePDF} />;
// }

// GenerateFacturePartenaire.propTypes = {
//   partner: PropTypes.object.isRequired,
//   mois: PropTypes.string,
//   annee: PropTypes.string,
// };

// export default GenerateFacturePartenaire;

import { useState, useEffect, useRef } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFilePdf } from '@fortawesome/free-solid-svg-icons'
import jsPDF from 'jspdf'
import PropTypes from 'prop-types'
import { montantEnLettres } from '../utils/nombreEnLettres'

// Montant entier avec separateur de milliers (espace ASCII pour jsPDF).
const fmtNumber = (n) =>
  String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
import logoLeft from '../images/bioramlogo.png'
import logoRight from '../images/logo2.png'

function GenerateFacturePartenaire({
  partner,
  mois,
  annee,
  dateDebut,
  dateFin,
  label = 'PARTENAIRE',
}) {
  // Un seul document a la fois (double clic = deux factures, deux demandes
  // de reference).
  const enCours = useRef(false)
  const [user, setUser] = useState({
    nom: '',
    prenom: '',
    adresse: '',
    email: '',
    telephone: '',
    devise: '',
    logo: '',
  })

  const getColorValue = (colorName) => {
    const colorMap = {
      rouge: '#FF0000',
      vert: '#66CDAA',
      bleu: '#0000FF',
      jaune: '#FFFF00',
      orange: '#FFA500',
      violet: '#800080',
      rose: '#FFC0CB',
      marron: '#A52A2A',
      gris: '#808080',
      noir: '#000000',
    }

    return colorMap[colorName.toLowerCase()] || '#000000'
  }

  const getMonthName = (monthNumber) => {
    const monthNames = [
      'Janvier',
      'Février',
      'Mars',
      'Avril',
      'Mai',
      'Juin',
      'Juillet',
      'Août',
      'Septembre',
      'Octobre',
      'Novembre',
      'Décembre',
    ]
    return monthNames[monthNumber - 1] || ''
  }


  const generatePDF = async () => {
    if (enCours.current) return
    enCours.current = true
    try {
      await genererFacture()
    } finally {
      enCours.current = false
    }
  }

  const genererFacture = async () => {
    // Reference de la facture : ENREGISTREE une seule fois par
    // partenaire + periode. A la premiere generation, l'utilisateur la
    // saisit (pre-remplie avec une proposition auto) et elle est
    // sauvegardee cote serveur ; les impressions suivantes reutilisent
    // exactement la meme reference (pas de nouvelle saisie).
    const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
    const userInfo = JSON.parse(localStorage.getItem('userInfo') || 'null')
    const token = userInfo?.token
    const authHeaders = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    }
    const refKey = {
      partenaireId: partner.partenaireId,
      mois: mois || '',
      annee: annee || '',
    }

    let referenceSaisie = ''
    try {
      const params = new URLSearchParams(refKey)
      const res = await fetch(
        `${apiUrl}/api/eti/facture-reference?${params}`,
        { headers: authHeaders }
      )
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      if (data.success && data.data?.reference) {
        referenceSaisie = data.data.reference
      }
    } catch (e) {
      // Sans lecture fiable, on ne redemande pas une reference : celle
      // saisie pourrait differer de celle deja enregistree.
      console.error('Lecture de la référence impossible:', e)
      alert(
        'Impossible de lire la référence de cette facture. Vérifiez la connexion et réessayez.'
      )
      return
    }

    if (!referenceSaisie) {
      const referenceAuto = `${partner.partenaire || ''}-${mois || ''}${annee || ''}`
      const saisie = window.prompt(
        'Référence de la facture (enregistrée définitivement) :',
        referenceAuto
      )
      if (saisie === null) return // annule -> pas de PDF
      referenceSaisie = saisie.trim()
      if (referenceSaisie) {
        try {
          const r = await fetch(`${apiUrl}/api/eti/facture-reference`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({ ...refKey, reference: referenceSaisie }),
          })
          const d = await r.json().catch(() => ({}))
          if (!r.ok || d.success === false) throw new Error('HTTP ' + r.status)
          // Toujours imprimer la reference reellement enregistree (une
          // autre a pu etre enregistree entre-temps).
          if (d.data?.reference) referenceSaisie = d.data.reference
        } catch (e) {
          console.error('Sauvegarde de la référence impossible:', e)
          alert(
            'La référence n’a pas pu être enregistrée : la facture n’est pas générée. Réessayez.'
          )
          return
        }
      }
    }

    const doc = new jsPDF()
    const userColor = getColorValue('gris')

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
      const [imgLeft, imgRight] = await Promise.all([
        loadImage(logoLeft),
        loadImage(logoRight),
      ])

      const maxWidth = 30
      const leftHeight = maxWidth * (imgLeft.height / imgLeft.width)
      const rightHeight = maxWidth * (imgRight.height / imgRight.width)

      doc.addImage(imgLeft, 'PNG', 20, 5, maxWidth, leftHeight)

      const addFooter = () => {
        const footerY = 277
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

      doc.setFont('helvetica')
      doc.setTextColor(userColor)

      doc.setFontSize(14)
      doc.text('', 105, 30, null, null, 'center')

      doc.setFillColor(userColor)
      doc.setLineWidth(0.5)
      doc.rect(20, 40, 170, 0.5, 'F')
      doc.setTextColor(0, 0, 0)

      let currentY = 50
      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.text(`FACTURE`, 90, currentY - 3)
      doc.setFontSize(10)
      doc.text(`${label}: ${partner.partenaire || ''}`, 20, currentY + 2)
      doc.setFontSize(8)

      // MOIS de la facture, juste sous le nom du partenaire : celui du
      // filtre s'il est renseigne, sinon deduit de la premiere etiquette.
      let moisNom = ''
      const jour = (s) => {
        const d = new Date(s + 'T00:00')
        return isNaN(d.getTime()) ? '…' : d.toLocaleDateString('fr-FR')
      }
      if (dateDebut || dateFin) {
        // Filtre par intervalle : imprimer la periode reelle, pas le mois
        // de la premiere ligne.
        doc.text(
          `Période : du ${dateDebut ? jour(dateDebut) : '…'} au ${dateFin ? jour(dateFin) : '…'}`,
          20,
          currentY + 7
        )
      } else if (mois) {
        moisNom = getMonthName(parseInt(mois, 10))
      } else if (partner.etiquettes?.length > 0) {
        const d = new Date(partner.etiquettes[0].createdAt)
        if (!isNaN(d.getTime())) moisNom = getMonthName(d.getMonth() + 1)
      }
      if (moisNom) {
        doc.text(`Mois: ${moisNom}${annee ? ' ' + annee : ''}`, 20, currentY + 7)
      }

      // Reference saisie manuellement au moment de la generation.
      if (referenceSaisie) {
        doc.text(`Référence: ${referenceSaisie}`, 20, currentY + 12)
      }

      doc.text(`Nombre de factures: ${partner.count || ''}`, 20, currentY + 17)
      const today = new Date()
      const formattedDate = today.toLocaleDateString('fr-FR')
      doc.text(`Date: ${formattedDate}`, 170, currentY + 7)

      currentY += 25

      doc.setFillColor(userColor)
      doc.rect(20, currentY, 170, 6, 'F')
      doc.setTextColor(255, 255, 255)
      doc.text('Date', 25, currentY + 4)
      doc.text('Numero Dossier', 50, currentY + 4)
      doc.text('Couverture', 140, currentY + 4)
      doc.text('Nom', 80, currentY + 4)
      doc.text('Prenom', 110, currentY + 4)
      doc.text('Somme', 175, currentY + 4, { align: 'right' })
      currentY += 10

      doc.setFontSize(8)
      doc.setTextColor(0, 0, 0)

      // Lignes par date croissante ; un texte trop long est coupe a la
      // largeur de sa colonne (un nom long recouvrait le prenom).
      const lignes = [...(partner.etiquettes || [])].sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
      )
      const coupe = (s, largeur) =>
        doc.splitTextToSize(String(s || ''), largeur)[0] || ''
      lignes.forEach((etiquette) => {
        if (currentY > 250) {
          doc.addPage()
          currentY = 20
          addFooter()
        }
        const d = new Date(etiquette.createdAt)
        const formattedDate = isNaN(d.getTime())
          ? ''
          : d.toLocaleDateString('fr-FR')
        const couv = etiquette.pourcentageCouverture
        doc.text(formattedDate, 25, currentY)
        doc.text(String(etiquette.analyse?.identifiant || ''), 50, currentY)
        doc.text(couv != null && couv !== '' ? `${couv}%` : '-', 140, currentY)
        doc.text(coupe(etiquette.analyse?.user?.nom, 28), 80, currentY)
        doc.text(coupe(etiquette.analyse?.user?.prenom, 28), 110, currentY)
        doc.text(fmtNumber(etiquette.sommeAPayer), 175, currentY, {
          align: 'right',
        })
        currentY += 10
      })

      // Le bloc total (trait, total, montant en lettres) tient sur la meme
      // page : sinon il s'imprimait sur le pied de page.
      if (currentY + 35 > 270) {
        doc.addPage()
        currentY = 20
        addFooter()
      }
      currentY += 5
      doc.rect(20, currentY, 170, 0.5, 'F') // Dessiner une ligne horizontale
      currentY += 5

      const totalSomme = partner.totalSomme || 0

      doc.setFontSize(12)
      doc.setTextColor(0, 0, 0)
      doc.text(`TOTAL HT: ${fmtNumber(totalSomme)} CFA`, 120, currentY)

      currentY += 10 // Ajustement pour laisser un peu d'espace après la somme en chiffres
      // Sur plusieurs lignes si besoin (un gros montant sortait de la page).
      doc.text(
        doc.splitTextToSize(
          `Arrêtée à la somme de : ${montantEnLettres(totalSomme)}`,
          170
        ),
        20,
        currentY + 5
      )

      addPageNumbers(doc)
      const blob = doc.output('blob')
      const url = URL.createObjectURL(blob)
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

  // Bouton : zone tactile de 44px sous 1024px ; sur ordinateur, l'icone
  // seule comme avant.
  return (
    <button
      type="button"
      onClick={generatePDF}
      aria-label="Facture PDF"
      className="max-lg:inline-flex max-lg:h-11 max-lg:w-11 max-lg:items-center max-lg:justify-center max-lg:rounded-lg max-lg:border max-lg:border-base-300 max-lg:text-lg"
    >
      <FontAwesomeIcon icon={faFilePdf} />
    </button>
  )
}

GenerateFacturePartenaire.propTypes = {
  partner: PropTypes.object.isRequired,
  mois: PropTypes.string,
  annee: PropTypes.string,
  label: PropTypes.string,
}

export default GenerateFacturePartenaire
