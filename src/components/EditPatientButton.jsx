// import { useState, useEffect } from 'react'
// import PropTypes from 'prop-types'
// import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
// import { faEdit } from '@fortawesome/free-solid-svg-icons'

// function EditPatientButton({ userId, onuserUpdated }) {
//   const [showModal, setShowModal] = useState(false)
//   const [showToast, setShowToast] = useState(false)
//   const [formData, setFormData] = useState({
//     telephone: '',
//     prenom: '',
//     nom: '',
//     adresse: '',
//     password: '',
//     userType: '',
//     sexe: '',
//   })
//   const [formErrors, setFormErrors] = useState({})
//   const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

//   useEffect(() => {
//     if (showModal && userId) {
//       fetchuserData(userId)
//     }
//   }, [showModal, userId])

//   const fetchuserData = async (userId) => {
//     try {
//       const userInfo = JSON.parse(localStorage.getItem('userInfo'))
//       const token = userInfo?.token
//       const response = await fetch(`${apiUrl}/api/user/${userId}`, {
//         method: 'GET',
//         headers: {
//           Authorization: `Bearer ${token}`,
//           'Content-Type': 'application/json',
//         },
//       })
//       const data = await response.json()
//       if (data.success) {
//         setFormData({
//           telephone: data.data.telephone,
//           prenom: data.data.prenom,
//           nom: data.data.nom,
//           adresse: data.data.adresse,
//           password: '', // Ne pas remplir pour des raisons de sécurité
//           userType: data.data.userType,
//           sexe: data.data.sexe, // Assurez-vous que cette ligne est présente
//         })
//       }
//     } catch (error) {
//       console.error('Erreur lors de la récupération du user:', error)
//     }
//   }

//   const handleChange = (e) => {
//     const { name, value } = e.target
//     setFormData((prevFormData) => ({
//       ...prevFormData,
//       [name]: value,
//     }))
//   }

//   const validateForm = () => {
//     let errors = {}

//     if (!formData.prenom.toString().trim())
//       errors.prenom = 'Le prenom  est obligatoire.'
//     if (!formData.nom.trim()) errors.nom = 'La nom est obligatoire.'
//     if (!formData.adresse.trim()) errors.adresse = 'La adresse est obligatoire.'
//     if (!formData.adresse.trim())
//       errors.adresse = 'Numero de telephone est obligatoire.'
//     return errors
//   }

//   const handleSubmit = async (e) => {
//     e.preventDefault()
//     const errors = validateForm()
//     setFormErrors(errors)

//     if (Object.keys(errors).length === 0) {
//       try {
//         const userInfo = JSON.parse(localStorage.getItem('userInfo'))
//         const token = userInfo?.token
//         // Exemple correct pour le fetch d'update
//         const response = await fetch(`${apiUrl}/api/user/${userId}`, {
//           method: 'PUT',
//           headers: {
//             'Content-Type': 'application/json',
//             Authorization: `Bearer ${token}`,
//           },
//           body: JSON.stringify(formData),
//         })

//         const data = await response.json()
//         if (data.success) {
//           setShowToast(true)
//           setTimeout(() => setShowToast(false), 3000)
//           setShowModal(false)
//           onuserUpdated?.() // Rappel pour actualiser la liste des users
//         } else {
//           console.error('La mise à jour a échoué.')
//         }
//       } catch (error) {
//         console.error('Erreur lors de la mise à jour du user:', error)
//       }
//     }
//   }

//   const renderError = (fieldref) => {
//     if (formErrors[fieldref]) {
//       return (
//         <span className="text-red-500 text-xs">{formErrors[fieldref]}</span>
//       )
//     }
//     return null
//   }

