import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEdit } from '@fortawesome/free-solid-svg-icons'

function EditPartenaireButton({ partenaireId, onpartenaireUpdated }) {
  const [showModal, setShowModal] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [formData, setFormData] = useState({
    typePartenaire: '',
    telephone: '',
    email: '',
    nom: '',
  })
  const [formErrors, setFormErrors] = useState({})
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    if (showModal && partenaireId) {
      fetchpartenaireData(partenaireId)
    }
  }, [showModal, partenaireId])

  const fetchpartenaireData = async (partenaireId) => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/partenaire/${partenaireId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })
      const data = await response.json()
      if (data.success) {
        setFormData(data.data)
      }
    } catch (error) {
      console.error('Erreur lors de la récupération du partenaire:', error)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: value,
    }))
  }

  const validateForm = () => {
    let errors = {}

    if (!formData.nom.trim()) errors.nom = 'La nom est obligatoire.'
    if (!formData.typePartenaire.trim())
      errors.typePartenaire = 'Le type est obligatoire.'
    return errors
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateForm()
    setFormErrors(errors)

    if (Object.keys(errors).length === 0) {
      try {
        const userInfo = JSON.parse(localStorage.getItem('userInfo'))
        const token = userInfo?.token
        const response = await fetch(
          `${apiUrl}/api/partenaire/${partenaireId}`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData),
          }
        )
        const data = await response.json()
        if (data.success) {
          setShowToast(true)
          setTimeout(() => setShowToast(false), 3000)
          setShowModal(false)
          onpartenaireUpdated() // Rappel pour actualiser la liste des partenaires
        } else {
          console.error('La mise à jour a échoué.')
          alert(
            'La mise à jour a échoué : ' +
              (data.message || data.error || 'erreur inconnue')
          )
        }
      } catch (error) {
        console.error('Erreur lors de la mise à jour du partenaire:', error)
        alert('La mise à jour a échoué : le serveur ne répond pas.')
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
          <div className="modal-box">
            <form onSubmit={handleSubmit}>
              {/* Champs du formulaire pour éditer un partenaire */}
              <div className="form-control">
                <label className="label">Nom</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="nom"
                  value={formData.nom}
                  onChange={handleChange}
                />
                {renderError('nom')}
              </div>

              <div className="form-control">
                <label className="label">telephone</label>
                <textarea
                  className="input input-bordered"
                  type="text"
                  name="telephone"
                  value={formData.telephone}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Email</label>
                <input
                  className="input input-bordered"
                  type="email"
                  name="email"
                  value={formData.email || ''}
                  onChange={handleChange}
                />
              </div>
              <div className="form-control">
                <label className="label">Type de partenaire</label>
                <select
                  className="select select-bordered"
                  name="typePartenaire"
                  value={formData.typePartenaire}
                  onChange={handleChange}
                >
                  <option disabled value="" selected>
                    Choisissez un type
                  </option>
                  <option value="assurance">assurance</option>
                  <option value="ipm">ipm</option>
                  <option value="sococim">sococim</option>
                </select>
              </div>
              {renderError('typePartenaire')}
              {/* Telephone : boutons empiles, Enregistrer au-dessus comme
                  dans les autres fenetres ; sans la marge de DaisyUI, qui
                  pousse le second bouton hors de la fenetre. */}
              <div className="modal-action">
                <button className="btn btn-primary max-sm:order-1" type="submit">
                  Enregistrer
                </button>
                <button
                  className="btn btn-ghost max-sm:!ml-0"
                  onClick={() => setShowModal(false)}
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showToast && (
        <div className="toast toast-center toast-end">
          <div className="alert alert-success">
            Partenaire mis à jour avec succès.
          </div>
        </div>
      )}
    </>
  )
}

EditPartenaireButton.propTypes = {
  partenaireId: PropTypes.string.isRequired,
  onpartenaireUpdated: PropTypes.func.isRequired,
}

export default EditPartenaireButton
