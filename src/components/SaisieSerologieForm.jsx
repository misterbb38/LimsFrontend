import { useEffect, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { trouverPaires, statutSerologique } from '../utils/serologiePaires'

// Saisie groupee des serologies IgG + IgM : les deux resultats d'une meme
// serologie se remplissent sur une seule page, et le statut serologique
// deduit des deux s'affiche aussitot (c'est celui du compte rendu).

const METHODES = [
  'PCR',
  'Turbidimétrie',
  'Colorimétrie',
  'Enzymatique',
  'Turbidimétrie/colorimétrie',
  'Gazométrie',
  'ELFA',
  'CLIA',
]
const QUALITATIFS = ['Négatif', 'Positif', 'Douteux']
const LIEUX = ['Prélevé(es) au laboratoire', 'Apporté(es) au laboratoire']
const PRELEVEMENTS = ['Sérum', 'Plasma', 'Sang']

// Meme regle que les autres formulaires : les virgules decimales sont
// envoyees avec un point.
const decimal = (v) => {
  const s = String(v ?? '').trim()
  return /^-?\d+,\d+$/.test(s) ? s.replace(',', '.') : s
}
const idDe = (x) => String(x?._id || x || '')
const dateLocale = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '')
const tableauDeSeuils = (it) => ['mixed', 'table'].includes(it?.type)

