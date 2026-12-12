import { useEffect, useRef, useState } from 'react'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import FiltreEtiquette from '../components/FiltreEtiquette'
import EditDateEtiquetteButton from '../components/EditDateEtiquetteButton'

function EtiquetteList() {
  const [etiquettes, setEtiquettes] = useState([])
  const [filteredEtiquettes, setFilteredEtiquettes] = useState([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [etiquettesPerPage] = useState(10)
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    fetchEtiquettes()
  }, [])

  // Dernier filtre applique : reapplique quand la liste est rechargee.
  const dernierFiltre = useRef(null)
  useEffect(() => {
    if (dernierFiltre.current) handleFilter(dernierFiltre.current, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etiquettes])

  const fetchEtiquettes = async () => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/eti`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (data.success) {
        const sortedEtiquettes = data.data.sort((a, b) => {
          return new Date(b.createdAt) - new Date(a.createdAt) // Tri décroissant par date
        })
        setEtiquettes(sortedEtiquettes)
        setFilteredEtiquettes(sortedEtiquettes)
      } else {
        console.error('Failed to fetch etiquettes')
      }
    } catch (error) {
      console.error('Error fetching etiquettes:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFilter = (filters, garderPage = false) => {
    dernierFiltre.current = filters
    const isFiltersEmpty = Object.values(filters).every((value) => value === '')
    if (isFiltersEmpty) {
      setFilteredEtiquettes(etiquettes)
      if (!garderPage) setCurrentPage(1)
      return
    }

    const filtered = etiquettes.filter((etiquette) => {
      const matchIdentifiantAnalyse = filters.identifiantAnalyse
        ? String(etiquette.analyseId?.identifiant || '').includes(
            filters.identifiantAnalyse
          )
        : true
      const matchNomPartenaire = filters.nomPartenaire
        ? String(etiquette.partenaireId?.nom || '')
            .toLowerCase()
            .includes(filters.nomPartenaire.toLowerCase())
        : true
      const matchTypePartenaire = filters.typePartenaire
        ? String(etiquette.partenaireId?.typePartenaire || '')
            .toLowerCase()
            .includes(filters.typePartenaire.toLowerCase())
        : true
      const matchSommeAPayer = filters.sommeAPayer
        ? `${etiquette.sommeAPayer}`.includes(filters.sommeAPayer)
        : true

      let matchDate = true
      if (filters.date) {
        // T00:00 : jour lu en heure locale, comme la date de l'etiquette.
        const filterDate = new Date(filters.date + 'T00:00').setHours(0, 0, 0, 0)
        const etiquetteDate = new Date(etiquette.createdAt).setHours(0, 0, 0, 0)
        matchDate = filterDate === etiquetteDate
      }

      let matchMois = true
      if (filters.mois) {
        const filterMois = parseInt(filters.mois, 10)
        const etiquetteMois = new Date(etiquette.createdAt).getMonth() + 1
        matchMois = filterMois === etiquetteMois
      }

      return (
        matchIdentifiantAnalyse &&
        matchNomPartenaire &&
        matchTypePartenaire &&
        matchSommeAPayer &&
        matchDate &&
        matchMois
      )
    })

    setFilteredEtiquettes(filtered)
    // Apres une action sur une ligne (payee/impayee, date), rester sur la
    // page en cours ; revenir en page 1 seulement si le filtre change.
    if (!garderPage) setCurrentPage(1)
  }
  // Totaux des etiquettes filtrees : montant total a payer, et part deja
  // payee (le libelle « sommes payées » additionnait aussi les impayees).
  const totalSommeAPayer = filteredEtiquettes.reduce(
    (acc, etiquette) => acc + (Number(etiquette.sommeAPayer) || 0),
    0
  )
  const totalSommePayee = filteredEtiquettes.reduce(
    (acc, etiquette) =>
      acc +
      (etiquette.statusPayement === 'Payée'
        ? Number(etiquette.sommeAPayer) || 0
        : 0),
    0
  )

  const totalPageCount = Math.max(
    1,
    Math.ceil(filteredEtiquettes.length / etiquettesPerPage)
  )

  // Page effectivement affichee : bornee au nombre de pages restantes.
  // Sans ca, un filtre ou un rechargement qui raccourcit la liste laisse
  // currentPage au-dela de la derniere page -> tableau vide.
  const pageSafe = Math.min(currentPage, totalPageCount)

  const indexOfLastEtiquette = pageSafe * etiquettesPerPage
  const indexOfFirstEtiquette = indexOfLastEtiquette - etiquettesPerPage
  const currentEtiquettes = filteredEtiquettes.slice(
    indexOfFirstEtiquette,
    indexOfLastEtiquette
  )

  const paginate = (pageNumber) => setCurrentPage(pageNumber)

  // Pagination fenetree : au plus 10 numeros de page affiches a la fois,
  // centres autour de la page courante (evite le debordement quand il y a
  // beaucoup de pages). Boutons precedent/suivant en plus.
  const PAGE_WINDOW = 10
  const windowStart = Math.max(
    1,
    Math.min(
      pageSafe - Math.floor(PAGE_WINDOW / 2),
      totalPageCount - PAGE_WINDOW + 1
    )
  )
  const windowEnd = Math.min(totalPageCount, windowStart + PAGE_WINDOW - 1)
  const pageNumbers = []
  for (let p = windowStart; p <= windowEnd; p++) pageNumbers.push(p)

  function formatDate(date) {
    const d = new Date(date)
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`
  }

  // Récupérer les informations de l'utilisateur stockées localement
  const userInfo = JSON.parse(localStorage.getItem('userInfo'))

  // Vérifier si le type d'utilisateur est autorisé
  if (
    ![
      'superadmin',
      'medecin',
      'docteur',
      'biologiste',
      'preleveur',
      'acceuil',
      'accueil',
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
    <div className="base-content bg-base-100 mx-auto p-4 min-h-[800px]">
      <NavigationBreadcrumb pageName="Étiquettes" />
      <div className="divider"></div>
      <FiltreEtiquette onFilter={handleFilter} />
      <div className="divider"></div>
      {loading ? (
        <div className="loading loading-spinner text-primary">
          Chargement...
        </div>
      ) : (
        <>
          <div className="total-somme-payee">
            <h3>
              Total à payer : {Math.round(totalSommeAPayer).toLocaleString('fr-FR')}{' '}
              CFA — dont payé :{' '}
              {Math.round(totalSommePayee).toLocaleString('fr-FR')} CFA — reste :{' '}
              {Math.round(totalSommeAPayer - totalSommePayee).toLocaleString(
                'fr-FR'
              )}{' '}
              CFA
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead>
                <tr>
                  <th className="font-bold text-lg text-base-content">Date</th>
                  <th className="font-bold text-lg text-base-content">
                    Identifiant Analyse
                  </th>
                  <th className="font-bold text-lg text-base-content">
                    Nom Partenaire
                  </th>
                  <th className="font-bold text-lg text-base-content">
                    Type Partenaire
                  </th>
                  <th className="font-bold text-lg text-base-content">
                    Somme Payée
                  </th>
                  <th className="font-bold text-lg text-base-content">
                    Status
                  </th>
                  <th className="font-bold text-lg text-base-content">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentEtiquettes.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center opacity-60 py-6">
                      Aucune étiquette pour ces critères.
                    </td>
                  </tr>
                )}
                {currentEtiquettes.map((etiquette) => {
                  const isPaye = etiquette.statusPayement === 'Payée'
                  const togglePayement = async () => {
                    try {
                      const userInfo = JSON.parse(
                        localStorage.getItem('userInfo')
                      )
                      const token = userInfo?.token
                      const next = isPaye ? 'Impayée' : 'Payée'
                      const response = await fetch(
                        `${apiUrl}/api/eti/${etiquette._id}`,
                        {
                          method: 'PUT',
                          headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                          },
                          body: JSON.stringify({
                            statusPayement: next,
                            datePayement: next === 'Payée' ? new Date() : null,
                          }),
                        }
                      )
                      if (response.ok) fetchEtiquettes()
                      else alert('La mise à jour du statut de paiement a échoué.')
                    } catch (err) {
                      console.error(err)
                      alert('La mise à jour du statut de paiement a échoué (réseau).')
                    }
                  }
                  return (
                    <tr key={etiquette._id}>
                      <td>{formatDate(etiquette.createdAt)}</td>
                      <td>{etiquette.analyseId?.identifiant}</td>
                      <td>
                        {etiquette.partenaireId
                          ? etiquette.partenaireId.nom
                          : 'Non disponible'}
                      </td>
                      <td>
                        {etiquette.partenaireId
                          ? etiquette.partenaireId.typePartenaire
                          : 'Non disponible'}
                      </td>
                      <td>{`${etiquette.sommeAPayer} Cfa`}</td>
                      <td>
                        <button
                          type="button"
                          onClick={togglePayement}
                          className={`btn btn-xs ${isPaye ? 'btn-success' : 'btn-error'}`}
                          title="Cliquer pour basculer"
                        >
                          {isPaye ? 'Payée' : 'Impayée'}
                        </button>
                      </td>
                      <td>
                        <EditDateEtiquetteButton
                          etiquette={etiquette}
                          onUpdated={fetchEtiquettes}
                          size="sm"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {totalPageCount > 1 && (
            <nav className="flex flex-wrap justify-center items-center gap-2 mt-4">
              <div className="join">
                <button
                  onClick={() => paginate(Math.max(1, pageSafe - 1))}
                  disabled={pageSafe === 1}
                  className="join-item btn btn-sm btn-ghost"
                  aria-label="Page précédente"
                >
                  «
                </button>
                {pageNumbers.map((p) => (
                  <button
                    key={p}
                    onClick={() => paginate(p)}
                    className={`join-item btn btn-sm ${pageSafe === p ? 'btn-primary' : 'btn-ghost'}`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() =>
                    paginate(Math.min(totalPageCount, pageSafe + 1))
                  }
                  disabled={pageSafe === totalPageCount}
                  className="join-item btn btn-sm btn-ghost"
                  aria-label="Page suivante"
                >
                  »
                </button>
              </div>
              <span className="text-sm opacity-70">
                Page {pageSafe} / {totalPageCount}
              </span>
            </nav>
          )}
        </>
      )}
    </div>
  )
}

export default EtiquetteList
