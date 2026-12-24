import { useState, useEffect, useMemo, useRef } from 'react'
import PropTypes from 'prop-types'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTimes } from '@fortawesome/free-solid-svg-icons'
import SpermogrammeFormSection from './SpermogrammeFormSection'
import PaiementsSection from './PaiementsSection'
import RecapPaiement from './RecapPaiement'
import { aujourdhui } from '../utils/dateDossier'

function CreateAnalyseForm({ onAnalyseChange, preselectedUserId }) {
  const [selectedPartenaireType, setSelectedPartenaireType] = useState('')

  const [selectedTests, setSelectedTests] = useState([])
  const [availableTests, setAvailableTests] = useState([])
  const [ordonnancePdf, setOrdonnancePdf] = useState(null)
  const [users, setUsers] = useState([])
  const [userOwn, setUserOwn] = useState([])
  const [selectedUserId, setSelectedUserId] = useState(preselectedUserId || '')
  // Partenaire unique : 1 seule question "a-t-il un partenaire ?" puis 3
  // selects (Assurance / IPM+Sococim / Clinique) dont UN SEUL est choisi.
  // - selectedPartenaireId + selectedPartenaireType : assurance/ipm/sococim
  // - selectedCliniqueId : clinique
  const [hasPartenaire, setHasPartenaire] = useState('')
  const [selectedPartenaireId, setSelectedPartenaireId] = useState('')
  const [selectedCliniqueId, setSelectedCliniqueId] = useState('')
  const [searchTermClinique, setSearchTermClinique] = useState('')
  const [searchTermIpm, setSearchTermIpm] = useState('')
  const [statusPayement, setStatusPayement] = useState('')
  const [typeAnalyse, setTypeAnalyse] = useState('Interne')
  // Medecin/structure qui a prescrit l'analyse (texte libre, optionnel).
  const [prescripteur, setPrescripteur] = useState('')
  // Mode test : si active, l'utilisateur saisit lui-meme le numero
  // d'analyse (dossier) au lieu de la generation automatique.
  const [modeTest, setModeTest] = useState(false)
  const [numeroTest, setNumeroTest] = useState('')
  // Date du dossier : aujourd'hui par defaut. On la change pour enregistrer
  // un ancien resultat a sa vraie date (le compte rendu, les anteriorites
  // et la facturation suivent cette date).
  const [dateDossier, setDateDossier] = useState(aujourdhui)
  const [pourcentageCouverture, setPourcentageCouverture] = useState('')
  // const [pc1, setPc1] = useState(false)
  // const [pc2, setPc2] = useState(false)

  const [pc1Quantity, setPc1Quantity] = useState(0)
const [pc2Quantity, setPc2Quantity] = useState(0)
  const [deplacement, setDeplacement] = useState(0)
  const [dateDeRecuperation, setDateDeRecuperation] = useState('')
  const [avance, setAvance] = useState() // Nouvel état pour l'avance
  // Detail des paiements (multi-modes : especes, wave, etc.)
  const [paiements, setPaiements] = useState([])
  const [partenaires, setPartenaires] = useState([])
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [isSuccess, setIsSuccess] = useState(true)
  const [isLoading, setIsLoading] = useState(false) // État pour le chargement

  const [hasReduction, setHasReduction] = useState(false) // Pour savoir si l'utilisateur a une réduction
  const [reductionType, setReductionType] = useState('pourcentage') // Pour le type de réduction
  const [reductionValue, setReductionValue] = useState('') // Pour la valeur de la réduction
  // Ajout d'un état pour la recherche
  const [searchTerm, setSearchTerm] = useState('')
  const searchInputRef = useRef(null)
  const dateRecupRef = useRef(null)
  const [searchTermPatient, setSearchTermPatient] = useState('')
  const [searchTermPartenaire, setSearchTermPartenaire] = useState('')

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    fetchUsers()
    fetchAvailableTests()
  }, [])

  async function fetchUsers() {
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token
    const response = await fetch(`${apiUrl}/api/user/simpleusers`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
    const data = await response.json()
    if (data && data.data) {
      const sortedUsers = data.data.sort((a, b) => {
        // Convertit les dates en timestamps pour la comparaison
        return new Date(b.createdAt) - new Date(a.createdAt)
      })
      setUsers(sortedUsers)
    }
  }

  const fetchAvailableTests = async () => {
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token
    try {
      const response = await fetch(`${apiUrl}/api/test/analyse`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      setAvailableTests(data.data || [])
    } catch (error) {
      console.error('Erreur lors du chargement des tests disponibles:', error)
    }
  }

  // Fonction pour charger les partenaires
  const fetchPartenaires = async () => {
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token
    // Remplacez par votre endpoint approprié
    const response = await fetch(`${apiUrl}/api/partenaire`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
    const data = await response.json()
    setPartenaires(data.data || [])
  }

  useEffect(() => {
    fetchUsers()
    fetchAvailableTests()
    fetchPartenaires() // Chargez les partenaires au montage du composant
  }, [])

  // Pré-sélection du patient quand un patient vient d'être créé.
  // On refetch la liste pour s'assurer que le nouveau patient y figure avant de le sélectionner.
  useEffect(() => {
    if (preselectedUserId) {
      fetchUsers().finally(() => setSelectedUserId(preselectedUserId))
    }
  }, [preselectedUserId])

  // const handleTestSelection = (testId) => {
  //   if (!selectedTests.find((test) => test._id === testId)) {
  //     const selectedTest = availableTests.find((test) => test._id === testId)
  //     if (selectedTest) {
  //       setSelectedTests([...selectedTests, selectedTest])
  //     }
  //   }
  // }
  const handleTestSelection = (testId) => {
    if (!selectedTests.find((test) => test._id === testId)) {
      const selectedTest = availableTests.find((test) => test._id === testId)
      if (selectedTest) {
        setSelectedTests([...selectedTests, selectedTest])
        setSearchTerm('')
        // Remettre le focus sur le champ recherche pour permettre la
        // saisie en chaine sans avoir a re-cliquer dedans.
        setTimeout(() => {
          if (searchInputRef.current) searchInputRef.current.focus()
        }, 0)
      }
    }
  }

  const handleTestRemoval = (testId) => {
    setSelectedTests(selectedTests.filter((test) => test._id !== testId))
  }

  const handleOrdonnanceChange = (event) => {
    setOrdonnancePdf(event.target.files[0])
  }

  // Assurez-vous que handleStatusPayementChange et handleSubmit sont corrects
  const handleStatusPayementChange = (e) => {
    setStatusPayement(e.target.value)
  }

  const handleTypeAnalyseChange = (e) => {
    setTypeAnalyse(e.target.value)
  }

  const handleAvanceChange = (e) => {
    const value = parseFloat(e.target.value) || 0 // Utilisez parseFloat
    setAvance(value)
    console.log('Avance mise à jour:', value) // Ajoutez un log pour vérifier
  }

  const handleUserChange = (e) => {
    setSelectedUserId(e.target.value)
  }

  // Selection d'un partenaire assurance/ipm/sococim : on stocke son id + son
  // type reel (qui pilote le prix) et on VIDE la clinique (choix exclusif).
  const handleSelectPartenaire = (id) => {
    setSelectedPartenaireId(id)
    const p = partenaires.find((x) => x._id === id)
    setSelectedPartenaireType(p ? p.typePartenaire : '')
    setSelectedCliniqueId('')
  }
  // Selection d'une clinique : on vide le partenaire assurance/ipm/sococim.
  const handleSelectClinique = (id) => {
    setSelectedCliniqueId(id)
    setSelectedPartenaireId('')
    setSelectedPartenaireType('')
  }

  // Fonction pour filtrer les tests basée sur la recherche
  const filteredTests =
    searchTerm.length > 0
      ? availableTests
          .filter((test) =>
            test.nom.toLowerCase().includes(searchTerm.toLowerCase())
          )
          .sort((a, b) => a.nom.localeCompare(b.nom)) // Ajout du tri alphabétique
      : availableTests.sort((a, b) => a.nom.localeCompare(b.nom))

  // Fonction pour filtrer les patients basée sur la recherche
  const filteredPatients =
    searchTermPatient.length > 0
      ? users.filter((user) =>
          `${user.nom.toLowerCase()} ${user.prenom.toLowerCase()}`.includes(
            searchTermPatient.toLowerCase()
          )
        )
      : users

  // 3 categories de partenaires (l'utilisateur en choisit UNE seule) :
  // Assurance, IPM+Sococim, Clinique. Chaque partenaire garde son type
  // reel (ipm ou sococim), donc le prix reste correct.
  const partenairesByType = (types, term) => {
    const list = partenaires.filter((p) => types.includes(p.typePartenaire))
    return term
      ? list.filter((p) => p.nom.toLowerCase().includes(term.toLowerCase()))
      : list
  }
  const filteredAssurances = partenairesByType(['assurance'], searchTermPartenaire)
  const filteredIpmSococim = partenairesByType(['ipm', 'sococim'], searchTermIpm)
  const filteredCliniques = partenairesByType(['clinique'], searchTermClinique)

  // Ajout d'une fonction pour réinitialiser le formulaire
  // const resetForm = () => {
  //   setSelectedTests([])
  //   setOrdonnancePdf(null)
  //   setSelectedUserId('')
  //   setHasInsurance('')
  //   setSelectedPartenaireId('')
  //   setPourcentageCouverture('')
  //   setHasReduction(false)
  //   setReductionType('pourcentage')
  //   setReductionValue('')
  //   setSearchTerm('') // Si vous utilisez le filtrage des tests
  //   setSearchTermPatient('') // Si vous utilisez le filtrage des patients
  // }
  const resetForm = () => {
  setSelectedTests([])
  setOrdonnancePdf(null)
  setSelectedUserId('')
  setHasPartenaire('')
  setSelectedPartenaireId('')
  setSelectedPartenaireType('')
  setPourcentageCouverture('')
  setHasReduction(false)
  setReductionType('pourcentage')
  setReductionValue('')
  setSearchTerm('')
  setSearchTermPatient('')
  setPc1Quantity(0)
  setPc2Quantity(0)
  setSelectedCliniqueId('')
  setSearchTermClinique('')
  setSearchTermIpm('')
  setPaiements([])
  // Ces champs restaient remplis pour le patient suivant.
  setPrescripteur('')
  setDeplacement(0)
  setDateDeRecuperation('')
  setTypeAnalyse('Interne')
  setModeTest(false)
  setNumeroTest('')
  setDateDossier(aujourdhui())
}

  // Calcul LIVE des prix (reproduction de la logique du controller
  // analyseController.createAnalyse). Sert a afficher en temps reel
  // ce que le patient doit payer pendant la saisie du formulaire.
  // La reduction est appliquee EXCLUSIVEMENT sur la part patient.
  const liveCalc = useMemo(() => {
    // Type qui pilote la tarification : assurance/ipm/sococim (bloc
    // Assurance) ou 'clinique' quand une clinique partenaire est choisie.
    // Priorite a l'assurance si les deux sont renseignes.
    const effectiveType =
      selectedPartenaireType || (selectedCliniqueId ? 'clinique' : '')
    let prixTotal = 0
    selectedTests.forEach((t) => {
      if (effectiveType === 'assurance')
        prixTotal += (Number(t.coeficiantB) || 0) * (Number(t.prixAssurance) || 0)
      else if (effectiveType === 'ipm')
        prixTotal += (Number(t.coeficiantB) || 0) * (Number(t.prixIpm) || 0)
      else if (effectiveType === 'sococim')
        prixTotal += (Number(t.coeficiantB) || 0) * (Number(t.prixSococim) || 0)
      else if (effectiveType === 'clinique')
        prixTotal += Number(t.prixClinique) || 0
      else
        prixTotal += (Number(t.coeficiantB) || 0) * (Number(t.prixPaf) || 0)
    })
    prixTotal +=
      (Number(pc1Quantity) || 0) * 2000 +
      (Number(pc2Quantity) || 0) * 4000 +
      (Number(deplacement) || 0)

    let prixPartenaire = 0
    let prixPatient = prixTotal
    if (effectiveType) {
      if (effectiveType === 'clinique') {
        // Clinique : tout facture a la clinique, le patient ne paie rien.
        prixPartenaire = prixTotal
        prixPatient = 0
      } else {
        prixPartenaire =
          (prixTotal * (Number(pourcentageCouverture) || 0)) / 100
        prixPatient = prixTotal - prixPartenaire
      }
    }

    let reductionAppliquee = 0
    if (hasReduction && Number(reductionValue) > 0) {
      const r = Number(reductionValue)
      if (reductionType === 'montant') {
        reductionAppliquee = Math.min(prixPatient, r)
      } else {
        reductionAppliquee = (prixPatient * r) / 100
      }
      prixPatient = Math.max(0, prixPatient - reductionAppliquee)
    }

    return { prixTotal, prixPartenaire, prixPatient, reductionAppliquee }
  }, [
    selectedTests,
    selectedPartenaireType,
    selectedCliniqueId,
    pourcentageCouverture,
    pc1Quantity,
    pc2Quantity,
    deplacement,
    hasReduction,
    reductionType,
    reductionValue,
  ])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token
    const userconnect = userInfo?._id

    if (selectedTests.length === 0) {
      setToastMessage('Choisissez au moins un paramètre')
      setIsSuccess(false)
      setIsLoading(false)
      setShowToast(true)
      setTimeout(() => setShowToast(false), 3000)
      return
    }

    // Utiliser FormData pour envoyer le fichier et les autres données
    const formData = new FormData()
    formData.append('userId', selectedUserId)
    selectedTests.forEach((test) => {
      formData.append('tests', test._id)
    })
    if (ordonnancePdf) {
      formData.append('ordonnancePdf', ordonnancePdf)
    }
    formData.append('userOwn', userconnect)
    // if (pc1) formData.append('pc1', 2000)
    // if (pc2) formData.append('pc2', 4000)

    if (pc1Quantity > 0) formData.append('pc1', pc1Quantity * 2000)
if (pc2Quantity > 0) formData.append('pc2', pc2Quantity * 4000)
    formData.append('statusPayement', statusPayement || 'Impayée')
    formData.append('typeAnalyse', typeAnalyse || 'Interne')
    formData.append('prescripteur', prescripteur.trim())

    // Mode test : envoyer le numero d'analyse saisi manuellement.
    if (modeTest && numeroTest.trim() !== '') {
      formData.append('modeTest', 'true')
      formData.append('identifiantManuel', numeroTest.trim())
    }

    // Date du dossier : envoyee seulement si ce n'est pas aujourd'hui
    // (sinon le serveur date le dossier lui-meme).
    if (dateDossier && dateDossier !== aujourdhui()) {
      formData.append('dateDossier', dateDossier)
    }

    if (statusPayement === 'Reliquat') {
      formData.append('avance', avance) // Ajouter l'avance au formData
      console.log('Avance ajoutée au formData:', avance) // Vérification
    }

    // Detail des paiements (multi-modes). Le backend recalculera
    // l'avance comme somme des montants si le tableau est non vide.
    if (paiements.length > 0) {
      formData.append('paiements', JSON.stringify(paiements))
    }
    formData.append('deplacement', deplacement)
    // Append 'Z' pour forcer l'interpretation UTC cote backend
    // (sinon le serveur lit la string comme une heure locale).
    formData.append(
      'dateDeRecuperation',
      dateDeRecuperation ? `${dateDeRecuperation}:00Z` : ''
    )

    // Partenaire unique : soit assurance/ipm/sococim (avec couverture),
    // soit clinique (facturee au prixClinique). Un seul est renseigne.
    if (selectedPartenaireId) {
      formData.append('partenaireId', selectedPartenaireId)
      formData.append('pourcentageCouverture', pourcentageCouverture)
    } else if (selectedCliniqueId) {
      formData.append('cliniquePartenaireId', selectedCliniqueId)
    }

    if (hasReduction) {
      formData.append('reduction', reductionValue)
      formData.append('typeReduction', reductionType)
    }

    try {
      const response = await fetch(`${apiUrl}/api/analyse/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          // Ne pas définir 'Content-Type' ici; il sera automatiquement défini par le navigateur
          // lorsque vous utilisez FormData, incluant le 'boundary' nécessaire pour les multipart/form-data
        },
        body: formData, // Passer FormData comme corps de la requête
      })
      const data = await response.json()

      if (data.success) {
        console.log('les info de l api', data)
        setToastMessage('Analyse ajoutée avec succès')
        setIsSuccess(true)
        onAnalyseChange()

        fetchAvailableTests()

        resetForm() // Réinitialiser le formulaire
      } else {
        setToastMessage(
          data.message || data.error || "Échec de l'ajout de l'analyse"
        )
        setIsSuccess(false)
      }
    } catch (error) {
      setToastMessage("Erreur lors de l'envoi du formulaire : " + error.message)
      setIsSuccess(false)
      console.error("Erreur lors de la mise à jour de l'analyse:", error)
    } finally {
      setIsLoading(false) // Arrêter le chargement une fois la requête terminée
      setShowToast(true)
      setTimeout(() => setShowToast(false), 3000)
    }
  }

  return (
    <>
      {showToast && (
        <div className="toast toast-center toast-middle">
          <div
            className={`alert ${isSuccess ? 'alert-success' : 'alert-error'}`}
          >
            <span className="text-white">{toastMessage}</span>
          </div>
        </div>
      )}
      <div className="create-analyse-form">
        <h3 className="font-bold text-lg">Ajouter l'analyse</h3>

        <form onSubmit={handleSubmit}>
          {/* Mode test : numero d'analyse saisi manuellement */}
          <div className="mb-3 rounded-lg border border-warning/40 bg-warning/10 p-3">
            <label className="label cursor-pointer justify-start gap-3">
              <input
                type="checkbox"
                className="checkbox checkbox-warning"
                checked={modeTest}
                onChange={(e) => {
                  setModeTest(e.target.checked)
                  if (!e.target.checked) setNumeroTest('')
                }}
              />
              <span className="label-text font-medium">
                Mode test (saisir le numéro d&apos;analyse manuellement)
              </span>
            </label>
            {modeTest && (
              <div className="mt-2">
                <label className="label">
                  <span className="label-text">Numéro d&apos;analyse</span>
                </label>
                <input
                  type="text"
                  placeholder="Ex : 260701053"
                  value={numeroTest}
                  onChange={(e) => setNumeroTest(e.target.value)}
                  required
                  className="input input-bordered input-warning w-full sm:max-w-xs"
                />
              </div>
            )}
          </div>

          {/* Date du dossier : a changer pour un ancien resultat */}
          <div className="form-control mb-3">
            <label className="label" htmlFor="date-dossier-creation">
              <span className="label-text">Date du dossier</span>
            </label>
            <input
              id="date-dossier-creation"
              type="date"
              className="input input-bordered w-full sm:max-w-xs"
              value={dateDossier}
              max={aujourdhui()}
              onChange={(e) => setDateDossier(e.target.value)}
            />
            <span className="mt-1 text-xs opacity-70">
              {dateDossier && dateDossier !== aujourdhui()
                ? 'Dossier antidaté : cette date apparaîtra sur le compte rendu, dans les antériorités et dans la facturation.'
                : 'Aujourd’hui par défaut. Pour un ancien résultat, mettez la vraie date du dossier.'}
            </span>
          </div>

          <div>
            <label className="label">
              <span className="label-text">Filtre Patient</span>
            </label>
            <input
              type="text"
              placeholder="Rechercher un patient..."
              value={searchTermPatient}
              onChange={(e) => setSearchTermPatient(e.target.value)}
              className="input input-bordered input-primary w-full sm:max-w-xs"
            />
            <label className="label">
              <span className="label-text">Patient</span>
            </label>
            <select
              className="select select-primary w-full sm:max-w-xs"
              id="userSelect"
              onChange={handleUserChange}
              value={selectedUserId}
              required
            >
              <option value="">Sélectionner un patient</option>
              {filteredPatients.map((user) => (
                <option key={user._id} value={user._id}>
                  {user.nom} {user.prenom} {user.telephone}
                </option>
              ))}
            </select>
          </div>
          <div className="form-control">
            <label className="label">
              <span className="label-text">Filtre Parametre</span>
            </label>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Rechercher des tests..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
              className="input input-bordered input-primary w-full sm:max-w-xs"
            />
            <label className="label">
              <span className="label-text">Paramettre</span>
            </label>
            <select
              className="select select-primary w-full sm:max-w-xs"
              onChange={(e) => {
                handleTestSelection(e.target.value)
                // Deselectionne l'option : un test retire peut etre rechoisi.
                e.target.selectedIndex = -1
              }}
              multiple
            >
              <option disabled value="">
                Choisir des paramettres
              </option>
              {filteredTests.map((test) => (
                <option key={test._id} value={test._id}>
                  {test.nom}
                </option>
              ))}
            </select>
            {/* Ecran tactile : chaque parametre choisi est une rangee qui
                passe a la ligne, avec une croix de 44px (pleine largeur
                sur telephone, pour que les croix soient alignees). */}
            <div className="flex flex-wrap gap-2 mt-2">
              {selectedTests.map((test) => (
                <div
                  key={test._id}
                  className="badge badge-primary badge-outline max-lg:h-auto max-lg:min-h-[2.75rem] max-lg:justify-between max-lg:gap-1 max-lg:whitespace-normal max-lg:break-words max-lg:py-0 max-lg:pl-3 max-lg:pr-0 max-lg:text-left max-sm:w-full"
                >
                  {test.nom}
                  <FontAwesomeIcon
                    icon={faTimes}
                    className="ml-2 cursor-pointer max-lg:ml-0 max-lg:h-4 max-lg:w-4 max-lg:shrink-0 max-lg:p-3.5"
                    onClick={() => handleTestRemoval(test._id)}
                  />
                </div>
              ))}
            </div>

            {/* // Type d analyse */}
            <div className="form-control">
              <label className="label">
                Type d'analyse(fait au labo ou pas)
              </label>
              <select
                className="select select-bordered"
                value={typeAnalyse}
                onChange={handleTypeAnalyseChange}
              >
                <option value="" disabled>
                  Choisissez
                </option>
                {/* option */}
                <option value="Interne">Interne</option>
                <option value="Externe">Externe</option>
              </select>
            </div>

            {/* Prescripteur : medecin/structure qui a prescrit (texte libre,
                affiche dans l'en-tete du resultat) */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">Prescripteur</span>
              </label>
              <input
                type="text"
                className="input input-bordered"
                placeholder="Ex : Dr Papa M. GUEYE"
                value={prescripteur}
                onChange={(e) => setPrescripteur(e.target.value)}
              />
            </div>

            {/* === PARTENAIRE : une seule question, 3 selects exclusifs ===
                Assurance / IPM+Sococim / Clinique. L'utilisateur ne choisit
                qu'UN seul partenaire ; c'est lui qui pilote la tarification
                (assurance/ipm/sococim avec couverture, ou clinique au
                prixClinique). */}
            <div className="form-control">
              {/* Telephone : la question au-dessus, Oui / Non dessous. */}
              <label className="cursor-pointer label max-sm:flex-col max-sm:items-start">
                <span className="label-text">
                  Le patient a-t-il un partenaire ?
                </span>
                <div className="flex mt-2 max-lg:items-center">
                  <input
                    className="radio radio-primary"
                    type="radio"
                    value="oui"
                    checked={hasPartenaire === 'oui'}
                    onChange={() => setHasPartenaire('oui')}
                  />{' '}
                  <span className="ml-2">Oui</span>
                  <input
                    className="radio radio-primary ml-4 max-lg:ml-8"
                    type="radio"
                    value="non"
                    checked={hasPartenaire === 'non'}
                    onChange={() => {
                      setHasPartenaire('non')
                      setSelectedPartenaireId('')
                      setSelectedPartenaireType('')
                      setSelectedCliniqueId('')
                    }}
                  />{' '}
                  <span className="ml-2">Non</span>
                </div>
              </label>
            </div>

            {hasPartenaire === 'oui' && (
              <>
                <p className="text-sm text-warning mb-1">
                  Choisissez UN seul partenaire parmi les trois listes.
                </p>

                {/* 1) Assurance */}
                <div>
                  <label className="label">
                    <span className="label-text">Assurance</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Filtrer les assurances..."
                    value={searchTermPartenaire}
                    onChange={(e) => setSearchTermPartenaire(e.target.value)}
                    className="input input-bordered input-primary w-full sm:max-w-xs mb-1"
                  />
                  <select
                    className="select select-primary w-full sm:max-w-xs"
                    value={
                      selectedPartenaireType === 'assurance'
                        ? selectedPartenaireId
                        : ''
                    }
                    onChange={(e) => handleSelectPartenaire(e.target.value)}
                  >
                    <option value="">Sélectionner une assurance</option>
                    {filteredAssurances.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.nom}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2) IPM / Sococim */}
                <div>
                  <label className="label">
                    <span className="label-text">IPM / Sococim</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Filtrer IPM / Sococim..."
                    value={searchTermIpm}
                    onChange={(e) => setSearchTermIpm(e.target.value)}
                    className="input input-bordered input-primary w-full sm:max-w-xs mb-1"
                  />
                  <select
                    className="select select-primary w-full sm:max-w-xs"
                    value={
                      ['ipm', 'sococim'].includes(selectedPartenaireType)
                        ? selectedPartenaireId
                        : ''
                    }
                    onChange={(e) => handleSelectPartenaire(e.target.value)}
                  >
                    <option value="">Sélectionner IPM / Sococim</option>
                    {filteredIpmSococim.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.nom}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3) Clinique */}
                <div>
                  <label className="label">
                    <span className="label-text">Clinique partenaire</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Filtrer les cliniques..."
                    value={searchTermClinique}
                    onChange={(e) => setSearchTermClinique(e.target.value)}
                    className="input input-bordered input-primary w-full sm:max-w-xs mb-1"
                  />
                  <select
                    className="select select-primary w-full sm:max-w-xs"
                    value={selectedCliniqueId}
                    onChange={(e) => handleSelectClinique(e.target.value)}
                  >
                    <option value="">Sélectionner une clinique</option>
                    {filteredCliniques.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Couverture : uniquement pour assurance / ipm / sococim */}
                {['ipm', 'assurance', 'sococim'].includes(
                  selectedPartenaireType
                ) && (
                  <div>
                    <label className="label">
                      <span className="label-text">
                        Pourcentage de couverture
                      </span>
                    </label>
                    <input
                      type="number"
                      className="input input-primary w-full sm:max-w-xs"
                      value={pourcentageCouverture}
                      onChange={(e) => setPourcentageCouverture(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
          {/* <div>
            <label className="cursor-pointer label">
              <span className="label-text">PC1 (2000 Cfa)</span>
              <input
                type="checkbox"
                checked={pc1}
                onChange={(e) => setPc1(e.target.checked)}
                className="checkbox checkbox-primary ml-4"
              />
            </label>
          </div> */}
          {/* <div>
            <label className="cursor-pointer label">
              <span className="label-text">PC2 (4000 Cfa)</span>
              <input
                type="checkbox"
                checked={pc2}
                onChange={(e) => setPc2(e.target.checked)}
                className="checkbox checkbox-primary ml-4"
              />
            </label>
          </div> */}
          <div>
  <label className="label">
    <span className="label-text">Nombre de PC1 (2000 CFA chacun)</span>
  </label>
  <input
    type="number"
    min="0"
    value={pc1Quantity}
    onChange={(e) => setPc1Quantity(parseInt(e.target.value) || 0)}
    className="input input-bordered input-primary w-full sm:max-w-xs"
    placeholder="Ex: 2 pour sang + urine"
  />
  <span className="text-sm text-gray-600 mt-1">
    Total PC1: {pc1Quantity * 2000} CFA
  </span>
</div>

<div>
  <label className="label">
    <span className="label-text">Nombre de PC2 (4000 CFA chacun)</span>
  </label>
  <input
    type="number"
    min="0"
    value={pc2Quantity}
    onChange={(e) => setPc2Quantity(parseInt(e.target.value) || 0)}
    className="input input-bordered input-primary w-full sm:max-w-xs"
    placeholder="Nombre de prélèvements PC2"
  />
  <span className="text-sm text-gray-600 mt-1">
    Total PC2: {pc2Quantity * 4000} CFA
  </span>
</div>

          <div>
            <label className="label">
              <span className="label-text">Déplacement</span>
            </label>
            <input
              type="number"
              value={deplacement}
              onChange={(e) => setDeplacement(e.target.value)}
              className="input input-bordered input-primary w-full sm:max-w-xs"
            />
          </div>

          {/* Ajouter dans le formulaire, au-dessus du bouton de soumission */}
          <div>
            <label className="cursor-pointer label max-sm:flex-col max-sm:items-start">
              <span className="label-text">Avez-vous une réduction ?</span>
              <div className="max-sm:mt-2 max-sm:flex max-sm:items-center">
                <input
                  type="radio"
                  className="radio radio-primary ml-4 max-sm:ml-0"
                  name="hasReduction"
                  checked={hasReduction}
                  onChange={() => setHasReduction(true)}
                />{' '}
                <span className="ml-2">Oui</span>
                <input
                  className="radio radio-primary ml-4 max-lg:ml-8"
                  type="radio"
                  name="hasReduction"
                  checked={!hasReduction}
                  onChange={() => setHasReduction(false)}
                />{' '}
                <span className="ml-2">Non</span>
              </div>
            </label>
          </div>
          {hasReduction && (
            <>
              <div>
                <label>Type de réduction</label>
                <select
                  value={reductionType}
                  onChange={(e) => setReductionType(e.target.value)}
                  className="select select-primary w-full sm:max-w-xs"
                >
                  <option value="pourcentage">Pourcentage</option>
                  <option value="montant">Montant</option>
                </select>
              </div>
              <div>
                <label>Valeur de la réduction</label>
                <input
                  type="number"
                  value={reductionValue}
                  onChange={(e) => setReductionValue(e.target.value)}
                  className="input input-primary w-full sm:max-w-xs"
                />
              </div>
            </>
          )}
          <div className="form-control">
            <label className="label">
              <span className="label-text">Ordonnance (PDF)</span>
            </label>
            <input
              type="file"
              className="file-input file-input-bordered file-input-primary w-full sm:max-w-xs"
              onChange={handleOrdonnanceChange}
            />
          </div>

          {/* // Dans le formulaire de soumission */}
          {/* Recap estime en LIVE (reproduit la logique backend). La
              reduction s'applique exclusivement sur la part patient. */}
          <RecapPaiement
            prixTotal={liveCalc.prixTotal}
            prixPartenaire={liveCalc.prixPartenaire}
            prixPatient={liveCalc.prixPatient}
            paiements={paiements}
            reductionAppliquee={liveCalc.reductionAppliquee}
          />

          {/* Statut paiement = calcule automatiquement au save selon
              la somme des paiements vs part patient. Plus de select
              manuel ici : la verite est dans les paiements. */}
          <PaiementsSection
            value={paiements}
            onChange={setPaiements}
            prixPatient={liveCalc.prixPatient}
          />
          <div className="text-xs opacity-70 mt-1 italic">
            Le statut du paiement (Impayée / Reliquat / Payée) sera défini automatiquement selon le total payé par rapport à la part patient.
          </div>

          <div className="form-control">
            <label className="label">
              <span className="label-text">Date de récupération</span>
            </label>
            <input
              ref={dateRecupRef}
              type="datetime-local"
              className="input input-bordered cursor-pointer"
              value={dateDeRecuperation}
              onChange={(e) => setDateDeRecuperation(e.target.value)}
              onClick={() => {
                // Ouvre directement le calendrier au clic n'importe
                // ou dans le champ (sinon il faut cliquer sur la
                // petite icone calendrier a droite).
                try { dateRecupRef.current?.showPicker?.() } catch (_) {}
              }}
            />
          </div>

          {isLoading ? (
            <div className="flex justify-center items-center">
              <span className="loading loading-spinner text-primary"></span>
            </div>
          ) : (
            <div className="actions">
              <button
                type="submit"
                className="btn btn-primary mt-4 w-full sm:mt-1 sm:w-auto"
                disabled={isLoading}
              >
                Enregistrer
              </button>
            </div>
          )}
        </form>
      </div>
    </>
  )
}

CreateAnalyseForm.propTypes = {
  onAnalyseChange: PropTypes.func.isRequired,
  preselectedUserId: PropTypes.string,
}

export default CreateAnalyseForm
