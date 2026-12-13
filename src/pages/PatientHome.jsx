import { useState, useEffect } from 'react'
import EditAnalyseButton from '../components/EditAnalyseButton'
import GeneratePDFButton from '../components/GeneratePDFButton'
import GenerateResultatButton from '../components/GenerateResultatButton'
import ViewAnalyseButton from '../components/ViewAnalyseButton'
import FiltreAnalyse from '../components/AnalyseFilter'
import DeleteAnalyseButton from '../components/DeleteAnalyseButton'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import CurrencySelector from '../components/CurrencySelector' // Importez le nouveau composant
import Chatbot from '../components/Chatbot'
import { faDownload } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { Pagination } from '../components/ui'

// Sous 1024px (liste en cartes) : chaque action devient une rangee
// « libelle : bouton », le libelle venant de data-label comme pour les autres
// rangees de la carte. Sur ordinateur le conteneur s'efface (contents).
const rangeeAction =
  'lg:contents max-lg:flex max-lg:min-h-[2.75rem] max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:before:shrink-0 max-lg:before:text-xs max-lg:before:font-semibold max-lg:before:uppercase max-lg:before:tracking-[0.02em] max-lg:before:text-base-content/60 max-lg:before:content-[attr(data-label)]'

function PatientHome() {
  const [allFactures, setAllFactures] = useState([])
  const [displayedFactures, setDisplayedFactures] = useState([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  // Mapping des statuts aux classes de couleur de DaisyUI
  const statusBadgeClasses = {
    Création: 'badge badge-info text-white font-bold', // Bleu pour "Création "
    'En attente': 'badge badge-warning text-white font-bold', // Jaune pour "En attente"
    Approuvé: 'badge badge-success text-white font-bold', // Vert pour "Approuvé"
    'Échantillon collecté': 'badge badge-primary text-white font-bold', // Bleu foncé pour "Échantillon collecté"
    'Livré au laboratoire': 'badge badge-accent text-white font-bold', // Cyan ou une couleur spécifique pour "Livré au laboratoire"
    Fait: 'badge badge-success text-white font-bold', // Vert pour "Fait"
    Annulé: 'badge badge-error text-white font-bold', // Rouge pour "Annulé"
    Validé: 'badge badge-success text-white font-bold', // Rouge pour "Validé"
  }

  const facturesPerPage = 8

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  // Fonction pour rafraîchir les factures
  const refreshFactures = async () => {
    setLoading(true)
    await fetchFactures()
  }

  useEffect(() => {
    fetchFactures()
  }, [])

  const fetchFactures = async () => {
    try {
      // Récupérer le token de l'utilisateur stocké localement
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token

      const response = await fetch(`${apiUrl}/api/analyse/patient`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`, // Ajouter l'en-tête d'autorisation avec le token
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()
      if (data.success) {
        const facturesFiltrees = data.data.sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        ) // Tri par date décroissante
        setAllFactures(facturesFiltrees)
        setDisplayedFactures(facturesFiltrees)
        setErreur('')
      } else {
        // Refus ou panne : le dire, au lieu d'un tableau vide.
        setErreur(data.message || 'Impossible de charger vos analyses.')
      }
      setLoading(false)
    } catch (error) {
      console.error('Erreur:', error)
      setErreur('Impossible de joindre le serveur. Vérifiez votre connexion.')
      setLoading(false)
    }
  }

  // const handleFilter = (filters) => {
  //   setLoading(true)

  //   const filteredFactures = allFactures.filter((facture) => {
  //     // Filtrage par nom du client
  //     if (
  //       filters.name &&
  //       !facture.userId.prenom
  //         .toLowerCase()
  //         .includes(filters.name.toLowerCase())
  //     ) {
  //       return false
  //     }

  //     // Filtrage par date
  //     if (
  //       filters.date &&
  //       new Date(facture.createdAt).toLocaleDateString() !==
  //         new Date(filters.date).toLocaleDateString()
  //     ) {
  //       return false
  //     }

  //     // Filtrage par identifiant
  //     // if (
  //     //   filters.identifiant &&
  //     //   !facture.identifiant.includes(filters.identifiant)
  //     // ) {
  //     //   return false
  //     // }
  //     // Filtrage par statut
  //     // Filtrage par statut
  //     if (
  //       filters.status &&
  //       facture.historiques[facture.historiques.length - 1].status !==
  //         filters.status
  //     ) {
  //       return false
  //     }

  //     return true
  //   })

  //   setDisplayedFactures(filteredFactures)
  //   setCurrentPage(1)
  //   setLoading(false)
  // }
  const handleFilter = (filters) => {
    setLoading(true)

    const filteredFactures = allFactures.filter((facture) => {
      let match = true // Initialise comme true; la facture correspond aux filtres jusqu'à preuve du contraire.

      // Filtrage par nom (si spécifié)
      if (
        filters.name &&
        !facture.userId.prenom
          .toLowerCase()
          .includes(filters.name.toLowerCase())
      ) {
        match = false
      }

      // NIP filter
      if (
        filters.nip &&
        (!facture.userId?.nip ||
          !facture.userId?.nip.toString().includes(filters.nip))
      ) {
        match = false
      }

      // identifiant filter
      if (
        filters.identifiant &&
        (!facture.identifiant ||
          !facture.identifiant.toString().includes(filters.identifiant))
      ) {
        match = false
      }

      if (
        filters.telephone &&
        !facture.userId.telephone
          .toLowerCase()
          .includes(filters.telephone.toLowerCase())
      ) {
        match = false
      }

      // Filtrage par date (si spécifiée)
      if (
        filters.date &&
        new Date(facture.createdAt).toLocaleDateString() !==
          new Date(filters.date).toLocaleDateString()
      ) {
        match = false
      }

      // Filtrage par statut (si spécifié)
      const lastStatus =
        facture.historiques.length > 0
          ? facture.historiques[facture.historiques.length - 1].status
          : ''
      if (filters.status && lastStatus !== filters.status) {
        match = false
      }

      return match // Retourne true si la facture passe tous les filtres applicables.
    })

    setDisplayedFactures(filteredFactures)
    setCurrentPage(1)
    setLoading(false)
  }

  function formatDate(date) {
    const d = new Date(date)
    const pad = (num) => (num < 10 ? '0' + num : num)

    const day = pad(d.getDate())
    const month = pad(d.getMonth() + 1) // Les mois sont basés sur 0
    const year = d.getFullYear()
    const hours = pad(d.getHours())
    const minutes = pad(d.getMinutes())
    const seconds = pad(d.getSeconds())

    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`
  }

  const indexOfLastFacture = currentPage * facturesPerPage
  const indexOfFirstFacture = indexOfLastFacture - facturesPerPage
  const currentFactures = displayedFactures.slice(
    indexOfFirstFacture,
    indexOfLastFacture
  )
  const totalPageCount = Math.ceil(displayedFactures.length / facturesPerPage)

  const paginate = (pageNumber) => setCurrentPage(pageNumber)

  // Récupérer les informations de l'utilisateur stockées localement
  const userInfo = JSON.parse(localStorage.getItem('userInfo'))

  // Vérifier si le type d'utilisateur est autorisé
  if (
    !['patient'].includes(userInfo?.userType)
  ) {
    // Si l'utilisateur n'est pas autorisé, retourner un message d'erreur ou un composant spécifique
    return (
      <div role="alert" className="alert alert-warning">
        <font></font>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="stroke-current shrink-0 h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
        <font></font>
        <span>
          {' '}
          Informations non autorisées. Vous n'avez pas le droit d'accéder à
          cette page.
        </span>
        <font></font>
      </div>
    )
  }

  return (
    <div className="base-content bg-base-100 mx-auto min-h-full px-3 pb-20 pt-4 sm:px-4 lg:min-h-[800px] lg:pb-4">
      <Chatbot />
      <NavigationBreadcrumb pageName="Analyse" />
      <div className="divider my-1 lg:my-4"></div>
      {/* You can open the modal using document.getElementById('ID').showModal() method */}
      {/* <button
        className="btn"
        onClick={() => document.getElementById('my_modal_3').showModal()}
      >
        Ajouter une Analyse
      </button> */}
      <div className="divider hidden lg:flex"></div>
      {/* <h2 className="text-2xl font-bold mb-4">Factures</h2> */}
      {/* <FiltreAnalyse onFilter={handleFilter} /> */}
      {/* // Ajout dans le rendu JSX de Facture, là où vous souhaitez que le sélecteur apparaisse */}

      <div className="divider hidden lg:flex"></div>
      {loading ? (
        <div className="loading loading-spinner text-primary">
          Chargement...
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="table table-cartes-lg w-full">
              <thead>
                <tr>
                  <th className="font-bold text-lg text-base-content">Date</th>
                  <th className="font-bold text-lg text-base-content">
                    Dossier
                  </th>
                  <th className="font-bold text-lg text-base-content">
                    Patient
                  </th>
                  <th className="font-bold text-lg text-base-content">NIP</th>
                  <th className="font-bold text-lg text-base-content">Test</th>
                  <th className="font-bold text-lg text-base-content">
                    {' '}
                    Status
                  </th>

                  <th className="font-bold text-lg text-base-content">
                    Actions
                  </th>
                </tr>
              </thead>
              {/* Tablette : deux cartes par rangee. */}
              <tbody className="md:max-lg:!grid md:max-lg:grid-cols-2 md:max-lg:gap-x-3">
                {currentFactures.length === 0 && (
                  <tr className="md:max-lg:col-span-2">
                    <td colSpan={7} className="text-center py-8 opacity-70">
                      {erreur || 'Aucune analyse pour le moment.'}
                    </td>
                  </tr>
                )}
                {currentFactures.map((facture) => (
                  // Carte (sous 1024px) : date et statut en tete, sur la meme ligne.
                  <tr
                    key={facture._id}
                    className="max-lg:!grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:content-start max-lg:gap-x-3"
                  >
                    <td data-titre className="max-lg:-order-2">
                      {formatDate(facture.createdAt)}
                    </td>
                    <td data-label="Dossier" className="max-lg:col-span-2">
                      {facture.identifiant}
                    </td>
                    <td data-label="Patient" className="max-lg:col-span-2">
                      {facture.userId
                        ? `${facture.userId.prenom} ${facture.userId.nom}`
                        : 'Non attribué'}
                    </td>
                    <td data-label="NIP" className="max-lg:col-span-2">
                      {facture.userId?.nip}
                    </td>
                    <td data-label="Test" data-plein className="max-lg:col-span-2">
                      <div className="max-lg:line-clamp-3">
                      {(facture.tests || [])
                        .map((test) => test?.nom)
                        .filter(Boolean)
                        .join(', ')}
                      </div>
                    </td>
                    {/* <td>{facture.status}</td> */}

                    <td className="max-lg:-order-1">
                      <span
                        className={
                          statusBadgeClasses[
                            facture.historiques.length > 0
                              ? facture.historiques[
                                  facture.historiques.length - 1
                                ].status
                              : ''
                          ] || 'badge badge-ghost font-bold'
                        }
                      >
                        {facture.historiques.length > 0
                          ? facture.historiques[facture.historiques.length - 1]
                              .status
                          : 'Non défini'}
                      </span>
                    </td>
                    <td data-plein className="max-lg:col-span-2">
                      <div className="flex justify-around max-lg:mt-1 max-lg:flex-col max-lg:gap-1 max-lg:border-t max-lg:border-base-300 max-lg:pt-2">
                        {/* L'icone de facture recoit une zone tactile de 44px ; la facture passe apres les resultats. */}
                        <div
                          data-label="Facture"
                          className={`${rangeeAction} max-lg:order-last max-lg:[&>svg]:h-[18px] max-lg:[&>svg]:w-[18px] max-lg:[&>svg]:rounded-btn max-lg:[&>svg]:border max-lg:[&>svg]:border-base-300 max-lg:[&>svg]:p-3`}
                        >
                        <GeneratePDFButton invoice={facture} />
                        </div>
                        {facture.historiques.some(
                          (h) => h?.status === 'Validé'
                        ) &&
                        facture.historiques[facture.historiques.length - 1]
                          ?.status !== 'Annulé' ? (
                          <div
                            data-label="Résultat"
                            className={`${rangeeAction} lg:[&>*]:ml-1 max-lg:[&>div]:flex-1 max-lg:[&_.btn-primary]:flex-1`}
                          >
                          <GenerateResultatButton invoice={facture} />
                          </div>
                        ) : (
                          <></> // Rendre un fragment vide si les conditions ne sont pas remplies
                        )}

                        {facture.fileResultat &&
                          facture.fileResultat.length > 0 && (
                            <div
                              data-label="Fichier résultat"
                              className={`${rangeeAction} lg:[&>*]:ml-1`}
                            >
                            <a
                              href={facture.fileResultat[0].path} // Utiliser directement l'URL Cloudinary
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-primary max-lg:h-11 max-lg:min-h-[2.75rem] max-lg:flex-1"
                              aria-label="Télécharger le fichier de résultat"
                            >
                              <FontAwesomeIcon icon={faDownload} />
                            </a>
                            </div>
                          )}

                        {/* <ViewAnalyseButton
                          analyseId={facture._id}
                          onAnalyseRefresh={refreshFactures}
                        />
                        <EditAnalyseButton
                          analyseId={facture._id}
                          onAnalyseUpdated={refreshFactures}
                        />
                        <DeleteAnalyseButton
                          analyseId={facture._id}
                          onAnalyseDeleted={refreshFactures}
                        /> */}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={currentPage}
            total={totalPageCount}
            onChange={paginate}
          />
        </>
      )}
    </div>
  )
}

export default PatientHome
