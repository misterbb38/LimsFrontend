import { useState } from 'react'
import PropTypes from 'prop-types'

// Qui peut poser les deux etapes de validation (memes regles que le serveur).
const ROLES_TECHNIQUE = [
  'technicien',
  'biologiste',
  'docteur',
  'medecin',
  'superadmin',
]
const ROLES_VALIDATION = ['biologiste', 'docteur', 'medecin', 'superadmin']

// Etapes de suivi, sans effet sur le compte rendu.
const ETAPES_SUIVI = [
  'En attente',
  'Approuvé',
  'Salle de prelevement',
  'Échantillon collecté',
  'Livré au laboratoire',
  'Information',
  'Annulé',
]

const idDe = (x) => String(x?._id || x || '')
const formatDate = (d) => {
  const date = new Date(d)
  return isNaN(date.getTime())
    ? ''
    : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
}

function AddHistoriqueForm({
  analyseId,
  onHistoriqueChange,
  existingHistoriques,
  analyse,
}) {
  const [status, setStatus] = useState('')
  const [description, setDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState(null) // { ok, texte }

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
  const userInfo = JSON.parse(localStorage.getItem('userInfo')) || {}
  const userType = userInfo.userType

  const historiques = Array.isArray(existingHistoriques)
    ? existingHistoriques.filter(Boolean)
    : []
  const validation = historiques.find((h) => h.status === 'Validé')
  const technique = historiques.find((h) => h.status === 'Validation technique')
  const derniere = historiques.length
    ? historiques[historiques.length - 1].status
    : 'Aucune'
  // Un dossier valide le reste tant qu'il n'est pas annule, meme si une
  // etape de suivi a ete ajoutee ensuite.
  const etapeActuelle =
    validation && derniere !== 'Annulé' ? 'Validé' : derniere

  const peutTechnique = ROLES_TECHNIQUE.includes(userType)
  const peutValider = ROLES_VALIDATION.includes(userType)

  // Parametres demandes qui n'ont pas encore de resultat.
  const resultats = Array.isArray(analyse?.resultat) ? analyse.resultat : []
  const fichiers = Array.isArray(analyse?.fileResultat)
    ? analyse.fileResultat
    : []
  const faits = new Set(resultats.map((r) => idDe(r?.testId)))
  const manquants = (Array.isArray(analyse?.tests) ? analyse.tests : []).filter(
    (t) => !faits.has(idDe(t))
  )
  const aucunResultat =
    !!analyse && resultats.length === 0 && fichiers.length === 0

  const appeler = async (method, url, body) => {
    setIsLoading(true)
    setMessage(null)
    try {
      const response = await fetch(`${apiUrl}${url}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userInfo?.token}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setMessage({
          ok: false,
          texte: data.message || data.error || "L'opération a échoué.",
        })
        return false
      }
      onHistoriqueChange()
      return true
    } catch (error) {
      setMessage({ ok: false, texte: 'Erreur réseau : ' + error.message })
      return false
    } finally {
      setIsLoading(false)
    }
  }

  const poser = async (etape, texte) => {
    const ok = await appeler('POST', '/api/hist/', {
      analyseId,
      status: etape,
      description: texte || etape,
      updatedBy: userInfo._id,
    })
    if (ok) setMessage({ ok: true, texte: `Étape « ${etape} » enregistrée.` })
    return ok
  }

  const valider = async () => {
    if (manquants.length) {
      const liste = manquants.map((t) => `- ${t.nom || 'paramètre'}`).join('\n')
      const accord = window.confirm(
        `${manquants.length} paramètre(s) sans résultat :\n${liste}\n\nValider quand même le dossier ?`
      )
      if (!accord) return
    }
    await poser('Validé', 'Validation biologique')
  }

  const retirerValidation = async () => {
    const accord = window.confirm(
      'Retirer la validation ? Le compte rendu ne sera plus signé et le patient ne pourra plus le télécharger.'
    )
    if (!accord) return
    const ok = await appeler('DELETE', `/api/hist/${validation._id}`)
    if (ok) setMessage({ ok: true, texte: 'Validation retirée.' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!status) return
    const ok = await poser(status, description.trim())
    if (ok) {
      setStatus('')
      setDescription('')
    }
  }

  const auteur = (h) =>
    [h?.updatedBy?.prenom, h?.updatedBy?.nom].filter(Boolean).join(' ')

  return (
    <div className="space-y-4">
      {/* max-lg:pr-10 : place de la croix de fermeture de la fenetre */}
      <div className="max-lg:pr-10">
        <h3 className="font-bold text-lg">Mise à jour du dossier</h3>
        <p className="text-sm">
          Étape actuelle :{' '}
          <span className="font-semibold">{etapeActuelle}</span>
        </p>
      </div>

      {message && (
        <div
          className={`alert ${message.ok ? 'alert-success' : 'alert-error'} py-2`}
        >
          <span className="text-white">{message.texte}</span>
        </div>
      )}

      {/* ---------------------------- Validation ---------------------------- */}
      <div className="border border-base-300 rounded-lg p-3 space-y-2">
        <h4 className="font-semibold">Validation des résultats</h4>

        {analyse && (
          <p className="text-sm">
            {resultats.length} résultat(s) saisi(s)
            {fichiers.length ? `, ${fichiers.length} fichier(s)` : ''}
            {manquants.length
              ? ` — ${manquants.length} paramètre(s) sans résultat`
              : ''}
          </p>
        )}

        {validation ? (
          <>
            <p className="text-sm text-success font-semibold">
              Dossier validé
              {auteur(validation) ? ` par ${auteur(validation)}` : ''}
              {formatDate(validation.updatedAt || validation.createdAt)
                ? ` le ${formatDate(validation.updatedAt || validation.createdAt)}`
                : ''}
              .
            </p>
            {peutValider && (
              <button
                type="button"
                className="btn btn-outline btn-error btn-sm max-sm:w-full"
                onClick={retirerValidation}
                disabled={isLoading}
              >
                Retirer la validation
              </button>
            )}
          </>
        ) : (
          <>
            {technique && (
              <p className="text-sm">
                Validation technique faite
                {auteur(technique) ? ` par ${auteur(technique)}` : ''}.
              </p>
            )}
            {aucunResultat && (
              <p className="text-sm text-warning">
                Aucun résultat saisi : le dossier ne peut pas encore être
                validé.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {peutTechnique && !technique && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm max-sm:flex-1"
                  onClick={() =>
                    poser('Validation technique', 'Validation technique')
                  }
                  disabled={isLoading || aucunResultat}
                >
                  Validation technique
                </button>
              )}
              {peutValider && (
                <button
                  type="button"
                  className="btn btn-success btn-sm text-white max-sm:flex-1"
                  onClick={valider}
                  disabled={isLoading || aucunResultat}
                >
                  Valider le dossier
                </button>
              )}
            </div>
            {!peutValider && (
              <p className="text-xs opacity-70">
                La validation du dossier est réservée aux biologistes et aux
                médecins.
              </p>
            )}
          </>
        )}
      </div>

      {/* ------------------------- Autre mise a jour ------------------------- */}
      <form
        onSubmit={handleSubmit}
        className="border border-base-300 rounded-lg p-3 space-y-2"
      >
        <h4 className="font-semibold">Autre étape de suivi</h4>
        <select
          className="select select-bordered w-full sm:max-w-xs"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          required
        >
          <option value="">Choisir une étape</option>
          {ETAPES_SUIVI.map((etape) => (
            <option key={etape} value={etape}>
              {etape}
            </option>
          ))}
        </select>
        <textarea
          className="textarea textarea-bordered w-full"
          placeholder="Commentaire (facultatif)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        ></textarea>
        <button
          type="submit"
          className="btn btn-primary btn-sm max-sm:w-full"
          disabled={isLoading || !status}
        >
          Enregistrer l&apos;étape
        </button>
      </form>

      {isLoading && (
        <div className="flex justify-center items-center">
          <span className="loading loading-spinner text-primary"></span>
        </div>
      )}
    </div>
  )
}

AddHistoriqueForm.propTypes = {
  analyseId: PropTypes.string.isRequired,
  onHistoriqueChange: PropTypes.func.isRequired,
  existingHistoriques: PropTypes.array.isRequired,
  // Dossier affiche (resultats, parametres) : sert aux controles avant
  // validation. Facultatif.
  analyse: PropTypes.object,
}

export default AddHistoriqueForm
