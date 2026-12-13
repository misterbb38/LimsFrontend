import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEye } from '@fortawesome/free-solid-svg-icons'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import EditHistoriqueButton from './EditHistoriqueButton'
import EditResultatButton from './EditResultatButton'
import EditFileResultatButton from './EditFileResultatButton'
import AddHistoriqueForm from './AddHistoriqueForm'
import AddResultatForm from './AddResultatForm'
import SaisieSerologieForm from './SaisieSerologieForm'
import { trouverPaires } from '../utils/serologiePaires'
import EditPatientButton from './EditPatientButton'
import { formatAge } from '../utils/age'
import AddExterneResultat from './AddExterneResultat'
import ShareResultatButton from './ShareResultatButton'
// import GenerateBarcodeButton from './GenerateBarcodeButton'

function ViewAnalyseButton({ analyseId, onAnalyseRefresh, sourceFacture }) {
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingSMS, setIsLoadingSMS] = useState(false)

  const [analyseData, setAnalyseData] = useState(null)

  const [showToast, setShowToast] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  // Ouvre un <dialog> et remet son contenu (modal-box) en haut pour que
  // l'utilisateur commence toujours au début du formulaire.
  const openDialogAtTop = (dialogId) => {
    const dialog = document.getElementById(dialogId)
    if (!dialog) return
    dialog.showModal()
    requestAnimationFrame(() => {
      const modalBox = dialog.querySelector('.modal-box')
      if (modalBox) modalBox.scrollTop = 0
      dialog.scrollTop = 0
    })
  }

  const [echecChargement, setEchecChargement] = useState(false)
  useEffect(() => {
    fetchAnalyseData(analyseId)
  }, [analyseId, apiUrl])

  const fetchAnalyseData = async (id) => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/analyse/${id}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })
      const data = await response.json()
      if (data.success) {
        setAnalyseData(data.data)
        setEchecChargement(false)
      } else {
        setEchecChargement(true)
      }
    } catch (error) {
      console.error("Erreur lors de la récupération de l'analyse:", error)
      setEchecChargement(true)
    }
  }

  const sendSMS = async () => {
    setIsLoadingSMS(true) // Commencer le chargement
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token

      const response = await fetch(`${apiUrl}/api/sms/send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phoneNumber: analyseData.userId?.telephone,
          analyseId: analyseData._id,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setIsSuccess(true)
        setToastMessage('SMS envoyé avec succès')
        // Sans identifiant, la requete partait sur /api/analyse/undefined
        // et le compteur de SMS n'etait pas mis a jour.
        fetchAnalyseData(analyseId)
      } else {
        setIsSuccess(false)
        setToastMessage("Échec de l'envoi du SMS")
      }
    } catch (error) {
      setIsSuccess(false)
      setToastMessage("Erreur lors de l'envoi du SMS")
    } finally {
      setIsLoadingSMS(false) // Arrêter le chargement
      setShowToast(true)
      setTimeout(() => setShowToast(false), 3000)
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

  const deleteHistorique = async (historiqueId) => {
    const userConfirmed = window.confirm(
      'Êtes-vous sûr de vouloir supprimer cet historique ?'
    )

    if (!userConfirmed) {
      return
    }
    setIsLoading(true) // Commencer le chargement

    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const apiUrl = import.meta.env.VITE_APP_API_BASE_URL // Ensure this is set in your environment variables

      const response = await fetch(`${apiUrl}/api/hist/${historiqueId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()
      if (data.success) {
        alert('Historique supprimé avec succès.')
        // Rafraîchir la liste des tests après la suppression
        fetchAnalyseData(analyseId)
      } else {
        console.error('Failed to delete historique')
        alert(
          'Suppression impossible : ' +
            (data.message || data.error || 'erreur inconnue')
        )
      }
    } catch (error) {
      console.error('Error deleting historique:', error)
      alert('Suppression impossible : le serveur ne répond pas.')
    } finally {
      setIsLoading(false) // Arrêter le chargement
    }
  }

  const deleteFileResultat = async (fileResultatId) => {
    const userConfirmed = window.confirm(
      'Êtes-vous sûr de vouloir supprimer ce fichier résultat ?'
    )

    if (!userConfirmed) {
      return
    }
    setIsLoading(true) // Commencer le chargement

    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const apiUrl = import.meta.env.VITE_APP_API_BASE_URL // Ensure this is set in your environment variables

      const response = await fetch(
        `${apiUrl}/api/fileresultats/${fileResultatId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()
      if (data.success) {
        alert('Fichier résultat supprimé avec succès.')
        // Rafraîchir la liste des fichiers résultats après la suppression
        fetchAnalyseData(analyseId)
      } else {
        console.error('Failed to delete file resultat')
        alert(
          'Suppression impossible : ' +
            (data.message || data.error || 'erreur inconnue')
        )
      }
    } catch (error) {
      console.error('Error deleting file resultat:', error)
      alert('Suppression impossible : le serveur ne répond pas.')
    } finally {
      setIsLoading(false) // Arrêter le chargement
    }
  }

  const deleteResultat = async (resultatId) => {
    const userConfirmed = window.confirm(
      'Êtes-vous sûr de vouloir supprimer ce résultat ?'
    )

    if (!userConfirmed) {
      return
    }
    setIsLoading(true) // Commencer le chargement

    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const apiUrl = import.meta.env.VITE_APP_API_BASE_URL // Ensure this is set in your environment variables

      // Call to delete resultat
      const response = await fetch(`${apiUrl}/api/resultats/${resultatId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (data.success) {
        // Optionally refresh data if needed, adjust based on your application structure

        alert('Resultat supprimé avec succès.') // Afficher une alerte de succès
        fetchAnalyseData(analyseId)
        // You might want to trigger a refresh of the resultats displayed, e.g., by calling a fetch function or updating state
      } else {
        console.error('Failed to delete resultat:', data.message)
        alert(
          'Suppression impossible : ' +
            (data.message || data.error || 'erreur inconnue')
        )
      }
    } catch (error) {
      console.error('Error deleting resultat:', error)
      alert('Suppression impossible : le serveur ne répond pas.')
    } finally {
      setIsLoading(false) // Arrêter le chargement
    }
  }

  // Ajoutez une nouvelle fonction pour gérer la fermeture
  const handleClose = () => {
    document.getElementById(`my_modal_4_${analyseId}`).close()
    if (onAnalyseRefresh) {
      onAnalyseRefresh() // Appel la fonction de rappel passée en prop
    }
  }

  if (!analyseData) {
    // Echec du chargement : proposer de reessayer au lieu de rester bloque
    // sur « Chargement... ».
    if (echecChargement)
      return (
        <button
          type="button"
          className="btn btn-ghost btn-sm text-error"
          title="Le détail n'a pas pu être chargé. Cliquer pour réessayer."
          onClick={() => {
            setEchecChargement(false)
            fetchAnalyseData(analyseId)
          }}
        >
          Réessayer
        </button>
      )
    return <div>Chargement...</div>
  }

  return (
    <>
      <button
        className="btn btn-sm"
        onClick={() => openDialogAtTop(`my_modal_4_${analyseId}`)}
      >
        <FontAwesomeIcon icon={faEye} />
      </button>
      <dialog id={`my_modal_4_${analyseId}`} className="modal">
        {/* Sans transformation (a toutes les largeurs) : les fenetres ouvertes
            depuis la fiche (modifier une etape, un fichier, email du docteur)
            couvrent l'ecran au lieu de s'ouvrir tout en haut du contenu deja
            defile, donc hors de vue sur un long dossier. */}
        <div className="modal-box modal-xl max-h-[90vh] overflow-y-auto relative !transform-none">
          {/* Sous 1024px : croix qui reste visible pendant le defilement
              (meme effet que « Fermer », tout en bas) */}
          <form method="dialog" className="lg:hidden">
            <button
              onClick={handleClose}
              className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
              aria-label="Fermer"
            >
              ✕
            </button>
          </form>
          <div className="flex flex-wrap items-center gap-2 max-lg:pr-10">
            <button
              className="btn btn-primary btn-sm"
              onClick={sendSMS}
              disabled={isLoadingSMS}
            >
              {isLoadingSMS ? (
                <span className="loading loading-spinner loading-xs"></span>
              ) : (
                'Envoyer SMS'
              )}
            </button>
            {/* Pour le partage, on prefere la donnee facture passee par la
                table (meme structure que celle utilisee par le bouton
                "telecharger PDF" visible) plutot que analyseData refetche
                a part : garantit un PDF identique a celui du download. */}
            {(sourceFacture || analyseData) && (
              <ShareResultatButton invoice={analyseData || sourceFacture} />
            )}
            <span className="ml-1 text-sm text-base-content/60">
              {!analyseData?.smsCount
                ? "Aucun SMS n'a encore été envoyé"
                : `${analyseData.smsCount} SMS ${analyseData.smsCount === 1 ? 'a déjà été envoyé' : 'ont déjà été envoyés'}, renvoyez si nécessaire`}
            </span>
          </div>

          {showToast && (
            <div className="toast toast-center toast-middle">
              <div
                className={`alert ${isSuccess ? 'alert-success' : 'alert-error'}`}
              >
                <span className="text-white">{toastMessage}</span>
              </div>
            </div>
          )}

          <div className="divider"></div>
          {/* Open the modal using document.getElementById('ID').showModal() method */}
          {/* Actions de la fiche : deux colonnes sur telephone, a la suite
              sur tablette ; a partir de 1024px, disposition d'origine. */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:block">
          <button
            className="btn max-sm:px-2 max-sm:leading-tight lg:mr-2"
            onClick={() => openDialogAtTop(`my_modal_5_${analyseId}`)}
          >
            Ajouter une mise à jour
          </button>

          <button
            className="btn max-sm:px-2 max-sm:leading-tight"
            onClick={() => openDialogAtTop(`my_modal_6_${analyseId}`)}
          >
            Ajouter un résultat
          </button>

          <dialog
            id={`my_modal_5_${analyseId}`}
            className="modal modal-bottom sm:modal-middle"
          >
            <div className="modal-box">
              <form method="dialog" className="lg:hidden">
                <button
                  className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
                  aria-label="Fermer"
                >
                  ✕
                </button>
              </form>
              <AddHistoriqueForm
                analyseId={analyseId}
                onHistoriqueChange={() => fetchAnalyseData(analyseId)}
                existingHistoriques={analyseData.historiques} // Passer les historiques existants
                analyse={analyseData}
              />
              <div className="modal-action">
                <form method="dialog">
                  <button className="btn">Fermer</button>
                </form>
              </div>
            </div>
          </dialog>

          <dialog id={`my_modal_6_${analyseId}`} className="modal modal-middle">
            <div className="modal-box modal-xl max-h-[90vh] overflow-y-auto">
              <AddResultatForm
                analyseId={analyseId}
                patientId={analyseData.userId?._id}
                onResultatChange={() => fetchAnalyseData(analyseId)}
              />
              <div className="modal-action">
                <form method="dialog">
                  <button
                    className="btn"
                    // onClick={() => handleClose(`my_modal_6_${analyseId}`)}
                  >
                    Fermer
                  </button>
                </form>
              </div>
            </div>
          </dialog>

          {/* Serologies IgG + IgM du dossier : saisie des deux resultats
              sur une seule page. */}
          {trouverPaires(analyseData.tests).length > 0 && (
            <>
              <button
                className="btn btn-outline btn-primary max-sm:px-2 max-sm:leading-tight lg:ml-2"
                onClick={() => openDialogAtTop(`my_modal_igm_${analyseId}`)}
              >
                Saisir IgG + IgM
              </button>
              <dialog
                id={`my_modal_igm_${analyseId}`}
                className="modal modal-middle"
              >
                <div className="modal-box w-11/12 max-w-4xl max-h-[90vh] overflow-y-auto">
                  <SaisieSerologieForm
                    analyseId={analyseId}
                    patientId={analyseData.userId?._id}
                    tests={analyseData.tests}
                    resultats={analyseData.resultat}
                    onResultatChange={() => fetchAnalyseData(analyseId)}
                  />
                  <div className="modal-action">
                    <form method="dialog">
                      <button className="btn">Fermer</button>
                    </form>
                  </div>
                </div>
              </dialog>
            </>
          )}

          <button
            className="btn max-sm:px-2 max-sm:leading-tight lg:ml-2"
            onClick={() => openDialogAtTop(`my_modal_7_${analyseId}`)}
          >
            Ajouter un résultat externe
          </button>

          <dialog id={`my_modal_7_${analyseId}`} className="modal modal-middle">
            <div className="modal-box modal-lg max-h-[90vh] overflow-y-auto">
              <form method="dialog" className="lg:hidden">
                <button
                  className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
                  aria-label="Fermer"
                >
                  ✕
                </button>
              </form>
              <AddExterneResultat
                analyseId={analyseId}
                patientId={analyseData.userId?._id}
                onResultatChange={() => fetchAnalyseData(analyseId)}
              />
              <div className="modal-action">
                <form method="dialog">
                  <button className="btn">Fermer</button>
                </form>
              </div>
            </div>
          </dialog>
          </div>

          <div className="divider"></div>

          <h1 className="font-bold">Détails</h1>
          <EditPatientButton
            userId={analyseData.userId?._id}
            onuserUpdated={() => fetchAnalyseData(analyseId)}
          />
          <div className="divider"></div>
          <div>
            {/* Informations du analyse et patient */}
            <div className="overflow-x-auto">
              {/* Sous 1024px, plus de tableau : grille « libelle | valeur »,
                  une paire par ligne sur telephone, deux sur tablette. */}
              <table className="table w-full max-lg:block">
                {/* En-tête du tableau */}

                <tbody className="max-lg:grid max-lg:gap-y-px max-lg:bg-base-200 max-md:grid-cols-[9rem_minmax(0,1fr)] md:max-lg:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
                  {/* Première ligne */}
                  <tr className="max-lg:contents">
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">
                      Code d'Analyse
                    </td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{analyseData.identifiant || 'N/A'}</td>
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">
                      Nom & Prénom
                    </td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{`${analyseData.userId?.prenom || 'N/A'} ${analyseData.userId?.nom || 'N/A'}`}</td>

                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">Status</td>
                    <td className="max-lg:break-words max-lg:bg-base-100">
                      {analyseData.historiques[
                        analyseData.historiques.length - 1
                      ]?.status || 'N/A'}
                    </td>
                  </tr>
                  {/* Deuxième ligne */}
                  <tr className="max-lg:contents">
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">Date</td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{formatDate(analyseData.createdAt)}</td>

                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">
                      Ordonnance
                    </td>
                    <td className="max-lg:break-words max-lg:bg-base-100">
                      {analyseData.ordonnancePdf ? (
                        <a
                          href={analyseData.ordonnancePdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link link-primary"
                        >
                          Ouvrir Ordonnance
                        </a>
                      ) : (
                        'Non disponible'
                      )}
                    </td>
                  </tr>
                  {/* Troisième ligne */}
                  <tr className="max-lg:contents">
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">
                      Age/ Date de naissance
                    </td>
                    <td className="max-lg:break-words max-lg:bg-base-100">
                      {formatAge(
                        analyseData.userId?.dateNaissance,
                        analyseData.userId?.age
                      ) || 'N/A'}
                      {analyseData.userId?.dateNaissance
                        ? ` (né(e) le ${new Date(
                            analyseData.userId.dateNaissance
                          ).toLocaleDateString('fr-FR')})`
                        : ''}
                    </td>

                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">Email</td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{analyseData.userId?.email || 'N/A'}</td>
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">
                      Téléphone
                    </td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{analyseData.userId?.telephone || 'N/A'}</td>
                  </tr>
                  {/* Quatrième ligne */}
                  <tr className="max-lg:contents">
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">Sexe</td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{analyseData.userId?.sexe || 'N/A'}</td>
                    <td className="font-bold bg-primary  text-white max-lg:flex max-lg:items-center">
                      Adresse
                    </td>
                    <td className="max-lg:break-words max-lg:bg-base-100">{analyseData.userId?.adresse || 'N/A'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="divider"></div>

            <div className="divider max-lg:hidden"></div>

            <div className="mb-4 overflow-x-auto">
              <h3 className="font-bold text-lg mb-2">Liste des paramettres</h3>
              {/* Sous 1024px : les parametres en etiquettes a la suite (la
                  colonne « code barre » est vide), pour qu'un dossier de
                  cinquante parametres ne demande pas des ecrans de defilement. */}
              <table className="table w-full max-lg:block">
                {/* Entête du tableau */}
                <thead className="bg-primary font-bold text-primary-content max-lg:hidden">
                  <tr>
                    <th className="font-bold">Nom</th>

                    <th className="font-bold">code barre</th>
                  </tr>
                </thead>
                {/* Corps du tableau */}
                <tbody className="max-lg:flex max-lg:flex-wrap max-lg:gap-2">
                  {analyseData.tests.map((test) => {
                    let prix
                    if (
                      analyseData.partenaireId &&
                      analyseData.partenaireId?.typePartenaire === 'assurance'
                    ) {
                      prix = test.prixAssurance
                        ? `${test.prixAssurance} FCFA`
                        : 'N/A'
                    } else if (
                      analyseData.partenaireId &&
                      analyseData.partenaireId?.typePartenaire === 'ipm'
                    ) {
                      prix = test.prixIpm ? `${test.prixIpm} FCFA` : 'N/A'
                    } else {
                      // Cela inclut le cas où typePartenaire est 'paf' ou tout autre cas
                      prix = test.prixPaf ? `${test.prixPaf} FCFA` : 'N/A'
                    }

                    return (
                      <tr
                        key={test._id}
                        className="max-lg:block max-lg:max-w-full max-lg:rounded-lg max-lg:border max-lg:border-base-300 max-lg:bg-base-200"
                      >
                        <td className="max-lg:block max-lg:break-words max-lg:px-3 max-lg:py-2">{test.nom}</td>

                        <td className="max-lg:hidden">
                          {/* a refaire <GenerateBarcodeButton
                            nip={analyseData?.userId?.nip}
                            nom={analyseData?.userId?.nom}
                            prenom={analyseData?.userId?.prenom}
                            identifiant={analyseData?.identifiant}
                            test={test.nom}
                          /> */}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="divider"></div>

            <div className="divider max-lg:hidden"></div>

            <div className="mb-4 overflow-x-auto">
              <h3 className="font-bold text-lg mb-2">
                Historique des Événements
              </h3>
              {/* Telephone : une carte par etape, le statut en titre et les
                  boutons a sa droite. */}
              <table className="table w-full table-cartes">
                {/* Entête du tableau */}
                <thead className="bg-primary text-primary-content">
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Auteur</th>
                    <th className="font-bold">Actions</th>
                  </tr>
                </thead>
                {/* Corps du tableau */}
                <tbody>
                  {analyseData.historiques.map((historique) => (
                    <tr
                      key={historique._id}
                      className="max-md:!grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-3"
                    >
                      <td data-label="Date" className="max-md:col-span-2">
                        {historique.createdAt
                          ? formatDate(historique.createdAt)
                          : 'N/A'}
                      </td>
                      <td data-label="Description" data-plein className="max-md:col-span-2">{historique?.description}</td>
                      <td data-titre className="max-md:order-first">{historique?.status}</td>
                      <td data-label="Auteur" className="max-md:col-span-2">{historique?.updatedBy?.nom}</td>
                      {/* !text-left : la fenetre de modification, rendue dans
                          cette cellule, n'herite pas de l'alignement a droite
                          des cartes */}
                      <td className="max-md:order-first max-md:!text-left">
                        <div className="flex justify-around max-lg:gap-2 lg:space-x-1">
                          <EditHistoriqueButton
                            historiqueId={historique._id}
                            onHistoriqueUpdated={() =>
                              fetchAnalyseData(analyseId)
                            }
                          />
                          <button
                            className="btn btn-error"
                            onClick={() => deleteHistorique(historique._id)}
                            disabled={isLoading}
                          >
                            {isLoading ? (
                              <span className="loading loading-spinner text-error"></span>
                            ) : (
                              <FontAwesomeIcon icon={faTrash} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {}
                </tbody>
              </table>
            </div>

            <div className="divider"></div>
            {/* resultat interne */}

            <div className="mb-4 overflow-x-auto">
              <h3 className="font-bold text-lg mb-2">Resultats</h3>
              {/* Sous 1024px (huit colonnes) : une carte par resultat, le
                  parametre en titre et les boutons a sa droite ; deux
                  colonnes de cartes sur tablette. */}
              <table className="table w-full table-cartes-lg">
                {/* Entête du tableau */}
                <thead className="bg-primary text-primary-content">
                  <tr>
                    <th>Date</th>
                    <th>Paramettre</th>
                    <th>Valeur</th>
                    <th>Type de prelevement </th>
                    <th>Valeur d'interpreation </th>
                    <th>Commentaire</th>
                    <th>Auteur</th>
                    <th className="font-bold">Actions</th>
                  </tr>
                </thead>
                {/* Corps du tableau */}
                <tbody className="md:max-lg:!grid md:max-lg:grid-cols-2 md:max-lg:gap-x-3">
                  {analyseData.resultat.map((resul) => (
                    <tr
                      key={resul._id}
                      className="max-lg:!grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:content-start max-lg:items-center max-lg:gap-x-3"
                    >
                      {/* !min-h-0 : lignes serrees, un dossier peut compter des
                          dizaines de resultats */}
                      <td data-label="Date" className="max-lg:col-span-2 max-lg:!min-h-0">
                        {resul.createdAt ? formatDate(resul.createdAt) : 'N/A'}
                      </td>
                      <td data-titre className="max-lg:order-first">{resul?.testId?.nom}</td>
                      <td data-label="Valeur" className="max-lg:col-span-2 max-lg:!min-h-0">{resul?.valeur}</td>
                      <td data-label="Type de prelevement" className="max-lg:col-span-2 max-lg:!min-h-0">{resul?.typePrelevement}</td>
                      <td data-label="Valeur d'interpreation" className="max-lg:col-span-2 max-lg:!min-h-0">
                        {resul?.statutMachine
                          ? resul?.testId?.valeurMachineA
                          : resul?.testId?.valeurMachineB}
                      </td>
                      <td data-label="Commentaire" className="max-lg:col-span-2 max-lg:!min-h-0">{resul.statutInterpretation ? 'Oui' : 'Non'}</td>
                      <td data-label="Auteur" className="max-lg:col-span-2 max-lg:!min-h-0">{resul?.updatedBy?.nom}</td>
                      <td className="max-lg:order-first max-lg:!text-left">
                        <div className="flex justify-around max-lg:gap-2 lg:space-x-1">
                          <EditResultatButton
                            resultatId={resul._id}
                            analyseId={analyseId}
                            onResultatUpdated={() =>
                              fetchAnalyseData(analyseId)
                            }
                          />
                          <button
                            className="btn btn-error"
                            onClick={() => deleteResultat(resul._id)}
                            disabled={isLoading}
                          >
                            {isLoading ? (
                              <span className="loading loading-spinner text-error"></span>
                            ) : (
                              <FontAwesomeIcon icon={faTrash} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {}
                </tbody>
              </table>
            </div>

            {/* Tableau pour fileResultat */}

            <div className="mb-4 overflow-x-auto">
              <h3 className="font-bold text-lg mb-2">Fichiers de Résultats</h3>
              <table className="table w-full table-cartes">
                {/* Entête du tableau */}
                <thead className="bg-primary text-primary-content">
                  <tr>
                    <th>Date</th>
                    <th>Fichier</th>
                    <th>Auteur</th>
                    <th>Action</th>
                  </tr>
                </thead>
                {/* Corps du tableau */}
                <tbody>
                  {analyseData.fileResultat.map((file) => (
                    <tr key={file._id}>
                      <td data-label="Date">
                        {file.createdAt ? formatDate(file.createdAt) : 'N/A'}
                      </td>
                      <td data-label="Fichier">
                        <a
                          href={file.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link link-primary max-lg:inline-flex max-lg:[&>button]:min-h-[2.75rem] max-lg:[&>button]:px-3"
                        >
                          <button>Ouvrir</button>
                        </a>
                      </td>
                      <td data-label="Auteur">
                        {file?.updatedBy?.nom} {file?.updatedBy?.prenom}
                      </td>
                      <td data-label="Action" className="max-md:!text-left">
                        <div className="flex justify-around max-lg:gap-2 lg:space-x-1">
                          <EditFileResultatButton
                            fileResultatId={file._id}
                            analyseId={analyseId}
                            onFileResultatUpdated={() =>
                              fetchAnalyseData(analyseId)
                            }
                          />
                          <button
                            className="btn btn-error"
                            onClick={() => deleteFileResultat(file._id)}
                            disabled={isLoading}
                          >
                            {isLoading ? (
                              <span className="loading loading-spinner text-error"></span>
                            ) : (
                              <FontAwesomeIcon icon={faTrash} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button, it will close the modal */}
              <button onClick={handleClose} className="btn">
                Fermer
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  )
}

ViewAnalyseButton.propTypes = {
  analyseId: PropTypes.string.isRequired,
  onAnalyseRefresh: PropTypes.func.isRequired,
  // Optionnel : permet a la page parente de fournir directement la facture
  // utilisee dans son tableau pour que le partage genere un PDF identique
  // au download du tableau (meme structure de donnees).
  sourceFacture: PropTypes.object,
}

export default ViewAnalyseButton