function SaisieSerologieForm({
  analyseId,
  patientId,
  tests,
  resultats,
  onResultatChange,
}) {
  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
  const userInfo = JSON.parse(localStorage.getItem('userInfo')) || {}
  const [saisies, setSaisies] = useState({})
  const [enCours, setEnCours] = useState('')
  const [messages, setMessages] = useState({})

  // Les parametres viennent du dossier deja charge (pas de requete en plus).
  const paires = useMemo(() => trouverPaires(tests), [tests])
  const existant = (test) =>
    (resultats || []).find((r) => idDe(r?.testId) === idDe(test))
  // Les champs ne sont remis a leur valeur enregistree que si les resultats
  // du dossier ont vraiment change (pas a chaque rafraichissement d'ecran).
  const signature = paires
    .map((p) =>
      [p.G, p.M]
        .map((t) => {
          const r = existant(t)
          return r ? `${r._id}:${r.updatedAt || ''}` : `-${idDe(t)}`
        })
        .join('+')
    )
    .join('|')

  // Valeurs de depart : les resultats deja saisis, sinon des champs vides.
  useEffect(() => {
    const depart = {}
    for (const p of paires) {
      const rG = existant(p.G)
      const rM = existant(p.M)
      const ref = rG || rM
      depart[p.base] = {
        statutMachine: ref ? !!ref.statutMachine : true,
        methode: ref?.methode || '',
        typePrelevement: ref?.typePrelevement || 'Sérum',
        lieuPrelevement: ref?.lieuPrelevement || '',
        datePrelevement: dateLocale(ref?.datePrelevement),
        G: { valeur: rG?.valeur || '', qualitatif: rG?.qualitatif || '' },
        M: { valeur: rM?.valeur || '', qualitatif: rM?.qualitatif || '' },
      }
    }
    setSaisies(depart)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  const changer = (base, champ, valeur) =>
    setSaisies((s) => ({ ...s, [base]: { ...s[base], [champ]: valeur } }))
  const changerIg = (base, ig, champ, valeur) =>
    setSaisies((s) => ({
      ...s,
      [base]: { ...s[base], [ig]: { ...s[base][ig], [champ]: valeur } },
    }))

  const enregistrer = async (p) => {
    const s = saisies[p.base]
    setEnCours(p.base)
    setMessages((m) => ({ ...m, [p.base]: null }))
    try {
      let nb = 0
      for (const ig of ['G', 'M']) {
        const test = p[ig]
        const saisi = s[ig]
        const deja = existant(test)
        if (!saisi.valeur && !saisi.qualitatif && !deja) continue
        const interpretation = s.statutMachine
          ? test.interpretationA
          : test.interpretationB
        const commun = {
          valeur: decimal(saisi.valeur),
          qualitatif: saisi.qualitatif,
          statutMachine: s.statutMachine,
          methode: s.methode,
          typePrelevement: s.typePrelevement,
          lieuPrelevement: s.lieuPrelevement,
          datePrelevement: s.datePrelevement || null,
          updatedBy: userInfo._id,
        }
        const response = await fetch(
          deja
            ? `${apiUrl}/api/resultats/${deja._id}`
            : `${apiUrl}/api/resultats/`,
          {
            method: deja ? 'PUT' : 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${userInfo?.token}`,
            },
            body: JSON.stringify(
              deja
                ? commun
                : {
                    ...commun,
                    analyseId,
                    testId: test._id,
                    patientId,
                    // Comme a la saisie simple : interpretation affichee
                    // d'office quand le catalogue a un tableau de seuils.
                    statutInterpretation: tableauDeSeuils(interpretation),
                    remarque: '',
                  }
            ),
          }
        )
        const data = await response.json().catch(() => ({}))
        if (!response.ok)
          throw new Error(data.message || data.error || 'enregistrement refusé')
        nb++
      }
      setMessages((m) => ({
        ...m,
        [p.base]: {
          ok: nb > 0,
          texte: nb
            ? `${nb} résultat(s) enregistré(s).`
            : 'Rien à enregistrer : saisissez au moins un résultat.',
        },
      }))
      if (nb) onResultatChange()
    } catch (error) {
      setMessages((m) => ({
        ...m,
        [p.base]: { ok: false, texte: 'Non enregistré : ' + error.message },
      }))
    } finally {
      setEnCours('')
    }
  }

  if (!paires.length)
    return (
      <p className="text-sm">
        Ce dossier ne contient pas de sérologie à deux paramètres IgG et IgM.
      </p>
    )

  return (
    <div className="space-y-4 max-lg:-mr-4 max-lg:pr-4">
      {/* Sous 1024px : croix qui reste visible pendant le défilement (même
          effet que « Fermer », tout en bas), posée dans la marge de droite.
          Bloc de hauteur nulle : -mb-4 annule l'espace que space-y-4 ajoute
          après lui. */}
      <form method="dialog" className="sticky top-0 z-30 -mb-4 h-0">
        <button
          className="btn btn-circle btn-ghost btn-sm absolute -right-2 -top-2 bg-base-100 ring-1 ring-base-300 sm:-right-4 sm:-top-4 lg:hidden"
          aria-label="Fermer"
        >
          ✕
        </button>
      </form>
      <div className="max-lg:pr-10">
        <h3 className="font-bold text-lg">Sérologies IgG + IgM</h3>
        <p className="text-sm">
          Les deux résultats se saisissent ensemble ; le statut sérologique
          affiché est celui qui figurera sur le compte rendu.
        </p>
      </div>

      {paires.map((p) => {
        const s = saisies[p.base]
        if (!s) return null
        const statut = statutSerologique(s.G.qualitatif, s.M.qualitatif, [
          ...(p.G.conclusions || []),
          ...(p.M.conclusions || []),
        ])
        const manuel = [existant(p.G), existant(p.M)]
          .map((r) => String(r?.conclusion || '').trim())
          .find(Boolean)
        const message = messages[p.base]
        return (
          <div
            key={p.base}
            className="border border-base-300 rounded-lg p-3 space-y-3"
          >
            <h4 className="font-semibold">{p.base}</h4>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <label className="form-control">
                <span className="label-text">Machine utilisée</span>
                <select
                  className="select select-bordered select-sm"
                  value={String(s.statutMachine)}
                  onChange={(e) =>
                    changer(p.base, 'statutMachine', e.target.value === 'true')
                  }
                >
                  <option value="true">
                    A — {p.G.machineA || 'non définie'}
                  </option>
                  <option value="false">
                    B — {p.G.machineB || 'non définie'}
                  </option>
                </select>
              </label>
              <label className="form-control">
                <span className="label-text">Méthode</span>
                <select
                  className="select select-bordered select-sm"
                  value={s.methode}
                  onChange={(e) => changer(p.base, 'methode', e.target.value)}
                >
                  <option value="">Sélectionner une méthode</option>
                  {[...new Set([s.methode, ...METHODES])]
                    .filter(Boolean)
                    .map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                </select>
              </label>
              <label className="form-control">
                <span className="label-text">Type de prélèvement</span>
                <select
                  className="select select-bordered select-sm"
                  value={s.typePrelevement}
                  onChange={(e) =>
                    changer(p.base, 'typePrelevement', e.target.value)
                  }
                >
                  <option value="">Sélectionner une option</option>
                  {[...new Set([s.typePrelevement, ...PRELEVEMENTS])]
                    .filter(Boolean)
                    .map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                </select>
              </label>
              <label className="form-control">
                <span className="label-text">Lieu de prélèvement</span>
                <select
                  className="select select-bordered select-sm"
                  value={s.lieuPrelevement}
                  onChange={(e) =>
                    changer(p.base, 'lieuPrelevement', e.target.value)
                  }
                >
                  <option value="">Sélectionner une option</option>
                  {LIEUX.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-control">
                <span className="label-text">Date de prélèvement</span>
                <input
                  type="datetime-local"
                  className="input input-bordered input-sm"
                  value={s.datePrelevement}
                  onChange={(e) =>
                    changer(p.base, 'datePrelevement', e.target.value)
                  }
                />
              </label>
            </div>

            {/* Sous 768px : une carte par paramètre (IgG, IgM) */}
            <table className="table table-sm table-cartes">
              <thead>
                <tr>
                  <th>Paramètre</th>
                  <th>Valeur</th>
                  <th>Résultat qualitatif</th>
                </tr>
              </thead>
              <tbody>
                {['G', 'M'].map((ig) => (
                  <tr key={ig}>
                    <td data-titre>
                      {p[ig].nom}
                      {existant(p[ig]) ? (
                        <span className="badge badge-ghost badge-sm ml-2 shrink-0 whitespace-nowrap">
                          déjà saisi
                        </span>
                      ) : null}
                    </td>
                    <td data-label="Valeur">
                      <input
                        type="text"
                        className="input input-bordered input-sm w-36 md:w-28"
                        aria-label={`Valeur ${p[ig].nom}`}
                        value={s[ig].valeur}
                        onChange={(e) =>
                          changerIg(p.base, ig, 'valeur', e.target.value)
                        }
                      />
                    </td>
                    <td data-label="Résultat qualitatif">
                      <select
                        className="select select-bordered select-sm w-36 md:w-auto"
                        aria-label={`Résultat qualitatif ${p[ig].nom}`}
                        value={s[ig].qualitatif}
                        onChange={(e) =>
                          changerIg(p.base, ig, 'qualitatif', e.target.value)
                        }
                      >
                        <option value="">Sélectionner</option>
                        {[...new Set([s[ig].qualitatif, ...QUALITATIFS])]
                          .filter(Boolean)
                          .map((q) => (
                            <option key={q} value={q}>
                              {q}
                            </option>
                          ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="bg-base-200 rounded p-2 text-sm">
              <span className="font-semibold">Statut sérologique : </span>
              {manuel ? (
                <>
                  {manuel}
                  <span className="block text-xs opacity-70">
                    Conclusion choisie à la main sur l&apos;un des deux
                    résultats : elle remplace le statut calculé.
                  </span>
                </>
              ) : (
                statut || (
                  <span className="opacity-70">
                    à venir — choisissez le résultat qualitatif des IgG et des
                    IgM.
                  </span>
                )
              )}
            </div>

            {message && (
              <div
                className={`alert ${message.ok ? 'alert-success' : 'alert-error'} py-2`}
              >
                <span className="text-white">{message.texte}</span>
              </div>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm w-full sm:w-auto"
              onClick={() => enregistrer(p)}
              disabled={enCours === p.base}
            >
              {enCours === p.base
                ? 'Enregistrement…'
                : 'Enregistrer les deux résultats'}
            </button>
          </div>
        )
      })}
    </div>
  )
}

SaisieSerologieForm.propTypes = {
  analyseId: PropTypes.string.isRequired,
  patientId: PropTypes.string,
  tests: PropTypes.array,
  resultats: PropTypes.array,
  onResultatChange: PropTypes.func.isRequired,
}

export default SaisieSerologieForm
