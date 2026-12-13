import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEdit } from '@fortawesome/free-solid-svg-icons'

function EditTestButton({ testId, onTestUpdated }) {
  const [showModal, setShowModal] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [formData, setFormData] = useState({
    status: '',
    prixAssurance: '',
    prixIpm: '',
    prixPaf: '',
    prixClinique: '',
    coeficiantB: '',
    nom: '',
    description: '',
    categories: '',
    valeurMachineA: '',
    valeurMachineB: '',
    machineA: '',
    machineB: '',
    interpretationA: { type: 'text', content: { columns: [], rows: [] } },
    interpretationB: { type: 'text', content: { columns: [], rows: [] } },
    prixSococim: '',
    conclusions: [],
  })

  const categories = [
    'BIOCHIMIE SANGUINE',
    'BIOCHIMIE URINAIRE',
    'IMMUNOLOGIE-SEROLOGIE VIRALE',
    'ENDOCRINOLOGIE',
    'IMMUNOLOGIE-AUTOIMMUNITE',
    'IMMUNOLOGIE',
    'INFECTIOLOGIE',
    'IMMUNOLOGIE-SEROLOGIE BACTERIENNE',
    'ALLERGIE',
    'HEMATOLOGIE',
    'HEMATOLOGIE - HEMOSTASE',
    'BIOCHIMIE',
    'ANATOMO-PATHOLOGIE',
    'BIOLOGIE DE LA REPRODUCTION',
    'MYCOLOGIE',
    'GENETIQUE',
    'IMMUNOCHIMIE SELLES',
    'MARQUEUR TUMORAL',
    'INFECTIOLOGIE - BACTERIOLOGIE',
    'CYTOLOGIE',
    'INFECTIOLOGIE - PARASITOLOGIE',
    'BIOCHIMIE - GAZ',
  ]

  const [newConclusion, setNewConclusion] = useState('')
  const [formErrors, setFormErrors] = useState({})
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

  useEffect(() => {
    if (showModal && testId) {
      fetchtestData(testId)
    }
  }, [showModal, testId])

  const fetchtestData = async (testId) => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'))
      const token = userInfo?.token
      const response = await fetch(`${apiUrl}/api/test/${testId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })
      const data = await response.json()
      if (data.success) {
        setFormData({
          ...data.data,
          conclusions: data.data.conclusions || [],
          interpretationA: data.data.interpretationA || {
            type: 'text',
            content: { columns: [], rows: [] },
          },
          interpretationB: data.data.interpretationB || {
            type: 'text',
            content: { columns: [], rows: [] },
          },
        })
      }
    } catch (error) {
      console.error('Erreur lors de la récupération du test:', error)
    }
  }

  const handleAddConclusion = () => {
    if (newConclusion.trim() !== '') {
      setFormData({
        ...formData,
        conclusions: [...formData.conclusions, newConclusion],
      })
      setNewConclusion('')
    }
  }

  const handleRemoveConclusion = (index) => {
    const updatedConclusions = formData.conclusions.filter(
      (_, idx) => idx !== index
    )
    setFormData({ ...formData, conclusions: updatedConclusions })
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: value,
    }))
  }

  const handleInterpretationChange = (name, type, content) => {
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: { type, content },
    }))
  }

  // Bascule le type d'interpretation tout en preservant les donnees deja
  // saisies. Quand on passe en 'mixed', on conserve les champs existants
  // dans la nouvelle structure { text, columns, rows }.
  const handleInterpretationTypeChange = (name, newType) => {
    setFormData((prevFormData) => {
      const prev = prevFormData[name] || {}
      const prevContent = prev.content
      const isPrevObject = prevContent && typeof prevContent === 'object'

      let content
      if (newType === 'text') {
        content = isPrevObject ? prevContent.text || '' : prevContent || ''
      } else if (newType === 'table') {
        content = isPrevObject && prevContent.columns
          ? { columns: prevContent.columns, rows: prevContent.rows }
          : { columns: [], rows: [] }
      } else { // 'mixed'
        content = {
          text: typeof prevContent === 'string'
            ? prevContent
            : (prevContent?.text || ''),
          columns: isPrevObject && prevContent.columns ? prevContent.columns : [],
          rows: isPrevObject && prevContent.rows ? prevContent.rows : [],
        }
      }
      return { ...prevFormData, [name]: { type: newType, content } }
    })
  }

  // Met a jour la partie texte d'une interpretation mixte sans toucher
  // au tableau.
  const handleMixedTextChange = (name, newText) => {
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: {
        ...prevFormData[name],
        content: { ...prevFormData[name].content, text: newText },
      },
    }))
  }

  const handleAddColumn = (interpretationName) => {
    setFormData((prevFormData) => {
      const updatedColumns = [
        ...prevFormData[interpretationName].content.columns,
        '',
      ]
      const updatedRows = prevFormData[interpretationName].content.rows.map(
        (row) => [...row, '']
      )
      return {
        ...prevFormData,
        [interpretationName]: {
          ...prevFormData[interpretationName],
          content: {
            ...prevFormData[interpretationName].content,
            columns: updatedColumns,
            rows: updatedRows,
          },
        },
      }
    })
  }

  const handleAddRow = (interpretationName) => {
    setFormData((prevFormData) => {
      const newRow = Array(
        prevFormData[interpretationName].content.columns.length
      ).fill('')
      const updatedRows = [
        ...prevFormData[interpretationName].content.rows,
        newRow,
      ]
      return {
        ...prevFormData,
        [interpretationName]: {
          ...prevFormData[interpretationName],
          content: {
            ...prevFormData[interpretationName].content,
            rows: updatedRows,
          },
        },
      }
    })
  }

  const handleRemoveColumn = (interpretationName, colIndex) => {
    setFormData((prevFormData) => {
      const updatedColumns = prevFormData[
        interpretationName
      ].content.columns.filter((_, index) => index !== colIndex)

      const updatedRows = prevFormData[interpretationName].content.rows.map(
        (row) => row.filter((_, index) => index !== colIndex)
      )

      return {
        ...prevFormData,
        [interpretationName]: {
          ...prevFormData[interpretationName],
          content: {
            // Garder le reste du contenu : supprimer une colonne effacait
            // le texte d'une interpretation « mixte ».
            ...prevFormData[interpretationName].content,
            columns: updatedColumns,
            rows: updatedRows,
          },
        },
      }
    })
  }

  const handleRemoveRow = (interpretationName, rowIndex) => {
    setFormData((prevFormData) => {
      const updatedRows = prevFormData[interpretationName].content.rows.filter(
        (_, index) => index !== rowIndex
      )

      return {
        ...prevFormData,
        [interpretationName]: {
          ...prevFormData[interpretationName],
          content: {
            ...prevFormData[interpretationName].content,
            rows: updatedRows,
          },
        },
      }
    })
  }

  const handleColumnTitleChange = (interpretationName, colIndex, value) => {
    setFormData((prevFormData) => {
      const updatedColumns = prevFormData[
        interpretationName
      ].content.columns.map((col, index) => (index === colIndex ? value : col))
      return {
        ...prevFormData,
        [interpretationName]: {
          ...prevFormData[interpretationName],
          content: {
            ...prevFormData[interpretationName].content,
            columns: updatedColumns,
          },
        },
      }
    })
  }

  const handleCellChange = (interpretationName, rowIndex, colIndex, value) => {
    setFormData((prevFormData) => {
      const updatedRows = prevFormData[interpretationName].content.rows.map(
        (row, i) =>
          i === rowIndex
            ? row.map((cell, j) => (j === colIndex ? value : cell))
            : row
      )
      return {
        ...prevFormData,
        [interpretationName]: {
          ...prevFormData[interpretationName],
          content: {
            ...prevFormData[interpretationName].content,
            rows: updatedRows,
          },
        },
      }
    })
  }

  const validateForm = () => {
    let errors = {}
    // Ajoute ici des validations supplémentaires si nécessaire
    return errors
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateForm()
    setFormErrors(errors)
    if (Object.keys(errors).length === 0) {
      // Prix et coefficient : toujours des nombres. Un champ vide etait
      // enregistre « null » et le test etait ensuite facture 0.
      const LIBELLES = {
        coeficiantB: 'Coefficient B',
        prixAssurance: 'Prix assurance',
        prixIpm: 'Prix IPM',
        prixPaf: 'Prix PAF',
        prixSococim: 'Prix Sococim',
        prixClinique: 'Prix clinique',
      }
      const corps = { ...formData }
      for (const [champ, libelle] of Object.entries(LIBELLES)) {
        if (!(champ in corps)) continue
        const v = corps[champ]
        if (v === '' || v === null || v === undefined || isNaN(Number(v))) {
          alert(`« ${libelle} » doit être un nombre (0 si non utilisé).`)
          return
        }
        if (Number(v) < 0) {
          alert(`« ${libelle} » ne peut pas être négatif.`)
          return
        }
        corps[champ] = Number(v)
      }
      // Interpretation de type texte sans contenu : chaine vide, jamais un
      // objet (il s'affichait et s'enregistrait « [object Object] »).
      for (const cle of ['interpretationA', 'interpretationB']) {
        const it = corps[cle]
        if (it && it.type === 'text' && typeof it.content !== 'string')
          corps[cle] = { ...it, content: '' }
      }
      try {
        const userInfo = JSON.parse(localStorage.getItem('userInfo'))
        const token = userInfo?.token
        const response = await fetch(`${apiUrl}/api/test/${testId}`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(corps),
        })
        const data = await response.json()
        if (data.success) {
          setShowToast(true)
          setTimeout(() => setShowToast(false), 3000)
          setShowModal(false)
          onTestUpdated()
        } else {
          // Le refus du serveur etait silencieux : la fenetre restait
          // ouverte et l'on croyait avoir enregistre.
          alert(
            'La mise à jour a échoué : ' +
              (data.message || data.error || 'erreur inconnue')
          )
        }
      } catch (error) {
        console.error('Erreur lors de la mise à jour du test:', error)
        alert('La mise à jour a échoué : le serveur ne répond pas.')
      }
    }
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
        // La fenetre est rendue dans une cellule de la liste en cartes : elle
        // ne doit pas heriter de sa cesure (overflow-wrap: anywhere).
        <div
          className="modal modal-open [overflow-wrap:normal]"
          style={{ zIndex: 9999 }}
        >
          <div className="modal-box modal-lg max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSubmit}>
              {/* Champs : une colonne sur telephone, deux sur tablette. */}
              <div className="grid grid-cols-1 md:grid-cols-2 md:gap-x-4 lg:block">
              <div className="form-control md:col-span-2">
                <label className="label">Nom</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="nom"
                  value={formData.nom}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-control">
                <label className="label">Prix Assurance</label>
                <input
                  className="input input-bordered"
                  type="number"
                  name="prixAssurance"
                  value={formData.prixAssurance}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Prix IPM</label>
                <input
                  className="input input-bordered"
                  type="number"
                  name="prixIpm"
                  value={formData.prixIpm}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Prix PAF</label>
                <input
                  className="input input-bordered"
                  type="number"
                  name="prixPaf"
                  value={formData.prixPaf}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Prix Clinique</label>
                <input
                  className="input input-bordered"
                  type="number"
                  name="prixClinique"
                  value={formData.prixClinique}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Prix Sococim</label>
                <input
                  className="input input-bordered"
                  type="number"
                  name="prixSococim"
                  value={formData.prixSococim}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Coeficiant B</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="coeficiantB"
                  value={formData.coeficiantB}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Machine A</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="machineA"
                  value={formData.machineA}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Machine B</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="machineB"
                  value={formData.machineB}
                  onChange={handleChange}
                />
              </div>

              <div className="form-control">
                <label className="label">Valeur de référence Machine A</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="valeurMachineA"
                  value={formData.valeurMachineA}
                  onChange={handleChange}
                  placeholder="Ex : < 30 mg/g, 0,9 - 1,2, > 70 %"
                />
                {formData.valeurMachineA &&
                  formData.valeurMachineA.length > 30 && (
                    <span className="text-warning text-sm mt-1">
                      ⚠ Référence trop longue ({formData.valeurMachineA.length}{' '}
                      car.). Préférez laisser ce champ vide et saisir un{' '}
                      <strong>tableau dans l'Interprétation A</strong>{' '}
                      (positive / négative, homme / femme, seuils multiples…).
                    </span>
                  )}
              </div>

              <div className="form-control">
                <label className="label">Valeur de référence Machine B</label>
                <input
                  className="input input-bordered"
                  type="text"
                  name="valeurMachineB"
                  value={formData.valeurMachineB}
                  onChange={handleChange}
                  placeholder="Ex : < 30 mg/g, 0,9 - 1,2, > 70 %"
                />
                {formData.valeurMachineB &&
                  formData.valeurMachineB.length > 30 && (
                    <span className="text-warning text-sm mt-1">
                      ⚠ Référence trop longue ({formData.valeurMachineB.length}{' '}
                      car.). Préférez laisser ce champ vide et saisir un{' '}
                      <strong>tableau dans l'Interprétation B</strong>{' '}
                      (positive / négative, homme / femme, seuils multiples…).
                    </span>
                  )}
              </div>

              <div className="form-control md:col-span-2">
                <label className="label">Catégorie</label>
                <select
                  className="input input-bordered"
                  name="categories"
                  value={formData.categories}
                  onChange={handleChange}
                  required
                >
                  <option value="" disabled>
                    Sélectionner une catégorie
                  </option>
                  {categories.map((category, index) => (
                    <option key={index} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              {/* Gestion de l'interprétation A */}
              <div className="form-control md:col-span-2">
                <label className="label">Type d'Interprétation A</label>
                <select
                  className="input input-bordered"
                  value={formData.interpretationA?.type || 'text'}
                  onChange={(e) =>
                    handleInterpretationTypeChange('interpretationA', e.target.value)
                  }
                >
                  <option value="text">Texte</option>
                  <option value="table">Tableau</option>
                  <option value="mixed">Mixte (Texte + Tableau)</option>
                </select>
              </div>
              {(formData.interpretationA?.type === 'table' ||
                formData.interpretationA?.type === 'mixed') && (
                <div className="form-control md:col-span-2">
                  <label className="label">Tableau de l'Interprétation A</label>
                  <div className="max-lg:flex max-lg:gap-2">
                    <button
                      type="button"
                      className="btn btn-primary max-sm:flex-1 max-sm:px-2"
                      onClick={() => handleAddColumn('interpretationA')}
                    >
                      Ajouter une colonne
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary max-sm:flex-1 max-sm:px-2 lg:ml-2"
                      onClick={() => handleAddRow('interpretationA')}
                    >
                      Ajouter une ligne
                    </button>
                  </div>
                  {/* Tableau libre (colonnes definies par l'utilisateur) :
                      defilement horizontal assume sur petit ecran. */}
                  <div className="zone-tableau">
                  <table className="table table-bordered mt-2 max-lg:[&_td]:px-1 max-lg:[&_th]:px-1">
                    <thead>
                      <tr>
                        {formData.interpretationA?.content.columns.map(
                          (col, colIndex) => (
                            <th key={colIndex}>
                              <input
                                type="text"
                                className="input input-bordered max-lg:block max-lg:w-full max-lg:min-w-[9rem]"
                                value={col}
                                onChange={(e) =>
                                  handleColumnTitleChange(
                                    'interpretationA',
                                    colIndex,
                                    e.target.value
                                  )
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-error btn-sm mt-1"
                                onClick={() =>
                                  handleRemoveColumn(
                                    'interpretationA',
                                    colIndex
                                  )
                                }
                              >
                                Supprimer la colonne
                              </button>
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {formData.interpretationA?.content.rows.map(
                        (row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, colIndex) => (
                              <td key={colIndex}>
                                <input
                                  type="text"
                                  className="input input-bordered w-full"
                                  value={cell}
                                  onChange={(e) =>
                                    handleCellChange(
                                      'interpretationA',
                                      rowIndex,
                                      colIndex,
                                      e.target.value
                                    )
                                  }
                                />
                              </td>
                            ))}
                            <td>
                              <button
                                type="button"
                                className="btn btn-error btn-sm"
                                onClick={() =>
                                  handleRemoveRow('interpretationA', rowIndex)
                                }
                              >
                                Supprimer la ligne
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
              {(formData.interpretationA?.type === 'text' ||
                formData.interpretationA?.type === 'mixed') && (
                <div className="form-control md:col-span-2">
                  <label className="label">
                    {formData.interpretationA?.type === 'mixed'
                      ? "Texte de l'Interprétation A"
                      : "Contenu de l'Interprétation A"}
                  </label>
                  <textarea
                    className="textarea textarea-bordered"
                    name="interpretationAContent"
                    value={
                      formData.interpretationA?.type === 'mixed'
                        ? formData.interpretationA?.content?.text || ''
                        : typeof formData.interpretationA?.content === 'string'
                          ? formData.interpretationA.content
                          : ''
                    }
                    onChange={(e) => {
                      if (formData.interpretationA?.type === 'mixed') {
                        handleMixedTextChange('interpretationA', e.target.value)
                      } else {
                        handleInterpretationChange(
                          'interpretationA',
                          'text',
                          e.target.value
                        )
                      }
                    }}
                  />
                </div>
              )}

              {/* Gestion de l'interprétation B */}
              <div className="form-control md:col-span-2">
                <label className="label">Type d'Interprétation B</label>
                <select
                  className="input input-bordered"
                  value={formData.interpretationB?.type || 'text'}
                  onChange={(e) =>
                    handleInterpretationTypeChange('interpretationB', e.target.value)
                  }
                >
                  <option value="text">Texte</option>
                  <option value="table">Tableau</option>
                  <option value="mixed">Mixte (Texte + Tableau)</option>
                </select>
              </div>
              {(formData.interpretationB?.type === 'table' ||
                formData.interpretationB?.type === 'mixed') && (
                <div className="form-control md:col-span-2">
                  <label className="label">Tableau de l'Interprétation B</label>
                  <div className="max-lg:flex max-lg:gap-2">
                    <button
                      type="button"
                      className="btn btn-primary max-sm:flex-1 max-sm:px-2"
                      onClick={() => handleAddColumn('interpretationB')}
                    >
                      Ajouter une colonne
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary max-sm:flex-1 max-sm:px-2 lg:ml-2"
                      onClick={() => handleAddRow('interpretationB')}
                    >
                      Ajouter une ligne
                    </button>
                  </div>
                  {/* Tableau libre (colonnes definies par l'utilisateur) :
                      defilement horizontal assume sur petit ecran. */}
                  <div className="zone-tableau">
                  <table className="table table-bordered mt-2 max-lg:[&_td]:px-1 max-lg:[&_th]:px-1">
                    <thead>
                      <tr>
                        {formData.interpretationB?.content.columns.map(
                          (col, colIndex) => (
                            <th key={colIndex}>
                              <input
                                type="text"
                                className="input input-bordered max-lg:block max-lg:w-full max-lg:min-w-[9rem]"
                                value={col}
                                onChange={(e) =>
                                  handleColumnTitleChange(
                                    'interpretationB',
                                    colIndex,
                                    e.target.value
                                  )
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-error btn-sm mt-1"
                                onClick={() =>
                                  handleRemoveColumn(
                                    'interpretationB',
                                    colIndex
                                  )
                                }
                              >
                                Supprimer la colonne
                              </button>
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {formData.interpretationB?.content.rows.map(
                        (row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, colIndex) => (
                              <td key={colIndex}>
                                <input
                                  type="text"
                                  className="input input-bordered w-full"
                                  value={cell}
                                  onChange={(e) =>
                                    handleCellChange(
                                      'interpretationB',
                                      rowIndex,
                                      colIndex,
                                      e.target.value
                                    )
                                  }
                                />
                              </td>
                            ))}
                            <td>
                              <button
                                type="button"
                                className="btn btn-error btn-sm"
                                onClick={() =>
                                  handleRemoveRow('interpretationB', rowIndex)
                                }
                              >
                                Supprimer la ligne
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
              {(formData.interpretationB?.type === 'text' ||
                formData.interpretationB?.type === 'mixed') && (
                <div className="form-control md:col-span-2">
                  <label className="label">
                    {formData.interpretationB?.type === 'mixed'
                      ? "Texte de l'Interprétation B"
                      : "Contenu de l'Interprétation B"}
                  </label>
                  <textarea
                    className="textarea textarea-bordered"
                    name="interpretationBContent"
                    value={
                      formData.interpretationB?.type === 'mixed'
                        ? formData.interpretationB?.content?.text || ''
                        : typeof formData.interpretationB?.content === 'string'
                          ? formData.interpretationB.content
                          : ''
                    }
                    onChange={(e) => {
                      if (formData.interpretationB?.type === 'mixed') {
                        handleMixedTextChange('interpretationB', e.target.value)
                      } else {
                        handleInterpretationChange(
                          'interpretationB',
                          'text',
                          e.target.value
                        )
                      }
                    }}
                  />
                </div>
              )}

              {/* Gestion des conclusions */}
              <div className="form-control md:col-span-2">
                <label className="label">Conclusions</label>
                <div className="max-sm:flex max-sm:flex-col max-sm:gap-2">
                  <input
                    type="text"
                    value={newConclusion}
                    onChange={(e) => setNewConclusion(e.target.value)}
                    className="input input-bordered input-primary w-full sm:max-w-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddConclusion}
                    className="btn btn-primary sm:ml-2"
                  >
                    Ajouter Conclusion
                  </button>
                </div>
                {formData.conclusions.map((conclusion, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center gap-2 mt-2"
                  >
                    <span className="min-w-0 break-words">{conclusion}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveConclusion(index)}
                      className="btn btn-error btn-sm"
                    >
                      Supprimer
                    </button>
                  </div>
                ))}
              </div>

              </div>

              {/* Autres champs et actions du formulaire.
                  Ecran tactile : la barre reste visible en bas de la fenetre
                  (le formulaire est long) ; sur telephone les deux boutons
                  se partagent la largeur, « Enregistrer » a droite.
                  Le collage se mesure depuis l'interieur de la marge de la
                  fenetre : bottom negatif pour toucher le bord. */}
              <div className="modal-action max-lg:sticky max-lg:-bottom-[var(--marge-fenetre)] max-lg:z-10 max-lg:-mx-[var(--marge-fenetre)] max-lg:-mb-[var(--marge-fenetre)] max-lg:border-t max-lg:border-base-300 max-lg:bg-base-100 max-lg:px-[var(--marge-fenetre)] max-lg:py-3 max-sm:!flex-row-reverse">
                <button
                  className="btn btn-primary max-sm:!w-auto max-sm:flex-1"
                  type="submit"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  className="btn btn-ghost max-sm:!w-auto max-sm:flex-1"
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
            Test mis à jour avec succès.
          </div>
        </div>
      )}
    </>
  )
}

EditTestButton.propTypes = {
  testId: PropTypes.string.isRequired,
  onTestUpdated: PropTypes.func.isRequired,
}

export default EditTestButton
