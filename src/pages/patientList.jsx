// (Code mort retire — voir historique git pour l ancienne version.)
import { useEffect, useState } from 'react'
import EditPatientButton from '../components/EditPatientButton'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import Chatbot from '../components/Chatbot'
import SignUp from '../components/Auth/SignUp'
import CreateAnalyseForm from '../components/CreateAnalyseForm'
import { Card, SectionHeader } from '../components/ui'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrash } from '@fortawesome/free-solid-svg-icons'

function PatientList() {
  const [patients, setPatients] = useState([])
  const [filteredPatients, setFilteredPatients] = useState([])
  const [loading, setLoading] = useState(false)
  const [phoneSearchTerm, setPhoneSearchTerm] = useState('')
  const [nipSearchTerm, setNipSearchTerm] = useState('')
  const [newPatientId, setNewPatientId] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    fetchPatients()
  }, [])

  useEffect(() => {
    filterPatients(phoneSearchTerm, nipSearchTerm)
  }, [phoneSearchTerm, nipSearchTerm, patients])

  const fetchPatients = async () => {
    setLoading(true)
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/user/simpleusers`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (data.success) {
        setPatients(data.data)
        setFilteredPatients(data.data)
      } else {
        console.error('Failed to fetch patients')
      }
    } catch (error) {
      console.error('Error fetching patients:', error)
    } finally {
      setLoading(false)
    }
  }

  // Retour en page 1 quand la recherche change, pas a chaque rechargement
  // de la liste (modifier un patient en page 5 ramenait en page 1).
  const handlePhoneSearchTermChange = (event) => {
    setPhoneSearchTerm(event.target.value)
    setCurrentPage(1)
  }

  const handleNipSearchTermChange = (event) => {
    setNipSearchTerm(event.target.value)
    setCurrentPage(1)
  }

  const filterPatients = (phoneTerm, nipTerm) => {
    let filtered = [...patients]
    if (phoneTerm) {
      const phoneTermLower = phoneTerm.toLowerCase()
      filtered = filtered.filter((patient) =>
        (patient.telephone || '').toLowerCase().includes(phoneTermLower)
      )
    }
    if (nipTerm) {
      filtered = filtered.filter((patient) =>
        (patient.nip || '').includes(nipTerm)
      )
    }
    // Tri : patients les plus recents en haut (createdAt desc, sinon _id desc)
    filtered.sort((a, b) => {
      const da = new Date(a.createdAt || 0).getTime()
      const db = new Date(b.createdAt || 0).getTime()
      if (db !== da) return db - da
      return String(b._id).localeCompare(String(a._id))
    })
    setFilteredPatients(filtered)
  }

  const refreshPatients = () => {
    fetchPatients()
  }

  // Appelé par SignUp après création réussie d'un patient :
  // ferme le modal d'inscription puis ouvre directement le modal d'ajout d'analyse
  // avec le patient fraîchement créé déjà sélectionné.
  const handlePatientCreated = (createdUser) => {
    fetchPatients()
    if (createdUser?._id) {
      setNewPatientId(createdUser._id)
      document.getElementById('my_modal_4')?.close()
      document.getElementById('analyse_after_patient_modal')?.showModal()
    }
  }

  const deletePatient = async (patientId) => {
    const confirmDelete = window.confirm(
      'Êtes-vous sûr de vouloir supprimer ce patient ?'
    )
    if (!confirmDelete) return

    try {
      setLoading(true) // Activer l'indicateur de chargement
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/user/${patientId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (data.success) {
        alert('Patient supprimé avec succès.') // Afficher une alerte de succès
        await fetchPatients() // Rafraîchir la liste des patients après la suppression
      } else {
        throw new Error(
          data.message || 'Erreur lors de la suppression du patient'
        )
      }
    } catch (error) {
      console.error('Erreur lors de la suppression du patient:', error)
      alert('Erreur lors de la suppression du patient: ' + error.message) // Afficher l'erreur dans une alerte
    } finally {
      setLoading(false) // Désactiver l'indicateur de chargement
    }
  }

  // Pagination : 20 patients par page (deja tries du plus recent au plus ancien)
  const totalPages = Math.max(1, Math.ceil(filteredPatients.length / pageSize))
  const pageSafe = Math.min(currentPage, totalPages)
  const paginatedPatients = filteredPatients.slice(
    (pageSafe - 1) * pageSize,
    pageSafe * pageSize
  )

  return (
    <div className="page">
      <Chatbot />
      <NavigationBreadcrumb pageName="Patient" />

      <SectionHeader
        title="Patients"
        subtitle="Liste des patients enregistrés"
        action={
          <button
            className="btn btn-primary w-full sm:w-auto"
            onClick={() => document.getElementById('my_modal_4').showModal()}
          >
            + Nouveau patient
          </button>
        }
      />

      <Card className="mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="field-label" htmlFor="filter-tel">
              Recherche par téléphone
            </label>
            <input
              id="filter-tel"
              type="text"
              placeholder="Ex : 77 123 45 67"
              value={phoneSearchTerm}
              onChange={handlePhoneSearchTermChange}
              className="input input-bordered w-full"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="filter-nip">
              Recherche par NIP
            </label>
            <input
              id="filter-nip"
              type="text"
              placeholder="Ex : 0008026"
              value={nipSearchTerm}
              onChange={handleNipSearchTermChange}
              className="input input-bordered w-full"
            />
          </div>
        </div>
      </Card>

      <dialog id="my_modal_4" className="modal">
        <div className="modal-box modal-xl max-h-[90vh] overflow-y-auto">
          {/* Ecran tactile : croix toujours visible, « Fermer » etant tout en bas du formulaire. */}
          <form method="dialog" className="lg:hidden">
            <button
              className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
              aria-label="Fermer"
            >
              ✕
            </button>
          </form>
          <SignUp onUser={handlePatientCreated} fixedUserType="patient" />
          <div className="modal-action">
            <form method="dialog">
              <button className="btn">Fermer</button>
            </form>
          </div>
        </div>
      </dialog>

      <dialog id="analyse_after_patient_modal" className="modal">
        <div className="modal-box modal-lg max-h-[90vh] overflow-y-auto">
          <form method="dialog">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">
              ✕
            </button>
          </form>
          <CreateAnalyseForm
            preselectedUserId={newPatientId}
            onAnalyseChange={() => {
              document.getElementById('analyse_after_patient_modal')?.close()
              setNewPatientId('')
            }}
          />
        </div>
      </dialog>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <span className="loading loading-spinner text-primary"></span>
          <span className="ml-3 text-sm text-base-content/60">Chargement…</span>
        </div>
      ) : (
        // Sous 1024px la liste est en cartes : le cadre commun s'efface.
        <Card
          padding="sm"
          className="max-lg:border-0 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none"
        >
          <div className="overflow-x-auto">
          <table className="table w-full table-cartes-lg">
            <thead>
              <tr>
                <th className="text-xs uppercase tracking-wide text-base-content/60">NIP</th>
                <th className="text-xs uppercase tracking-wide text-base-content/60">Nom</th>
                <th className="text-xs uppercase tracking-wide text-base-content/60">Prénom</th>
                <th className="text-xs uppercase tracking-wide text-base-content/60">Email</th>
                <th className="text-xs uppercase tracking-wide text-base-content/60">Adresse</th>
                <th className="text-xs uppercase tracking-wide text-base-content/60">Téléphone</th>
                <th className="text-xs uppercase tracking-wide text-base-content/60">Actions</th>
              </tr>
            </thead>
            {/* Tablette : les cartes sur deux colonnes. */}
            <tbody className="md:max-lg:!grid md:max-lg:grid-cols-2 md:max-lg:gap-x-3">
              {paginatedPatients.map((patient) => (
                // En carte : nom et prénom en tête sur une même ligne, puis
                // NIP, téléphone, email, adresse et les actions.
                <tr
                  key={patient._id}
                  className="max-lg:!flex max-lg:flex-wrap max-lg:content-start max-lg:gap-x-1.5"
                >
                  <td className="font-mono text-sm max-lg:w-full max-lg:before:font-sans" data-label="NIP">{patient.nip}</td>
                  <td className="max-lg:order-first" data-titre>{patient.nom}</td>
                  <td className="max-lg:order-first" data-titre>{patient.prenom || ''}</td>
                  <td className="max-lg:order-1 max-lg:w-full" data-label="Email">{patient.email}</td>
                  <td className="max-lg:order-1 max-lg:w-full" data-label="Adresse">{patient.adresse}</td>
                  <td className="max-lg:w-full" data-label="Téléphone">{patient.telephone}</td>
                  <td className="max-lg:order-2 max-lg:w-full" data-plein>
                    {/* En carte : deux boutons larges, côte à côte */}
                    <div className="flex gap-2 lg:gap-0 lg:space-x-1 max-lg:[&>.btn]:flex-1">
                      <EditPatientButton
                        userId={patient._id}
                        onuserUpdated={refreshPatients}
                      />
                      <button
                        className="btn btn-error"
                        aria-label="Supprimer"
                        onClick={() => deletePatient(patient._id)}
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
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 flex-wrap gap-2">
              <span className="text-sm opacity-70">
                {filteredPatients.length} patient(s) — page {pageSafe}/
                {totalPages}
              </span>
              <div className="join">
                <button
                  className="join-item btn btn-sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={pageSafe <= 1}
                >
                  «
                </button>
                <button className="join-item btn btn-sm">Page {pageSafe}</button>
                <button
                  className="join-item btn btn-sm"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={pageSafe >= totalPages}
                >
                  »
                </button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}

export default PatientList