//   return (
//     <>
//       <button className="btn btn-secondary" onClick={() => setShowModal(true)}>
//         <FontAwesomeIcon icon={faEdit} />
//       </button>
//       {showModal && (
//         <div className="modal modal-open">
//           <div className="modal-box">
//             <form onSubmit={handleSubmit}>
//               {/* Champs du formulaire pour éditer un user */}
//               <div className="form-control">
//                 <label className="label">Nom</label>
//                 <input
//                   className="input input-bordered"
//                   type="text"
//                   name="nom"
//                   value={formData.nom}
//                   onChange={handleChange}
//                 />
//                 {renderError('telepone')}
//               </div>
//               <div className="form-control">
//                 <label className="label">prenom</label>
//                 <input
//                   className="input input-bordered"
//                   type="text"
//                   name="prenom"
//                   value={formData.prenom}
//                   onChange={handleChange}
//                 />
//                 {renderError('prenom')}
//               </div>

//               <div className="form-control">
//                 <label className="label">Mot de passe</label>
//                 <input
//                   className="input input-bordered"
//                   type="text"
//                   name="password"
//                   value={formData.password}
//                   onChange={handleChange}
//                 />
//                 <p>
//                   Si l' utilisateur a oublier son mot de pass il faut lui creer
//                   de nouveau
//                 </p>
//               </div>

//               <div className="form-control">
//                 <label className="label">Telephone</label>
//                 <input
//                   className="input input-bordered"
//                   type="text"
//                   name="telephone"
//                   value={formData.telephone}
//                   onChange={handleChange}
//                 />
//                 {renderError('telephone')}
//               </div>
//               <div className="form-control">
//                 <label className="label">adresse</label>
//                 <textarea
//                   className="input input-bordered"
//                   type="text"
//                   name="adresse"
//                   value={formData.adresse}
//                   onChange={handleChange}
//                 />
//                 {renderError('adresse')}
//               </div>

//               {/* Sélection du Type d'Utilisateur */}
//               <div className="mb-4">
//                 <label
//                   htmlFor="userType"
//                   className="mb-2.5 block font-medium base-content"
//                 >
//                   Sexe
//                 </label>
//                 <select
//                   id="sexe"
//                   name="sexe"
//                   value={formData.sexe}
//                   onChange={handleChange}

//                   className="input input-bordered"
//                 >
//                   <option value="">Sélectionnez le sexe</option>
//                   <option value="homme">homme</option>
//                   <option value="femme">femme</option>
//                 </select>
//               </div>

//               {/* Sélection du Type d'Utilisateur */}
//               <div className="mb-4">
//                 <label
//                   htmlFor="userType"
//                   className="mb-2.5 block font-medium base-content"
//                 >
//                   Type d'Utilisateur
//                 </label>
//                 <select
//                   id="userType"
//                   name="userType"
//                   value={formData.userType}
//                   onChange={handleChange}
//                   required
//                   className="input input-bordered"
//                 >
//                   <option value="">Sélectionnez un type</option>
//                   <option value="patient">Patient</option>
//                   <option value="medecin">Medecin</option>
//                   <option value="technicien">Technicien</option>
//                   <option value="preleveur">Preleveur</option>
//                   <option value="acceuil">Accueil</option>
//                   <option value="superadmin">Superadmin</option>
//                   <option value="partenaire">Partenaire</option>
//                 </select>
//               </div>

//               <div className="modal-action">
//                 <button className="btn btn-primary" type="submit">
//                   Enregistrer
//                 </button>
//                 <button
//                   className="btn btn-ghost"
//                   onClick={() => setShowModal(false)}
//                 >
//                   Annuler
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}
//       {showToast && (
//         <div className="toast toast-top toast-center">
//           <div className="alert alert-success">
//             Patient mis à jour avec succès.
//           </div>
//         </div>
//       )}
//     </>
//   )
// }

// EditPatientButton.propTypes = {
//   userId: PropTypes.string.isRequired,
//   onuserUpdated: PropTypes.func.isRequired,
// }

// export default EditPatientButton

import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEdit } from '@fortawesome/free-solid-svg-icons'
import LogoText from '../images/bioramlogo.png'
import { ageAnnees, ageToDateNaissance } from '../utils/age'

