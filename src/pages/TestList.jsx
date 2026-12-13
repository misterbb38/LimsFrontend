// (Code mort retire — voir historique git pour l ancienne version.)
import { useEffect, useState } from 'react'
import EditTestButton from '../components/EditTestButton'
import ViewTestButton from '../components/ViewTestButton'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import AddTestForm from '../components/AddTestForm'
import { Card, SectionHeader, Pagination } from '../components/ui'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrash } from '@fortawesome/free-solid-svg-icons'

function TestList() {
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  // Recherche reellement appliquee (apres clic sur « Rechercher ») : le texte
  // en cours de frappe ne doit pas partir avec un changement de page.
  const [appliedSearch, setAppliedSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    fetchTests()
  }, [currentPage, appliedSearch]) // Recharger à chaque changement de page ou de recherche

  const fetchTests = async (page = currentPage) => {
    setLoading(true)
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(
        `${apiUrl}/api/test?page=${page}&search=${encodeURIComponent(appliedSearch)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )
      const data = await response.json()
      if (data.success) {
        // Page vide au-dela de la derniere (suppression du dernier test de
        // la page) : revenir a la derniere page existante.
        if (data.data.length === 0 && page > 1) {
          setCurrentPage(Math.max(1, data.totalPages || 1))
          return
        }
        setTests(data.data)
        setTotalPages(data.totalPages) // Assumant que l'API renvoie le nombre total de pages
      } else {
        console.error('Failed to fetch tests')
      }
    } catch (error) {
      console.error('Error fetching tests:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    // L'effet ci-dessus recharge la liste (une seule requete).
    if (currentPage === 1 && appliedSearch === searchTerm.trim()) fetchTests(1)
    setAppliedSearch(searchTerm.trim())
    setCurrentPage(1) // Réinitialiser à la première page lors de la recherche
  }

  const paginate = (pageNumber) => setCurrentPage(pageNumber)

  // Fonction pour supprimer un test
  const deleteTest = async (testId) => {
    const confirmDelete = window.confirm(
      'Êtes-vous sûr de vouloir supprimer ce test ?'
    )
    if (!confirmDelete) return

    try {
      setLoading(true)
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/test/${testId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (data.success) {
        alert('Test supprimé avec succès.')
        await fetchTests() // Rafraîchir la liste des tests après la suppression
      } else {
        throw new Error(data.message || 'Erreur lors de la suppression du test')
      }
    } catch (error) {
      console.error('Erreur lors de la suppression du test:', error)
      alert('Erreur lors de la suppression du test: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page">
      <NavigationBreadcrumb pageName="Paramettre" />

      <SectionHeader
        title="Paramètres d'analyse"
        subtitle="Catalogue des tests proposés et leurs tarifs"
        action={
          <button
            className="btn btn-primary w-full sm:w-auto"
            onClick={() => document.getElementById('my_modal_3').showModal()}
          >
            + Nouveau paramètre
          </button>
        }
      />

      <Card className="mb-4">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1">
            <label className="field-label" htmlFor="search">
              Recherche
            </label>
            <input
              id="search"
              type="text"
              placeholder="Nom du paramètre…"
              className="input input-bordered w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyPress={(event) => event.key === 'Enter' && handleSearch()}
            />
          </div>
          <button className="btn btn-primary" onClick={handleSearch}>
            Rechercher
          </button>
        </div>
      </Card>

      <dialog id="my_modal_3" className="modal">
        <div className="modal-box modal-lg max-h-[90vh] overflow-y-auto">
          {/* Ecran tactile : croix toujours visible, le bouton « Fermer »
              etant tout en bas d'un long formulaire. */}
          <form method="dialog">
            <button
              className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2 lg:hidden"
              aria-label="Fermer"
            >
              ✕
            </button>
          </form>
          {/* Place de la croix : le premier champ commence en dessous. */}
          <div className="h-6 lg:hidden" aria-hidden="true"></div>
          <AddTestForm onTestChange={fetchTests} />
          <div className="modal-action">
            <form method="dialog">
              <button className="btn">Fermer</button>
            </form>
          </div>
        </div>
      </dialog>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <span className="loading loading-spinner text-primary"></span>
          <span className="ml-3 text-sm text-base-content/60">Chargement…</span>
        </div>
      ) : (
        <Card padding="sm">
          <div className="overflow-x-auto">
            <table className="table w-full table-cartes-lg">
              <thead>
                <tr>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Nom</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Coef. B</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Prix PAF</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Prix Assurance</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Prix IPM</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Prix Sococim</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Prix Clinique</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Status</th>
                  <th className="text-xs uppercase tracking-wide text-base-content/60">Actions</th>
                </tr>
              </thead>
              {/* Tablette : les cartes sur deux colonnes. */}
              <tbody className="md:max-lg:!grid md:max-lg:grid-cols-2 md:max-lg:gap-x-3">
                {tests.map((test) => (
                  <tr key={test._id}>
                    <td data-titre>{test.nom}</td>
                    <td data-label="Coef. B">{test.coeficiantB}</td>
                    <td data-label="Prix PAF">{test.prixPaf}</td>
                    <td data-label="Prix Assurance">{test.prixAssurance}</td>
                    <td data-label="Prix IPM">{test.prixIpm}</td>
                    <td data-label="Prix Sococim">{test.prixSococim}</td>
                    <td data-label="Prix Clinique">{test.prixClinique}</td>
                    <td data-label="Status">
                      <span
                        className={`badge ${test.status ? 'badge-success' : 'badge-error'}`}
                      >
                        {test.status ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td data-plein>
                      {/* gap et non space-x : la marge de space-x decalait
                          de 4px les fenetres (fixes) rendues dans ce bloc. */}
                      <div className="flex justify-end gap-1 lg:justify-start">
                        <EditTestButton
                          testId={test._id}
                          onTestUpdated={() => fetchTests()}
                        />
                        <ViewTestButton testId={test._id} />
                        <button
                          className="btn btn-error"
                          aria-label="Supprimer"
                          onClick={() => deleteTest(test._id)}
                        >
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={currentPage} total={totalPages} onChange={paginate} />
        </Card>
      )}
    </div>
  )
}

export default TestList
