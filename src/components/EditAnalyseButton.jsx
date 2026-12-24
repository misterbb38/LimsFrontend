import { useState, useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEdit, faTimes } from '@fortawesome/free-solid-svg-icons'
import PaiementsSection from './PaiementsSection'
import RecapPaiement from './RecapPaiement'
import { aujourdhui, jourDuDossier } from '../utils/dateDossier'

function EditAnalyseButton({ analyseId, onAnalyseUpdated }) {
  const [showModal, setShowModal] = useState(false)
  const [selectedTests, setSelectedTests] = useState([])
  const [availableTests, setAvailableTests] = useState([])
  const [ordonnancePdf, setOrdonnancePdf] = useState(null)
  const [statusPayement, setStatusPayement] = useState('')
  const [typeAnalyse, setTypeAnalyse] = useState('')
  const [prescripteur, setPrescripteur] = useState('')
  // Mode test : permet de modifier manuellement le numero d'analyse.
  const [modeTest, setModeTest] = useState(false)
  const [numeroTest, setNumeroTest] = useState('')
  // const [pc1, setPc1] = useState(false)
  // const [pc2, setPc2] = useState(false)

  const [pc1Quantity, setPc1Quantity] = useState(0)
const [pc2Quantity, setPc2Quantity] = useState(0)
  const [deplacement, setDeplacement] = useState(0)
  const [dateDeRecuperation, setDateDeRecuperation] = useState('')
  // Date du dossier (jour de createdAt). `dateDossierInitiale` sert a
  // n'envoyer la date que si elle a vraiment ete changee.
  const [dateDossier, setDateDossier] = useState('')
  const [dateDossierInitiale, setDateDossierInitiale] = useState('')
  const [avance, setAvance] = useState(0) // Nouvel état pour l'avance
  const [paiements, setPaiements] = useState([])
  const [prixPatient, setPrixPatient] = useState(0)
  const [prixTotal, setPrixTotal] = useState(0)
  const [prixPartenaireDisplay, setPrixPartenaireDisplay] = useState(0)
  const [reliquat, setReliquat] = useState(0) // Nouvel état pour le reliquat

  const [avancePatient, setAvancePatient] = useState(0) // Nouvel état pour l'avance

  // Partenaire unique : 1 question + 3 selects exclusifs (Assurance /
  // IPM+Sococim / Clinique). Un seul partenaire choisi pilote le prix.
  const [hasPartenaire, setHasPartenaire] = useState('')
  const [selectedPartenaireId, setSelectedPartenaireId] = useState('')
  const [selectedPartenaireType, setSelectedPartenaireType] = useState('')
  const [pourcentageCouverture, setPourcentageCouverture] = useState(0)
  const [selectedCliniqueId, setSelectedCliniqueId] = useState('')
  const [searchTermClinique, setSearchTermClinique] = useState('')
  const [searchTermIpm, setSearchTermIpm] = useState('')

  const [hasReduction, setHasReduction] = useState('')
  const [reductionType, setReductionType] = useState('pourcentage')
  const [reductionValue, setReductionValue] = useState(0)

  const [partenaires, setPartenaires] = useState([])

  // Ajout d'un état pour la recherche
  const [searchTerm, setSearchTerm] = useState('')
  const [searchTermPartenaire, setSearchTermPartenaire] = useState('')
  const [isLoading, setIsLoading] = useState(false) // État pour le chargement

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  // Chargement A L'OUVERTURE de la fenetre (et non a l'affichage de la
  // liste) :
  //  - « Annuler » puis rouvrir repart des donnees enregistrees (les
  //    modifications abandonnees restaient et partaient au prochain
  //    enregistrement) ;
  //  - la page Analyses ne lance plus 3 requetes par ligne (dont tout le
  //    catalogue) a chaque affichage.
  const [pret, setPret] = useState(false)
  useEffect(() => {
    if (!showModal) return
    let annule = false
    setPret(false)
    setModeTest(false)
    Promise.all([
      fetchPartenaires(),
      analyseId ? fetchAnalyseData() : null,
      fetchAvailableTests(),
    ]).finally(() => {
      if (!annule) setPret(true)
    })
    return () => {
      annule = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showModal, analyseId])

  const fetchPartenaires = async () => {
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token
    try {
      const response = await fetch(`${apiUrl}/api/partenaire`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      setPartenaires(data.data || [])
      console.log(data)
    } catch (error) {
      console.error('Erreur lors du chargement des partenaires:', error)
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

  // Selection assurance/ipm/sococim : id + type reel, vide la clinique.
  const handleSelectPartenaire = (id) => {
    setSelectedPartenaireId(id)
    const p = partenaires.find((x) => x._id === id)
    setSelectedPartenaireType(p ? p.typePartenaire : '')
    setSelectedCliniqueId('')
  }
  // Selection clinique : vide le partenaire assurance/ipm/sococim.
  const handleSelectClinique = (id) => {
    setSelectedCliniqueId(id)
    setSelectedPartenaireId('')
    setSelectedPartenaireType('')
  }


  const fetchAnalyseData = async () => {
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token
    try {
      const response = await fetch(`${apiUrl}/api/analyse/${analyseId}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (data.success && data.data) {
        console.log(data)
        setSelectedTests(Array.isArray(data.data.tests) ? data.data.tests : [])
        setOrdonnancePdf(data.data.ordonnancePdf || null)
        setNumeroTest(data.data.identifiant || '')
        const jour = jourDuDossier(data.data.createdAt)
        setDateDossier(jour)
        setDateDossierInitiale(jour)
        const partenaireId =
          data.data.partenaireId && data.data.partenaireId._id
            ? data.data.partenaireId._id
            : ''
        setSelectedPartenaireId(partenaireId)
        setSelectedPartenaireType(data.data.partenaireId?.typePartenaire || '')
        setPourcentageCouverture(data.data.pourcentageCouverture || 0)

        // Pre-remplit la clinique partenaire si l'analyse en a une.
        const cliniqueId =
          data.data.cliniquePartenaireId && data.data.cliniquePartenaireId._id
            ? data.data.cliniquePartenaireId._id
            : ''
        setSelectedCliniqueId(cliniqueId)
        // Un seul partenaire (assurance/ipm/sococim OU clinique) -> question
        // unique "a-t-il un partenaire ?"
        setHasPartenaire(partenaireId || cliniqueId ? 'oui' : 'non')
        setHasReduction(data.data.reduction > 0 ? 'oui' : 'non')
        setReductionType(data.data.typeReduction || 'pourcentage')
        setReductionValue(data.data.reduction || 0)
        // setPc1(data.data.pc1 === 2000) // true si pc1 est 2000, sinon false
        // setPc2(data.data.pc2 === 4000)

        setPc1Quantity(data.data.pc1 > 0 ? Math.round(data.data.pc1 / 2000) : 0)
setPc2Quantity(data.data.pc2 > 0 ? Math.round(data.data.pc2 / 4000) : 0)
        setStatusPayement(data.data.statusPayement || 'Impayée') // Utilisez la valeur par défaut si aucune donnée n'est disponible
        setTypeAnalyse(data.data.typeAnalyse)
        setPrescripteur(data.data.prescripteur || '')
        setAvance(data.data.avance || 0) // Récupération de l'avance
        setAvancePatient(data.data.avance || 0) // Récupération de l'avance
        setPaiements(Array.isArray(data.data.paiements) ? data.data.paiements : [])
        setPrixPatient(Number(data.data.prixPatient) || 0)
        setPrixTotal(Number(data.data.prixTotal) || 0)
        setPrixPartenaireDisplay(Number(data.data.prixPartenaire) || 0)
        setReliquat(data.data.reliquat || 0) // Récupération du reliquat
        setDeplacement(data.data.deplacement || 0)

        // Date de recuperation en UTC (fuseau +00) : on lit les
        // composantes UTC et on les passe au champ datetime-local
        // pour que l'utilisateur voie la meme heure quel que soit
        // son fuseau navigateur.
        const raw = data.data.dateDeRecuperation
        if (raw) {
          const d = new Date(raw)
          if (!isNaN(d)) {
            const pad = (n) => String(n).padStart(2, '0')
            const formatted = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
            setDateDeRecuperation(formatted)
          } else {
            setDateDeRecuperation('')
          }
        } else {
          setDateDeRecuperation('')
        }
      }
    } catch (error) {
      console.error(
        "Erreur lors de la récupération des données de l'analyse:",
        error
      )
    }
  }

  const searchInputRef = useRef(null)
  const dateRecupRef = useRef(null)

  const handleTestSelection = (testId) => {
    if (!selectedTests.find((test) => test._id === testId)) {
      const selectedTest = availableTests.find((test) => test._id === testId)
      if (selectedTest) {
        setSelectedTests([...selectedTests, selectedTest])
        setSearchTerm('')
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

  const handleAvanceChange = (e) => {
    const value = parseFloat(e.target.value) || 0 // Utiliser parseFloat
    setAvance(value)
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

  // 3 categories de partenaires (choix exclusif d'un seul) : Assurance,
  // IPM+Sococim, Clinique. Chaque partenaire garde son type reel.
  const partenairesByType = (types, term) => {
    const list = partenaires
      .filter((p) => types.includes(p.typePartenaire))
      .sort((a, b) => a.nom.localeCompare(b.nom))
    return term
      ? list.filter((p) => p.nom.toLowerCase().includes(term.toLowerCase()))
      : list
  }
  const filteredAssurances = partenairesByType(['assurance'], searchTermPartenaire)
  const filteredIpmSococim = partenairesByType(['ipm', 'sococim'], searchTermIpm)
  const filteredCliniques = partenairesByType(['clinique'], searchTermClinique)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true) // Début du chargement
    const userInfo = JSON.parse(localStorage.getItem('userInfo'))
    const token = userInfo?.token

    const userconnect = userInfo?._id

    if (selectedTests.length === 0) {
      alert('Choisissez au moins un paramètre')
      setIsLoading(false)
      return
    }
    // Valeurs impossibles : une couverture au-dela de 100 % donnait une part
    // patient negative, une reduction negative augmentait le prix.
    const couv = Number(pourcentageCouverture) || 0
    if (selectedPartenaireId && (couv < 0 || couv > 100)) {
      alert('Le pourcentage de couverture doit être compris entre 0 et 100.')
      setIsLoading(false)
      return
    }
    if (
      hasReduction === 'oui' &&
      (Number(reductionValue) < 0 ||
        (reductionType === 'pourcentage' && Number(reductionValue) > 100))
    ) {
      alert('La réduction doit être positive (et au plus 100 en pourcentage).')
      setIsLoading(false)
      return
    }
    if (Number(deplacement) < 0) {
      alert('Le déplacement ne peut pas être négatif.')
      setIsLoading(false)
      return
    }

    const formData = new FormData()
    selectedTests.forEach((test) => {
      formData.append('tests', test._id) // Ajouter chaque ID de test individuellement
    })
    if (ordonnancePdf) {
      formData.append('ordonnancePdf', ordonnancePdf)
    }
    formData.append('userOwn', userconnect)
    // formData.append('pc1', pc1 ? 2000 : 0) // Envoyer 2000 si coché, sinon 0
    // formData.append('pc2', pc2 ? 4000 : 0) // Envoyer 4000 si coché, sinon 0
    formData.append('pc1', pc1Quantity * 2000) // Calculer le montant total PC1
formData.append('pc2', pc2Quantity * 4000) // Calculer le montant total PC2
    formData.append('deplacement', deplacement) // Envoyer la valeur de déplacemen
    // Force interpretation UTC cote backend
    formData.append(
      'dateDeRecuperation',
      dateDeRecuperation ? `${dateDeRecuperation}:00Z` : ''
    )

    // Partenaire unique. On envoie toujours les cles pour permettre au
    // backend de basculer/vider correctement :
    // - assurance/ipm/sococim : partenaireId + couverture, clinique videe
    // - clinique : cliniquePartenaireId + couverture 0 (vide l'ancien
    //   partenaire cote backend), facturee au prixClinique
    // - aucun (PAF) : les deux videes
    if (selectedPartenaireId) {
      formData.append('partenaireId', selectedPartenaireId)
      formData.append('pourcentageCouverture', pourcentageCouverture.toString())
      formData.append('cliniquePartenaireId', '')
    } else if (selectedCliniqueId) {
      formData.append('cliniquePartenaireId', selectedCliniqueId)
      formData.append('pourcentageCouverture', '0')
    } else {
      formData.append('cliniquePartenaireId', '')
      formData.append('pourcentageCouverture', '0')
    }
    // De même, pour la réduction, vérifie que reductionType n'est pas vide
    if (hasReduction === 'oui' && reductionType && reductionValue > 0) {
      formData.append('reduction', reductionValue.toString()) // Convertir en chaîne si nécessaire
      formData.append('typeReduction', reductionType)
    }
    formData.append('statusPayement', statusPayement)
    formData.append('typeAnalyse', typeAnalyse)
    formData.append('prescripteur', prescripteur.trim())

    // Mode test : modifier le numero d'analyse (identifiant).
    if (modeTest && numeroTest.trim() !== '') {
      formData.append('modeTest', 'true')
      formData.append('identifiantManuel', numeroTest.trim())
    }
    // Date du dossier : envoyee seulement si elle a ete changee.
    if (dateDossier && dateDossier !== dateDossierInitiale) {
      formData.append('dateDossier', dateDossier)
    }
    if (statusPayement === 'Reliquat') {
      formData.append('avance', avance) // Ajouter l'avance au formData
      console.log('Avance ajoutée au formData:', avance) // Vérification
    }

    // Detail des paiements (multi-modes). Toujours envoye (meme vide)
    // pour permettre la mise a jour. Le backend recalcule l'avance.
    formData.append('paiements', JSON.stringify(paiements))

    try {
      const response = await fetch(`${apiUrl}/api/analyse/${analyseId}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          // Ne pas définir 'Content-Type' ici; FormData s'en charge
        },
        body: formData,
      })
      const data = await response.json()
      if (data.success) {
        setShowModal(false)
        onAnalyseUpdated()
      } else {
        alert(
          data.error || data.message || "Échec de la modification de l'analyse"
        )
      }
    } catch (error) {
      console.error("Erreur lors de la mise à jour de l'analyse:", error)
      alert("Erreur lors de la modification de l'analyse : " + error.message)
    } finally {
      setIsLoading(false) // Fin du chargement
    }
  }

  return (
    <>
      <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(true)}>
        <FontAwesomeIcon icon={faEdit} />
      </button>
      {showModal && (
        <div className="modal modal-open">
          <div className="modal-box w-11/12 max-w-3xl">
            {/* Sous 1024px : croix qui reste visible pendant le defilement
                (meme effet que « Annuler », tout en bas) */}
            <div className="modal-fermer lg:hidden">
              <button
                type="button"
                className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
                aria-label="Fermer"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>
            <h3 className="font-bold text-lg max-lg:pr-10">Modifier l'analyse</h3>
            {!pret && (
              <div className="flex items-center gap-2 py-2 text-sm opacity-70">
                <span className="loading loading-spinner loading-sm text-primary"></span>
                Chargement du dossier…
              </div>
            )}
            <form onSubmit={handleSubmit}>
              {/* Mode test : modifier manuellement le numero d'analyse */}
              <div className="mb-3 rounded-lg border border-warning/40 bg-warning/10 p-3">
                <label className="label cursor-pointer justify-start gap-3">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-warning"
                    checked={modeTest}
                    onChange={(e) => setModeTest(e.target.checked)}
                  />
                  <span className="label-text font-medium">
                    Mode test (modifier le numéro d&apos;analyse)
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

              {/* Date du dossier : a corriger pour un ancien resultat */}
              <div className="form-control mb-3">
                <label className="label" htmlFor={`date-dossier-${analyseId}`}>
                  <span className="label-text">Date du dossier</span>
                </label>
                <input
                  id={`date-dossier-${analyseId}`}
                  type="date"
                  className="input input-bordered w-full sm:max-w-xs"
                  value={dateDossier}
                  max={aujourdhui()}
                  onChange={(e) => setDateDossier(e.target.value)}
                />
                <span className="mt-1 text-xs opacity-70">
                  {dateDossier && dateDossier !== dateDossierInitiale
                    ? 'La date sera modifiée : elle apparaîtra sur le compte rendu, dans les antériorités et dans la facturation.'
                    : 'Pour un ancien résultat, mettez la vraie date du dossier.'}
                </span>
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text">Filtre Paramettre</span>
                </label>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Rechercher des tests..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  autoFocus
                  className="input input-bordered w-full mb-2"
                />
                <label className="label">
                  <span className="label-text">Paramettre</span>
                </label>
                <select
                  className="select select-bordered"
                  defaultValue=""
                  onChange={(e) => {
                    handleTestSelection(e.target.value)
                    // Deselectionne l'option : un test retire peut etre rechoisi.
                    e.target.selectedIndex = -1
                  }}
                  multiple
                >
                  <option disabled value="">
                    Choisir des tests
                  </option>
                  {filteredTests.map((test) => (
                    <option key={test._id} value={test._id}>
                      {test.nom}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2 mt-2">
                  {selectedTests.map((test) => (
                    // Sous 1024px : etiquette plus haute, nom long sur plusieurs
                    // lignes et croix de retrait assez grande pour le doigt.
                    <div
                      key={test._id}
                      className="badge badge-primary badge-outline max-lg:h-auto max-lg:max-w-full max-lg:py-0 max-lg:pl-3 max-lg:pr-0 max-lg:text-left"
                    >
                      {test.nom}
                      <FontAwesomeIcon
                        icon={faTimes}
                        className="ml-2 cursor-pointer max-lg:ml-0 max-lg:box-content max-lg:shrink-0 max-lg:px-3 max-lg:py-2.5"
                        onClick={() => handleTestRemoval(test._id)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* // Type d analyse */}
              <div className="form-control">
                <label className="label">
                  Type d'analyse(fait au labo ou pas)
                </label>
                <select
                  className="select select-bordered"
                  value={typeAnalyse}
                  onChange={(e) => setTypeAnalyse(e.target.value)}
                >
                  <option value="" disabled>
                    Choisissez
                  </option>
                  {/* option */}
                  <option value="Interne">Interne</option>
                  <option value="Externe">Externe</option>
                </select>
              </div>

              {/* Prescripteur : medecin/structure qui a prescrit (texte
                  libre, affiche dans l'en-tete du resultat) */}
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
                  Assurance / IPM+Sococim / Clinique. Un seul partenaire
                  choisi pilote la tarification. */}
              <div className="form-control">
                {/* Telephone : la question au-dessus, Oui / Non dessous (a cote,
                    « Oui » et « Non » etaient coupes en deux). */}
                <label className="cursor-pointer label max-sm:flex-col max-sm:items-start">
                  <span className="label-text">
                    Le patient a-t-il un partenaire ?
                  </span>
                  <div className="flex mt-2 max-lg:items-center">
                    <input
                      type="radio"
                      name="hasPartenaire"
                      className="radio radio-primary"
                      value="oui"
                      checked={hasPartenaire === 'oui'}
                      onChange={() => setHasPartenaire('oui')}
                    />{' '}
                    <span className="ml-2">Oui</span>
                    <input
                      type="radio"
                      name="hasPartenaire"
                      className="radio radio-primary ml-4 max-lg:ml-8"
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

                {hasPartenaire === 'oui' && (
                  <>
                    <p className="text-sm text-warning mb-1">
                      Choisissez UN seul partenaire parmi les trois listes.
                    </p>

                    {/* 1) Assurance */}
                    <label className="label">
                      <span className="label-text">Assurance</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Filtrer les assurances..."
                      value={searchTermPartenaire}
                      onChange={(e) => setSearchTermPartenaire(e.target.value)}
                      className="input input-bordered w-full sm:max-w-xs mb-1"
                    />
                    <select
                      className="select select-primary w-full sm:max-w-xs mb-2"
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

                    {/* 2) IPM / Sococim */}
                    <label className="label">
                      <span className="label-text">IPM / Sococim</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Filtrer IPM / Sococim..."
                      value={searchTermIpm}
                      onChange={(e) => setSearchTermIpm(e.target.value)}
                      className="input input-bordered w-full sm:max-w-xs mb-1"
                    />
                    <select
                      className="select select-primary w-full sm:max-w-xs mb-2"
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

                    {/* 3) Clinique */}
                    <label className="label">
                      <span className="label-text">Clinique partenaire</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Filtrer les cliniques..."
                      value={searchTermClinique}
                      onChange={(e) => setSearchTermClinique(e.target.value)}
                      className="input input-bordered w-full sm:max-w-xs mb-1"
                    />
                    <select
                      className="select select-primary w-full sm:max-w-xs mb-2"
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

                    {/* Couverture : uniquement assurance / ipm / sococim */}
                    {['ipm', 'assurance', 'sococim'].includes(
                      selectedPartenaireType
                    ) && (
                      <input
                        type="number"
                        placeholder="Pourcentage de couverture"
                        className="input input-primary w-full sm:max-w-xs mt-2"
                        value={pourcentageCouverture}
                        onChange={(e) =>
                          setPourcentageCouverture(e.target.value)
                        }
                      />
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
              </div>
              <div>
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
              <div className="form-control">
                <label className="cursor-pointer label max-sm:gap-3">
                  <span className="label-text">Avez-vous une réduction ?</span>
                  <div className="flex mt-2">
                    <input
                      type="radio"
                      name="hasReduction"
                      className="radio radio-primary"
                      value="oui"
                      checked={hasReduction === 'oui'}
                      onChange={() => setHasReduction('oui')}
                    />{' '}
                    <span className="ml-2">Oui</span>
                    <input
                      type="radio"
                      name="hasReduction"
                      className="radio radio-primary ml-4"
                      value="non"
                      checked={hasReduction === 'non'}
                      onChange={() => setHasReduction('non')}
                    />{' '}
                    <span className="ml-2">Non</span>
                  </div>
                </label>
                {hasReduction === 'oui' && (
                  <>
                    <select
                      className="select select-primary w-full sm:max-w-xs mt-2"
                      value={reductionType}
                      onChange={(e) => {
                        setReductionType(e.target.value)
                        // Si "Sélectionner une type" est choisi (valeur vide), réinitialiser reductionValue à 0
                        if (e.target.value === '') {
                          setReductionValue(0) // Réinitialiser la valeur de réduction, assurez-vous que cela est cohérent avec vos attentes (ici mis comme une chaîne vide pour signifier "pas de réduction")
                        }
                      }}
                    >
                      <option value="">Sélectionner un type</option>
                      <option value="pourcentage">Pourcentage</option>
                      <option value="montant">Montant</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Valeur de la réduction"
                      className="input input-primary w-full sm:max-w-xs mt-2"
                      value={reductionValue}
                      onChange={(e) => setReductionValue(e.target.value)}
                    />
                  </>
                )}
              </div>
              {/* Champ pour l'ordonnance PDF */}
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
              {/* Recap automatique : part patient / part partenaire +
                  statut paiement calcule cote backend. L'utilisateur
                  saisit juste les paiements ; le statut suit. */}
              <RecapPaiement
                prixTotal={Number(prixTotal) || 0}
                prixPartenaire={Number(prixPartenaireDisplay) || 0}
                prixPatient={prixPatient}
                paiements={paiements}
                reductionAppliquee={(() => {
                  // prixPatient stocke = deja apres reduction. On
                  // reconstruit le montant deduit pour l'affichage.
                  const r = Number(reductionValue) || 0
                  if (hasReduction !== 'oui' || r <= 0) return 0
                  if (reductionType === 'montant') return r
                  if (reductionType === 'pourcentage' && r < 100) {
                    return (prixPatient * r) / (100 - r)
                  }
                  return 0
                })()}
              />

              <PaiementsSection
                value={paiements}
                onChange={setPaiements}
                prixPatient={prixPatient}
              />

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
                    try { dateRecupRef.current?.showPicker?.() } catch (_) {}
                  }}
                />
              </div>
              {/* Telephone : « Enregistrer » au-dessus d'« Annuler » */}
              <div className="modal-action max-sm:!flex-col">
                {isLoading ? (
                  <div className="flex justify-center items-center">
                    <span className="loading loading-spinner text-primary"></span>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!pret}
                  >
                    Enregistrer
                  </button>
                )}
                {/* !ml-0 : la marge DaisyUI entre boutons ferait deborder le
                    bouton pleine largeur du telephone */}
                <button
                  type="button"
                  className="btn max-sm:!ml-0"
                  onClick={() => setShowModal(false)}
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

EditAnalyseButton.propTypes = {
  analyseId: PropTypes.string.isRequired,
  onAnalyseUpdated: PropTypes.func.isRequired,
}

export default EditAnalyseButton