function EditPatientButton({ userId, onuserUpdated }) {
  const [showModal, setShowModal] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    telephone: '',
    prenom: '',
    nom: '',
    email: '',
    adresse: '',
    password: '',
    userType: '',
    sexe: '',
    dateNaissance: '',
    age: '',
    partenaireId: '',
  })
  const [formErrors, setFormErrors] = useState({})
  const [partenaires, setPartenaires] = useState([]) // pour type = partenaire
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    if (showModal && userId) {
      fetchuserData(userId)
      fetchPartenaires()
    }
  }, [showModal, userId])

  const fetchPartenaires = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/partenaire`, {
        headers: {
          Authorization: `Bearer ${JSON.parse(localStorage.getItem('userInfo'))?.token}`,
        },
      })
      const data = await response.json()
      if (data.success) setPartenaires(data.data)
    } catch (error) {
      console.error('Erreur lors de la récupération des partenaires:', error)
    }
  }

  const fetchuserData = async (userId) => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/user/${userId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })
      const data = await response.json()
      if (data.success) {
        setFormData({
          telephone: formatPhoneNumber(data.data.telephone),
          prenom: data.data.prenom,
          nom: data.data.nom,
          email: data.data.email || '',
          adresse: data.data.adresse,
          password: '', // Ne pas remplir pour des raisons de sécurité
          userType: data.data.userType,
          sexe: data.data.sexe, // Assurez-vous que cette ligne est présente
          // Date de naissance au format input date (YYYY-MM-DD)
          dateNaissance: data.data.dateNaissance
            ? new Date(data.data.dateNaissance).toISOString().slice(0, 10)
            : '',
          // L'age affiche partout vient de la date de naissance : le champ
          // la suit. Sans date, on garde l'age saisi.
          age:
            ageAnnees(data.data.dateNaissance) ?? (data.data.age || ''),
          // partenaireId : peut etre un objet peuple ou un id brut
          partenaireId:
            data.data.partenaireId?._id || data.data.partenaireId || '',
        })
      }
    } catch (error) {
      console.error('Erreur lors de la récupération du user:', error)
    }
  }

  const formatPhoneNumber = (phoneNumber) => {
    const digits = (phoneNumber || '').replace(/\D/g, '')
    if (!digits) return '' // telephone vide : ne pas ajouter "+221"
    if (digits.startsWith('221')) {
      return `+${digits}`
    } else if (digits.startsWith('77') || digits.startsWith('78')) {
      return `+221${digits}`
    } else {
      return `+221${digits}`
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    const formattedValue =
      name === 'telephone' ? formatPhoneNumber(value) : value
    setFormData((prevFormData) => {
      const suite = { ...prevFormData, [name]: formattedValue }
      // Age et date de naissance restent accordes : corriger l'un met
      // l'autre a jour (sinon l'ancien age resterait sur les comptes rendus).
      if (name === 'dateNaissance') {
        const a = ageAnnees(value)
        if (a !== null) suite.age = a
      }
      if (name === 'age' && value !== '' && Number(value) >= 0) {
        if (ageAnnees(prevFormData.dateNaissance) !== Number(value))
          suite.dateNaissance = ageToDateNaissance(value, 0, 0) || ''
        // "0" : ageToDateNaissance ne renvoie rien, la date est conservee.
      }
      return suite
    })
  }

  const validateForm = () => {
    let errors = {}

    // Aucun champ obligatoire a l'edition. Seul l'email, s'il est saisi,
    // doit avoir un format valide.
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = "Format d'email invalide."
    }
    return errors
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateForm()
    setFormErrors(errors)

    if (Object.keys(errors).length === 0) {
      setLoading(true)
      try {
        const userInfo = JSON.parse(localStorage.getItem('userInfo'))
        const token = userInfo?.token

        // Nettoyage du payload : eviter les CastError backend (runValidators)
        // - dateNaissance vide -> null (sinon "Cast to date failed for ''")
        // - age vide -> null, sinon Number
        // - telephone vide -> '' (ne pas envoyer "+221" qui declenche un
        //   faux conflit d'unicite)
        const payload = {
          ...formData,
          telephone:
            formData.telephone && formData.telephone !== '+221'
              ? formData.telephone
              : '',
          dateNaissance: formData.dateNaissance || null,
          age:
            formData.age === '' || formData.age === null
              ? null
              : Number(formData.age),
          // partenaireId uniquement pour un utilisateur de type partenaire
          partenaireId:
            formData.userType === 'partenaire'
              ? formData.partenaireId || null
              : null,
        }

        // forcePhone = true => on accepte un telephone deja utilise par
        // un autre patient (plusieurs patients peuvent partager un numero).
        const doUpdate = (forcePhone) =>
          fetch(`${apiUrl}/api/user/${userId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ ...payload, forcePhone }),
          })

        let response = await doUpdate(false)
        let data = await response.json()

        // Numero deja enregistre : demander confirmation puis reessayer.
        if (response.status === 409 && data.phoneExists) {
          const confirmer = window.confirm(data.message)
          if (!confirmer) {
            setLoading(false)
            return
          }
          response = await doUpdate(true)
          data = await response.json()
        }

        if (data.success) {
          setShowToast(true)
          setTimeout(() => setShowToast(false), 3000)
          setShowModal(false)
          onuserUpdated?.() // Rappel pour actualiser la liste des users
        } else {
          console.error('La mise à jour a échoué.')
          alert(
            'La mise à jour a échoué : ' +
              (data.message || data.error || 'erreur inconnue')
          )
        }
      } catch (error) {
        console.error('Erreur lors de la mise à jour du user:', error)
        alert('La mise à jour a échoué : le serveur ne répond pas.')
      } finally {
        setLoading(false)
      }
    }
  }

  const renderError = (fieldref) => {
    if (formErrors[fieldref]) {
      return (
        <span className="text-red-500 text-xs">{formErrors[fieldref]}</span>
      )
    }
    return null
  }

  return (
    <>
      <button
        className="btn btn-secondary"
        aria-label="Modifier"
        onClick={() => setShowModal(true)}
      >
        <FontAwesomeIcon icon={faEdit} />
      </button>
      {showModal && (
        <div className="modal modal-open">
          <div className="modal-box max-w-5xl">
            {/* Meme design que l'inscription : logo a gauche, form a droite */}
            <div className="flex flex-wrap items-center">
              <div className="hidden w-full xl:block xl:w-1/2">
                <div className="py-8 px-6 text-center">
                  <p className="2xl:px-20">
                    Modifiez les informations de l&apos;utilisateur.
                  </p>
                  <img src={LogoText} alt="Logo Laboratoire" />
                </div>
              </div>
              <div className="w-full xl:w-1/2 xl:border-l-2">
                <div className="w-full sm:p-4">
                  {/* Tablette : formulaire sur deux colonnes. */}
                  <form
                    onSubmit={handleSubmit}
                    className="md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-6"
                  >
              {/* Nom + Prénom (meme ligne) */}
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
                      value={formData.nom}
                      onChange={handleChange}
                      placeholder="Entrez le nom"
                      className="input input-bordered input-primary w-full lg:max-w-xs"
                    />
                    {renderError('nom')}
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
                      value={formData.prenom}
                      onChange={handleChange}
                      placeholder="Entrez le prénom"
                      className="input input-bordered input-primary w-full lg:max-w-xs"
                    />
                    {renderError('prenom')}
                  </div>
                </div>
              </div>

              {/* Mot de passe */}
              <div className="mb-4">
                <label
                  htmlFor="password"
                  className="mb-2.5 block font-medium base-content"
                >
                  Mot de passe
                </label>
                <input
                  id="password"
                  name="password"
                  type="text"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Laisser vide pour ne pas changer"
                  className="input input-bordered input-primary w-full lg:max-w-xs"
                />
                <p className="mt-1 text-sm">
                  Si l&apos;utilisateur a oublié son mot de passe, il faut lui
                  en créer un nouveau
                </p>
              </div>

              {/* Telephone */}
              <div className="mb-4">
                <label
                  htmlFor="telephone"
                  className="mb-2.5 block font-medium base-content"
                >
                  Telephone
                </label>
                <input
                  id="telephone"
                  name="telephone"
                  type="text"
                  value={formData.telephone}
                  onChange={handleChange}
                  placeholder="Entrez le telephone (optionnel)"
                  className="input input-bordered input-primary w-full lg:max-w-xs"
                />
                {renderError('telephone')}
              </div>

              {/* Adresse */}
              <div className="mb-4">
                <label
                  htmlFor="adresse"
                  className="mb-2.5 block font-medium base-content"
                >
                  Adresse
                </label>
                <input
                  id="adresse"
                  name="adresse"
                  type="text"
                  value={formData.adresse}
                  onChange={handleChange}
                  placeholder="Entrez l'adresse (optionnel)"
                  className="input input-bordered input-primary w-full lg:max-w-xs"
                />
                {renderError('adresse')}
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
                  value={formData.dateNaissance}
                  onChange={handleChange}
                  className="input input-bordered input-primary w-full lg:max-w-xs"
                />
              </div>

              {/* Age */}
              <div className="mb-4">
                <label
                  htmlFor="age"
                  className="mb-2.5 block font-medium base-content"
                >
                  Age en années (si la date de la naissance est inconnue)
                </label>
                <input
                  id="age"
                  name="age"
                  type="number"
                  value={formData.age}
                  onChange={handleChange}
                  className="input input-bordered input-primary w-full lg:max-w-xs"
                />
                <p className="text-xs opacity-70 mt-1 lg:max-w-xs">
                  L&apos;âge et la date de naissance sont liés : modifier
                  l&apos;un met l&apos;autre à jour.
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
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Entrez l'email"
                  className="input input-bordered input-primary w-full lg:max-w-xs"
                />
                {renderError('email')}
              </div>

              {/* Type d'Utilisateur */}
              <div className="mb-4">
                <label
                  htmlFor="userType"
                  className="mb-2.5 block font-medium base-content"
                >
                  Type d&apos;Utilisateur
                </label>
                <select
                  id="userType"
                  name="userType"
                  value={formData.userType}
                  onChange={handleChange}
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
                  <option value="superadmin">Superadmin</option>
                  <option value="partenaire">Partenaire</option>
                </select>
              </div>

              {/* Partenaire : uniquement si le type est "partenaire" */}
              {formData.userType === 'partenaire' && (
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
                    value={formData.partenaireId}
                    onChange={handleChange}
                    className="select select-primary w-full lg:max-w-xs"
                  >
                    <option value="">Sélectionnez un partenaire</option>
                    {partenaires.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.nom}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Sexe */}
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
                  value={formData.sexe}
                  onChange={handleChange}
                  className="select select-primary w-full lg:max-w-xs"
                >
                  <option value="">Sélectionnez</option>
                  <option value="homme">homme</option>
                  <option value="femme">femme</option>
                  <option value="inconnu">Inconnu</option>
                </select>
              </div>

              {/* Téléphone : « Enregistrer » et « Annuler » restent visibles en
                  bas de l'écran pendant que le formulaire défile ; ils se
                  partagent la largeur, « Enregistrer » à droite. Le décalage
                  négatif compense la marge de la fenêtre (1rem), que le
                  navigateur retranche de la zone d'accroche. */}
              <div className="modal-action max-sm:sticky max-sm:-bottom-4 max-sm:z-10 max-sm:-mx-4 max-sm:-mb-4 max-sm:!flex-row-reverse max-sm:border-t max-sm:border-base-300 max-sm:bg-base-100 max-sm:px-4 max-sm:py-3 md:max-lg:col-span-2">
                <button
                  className="btn btn-primary max-sm:!w-auto max-sm:flex-1"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? 'Chargement...' : 'Enregistrer'}
                </button>
                <button
                  className="btn btn-ghost max-sm:!ml-0 max-sm:!w-auto max-sm:flex-1"
                  onClick={() => setShowModal(false)}
                >
                  Annuler
                </button>
              </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {showToast && (
        <div className="toast toast-top toast-center">
          <div className="alert alert-success">
            Patient mis à jour avec succès.
          </div>
        </div>
      )}
    </>
  )
}

EditPatientButton.propTypes = {
  userId: PropTypes.string.isRequired,
  onuserUpdated: PropTypes.func.isRequired,
}

export default EditPatientButton
