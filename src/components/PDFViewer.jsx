// import React, { useEffect, useRef } from 'react'
// import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
// import { faEnvelope, faPrint, faDownload } from '@fortawesome/free-solid-svg-icons'
// import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
// import { useLocation } from 'react-router-dom'

// const PDFViewer = () => {
//   const location = useLocation()
//   const { pdfBlobUrl } = location.state || {}

//   const iframeRef = useRef(null)

//   const handleEmailShare = () => {
//     if (pdfBlobUrl) {
//       const subject = encodeURIComponent("Here is the PDF document")
//       const body = encodeURIComponent("Please find the attached PDF document.")
//       const mailtoLink = `mailto:?subject=${subject}&body=${body}&attachment=${pdfBlobUrl}`
//       window.location.href = mailtoLink
//     } else {
//       alert('Le PDF n\'est pas prêt à être partagé.')
//     }
//   }

//   const handlePrint = () => {
//     if (iframeRef.current) {
//       iframeRef.current.contentWindow.print()
//     } else {
//       alert('Le PDF n\'est pas prêt à être imprimé.')
//     }
//   }

//   useEffect(() => {
//     if (!pdfBlobUrl) {
//       alert('Le PDF n\'a pas été généré correctement.')
//     }
//   }, [pdfBlobUrl])

//   return (
//     <div className=" bg-base-100">
//          {/* <NavigationBreadcrumb pageName="Resultats" /> */}
//       <div className="pdf-toolbar">
//         <button className="btn btn-primary ml-1 mb-1" onClick={handlePrint}>
//           <FontAwesomeIcon icon={faPrint} />
//         </button>
//         {/* <button className="btn btn-secondary" onClick={handleEmailShare}>
//           <FontAwesomeIcon icon={faEnvelope} /> Partager par Email
//         </button> */}
//         <a href={pdfBlobUrl} download="document.pdf" className="btn btn-success ml-1 mb-1">
//           <FontAwesomeIcon icon={faDownload} />
//         </a>
//       </div>
//       {pdfBlobUrl ? (
//         <iframe
//           ref={iframeRef}
//           src={pdfBlobUrl}
//           width="100%"
//           height="800px"
//           title="PDF Viewer"
//         ></iframe>
//       ) : (
//         <p>Chargement du PDF...</p>
//       )}
//     </div>
//   )
// }

// export default PDFViewer

import React, { useEffect, useRef } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faEnvelope,
  faPrint,
  faDownload,
} from '@fortawesome/free-solid-svg-icons'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import { useLocation } from 'react-router-dom'

const PDFViewer = () => {
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  // N'afficher qu'un PDF genere par l'application elle-meme (adresse blob de
  // ce site) : la page est publique et l'adresse vient de l'URL, une adresse
  // « javascript: » y aurait ete executee avec la session de l'utilisateur.
  const brut = searchParams.get('pdfBlobUrl')
  const pdfBlobUrl =
    brut && brut.startsWith(`blob:${window.location.origin}/`) ? brut : null

  const iframeRef = useRef(null)

  const handleEmailShare = () => {
    if (pdfBlobUrl) {
      const subject = encodeURIComponent('Here is the PDF document')
      const body = encodeURIComponent('Please find the attached PDF document.')
      const mailtoLink = `mailto:?subject=${subject}&body=${body}&attachment=${pdfBlobUrl}`
      window.location.href = mailtoLink
    } else {
      alert("Le PDF n'est pas prêt à être partagé.")
    }
  }

  const handlePrint = () => {
    if (iframeRef.current) {
      iframeRef.current.contentWindow.print()
    } else {
      alert("Le PDF n'est pas prêt à être imprimé.")
    }
  }

  useEffect(() => {
    if (!pdfBlobUrl) {
      alert("Le PDF n'a pas été généré correctement.")
    }
  }, [pdfBlobUrl])

  return (
    // Telephone et tablette : la visionneuse occupe tout l'ecran (barre
    // d'outils en haut, document dans la hauteur restante).
    <div className=" bg-base-100 max-lg:flex max-lg:h-screen max-lg:h-[100dvh] max-lg:flex-col">
      {/* <NavigationBreadcrumb pageName="Resultats" /> */}
      <div className="pdf-toolbar max-lg:shrink-0">
        <button
          className="btn btn-primary ml-1 mb-1 mt-1"
          onClick={handlePrint}
          aria-label="Imprimer"
        >
          <FontAwesomeIcon icon={faPrint} />
        </button>
        <a
          href={pdfBlobUrl}
          download="document.pdf"
          className="btn btn-success ml-1 mb-1 mt-1"
          aria-label="Télécharger"
        >
          <FontAwesomeIcon icon={faDownload} />
        </a>
      </div>
      {pdfBlobUrl ? (
        <iframe
          ref={iframeRef}
          src={pdfBlobUrl}
          width="100%"
          height="800px"
          title="PDF Viewer"
          className="max-lg:min-h-0 max-lg:flex-1"
        ></iframe>
      ) : (
        <p className="max-lg:p-4">Chargement du PDF...</p>
      )}
    </div>
  )
}

export default PDFViewer
