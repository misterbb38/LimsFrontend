// Saisies particulieres partagees par l'ajout et la modification d'un
// resultat : anticorps antinucleaires solubles (ENA / ECT), HOMA IR,
// electrophorese des proteines et de l'hemoglobine. Chaque bloc recoit la valeur stockee dans
// "exceptions" et renvoie la valeur complete modifiee.
import { useState } from 'react'
import PropTypes from 'prop-types'
import {
  ECT_STATUTS,
  ELECTRO_FRACTIONS,
  HB_COMMENTAIRES,
  HB_FRACTIONS,
  choixEct,
  commentaireEct,
  concFraction,
  ectAnticorps,
  ectCommente,
  ectOptions,
  ectVide,
  electroVide,
  hbVide,
  homaVide,
  homaIr,
  rapportAG,
  totalHb,
} from '../utils/parametresSpeciaux'

/** Case "Résultat contrôlé" : la mention est imprimee sous le resultat. */
export function CaseControle({ checked, onChange }) {
  return (
    <label className="cursor-pointer label justify-start gap-3 mt-2 max-lg:min-h-[2.75rem]">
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
export function SaisieEct({ value, onChange, complet }) {
  const v = { ...ectVide(complet), ...(value || {}) }
  const maj = (cle, champ) => onChange({ ...v, [cle]: { ...v[cle], ...champ } })
  return (
    <div className="border p-3 mt-4 sm:p-4">
      <h3 className="font-bold mb-1">
        {complet
          ? 'ECT profil : tous les anticorps du tableau'
          : 'Anticorps antinucléaires solubles (ENA / ECT)'}
      </h3>
      <p className="text-sm opacity-70 mb-3">
        Un résultat par anticorps. Pour un positif ou un douteux, cochez la ou
        les interprétations à retenir (maladies et pourcentages de la notice du
        réactif) : le commentaire est imprimé juste après le résultat et reste
        modifiable.
      </p>
      <div className="flex flex-col gap-3">
        {ectAnticorps(complet).map(([cle, libelle]) => {
          const ligne = v[cle] || {}
          const positif = ectCommente(ligne.statut)
          const options = ectOptions(cle)
          const choix = choixEct(cle, ligne.commentaire)
          return (
            <div key={cle} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1 font-medium sm:w-56 sm:flex-none">
                  {libelle}
                </span>
                <select
                  className="select select-bordered select-sm w-[140px]"
                  value={ligne.statut || ''}
                  onChange={(e) => {
                    const statut = e.target.value
                    // Une seule interpretation possible : elle est retenue
                    // d'office. Sinon le biologiste choisit ; ses choix
                    // sont gardes entre "Positif" et "Douteux".
                    const retenus = options.length === 1 ? options : choix
                    maj(cle, {
                      statut,
                      commentaire: !ectCommente(statut)
                        ? ''
                        : retenus.length
                          ? commentaireEct(cle, statut, retenus)
                          : ligne.commentaire || '',
                    })
                  }}
                >
                  <option value="">-- Choisir --</option>
                  {ECT_STATUTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              {positif && options.length > 1 && (
                <div className="flex flex-col gap-1 pl-2">
                  {options.map((o) => (
                    <label
                      key={o}
                      className="cursor-pointer flex items-start gap-2 text-sm py-2.5 lg:py-0"
                    >
                      <input
                        type="checkbox"
                        className="checkbox checkbox-sm checkbox-primary"
                        checked={choix.includes(o)}
                        onChange={(e) => {
                          const suite = e.target.checked
                            ? [...choix, o]
                            : choix.filter((x) => x !== o)
                          maj(cle, {
                            commentaire: commentaireEct(
                              cle,
                              ligne.statut,
                              suite
                            ),
                          })
                        }}
                      />
                      <span>{o}</span>
                    </label>
                  ))}
                </div>
              )}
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
  complet: PropTypes.bool,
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
    <div className="border p-3 mt-4 sm:p-4">
      <h3 className="font-bold mb-2">HOMA IR</h3>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div>
          <label className="label">Insuline totale (µUI/mL)</label>
          <input
            type="text"
            inputMode="decimal"
            className="input input-bordered w-full sm:w-[150px]"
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
            className="input input-bordered w-full sm:w-[150px]"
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
          <small className="text-blue-600 max-lg:text-xs">
            Formule : insuline (µUI/mL) × glycémie (g/L) / 4,05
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

/** Image de la courbe sortie par l'appareil : envoi, apercu, retrait. */
function ChampCourbe({ value, onChange, apiUrl, token }) {
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const envoyer = async (fichier) => {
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
      onChange(data.url)
    } catch (e) {
      setErreur('Courbe non enregistrée : ' + e.message)
    } finally {
      setEnvoi(false)
    }
  }
  return (
    <div className="mt-3">
      <label className="label">Courbe sortie par l&apos;appareil (image)</label>
      <input
        type="file"
        accept="image/*"
        className="file-input file-input-bordered file-input-sm w-full sm:w-auto"
        disabled={envoi}
        onChange={(e) => envoyer(e.target.files?.[0])}
      />
      {envoi && <span className="loading loading-spinner ml-2"></span>}
      {erreur && <p className="text-error text-sm mt-1">{erreur}</p>}
      {value && (
        <div className="mt-2 flex flex-wrap items-end gap-3 lg:flex-nowrap">
          <img
            src={value}
            alt="Courbe d'électrophorèse"
            className="max-h-40 border"
          />
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => onChange('')}
          >
            Retirer la courbe
          </button>
        </div>
      )}
    </div>
  )
}
ChampCourbe.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  apiUrl: PropTypes.string,
  token: PropTypes.string,
}

/**
 * Electrophorese de l'hemoglobine : pourcentage de chaque fraction presente,
 * courbe de l'appareil, commentaire choisi dans la liste ou ecrit librement.
 */
export function SaisieElectroHemoglobine({ value, onChange, apiUrl, token }) {
  const vide = hbVide()
  const v = { ...vide, ...(value || {}) }
  HB_FRACTIONS.forEach(([cle]) => {
    v[cle] = { ...vide[cle], ...(value?.[cle] || {}) }
  })
  const total = totalHb(v)
  return (
    <div className="border p-3 mt-4 sm:p-4">
      <h3 className="font-bold mb-1">Électrophorèse de l&apos;hémoglobine</h3>
      <p className="text-sm opacity-70 mb-2">
        Saisissez le pourcentage des fractions présentes ; une fraction laissée
        vide n&apos;est pas imprimée.
      </p>
      <table className="table table-sm w-auto">
        <thead>
          <tr>
            <th>Fraction</th>
            <th>%</th>
            <th className="whitespace-normal sm:whitespace-nowrap">
              Valeurs de référence (%)
            </th>
          </tr>
        </thead>
        <tbody>
          {HB_FRACTIONS.map(([cle, libelle, reference]) => (
            <tr key={cle}>
              <td>{libelle}</td>
              <td>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input input-bordered input-sm w-[90px]"
                  value={v[cle].pourcentage ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...v,
                      [cle]: { ...v[cle], pourcentage: e.target.value },
                    })
                  }
                />
              </td>
              <td>{reference}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {total && (
        <p className="text-sm opacity-70 mt-1">
          Total des fractions : {total.replace('.', ',')} %
        </p>
      )}
      <ChampCourbe
        value={v.courbe}
        apiUrl={apiUrl}
        token={token}
        onChange={(courbe) => onChange({ ...v, courbe })}
      />
      <div className="mt-3">
        <label className="label">Commentaire</label>
        {/* Sous 1024px, le commentaire choisi passe à la ligne au lieu d'être coupé */}
        <select
          className="select select-bordered select-sm w-full max-w-md max-lg:!h-auto max-lg:whitespace-normal max-lg:py-2 max-lg:leading-5"
          value={HB_COMMENTAIRES.includes(v.commentaire) ? v.commentaire : ''}
          onChange={(e) => onChange({ ...v, commentaire: e.target.value })}
        >
          <option value="">
            -- Choisir dans la liste ou écrire ci-dessous --
          </option>
          {HB_COMMENTAIRES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <textarea
          className="textarea textarea-bordered textarea-sm w-full mt-2"
          rows={2}
          placeholder="Commentaire imprimé sous le titre « Commentaires » (modifiable)"
          value={v.commentaire || ''}
          onChange={(e) => onChange({ ...v, commentaire: e.target.value })}
        />
      </div>
    </div>
  )
}
SaisieElectroHemoglobine.propTypes = {
  value: PropTypes.object,
  onChange: PropTypes.func.isRequired,
  apiUrl: PropTypes.string,
  token: PropTypes.string,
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
  // La concentration suit le pourcentage tant qu'elle n'a pas ete corrigee a
  // la main : g/L = % x proteines totales / 100.
  const suit = (cle, pt) =>
    !String(v[cle].valeur ?? '').trim() ||
    String(v[cle].valeur) === concFraction(v[cle].pourcentage, pt)
  const majPourcentage = (cle, pourcentage) => {
    const pt = v.proteinesTotales.valeur
    const conc = concFraction(pourcentage, pt)
    maj(
      cle,
      suit(cle, pt) && conc ? { pourcentage, valeur: conc } : { pourcentage }
    )
  }
  const majProteines = (valeur) => {
    const suite = { ...v, proteinesTotales: { ...v.proteinesTotales, valeur } }
    ELECTRO_FRACTIONS.forEach(([cle]) => {
      const conc = concFraction(v[cle].pourcentage, valeur)
      if (conc && suit(cle, v.proteinesTotales.valeur))
        suite[cle] = { ...v[cle], valeur: conc }
    })
    onChange(suite)
  }
  const ag = rapportAG(v)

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
    <div className="border p-3 mt-4 sm:p-4">
      <h3 className="font-bold mb-2">Électrophorèse des protéines</h3>
      <div className="mb-3">
        <label className="label">Protéines totales (g/L)</label>
        <input
          type="text"
          inputMode="decimal"
          className="input input-bordered input-sm w-full sm:w-[130px]"
          value={v.proteinesTotales.valeur ?? ''}
          onChange={(e) => majProteines(e.target.value)}
        />
      </div>
      {/* Sous 768px : une carte par fraction (pas de defilement de cote) */}
      <table className="table table-sm w-auto table-cartes">
        <thead>
          <tr>
            <th>Fraction</th>
            <th>%</th>
            <th>Normes %</th>
            <th>Conc. (g/L)</th>
            <th>Normes conc. (g/L)</th>
          </tr>
        </thead>
        <tbody>
          {ELECTRO_FRACTIONS.map(([cle, libelle, normePct, normeConc]) => (
            <tr key={cle}>
              <td data-titre>{libelle}</td>
              <td data-label="%">
                <input
                  type="text"
                  inputMode="decimal"
                  className="input input-bordered input-sm w-[90px]"
                  value={v[cle].pourcentage ?? ''}
                  onChange={(e) => majPourcentage(cle, e.target.value)}
                />
              </td>
              <td data-label="Normes %">{normePct}</td>
              <td data-label="Conc. (g/L)">
                <input
                  type="text"
                  inputMode="decimal"
                  className="input input-bordered input-sm w-[90px]"
                  value={v[cle].valeur ?? ''}
                  onChange={(e) => maj(cle, { valeur: e.target.value })}
                />
              </td>
              <td data-label="Normes conc. (g/L)">{normeConc}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm opacity-70 mt-1">
        Les normes sont celles de l&apos;appareil et ne changent pas. La
        concentration est proposée à partir du pourcentage et des protéines
        totales ; elle reste modifiable.
        {ag && <> Rapport A/G : {ag.replace('.', ',')}.</>}
      </p>
      <div className="mt-3">
        <label className="label">
          Courbe sortie par l&apos;appareil (image)
        </label>
        <input
          type="file"
          accept="image/*"
          className="file-input file-input-bordered file-input-sm w-full sm:w-auto"
          disabled={envoi}
          onChange={(e) => envoyerCourbe(e.target.files?.[0])}
        />
        {envoi && <span className="loading loading-spinner ml-2"></span>}
        {erreur && <p className="text-error text-sm mt-1">{erreur}</p>}
        {v.courbe && (
          <div className="mt-2 flex flex-wrap items-end gap-3 lg:flex-nowrap">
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
        Le commentaire de fin se saisit dans le champ « Conclusion / Commentaire
        » ; il est imprimé sous le titre « Commentaires ».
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
