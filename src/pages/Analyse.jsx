import { useState, useEffect, useRef } from 'react'
import EditAnalyseButton from '../components/EditAnalyseButton'
import GeneratePDFButton from '../components/GeneratePDFButton'
import GenerateResultatButton from '../components/GenerateResultatButton'
import GenerateTicketButton from '../components/GenerateTicketButton'
import CreateAnalyseForm from '../components/CreateAnalyseForm'
import ViewAnalyseButton from '../components/ViewAnalyseButton'
import FiltreAnalyse from '../components/AnalyseFilter'
import DeleteAnalyseButton from '../components/DeleteAnalyseButton'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import Chatbot from '../components/Chatbot'
import { Card, SectionHeader, StatusBadge } from '../components/ui'
import { faDownload, faFileArrowDown } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

function Facture() {
  const [allFactures, setAllFactures] = useState([])
  const [displayedFactures, setDisplayedFactures] = useState([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [erreur, setErreur] = useState('')

  const facturesPerPage = 8

  // Statut affiche et filtre : la derniere etape du dossier. Une note
  // (« Information ») ou un passage en salle de prelevement ajoute APRES une
  // validation ne doit pas faire disparaitre le statut « Validé ».
  const HORS_ETAPES = ['Salle de prelevement', 'Information']
  const VALIDATIONS = ['Validé', 'Validation technique']
  const dernierStatut = (facture) => {
    const hist = (facture.historiques || []).filter(Boolean)
    if (hist.length === 0) return ''
    const dernier = hist[hist.length - 1].status
    if (!HORS_ETAPES.includes(dernier)) return dernier
    for (let i = hist.length - 1; i >= 0; i--) {
      if (HORS_ETAPES.includes(hist[i].status)) continue
      return VALIDATIONS.includes(hist[i].status) ? hist[i].status : dernier
    }
    return dernier
  }

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  // Fonction pour rafraîchir les factures
  const refreshFactures = async () => {
    setLoading(true)
    await fetchFactures()
  }

  useEffect(() => {
    fetchFactures()
  }, [])

  // Dernier filtre applique : reapplique quand la liste est rechargee
  // (apres une modification, une suppression...).
  const dernierFiltre = useRef(null)
  useEffect(() => {
    if (dernierFiltre.current) handleFilter(dernierFiltre.current, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allFactures])

  const fetchFactures = async () => {
    try {
      // Récupérer le token de l'utilisateur stocké localement
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token

      const response = await fetch(`${apiUrl}/api/analyse?leger=1`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`, // Ajouter l'en-tête d'autorisation avec le token
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()
      if (data.success) {
        // Assurez-vous d'utiliser le bon champ de date ici
        // listeLegere : la ligne ne contient pas le detail des resultats ;
        // le bouton de resultat charge le dossier complet au clic.
        const facturesFiltrees = data.data
          .map((a) => ({ ...a, listeLegere: true }))
          .sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt) // Utilisation de createdAt pour le tri
          )
        setAllFactures(facturesFiltrees)
        setDisplayedFactures(facturesFiltrees)
        setErreur('')
      } else {
        setErreur(data.message || 'Impossible de charger les analyses.')
      }
      setLoading(false)
    } catch (error) {
      console.error('Erreur:', error)
      setErreur('Impossible de joindre le serveur. Vérifiez la connexion.')
      setLoading(false)
    }
  }

  const handleFilter = (filters, garderPage = false) => {
    dernierFiltre.current = filters

    const filteredFactures = allFactures.filter((facture) => {
      let match = true // Initialise comme true; la facture correspond aux filtres jusqu'à preuve du contraire.

      // Filtrage par nom (si spécifié)
      if (
        filters.name &&
        !`${facture.userId?.prenom || ''} ${facture.userId?.nom || ''}`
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
        !String(facture.userId?.telephone || '')
          .toLowerCase()
          .includes(filters.telephone.toLowerCase())
      ) {
        match = false
      }

      // Filtrage par date (si spécifiée)
      if (
        filters.date &&
        new Date(facture.createdAt).toLocaleDateString() !==
          // T00:00 : jour lu en heure locale (sans cela il est lu en UTC et
          // se decale d'un jour sur un poste a l'ouest de Greenwich).
          new Date(filters.date + 'T00:00').toLocaleDateString()
      ) {
        match = false
      }

      // Filtrage par statut (si spécifié)
      const lastStatus = dernierStatut(facture)
      if (filters.status && lastStatus !== filters.status) {
        match = false
      }

      return match // Retourne true si la facture passe tous les filtres applicables.
    })

    setDisplayedFactures(filteredFactures)
    if (garderPage) {
      const pages = Math.max(
        1,
        Math.ceil(filteredFactures.length / facturesPerPage)
      )
      setCurrentPage((p) => Math.min(p, pages))
    } else {
      setCurrentPage(1)
    }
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

  // Page courante au-dela de la derniere (suppression du dernier dossier de
  // la derniere page) : revenir a la derniere page existante.
  useEffect(() => {
    const pages = Math.max(1, totalPageCount)
    if (currentPage > pages) setCurrentPage(pages)
  }, [totalPageCount, currentPage])

  const paginate = (pageNumber) => setCurrentPage(pageNumber)

  // Pagination fenetree : au plus 10 numeros de page affiches a la fois,
  // centres autour de la page courante (evite le debordement quand il y a
  // beaucoup de pages). Boutons precedent/suivant en plus.
  const PAGE_WINDOW = 10
  const windowStart = Math.max(
    1,
    Math.min(
      currentPage - Math.floor(PAGE_WINDOW / 2),
      totalPageCount - PAGE_WINDOW + 1
    )
  )
  const windowEnd = Math.min(totalPageCount, windowStart + PAGE_WINDOW - 1)
  const pageNumbers = []
  for (let p = windowStart; p <= windowEnd; p++) pageNumbers.push(p)

  // Récupérer les informations de l'utilisateur stockées localement
  const userInfo = JSON.parse(localStorage.getItem('userInfo'))

  // Vérifier si le type d'utilisateur est autorisé
  if (
    ![
      'superadmin',
      'medecin',
      'technicien',
      'preleveur',
      'docteur',
      'biologiste',
      'accueil',
      'acceuil',
    ].includes(userInfo?.userType)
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
    <div className="max-w-screen-2xl mx-auto px-6 py-6">
      <Chatbot />
      <NavigationBreadcrumb pageName="Analyse" />

      <SectionHeader
        title="Analyses"
        subtitle="Suivi des analyses, factures et résultats"
        action={
          <button
            className="btn btn-primary"
            onClick={() => document.getElementById('my_modal_3').showModal()}
          >
            + Ajouter une analyse
          </button>
        }
      />

      <dialog id="my_modal_3" className="modal">
        <div className="modal-box modal-lg max-h-[90vh] overflow-y-auto">
          <form method="dialog">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">
              ✕
            </button>
          </form>

          <CreateAnalyseForm
            onAnalyseChange={() => {
              refreshFactures()
              document.getElementById('my_modal_3').close()
            }}
          />
        </div>
      </dialog>

      <Card className="mb-4">
        <FiltreAnalyse onFilter={handleFilter} />
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <span className="loading loading-spinner text-primary"></span>
          <span className="ml-3 text-sm text-base-content/60">Chargement…</span>
        </div>
      ) : (
        <Card padding="sm">
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead>
                <tr>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Date</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    Dossier
                  </th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    Patient
                  </th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">NIP</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    Paramettre
                  </th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    Facture
                  </th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    {' '}
                    Status
                  </th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    Prélèvement
                  </th>

                  <th className="text-xs uppercase tracking-wide text-base-content/60">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentFactures.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center py-8 opacity-70">
                      {erreur ||
                        (allFactures.length === 0
                          ? 'Aucune analyse enregistrée.'
                          : 'Aucune analyse ne correspond aux filtres.')}
                    </td>
                  </tr>
                )}
                {currentFactures.map((facture) => (
                  <tr key={facture._id}>
                    <td>{formatDate(facture.createdAt)}</td>
                    <td>
                      {facture.identifiant}
                      <GenerateTicketButton invoice={facture} />
                    </td>

                    <td>
                      {facture.userId
                        ? `${facture.userId.prenom} ${facture.userId.nom}`
                        : 'Non attribué'}
                    </td>
                    <td>
                      {facture.userId ? facture.userId.nip : 'Non disponible'}
                    </td>
                    <td>{facture.tests.map((test) => test.nom).join(', ')}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <GeneratePDFButton invoice={facture} />
                        <StatusBadge
                          value={facture.statusPayement}
                          type="payment"
                        />
                      </div>
                    </td>

                    <td>
                      <StatusBadge
                        value={dernierStatut(facture) || 'Non défini'}
                        compact
                      />
                    </td>

                    <td>
                      {/* Statut de prelevement DERIVE des parametres. Le
                          title liste le detail par parametre (a controler /
                          a reprelever) pour le voir sans quitter la page. */}
                      <span
                        title={(facture.prelevement?.parametres || [])
                          .filter((p) => p.statut !== 'Prélevé')
                          .map(
                            (p) =>
                              `${p.testId?.nom || ''} : ${p.statut}`.trim()
                          )
                          .join('\n')}
                      >
                        <StatusBadge
                          value={facture.prelevement?.statut || 'Non prélevé'}
                        />
                      </span>
                    </td>

                    <td>
                      {/* Chaque emplacement optionnel (resultat genere
                          PDF+Word, et resultat externe) est TOUJOURS rendu :
                          soit le vrai bouton, soit un placeholder invisible
                          de meme taille. Ainsi Vue / Edit / Delete restent
                          parfaitement alignes verticalement entre toutes
                          les lignes, quel que soit le contenu. */}
                      <div className="flex flex-row items-center gap-1">
                        {/* Resultat externe (fichier importe) : RARE, donc
                            place en premier -> quand il manque, le trou
                            (placeholder invisible) est a gauche et passe
                            quasi inapercu. Couleur + icone DIFFERENTES du
                            bouton PDF pour ne pas les confondre. */}
                        {facture.fileResultat &&
                        facture.fileResultat.length > 0 ? (
                          <a
                            href={facture.fileResultat[0].path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-accent btn-sm"
                            title="Résultat externe"
                          >
                            <FontAwesomeIcon icon={faFileArrowDown} />
                          </a>
                        ) : (
                          <span
                            className="btn btn-sm invisible pointer-events-none"
                            aria-hidden="true"
                          >
                            <FontAwesomeIcon icon={faDownload} />
                          </span>
                        )}

                        {/* Resultat genere : bouton PDF + bouton Word */}
                        {facture.resultat.length > 0 ? (
                          <GenerateResultatButton invoice={facture} />
                        ) : (
                          <div
                            className="flex flex-row items-center gap-1"
                            aria-hidden="true"
                          >
                            <span className="btn btn-sm invisible pointer-events-none">
                              <FontAwesomeIcon icon={faDownload} />
                            </span>
                            <span className="btn btn-sm invisible pointer-events-none">
                              <FontAwesomeIcon icon={faDownload} />
                            </span>
                          </div>
                        )}

                        <ViewAnalyseButton
                          analyseId={facture._id}
                          onAnalyseRefresh={refreshFactures}
                          sourceFacture={facture}
                        />
                        <EditAnalyseButton
                          analyseId={facture._id}
                          onAnalyseUpdated={refreshFactures}
                        />
                        <DeleteAnalyseButton
                          analyseId={facture._id}
                          onAnalyseDeleted={refreshFactures}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPageCount > 1 && (
            <nav className="flex flex-wrap justify-center items-center gap-2 mt-4">
              <div className="join">
                <button
                  onClick={() => paginate(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="join-item btn btn-sm btn-ghost"
                  aria-label="Page précédente"
                >
                  «
                </button>
                {pageNumbers.map((p) => (
                  <button
                    key={p}
                    onClick={() => paginate(p)}
                    className={`join-item btn btn-sm ${currentPage === p ? 'btn-primary' : 'btn-ghost'}`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() =>
                    paginate(Math.min(totalPageCount, currentPage + 1))
                  }
                  disabled={currentPage === totalPageCount}
                  className="join-item btn btn-sm btn-ghost"
                  aria-label="Page suivante"
                >
                  »
                </button>
              </div>
              <span className="text-sm opacity-70">
                Page {currentPage} / {totalPageCount}
              </span>
            </nav>
          )}
        </Card>
      )}
    </div>
  )
}

export default Facture
