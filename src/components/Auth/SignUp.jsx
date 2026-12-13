import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'

import LogoText from '../../images/bioramlogo.png'
import { ageToDateNaissance } from '../../utils/age'

const SignUp = ({ onUser, fixedUserType }) => {
  // fixedUserType : quand fourni (ex. "patient" depuis la page Patient), le
  // type est impose et le select "Type d'Utilisateur" est masque. Sinon
  // (page Personnel), l'utilisateur choisit le type.
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    email: '',
    password: '',
    confirmPassword: '',
    sexe: '',
    dateNaissance: '',
    age: '',
    ageMois: '',
    ageJours: '',
    userType: fixedUserType || '',
    adresse: '',
    partenaireId: '', // Ajouter partenaireId
  })
  const {
    nom,
    prenom,
    telephone,
    email,
    password,
    confirmPassword,
    dateNaissance,
    userType,
    adresse,
    age,
    ageMois,
    ageJours,
    sexe,
    partenaireId, // Ajouter partenaireId
  } = formData
  // const [passwordError, setPasswordError] = useState(false)
  // const [passwordLengthError, setPasswordLengthError] = useState(false)
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [toastType, setToastType] = useState('')
  const [partenaires, setPartenaires] = useState([]) // État pour les partenaires

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
  const userInfo = JSON.parse(localStorage.getItem('userInfo')) || {}
  const usertype = userInfo?.userType

  // useEffect(() => {
  //   setPasswordError(password !== confirmPassword && confirmPassword.length > 0)
  // }, [password, confirmPassword])

  useEffect(() => {
    // Charger les partenaires
    const fetchPartenaires = async () => {
      try {
        const response = await fetch(`${apiUrl}/api/partenaire`, {
          headers: {
            Authorization: `Bearer ${JSON.parse(localStorage.getItem('userInfo'))?.token}`,
          },
        })
        const data = await response.json()
        if (response.ok) {
          setPartenaires(data.data)
        } else {
          console.error(data.message)
        }
      } catch (error) {
        console.error('Erreur lors de la récupération des partenaires:', error)
      }
    }
    fetchPartenaires()
  }, [apiUrl])

  const formatPhoneNumber = (phoneNumber) => {
    // Supprimer tous les caractères non numériques
    const digits = phoneNumber.replace(/\D/g, '')

    // Ajouter le préfixe international +221 s'il n'est pas déjà présent
    if (digits.startsWith('221')) {
      return `+${digits}`
    } else if (/^(7[05678]|33)\d{7}$/.test(digits)) {
      return `+221${digits}`
    } else {
      return phoneNumber // Retourner tel quel si le format est inattendu
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    // Format the phone number if the field is 'telephone'
    const formattedValue =
      name === 'telephone' ? formatPhoneNumber(value) : value

    setFormData({ ...formData, [name]: value })
  }

  const displayToast = (message, type = 'info') => {
    setToastMessage(message)
    setToastType(type)
    setShowToast(true)
    setTimeout(() => {
      setShowToast(false)
    }, 3000) // Dismiss toast after 3 seconds
  }

  const submitHandler = async (e) => {
    e.preventDefault()
    setLoading(true)
    setServerError('')
    // setPasswordError(false)
    // setPasswordLengthError(false)
    const generatedPassword = `${nom}${prenom}` // Concaténation du nom et du prénom
    // Format the phone number before sending
    const formattedPhoneNumber = formatPhoneNumber(telephone)

    // Date de naissance effective : celle saisie, ou calculee a partir de
    // l'age en annees/mois/jours quand la date exacte est inconnue (ex.
    // bebe de "2 mois 5 jours"). On stocke toujours une date de naissance :
    // l'age s'affiche alors correctement partout et reste a jour dans le
    // temps.
    const dateNaissanceEffective =
      dateNaissance || ageToDateNaissance(age, ageMois, ageJours)

    // if (password.length < 8) {
    //   // setPasswordLengthError(true)
    //   setLoading(false)
    //   return
    // }

    // if (password !== confirmPassword) {
    //   setPasswordError(true)
    //   setLoading(false)
    //   return
    // }

    // Envoie la requete d'inscription. forcePhone = true => on accepte de
    // creer un patient avec un numero deja utilise par un autre patient.
    const doSignup = (forcePhone) =>
      fetch(`${apiUrl}/api/user/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Le serveur n'accepte la creation d'un compte du personnel que
          // d'un membre du personnel connecte.
          ...(userInfo?.token
            ? { Authorization: `Bearer ${userInfo.token}` }
            : {}),
        },
        body: JSON.stringify({
          nom,
          prenom,
          telephone: formattedPhoneNumber, // Use the formatted phone number
          email,
          password: generatedPassword, // Utiliser le mot de passe généré
          dateNaissance: dateNaissanceEffective || undefined,
          userType: userType || 'patient',
          adresse,
          sexe: sexe || undefined,
          partenaireId: userType === 'partenaire' ? partenaireId : undefined, // Inclure partenaireId si userType est partenaire
          forcePhone,
        }),
      })

    try {
      let response = await doSignup(false)
      let data = await response.json()

      // Numero deja enregistre : demander confirmation puis reessayer en
      // forcant la creation du doublon si l'utilisateur accepte.
      if (response.status === 409 && data.phoneExists) {
        const confirmer = window.confirm(data.message)
        if (!confirmer) {
          setLoading(false)
          return
        }
        response = await doSignup(true)
        data = await response.json()
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Une erreur s'est produite lors de l'inscription"
        )
      } else {
        displayToast('Inscription réussie', 'success')
        // Réinitialiser formData ici après succès
        setFormData({
          nom: '',
          prenom: '',
          telephone: '',
          email: '',
          password: '',
          confirmPassword: '',
          dateNaissance: '',
          userType: fixedUserType || '',
          adresse: '',
          age: '',
          ageMois: '',
          ageJours: '',
          sexe: '',
          partenaireId: '',
        })
        onUser?.(data)
      }
    } catch (error) {
      displayToast(
        error.message || 'Problème de connexion au serveur.',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {showToast && (
        <div className="toast toast-center ">
          <div
            className={`alert ${toastType === 'success' ? 'alert-success' : 'alert-error'}`}
          >
            <span className="text-white">{toastMessage}</span>
          </div>
        </div>
      )}
      {/* Sous 1024px : marge haute pour la croix de fermeture de la fenêtre ;
          sur téléphone le cadre s'efface, la fenêtre occupe déjà tout l'écran. */}
      <div className="mt-9 rounded-sm base-content sm:border sm:shadow-default lg:mt-0">
        {/* Content */}
        <div className="flex flex-wrap items-center">
          <div className="hidden w-full xl:block xl:w-1/2">
            <div className="py-17.5 px-26 text-center">
              <p className="2xl:px-20">
                Optimisez la gestion de votre laboratoire d'analyses avec notre
                solution complète.
              </p>
              <img src={LogoText} alt="Logo Laboratoire" />
            </div>
          </div>
          <div className="w-full xl:w-1/2 xl:border-l-2">
            <div className="w-full sm:p-6 lg:p-12.5 xl:p-17.5">
              {/* Tablette : formulaire sur deux colonnes. */}
              <form
                onSubmit={submitHandler}
                className="md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-6"
              >
                {/* Champs du formulaire */}
                {/* Nom */}
                <div className="mb-4 md:max-lg:col-span-2">
                  <div className="flex flex-col gap-4 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-6 lg:flex-row">
                    <div>
                      <label
                        htmlFor="nom"
                        className="mb-2.5 block font-medium base-content"
                      >
                        Nom
                      </label>
                      <input
                        id="nom"
                        name="nom"
                        type="text"
                        value={nom}
                        onChange={handleChange}
                        placeholder="Entrez votre nom"
                        required
                        className="input input-bordered input-primary w-full lg:max-w-xs"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prenom"
                        className="mb-2.5 block font-medium base-content"
                      >
                        Prénom
                      </label>
                      <input
                        id="prenom"
                        name="prenom"
                        type="text"
                        value={prenom}
                        onChange={handleChange}
                        placeholder="Entrez votre prénom"
                        required
                        className="input input-bordered input-primary w-full lg:max-w-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* telephone */}
                <div className="mb-4">
                  <label
                    htmlFor="prenom"
                    className="mb-2.5 block font-medium base-content"
                  >
                    Telephone
                  </label>
                  <input
                    id="telephone"
                    name="telephone"
                    type="text"
                    value={telephone}
                    onChange={handleChange}
                    placeholder="Entrez votre telephone (optionnel)"
                    className="input input-bordered input-primary w-full lg:max-w-xs"
                  />
                </div>
                {/* Adresse */}
                <div className="mb-4">
                  <label
                    htmlFor="prenom"
                    className="mb-2.5 block font-medium base-content"
                  >
                    Adresse
                  </label>
                  <input
                    id="adresse"
                    name="adresse"
                    type="text"
                    value={adresse}
                    onChange={handleChange}
                    placeholder="Entrez votre adresse (optionnel)"
                    className="input input-bordered input-primary w-full lg:max-w-xs"
                  />
                </div>

                {/* Date de Naissance */}
                <div className="mb-4">
                  <label
                    htmlFor="dateNaissance"
                    className="mb-2.5 block font-medium base-content"
                  >
                    Date de Naissance
                  </label>
                  <input
                    id="dateNaissance"
                    name="dateNaissance"
                    type="date"
                    value={dateNaissance}
                    onChange={handleChange}
                    className="input input-bordered input-primary w-full lg:max-w-xs"
                  />
                </div>

                <div className="mb-4">
                  <label className="mb-2.5 block font-medium base-content">
                    Âge (si la date de naissance est inconnue)
                  </label>
                  <div className="flex gap-2 lg:max-w-xs">
                    <div className="flex-1">
                      <input
                        id="ageAnnees"
                        name="age"
                        type="number"
                        min="0"
                        value={age}
                        onChange={handleChange}
                        placeholder="Années"
                        className="input input-bordered input-primary w-full"
                      />
                      <span className="text-xs opacity-70">Années</span>
                    </div>
                    <div className="flex-1">
                      <input
                        id="ageMois"
                        name="ageMois"
                        type="number"
                        min="0"
                        max="11"
                        value={ageMois}
                        onChange={handleChange}
                        placeholder="Mois"
                        className="input input-bordered input-primary w-full"
                      />
                      <span className="text-xs opacity-70">Mois</span>
                    </div>
                    <div className="flex-1">
                      <input
                        id="ageJours"
                        name="ageJours"
                        type="number"
                        min="0"
                        max="31"
                        value={ageJours}
                        onChange={handleChange}
                        placeholder="Jours"
                        className="input input-bordered input-primary w-full"
                      />
                      <span className="text-xs opacity-70">Jours</span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs opacity-70">
                    Ex : bébé de 2 mois 5 jours, ou 1 an 3 mois. Laissez vide
                    si la date de naissance est renseignée.
                  </p>
                </div>

                {/* Email */}
                <div className="mb-4">
                  <label
                    htmlFor="email"
                    className="mb-2.5 block font-medium base-content"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={handleChange}
                    placeholder="Entrez votre email"
                    className="input input-bordered input-primary w-full lg:max-w-xs"
                  />
                </div>

                {/* Sélection du Type d'Utilisateur */}
                {/* <div className="mb-4">
                  <label
                    htmlFor="userType"
                    className="mb-2.5 block font-medium base-content"
                  >
                    Type d'Utilisateur
                  </label>
                  <select
                    id="userType"
                    name="userType"
                    value={userType}
                    onChange={handleChange}
                    required
                    className="select select-primary w-full max-w-xs"
                  >
                    <option value="">Sélectionnez un type</option>
                    <option value="patient">Patient</option>
                    <option value="medecin">Medecin</option>
                    <option value="technicien">Technicien</option>
                    <option value="preleveur">Preleveur</option>
                    <option value="accueil">Accueil</option>
                    <option value="superadmin">Superadmin</option>
                    <option value="partenaire">Partenaire</option>
                  </select>
                </div> */}

                {!fixedUserType &&
                  usertype &&
                  !['accueil', 'acceuil', 'technicien', 'preleveur'].includes(
                    usertype
                  ) && (
                    <div className="mb-4">
                      <label
                        htmlFor="userType"
                        className="mb-2.5 block font-medium base-content"
                      >
                        Type d'Utilisateur
                      </label>
                      <select
                        id="userType"
                        name="userType"
                        value={userType}
                        onChange={handleChange}
                        required
                        className="select select-primary w-full lg:max-w-xs"
                      >
                        <option value="">Sélectionnez un type</option>
                        <option value="patient">Patient</option>
                        <option value="medecin">Medecin</option>
                        <option value="docteur">Docteur</option>
                        <option value="biologiste">Biologiste</option>
                        <option value="technicien">Technicien</option>
                        <option value="preleveur">Preleveur</option>
                        <option value="acceuil">Accueil</option>
                        {usertype === 'superadmin' && (
                          <option value="superadmin">Superadmin</option>
                        )}
                        <option value="partenaire">Partenaire</option>
                      </select>
                    </div>
                  )}

                {/* Sélection du Partenaire si le type d'utilisateur est partenaire */}
                {userType === 'partenaire' && (
                  <div className="mb-4">
                    <label
                      htmlFor="partenaireId"
                      className="mb-2.5 block font-medium base-content"
                    >
                      Partenaire
                    </label>
                    <select
                      id="partenaireId"
                      name="partenaireId"
                      value={partenaireId}
                      onChange={handleChange}
                      required
                      className="select select-primary w-full lg:max-w-xs"
                    >
                      <option value="">Sélectionnez un partenaire</option>
                      {partenaires.map((partenaire) => (
                        <option key={partenaire._id} value={partenaire._id}>
                          {partenaire.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Sélection du Type de sexe */}
                {userType !== 'partenaire' && (
                  <div className="mb-4">
                    <label
                      htmlFor="sexe"
                      className="mb-2.5 block font-medium base-content"
                    >
                      Sexe
                    </label>
                    <select
                      id="sexe"
                      name="sexe"
                      value={sexe}
                      onChange={handleChange}
                      required
                      className="select select-primary w-full lg:max-w-xs"
                    >
                      <option value="">Sélectionnez</option>
                      <option value="homme">homme</option>
                      <option value="femme">femme</option>
                      <option value="inconnu">Inconnu</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || password !== confirmPassword}
                  className="btn btn-primary w-full sm:w-auto md:max-lg:col-span-2 md:max-lg:justify-self-start"
                >
                  {loading ? 'Chargement...' : "S'inscrire"}
                </button>
                {serverError && (
                  <div className="text-red-500 md:max-lg:col-span-2">{serverError}</div>
                )}
                {/* Link to Sign In Page */}
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

SignUp.propTypes = {
  onUser: PropTypes.func,
  fixedUserType: PropTypes.string,
}

export default SignUp
