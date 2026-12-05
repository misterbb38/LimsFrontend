// Saisies particulieres partagees par l'ajout et la modification d'un
// resultat : anticorps antinucleaires solubles (ENA / ECT), HOMA IR,
// electrophorese des proteines. Chaque bloc recoit la valeur stockee dans
// "exceptions" et renvoie la valeur complete modifiee.
import { useState } from 'react'
import PropTypes from 'prop-types'
import {
  ECT_ANTICORPS,
  ELECTRO_FRACTIONS,
  ectVide,
  electroVide,
  homaVide,
  homaIr,
} from '../utils/parametresSpeciaux'

/** Case "Résultat contrôlé" : la mention est imprimee sous le resultat. */
export function CaseControle({ checked, onChange }) {
  return (
    <label className="cursor-pointer label justify-start gap-3 mt-2">
      <input
        type="checkbox"
        className="checkbox checkbox-primary"
        checked={!!checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="label-text">
        Résultat contrôlé (mention imprimée sous le résultat)
      </span>
    </label>
  )
}
CaseControle.propTypes = {
  checked: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
}

/** ENA / ECT : un anticorps par ligne, commentaire propose si positif. */
export function SaisieEct({ value, onChange }) {
  const v = { ...ectVide(), ...(value || {}) }
  const maj = (cle, champ) => onChange({ ...v, [cle]: { ...v[cle], ...champ } })
  return (
    <div className="border p-4 mt-4">
      <h3 className="font-bold mb-1">
        Anticorps antinucléaires solubles (ENA / ECT)
      </h3>
      <p className="text-sm opacity-70 mb-3">
        Un résultat par anticorps. Pour un positif, le commentaire proposé est
        imprimé juste après ; il peut être modifié ou effacé.
      </p>
      <div className="flex flex-col gap-3">
        {ECT_ANTICORPS.map(([cle, libelle, commentaire]) => {
          const ligne = v[cle] || {}
          const positif = ligne.statut === 'Positif'
          return (
            <div key={cle} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-56 font-medium">{libelle}</span>
                <select
                  className="select select-bordered select-sm w-[140px]"
                  value={ligne.statut || ''}
                  onChange={(e) => {
                    const statut = e.target.value
                    maj(cle, {
                      statut,
                      // Le commentaire propose n'ecrase pas un texte deja saisi.
                      commentaire:
                        statut === 'Positif'
                          ? ligne.commentaire || commentaire
                          : '',
                    })
                  }}
                >
                  <option value="">-- Choisir --</option>
                  <option value="Négatif">Négatif</option>
                  <option value="Positif">Positif</option>
                </select>
              </div>
              {positif && (
                <textarea
                  className="textarea textarea-bordered textarea-sm w-full"
                  rows={2}
                  placeholder="Commentaire imprimé après ce résultat (facultatif)"
                  value={ligne.commentaire || ''}
                  onChange={(e) => maj(cle, { commentaire: e.target.value })}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
SaisieEct.propTypes = {
  value: PropTypes.object,
  onChange: PropTypes.func.isRequired,
}

/** HOMA IR : insuline + glycemie saisies, indice calcule. */
export function SaisieHoma({ value, onChange }) {
  const vide = homaVide()
  const v = {
    insuline: { ...vide.insuline, ...(value?.insuline || {}) },
    glycemie: { ...vide.glycemie, ...(value?.glycemie || {}) },
    indice: { ...vide.indice, ...(value?.indice || {}) },
  }
  const maj = (cle, valeur) => onChange({ ...v, [cle]: { ...v[cle], valeur } })
  const apercu = homaIr(v.insuline.valeur, v.glycemie.valeur)
  return (
    <div className="border p-4 mt-4">
      <h3 className="font-bold mb-2">HOMA IR</h3>
      <div className="flex flex-wrap gap-4 items-center">
        <div>
          <label className="label">Insuline (µUI/mL)</label>
          <input
            type="text"
            inputMode="decimal"
            className="input input-bordered w-[150px]"
            placeholder="ex: 12,5"
            value={v.insuline.valeur ?? ''}
            onChange={(e) => maj('insuline', e.target.value)}
          />
        </div>
        <div>
          <label className="label">Glycémie à jeun (g/L)</label>
          <input
            type="text"
            inputMode="decimal"
            className="input input-bordered w-[150px]"
            placeholder="ex: 0,95"
            value={v.glycemie.valeur ?? ''}
            onChange={(e) => maj('glycemie', e.target.value)}
          />
        </div>
        <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
          <label className="label font-semibold text-blue-700">HOMA IR</label>
          <div className="text-lg font-bold text-blue-800">
            {apercu ? apercu.replace('.', ',') : 'Auto-calculé'}
          </div>
          <small className="text-blue-600">
            Formule : insuline (µUI/mL) × glycémie (mmol/L) / 22,5
          </small>
        </div>
      </div>
    </div>
  )
}
SaisieHoma.propTypes = {
  value: PropTypes.object,
  onChange: PropTypes.func.isRequired,
}

/** Electrophorese des proteines : 5 fractions, courbe de l'appareil. */
export function SaisieElectrophorese({ value, onChange, apiUrl, token }) {
  const vide = electroVide()
  const v = { ...vide, ...(value || {}) }
  ELECTRO_FRACTIONS.forEach(([cle]) => {
    v[cle] = { ...vide[cle], ...(value?.[cle] || {}) }
  })
  v.proteinesTotales = {
    ...vide.proteinesTotales,
    ...(value?.proteinesTotales || {}),
  }
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const maj = (cle, champ) => onChange({ ...v, [cle]: { ...v[cle], ...champ } })

  const envoyerCourbe = async (fichier) => {
    if (!fichier) return
    setErreur('')
    setEnvoi(true)
    try {
      const fd = new FormData()
      fd.append('courbe', fichier)
      const r = await fetch(`${apiUrl}/api/resultats/courbe`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok || !data.url)
        throw new Error(data.message || "l'image n'a pas pu être envoyée")
      onChange({ ...v, courbe: data.url })
    } catch (e) {
      setErreur('Courbe non enregistrée : ' + e.message)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="border p-4 mt-4">
      <h3 className="font-bold mb-2">Électrophorèse des protéines</h3>
      <div className="mb-3">
        <label className="label">Protéines totales (g/L)</label>
        <input
          type="text"
          inputMode="decimal"
          className="input input-bordered input-sm w-[130px]"
          value={v.proteinesTotales.valeur ?? ''}
          onChange={(e) => maj('proteinesTotales', { valeur: e.target.value })}
        />
      </div>
      <table className="table table-sm w-auto">
        <thead>
          <tr>
            <th>Fraction</th>
            <th>%</th>
            <th>g/L</th>
            <th>Valeurs normales (g/L)</th>
          </tr>
        </thead>
        <tbody>
          {ELECTRO_FRACTIONS.map(([cle, libelle, , norme]) => (
            <tr key={cle}>
              <td>{libelle}</td>
              <td>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input input-bordered input-sm w-[90px]"
                  value={v[cle].pourcentage ?? ''}
                  onChange={(e) => maj(cle, { pourcentage: e.target.value })}
                />
              </td>
              <td>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input input-bordered input-sm w-[90px]"
                  value={v[cle].valeur ?? ''}
                  onChange={(e) => maj(cle, { valeur: e.target.value })}
                />
              </td>
              <td>{norme}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm opacity-70 mt-1">
        Les valeurs normales imprimées sont celles de la fiche du paramètre
        (tableau d&apos;interprétation) ; à défaut, celles ci-dessus.
      </p>
      <div className="mt-3">
        <label className="label">
          Courbe sortie par l&apos;appareil (image)
        </label>
        <input
          type="file"
          accept="image/*"
          className="file-input file-input-bordered file-input-sm"
          disabled={envoi}
          onChange={(e) => envoyerCourbe(e.target.files?.[0])}
        />
        {envoi && <span className="loading loading-spinner ml-2"></span>}
        {erreur && <p className="text-error text-sm mt-1">{erreur}</p>}
        {v.courbe && (
          <div className="mt-2 flex items-end gap-3">
            <img
              src={v.courbe}
              alt="Courbe d'électrophorèse"
              className="max-h-40 border"
            />
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onChange({ ...v, courbe: '' })}
            >
              Retirer la courbe
            </button>
          </div>
        )}
      </div>
      <p className="text-sm opacity-70 mt-2">
        Le commentaire de fin se saisit dans le champ « Remarque ».
      </p>
    </div>
  )
}
SaisieElectrophorese.propTypes = {
  value: PropTypes.object,
  onChange: PropTypes.func.isRequired,
  apiUrl: PropTypes.string,
  token: PropTypes.string,
}
