import { useEffect, useState } from 'react'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import Chatbot from '../components/Chatbot'
import { Card, SectionHeader, StatusBadge, Pagination } from '../components/ui'

const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

// Statuts DERIVES du dossier (filtre + badge). Calcules cote serveur a
// partir des statuts par parametre.
const STATUTS_DOSSIER = [
  'Non prélevé',
  'En attente',
  'Effectué',
  'À reprélever',
  'À contrôler',
]

// Statuts par PARAMETRE (choisis par le preleveur dans le modal).
const STATUTS_PARAM = ['Prélevé', 'Non prélevé', 'À reprélever', 'À contrôler']

// Meme derivation que le serveur, pour l'apercu live dans le modal.
const deriverStatutDossier = (statuts) => {
  if (statuts.includes('À reprélever')) return 'À reprélever'
  if (statuts.includes('À contrôler')) return 'À contrôler'
  const nbPreleves = statuts.filter((s) => s === 'Prélevé').length
  if (statuts.length > 0 && nbPreleves === statuts.length) return 'Effectué'
  if (nbPreleves > 0) return 'En attente'
  return 'Non prélevé'
}

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '-'

function Prelevement() {
  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const limit = 25

  // Filtres
  const [filterStatut, setFilterStatut] = useState('')
  const [search, setSearch] = useState('')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')

  // Modal : statut PAR PARAMETRE du dossier selectionne
  const [selected, setSelected] = useState(null)
  const [formStatuts, setFormStatuts] = useState({}) // { testId: statut }
  // Cases cochees pour les actions groupees (Set de testId)
  const [checkedParams, setCheckedParams] = useState(new Set())
  const [formOrigine, setFormOrigine] = useState('Prélevé au laboratoire')
  const [formCommentaire, setFormCommentaire] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const token = () => {
    const ui = JSON.parse(localStorage.getItem('userInfo'))
    return ui?.token
  }

  const fetchPrelevements = async (signal) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) })
      if (filterStatut) params.append('statut', filterStatut)
      if (search) params.append('search', search)
      if (dateDebut) params.append('dateDebut', dateDebut)
      if (dateFin) params.append('dateFin', dateFin)
      const res = await fetch(`${apiUrl}/api/prelevement?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token()}` },
        signal,
      })
      const data = await res.json()
      if (data.success) {
        // La page courante n'existe plus (dernier dossier de la page sorti
        // du filtre) : revenir a la derniere page existante.
        const derniere = data.totalPages || 1
        if ((data.data || []).length === 0 && page > derniere) {
          setPage(derniere)
          return
        }
        setAnalyses(data.data || [])
        setTotal(data.total || 0)
        setTotalPages(derniere)
      }
    } catch (e) {
      if (e.name !== 'AbortError') console.error(e)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const ctrl = new AbortController()
    fetchPrelevements(ctrl.signal)
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filterStatut, search, dateDebut, dateFin])

  // Tout changement de filtre ramene a la page 1.
  const onFilterChange = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  const openModal = (analyse) => {
    setSelected(analyse)
    // Statuts existants par parametre, sinon "Non prélevé" par defaut.
    const existants = new Map(
      (analyse.prelevement?.parametres || []).map((p) => [
        String(p.testId?._id || p.testId),
        p.statut,
      ])
    )
    const init = {}
    ;(analyse.tests || []).forEach((t) => {
      init[String(t._id)] = existants.get(String(t._id)) || 'Non prélevé'
    })
    setFormStatuts(init)
    setCheckedParams(new Set())
    setFormOrigine(analyse.prelevement?.origine || 'Prélevé au laboratoire')
    setFormCommentaire(analyse.prelevement?.commentaire || '')
    setSaveError('')
  }

  const closeModal = () => {
    setSelected(null)
    setSaveError('')
  }

  const setStatutParam = (testId, statut) =>
    setFormStatuts((prev) => ({ ...prev, [testId]: statut }))

  const setTous = (statut) => {
    setFormStatuts((prev) => {
      const next = {}
      Object.keys(prev).forEach((k) => {
        next[k] = statut
      })
      return next
    })
  }

  // --- Selection par cases a cocher (actions groupees) ---
  const toggleChecked = (id) =>
    setCheckedParams((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const allIds = (selected?.tests || []).map((t) => String(t._id))
  const allChecked =
    allIds.length > 0 && allIds.every((id) => checkedParams.has(id))

  const toggleCheckAll = () =>
    setCheckedParams(allChecked ? new Set() : new Set(allIds))

  // Inverser : les coches deviennent decoches et inversement. Utile pour
  // "tout sauf" : cocher les exceptions puis inverser.
  const inverserSelection = () =>
    setCheckedParams(
      (prev) => new Set(allIds.filter((id) => !prev.has(id)))
    )

  // Applique un statut UNIQUEMENT aux parametres coches.
  const setSelection = (statut) => {
    if (checkedParams.size === 0) return
    setFormStatuts((prev) => {
      const next = { ...prev }
      checkedParams.forEach((id) => {
        next[id] = statut
      })
      return next
    })
  }

  const statutDerive = deriverStatutDossier(Object.values(formStatuts))

  const handleSave = async () => {
    if (!selected) return
    setSaving(true)
    setSaveError('')
    try {
      const parametres = Object.entries(formStatuts).map(([testId, statut]) => ({
        testId,
        statut,
      }))
      const res = await fetch(`${apiUrl}/api/prelevement/${selected._id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          parametres,
          origine: formOrigine,
          commentaire: formCommentaire,
        }),
      })
      const data = await res.json()
      if (data.success) {
        closeModal()
        fetchPrelevements()
      } else {
        setSaveError(data.message || "L'enregistrement a échoué")
      }
    } catch (e) {
      setSaveError(e.message)
    } finally {
      setSaving(false)
    }
  }

  // Resume par dossier : "x/y prélevés" + parametres a probleme.
  const resumeParametres = (a) => {
    const params = a.prelevement?.parametres || []
    if (params.length === 0) return null
    const nbPreleves = params.filter((p) => p.statut === 'Prélevé').length
    const problemes = params.filter(
      (p) => p.statut === 'À reprélever' || p.statut === 'À contrôler'
    )
    return { nbPreleves, totalParams: params.length, problemes }
  }

  return (
    <div className="page">
      <Chatbot />
      <NavigationBreadcrumb pageName="Prélèvement" />

      <SectionHeader
        title="Prélèvement"
        subtitle="Statut de prélèvement de chaque paramètre (salle de prélèvement)"
      />

      {/* Filtres */}
      <Card className="mb-4">
        {/* Telephone : filtres empiles en pleine largeur, les deux dates
            cote a cote. */}
        <div className="grid grid-cols-2 gap-3 items-end sm:flex sm:flex-wrap">
          <div className="col-span-2">
            <label className="label py-1">
              <span className="label-text text-xs">Statut du dossier</span>
            </label>
            <select
              className="select select-bordered select-sm w-full sm:w-auto"
              value={filterStatut}
              onChange={(e) => onFilterChange(setFilterStatut)(e.target.value)}
            >
              <option value="">Tous</option>
              {STATUTS_DOSSIER.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="label py-1">
              <span className="label-text text-xs">
                Recherche (dossier / nom / NIP)
              </span>
            </label>
            <input
              type="text"
              className="input input-bordered input-sm w-full sm:w-56"
              placeholder="Ex : 260829001 ou DIOP"
              value={search}
              onChange={(e) => onFilterChange(setSearch)(e.target.value)}
            />
          </div>
          <div>
            <label className="label py-1">
              <span className="label-text text-xs">Date début</span>
            </label>
            <input
              type="date"
              className="input input-bordered input-sm w-full sm:w-auto"
              value={dateDebut}
              onChange={(e) => onFilterChange(setDateDebut)(e.target.value)}
            />
          </div>
          <div>
            <label className="label py-1">
              <span className="label-text text-xs">Date fin</span>
            </label>
            <input
              type="date"
              className="input input-bordered input-sm w-full sm:w-auto"
              value={dateFin}
              onChange={(e) => onFilterChange(setDateFin)(e.target.value)}
            />
          </div>
          {(filterStatut || search || dateDebut || dateFin) && (
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setFilterStatut('')
                setSearch('')
                setDateDebut('')
                setDateFin('')
                setPage(1)
              }}
            >
              Réinitialiser
            </button>
          )}
          <div className="col-start-2 ml-auto text-sm opacity-70">
            {total} dossier{total > 1 ? 's' : ''}
          </div>
        </div>
      </Card>

      {/* Liste */}
      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg text-primary"></span>
        </div>
      ) : analyses.length === 0 ? (
        <div className="text-center opacity-50 py-12">
          Aucun dossier ne correspond aux filtres.
        </div>
      ) : (
        // Sous 1024px : une carte par dossier, posee directement sur la page
        // (sans cadre autour), sur deux colonnes en tablette. En tete de
        // carte le patient et le statut ; « Détail » et « Préleveur » ne
        // s'affichent que s'ils sont renseignes.
        <Card
          padding="sm"
          className="max-lg:border-0 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none"
        >
          <div className="overflow-x-auto">
            <table className="table table-zebra w-full table-cartes-lg">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Nº Dossier</th>
                  <th>Patient</th>
                  <th>NIP</th>
                  <th>Paramètres</th>
                  <th>Statut dossier</th>
                  <th>Détail</th>
                  <th>Préleveur / Réception</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody className="max-lg:[&>tr]:!bg-base-100 md:max-lg:!grid md:max-lg:grid-cols-2 md:max-lg:gap-x-3">
                {analyses.map((a) => {
                  const statut = a.prelevement?.statut || 'Non prélevé'
                  const resume = resumeParametres(a)
                  return (
                    <tr
                      key={a._id}
                      className="max-lg:!grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:grid-rows-[repeat(4,auto)_1fr] max-lg:gap-x-3"
                    >
                      <td
                        className="text-sm max-lg:col-span-2"
                        data-label="Date"
                      >
                        {fmtDate(a.createdAt)}
                      </td>
                      <td
                        className="font-mono text-sm max-lg:-order-1 max-lg:col-span-2 max-lg:before:font-sans"
                        data-label="Nº Dossier"
                      >
                        {a.identifiant}
                      </td>
                      <td className="max-lg:order-first" data-titre>
                        {a.userId?.prenom} {a.userId?.nom}
                      </td>
                      <td
                        className="font-mono text-sm max-lg:col-span-2 max-lg:before:font-sans"
                        data-label="NIP"
                      >
                        {a.userId?.nip}
                      </td>
                      <td
                        className="text-sm max-w-[14rem] max-lg:col-span-2 max-lg:max-w-none max-lg:self-start"
                        data-plein
                        title={(a.tests || []).map((t) => t.nom).join(', ')}
                      >
                        <span className="truncate block max-lg:line-clamp-3 max-lg:whitespace-normal">
                          {(a.tests || []).map((t) => t.nom).join(', ')}
                        </span>
                      </td>
                      <td className="max-lg:-order-2">
                        <StatusBadge value={statut} />
                      </td>
                      <td
                        className={`max-lg:col-span-2 ${resume ? '' : 'max-lg:!hidden'}`}
                        data-plein
                      >
                        {resume ? (
                          <div className="flex flex-wrap items-center gap-1 max-w-[16rem] max-lg:max-w-none">
                            <span className="text-xs opacity-70 whitespace-nowrap">
                              {resume.nbPreleves}/{resume.totalParams} prélevé
                              {resume.nbPreleves > 1 ? 's' : ''}
                            </span>
                            {resume.problemes.map((p) => (
                              <span
                                key={p.testId?._id || p.testId}
                                className={`badge badge-outline badge-sm whitespace-nowrap max-lg:h-auto max-lg:whitespace-normal max-lg:text-left ${
                                  p.statut === 'À reprélever'
                                    ? 'badge-error'
                                    : 'badge-warning'
                                }`}
                                title={p.statut}
                              >
                                {p.testId?.nom || '?'} — {p.statut}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td
                        className={`text-sm max-lg:col-span-2 ${
                          a.prelevement?.preleveurId ? '' : 'max-lg:!hidden'
                        }`}
                        data-label="Préleveur / Réception"
                      >
                        {a.prelevement?.preleveurId ? (
                          <div>
                            <div>
                              {`${a.prelevement.preleveurId.prenom || ''} ${a.prelevement.preleveurId.nom || ''}`.trim()}
                            </div>
                            <div className="text-xs opacity-60 whitespace-nowrap">
                              {a.prelevement?.origine === 'Apporté au laboratoire'
                                ? 'Apporté (réceptionné)'
                                : 'Prélevé au labo'}
                            </div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="max-lg:col-span-2" data-plein>
                        <button
                          className="btn btn-xs btn-primary w-full lg:w-auto"
                          onClick={() => openModal(a)}
                        >
                          Statut
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination page={page} total={totalPages} onChange={setPage} />
        </Card>
      )}

      {/* Modal : statut par parametre */}
      {selected && (
        <dialog open className="modal">
          {/* Ecran tactile : pas de marge basse, c'est la barre des boutons,
              collee en bas de la fenetre, qui la porte. */}
          <div className="modal-box max-w-2xl max-lg:!pb-0">
            {/* modal-fermer : sur ecran tactile la croix reste visible
                pendant le defilement. */}
            <div className="modal-fermer">
              <button
                type="button"
                className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
                onClick={closeModal}
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>
            <h3 className="font-bold text-lg pr-10 lg:pr-0">
              Prélèvement — Dossier {selected.identifiant}
            </h3>
            <p className="text-sm opacity-70 mt-1">
              {selected.userId?.prenom} {selected.userId?.nom}
              {selected.userId?.nip ? ` — NIP ${selected.userId.nip}` : ''}
            </p>

            {/* Origine : preleve sur place ou echantillon apporte. La
                personne qui enregistre (connectee) est tracee comme
                preleveur ou receptionnaire selon ce choix. */}
            <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <span className="text-xs opacity-70">Origine :</span>
              {['Prélevé au laboratoire', 'Apporté au laboratoire'].map(
                (o) => (
                  <label
                    key={o}
                    className="label cursor-pointer justify-start gap-2 py-0 min-h-[2.75rem] lg:min-h-0"
                  >
                    <input
                      type="radio"
                      name="origine-prelevement"
                      className="radio radio-sm radio-primary"
                      checked={formOrigine === o}
                      onChange={() => setFormOrigine(o)}
                    />
                    <span className="label-text text-sm">{o}</span>
                  </label>
                )
              )}
            </div>

            {/* Actions rapides sur TOUS les parametres */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="w-full text-xs opacity-70 sm:w-auto">
                Tout marquer :
              </span>
              <button
                className="btn btn-xs btn-success flex-1 sm:flex-none"
                onClick={() => setTous('Prélevé')}
              >
                Prélevé
              </button>
              <button
                className="btn btn-xs flex-1 sm:flex-none"
                onClick={() => setTous('Non prélevé')}
              >
                Non prélevé
              </button>
              <span className="flex w-full items-center justify-between gap-2 text-sm sm:ml-auto sm:w-auto sm:justify-start">
                Statut du dossier : <StatusBadge value={statutDerive} />
              </span>
            </div>

            {/* Actions groupees sur la SELECTION (cases cochees).
                Ex. "tout sauf 6" : Tout marquer Prélevé, cocher les 6
                exceptions, puis "Marquer la sélection : Non prélevé"
                (ou cocher les 6 puis Inverser, puis marquer Prélevé). */}
            <div className="flex flex-wrap items-center gap-2 mt-2 p-2 rounded-lg border border-base-300">
              <span className="w-full text-xs opacity-70 whitespace-nowrap sm:w-auto">
                Sélection ({checkedParams.size}) :
              </span>
              <button
                className="btn btn-xs btn-outline flex-auto sm:flex-none"
                onClick={toggleCheckAll}
              >
                {allChecked ? 'Tout désélectionner' : 'Tout sélectionner'}
              </button>
              <button
                className="btn btn-xs btn-outline flex-auto sm:flex-none"
                onClick={inverserSelection}
              >
                Inverser
              </button>
              <span className="w-full text-xs opacity-70 whitespace-nowrap sm:ml-1 sm:w-auto">
                Marquer la sélection :
              </span>
              <button
                className="btn btn-xs btn-success grow basis-[40%] sm:grow-0 sm:basis-auto"
                disabled={checkedParams.size === 0}
                onClick={() => setSelection('Prélevé')}
              >
                Prélevé
              </button>
              <button
                className="btn btn-xs grow basis-[40%] sm:grow-0 sm:basis-auto"
                disabled={checkedParams.size === 0}
                onClick={() => setSelection('Non prélevé')}
              >
                Non prélevé
              </button>
              <button
                className="btn btn-xs btn-error grow basis-[40%] sm:grow-0 sm:basis-auto"
                disabled={checkedParams.size === 0}
                onClick={() => setSelection('À reprélever')}
              >
                À reprélever
              </button>
              <button
                className="btn btn-xs btn-warning grow basis-[40%] sm:grow-0 sm:basis-auto"
                disabled={checkedParams.size === 0}
                onClick={() => setSelection('À contrôler')}
              >
                À contrôler
              </button>
            </div>

            {/* Un statut PAR PARAMETRE. Ecran tactile : la liste n'a pas son
                propre defilement, c'est la fenetre qui defile. Telephone :
                un bloc par parametre (case + nom, puis statut en pleine
                largeur). */}
            <div className="mt-3 p-2 bg-base-200 rounded-lg sm:p-3 lg:max-h-72 lg:overflow-y-auto">
              {(selected.tests || []).length === 0 ? (
                <div className="text-sm opacity-60">
                  Aucun paramètre dans ce dossier.
                </div>
              ) : (
                <table className="table table-xs block sm:table">
                  <thead className="hidden sm:table-header-group">
                    <tr>
                      <th className="w-8">
                        <label className="flex h-11 w-11 items-center justify-center lg:inline">
                          <input
                            type="checkbox"
                            className="checkbox checkbox-xs"
                            checked={allChecked}
                            onChange={toggleCheckAll}
                            title="Tout sélectionner / désélectionner"
                          />
                        </label>
                      </th>
                      <th>Paramètre</th>
                      <th className="w-44">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="block space-y-2 sm:table-row-group sm:space-y-0">
                    {(selected.tests || []).map((t) => (
                      <tr
                        key={t._id}
                        className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center rounded-lg bg-base-100 p-1 sm:table-row sm:bg-transparent"
                      >
                        <td className="p-0 sm:px-2 sm:py-1">
                          <label className="flex h-11 w-11 items-center justify-center lg:inline">
                            <input
                              type="checkbox"
                              className="checkbox checkbox-xs"
                              checked={checkedParams.has(String(t._id))}
                              onChange={() => toggleChecked(String(t._id))}
                            />
                          </label>
                        </td>
                        <td
                          className="text-sm cursor-pointer break-words py-2 pl-1 pr-2 sm:px-2 sm:py-1"
                          onClick={() => toggleChecked(String(t._id))}
                        >
                          {t.nom}
                        </td>
                        <td className="col-span-2 px-1 pb-1 pt-0 sm:px-2 sm:py-1">
                          <select
                            className={`select select-bordered select-xs w-full ${
                              formStatuts[String(t._id)] === 'Prélevé'
                                ? 'select-success'
                                : formStatuts[String(t._id)] === 'À reprélever'
                                  ? 'select-error'
                                  : formStatuts[String(t._id)] === 'À contrôler'
                                    ? 'select-warning'
                                    : ''
                            }`}
                            value={formStatuts[String(t._id)] || 'Non prélevé'}
                            onChange={(e) =>
                              setStatutParam(String(t._id), e.target.value)
                            }
                          >
                            {STATUTS_PARAM.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Commentaire */}
            <div className="mt-3">
              <label className="label py-1">
                <span className="label-text text-xs">
                  Commentaire (optionnel)
                </span>
              </label>
              <textarea
                className="textarea textarea-bordered w-full"
                rows={2}
                value={formCommentaire}
                onChange={(e) => setFormCommentaire(e.target.value)}
                placeholder="Ex : patient absent, tube hémolysé..."
              />
            </div>

            {saveError && (
              <div className="alert alert-error mt-3 text-sm">{saveError}</div>
            )}

            {/* Ecran tactile : les boutons restent colles en bas de la fenetre
                pendant qu'on fait defiler les parametres ; sur telephone ils
                sont cote a cote pour laisser la place a la liste. */}
            <div className="modal-action sticky bottom-0 z-10 -mx-4 border-t border-base-300 bg-base-100 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 max-sm:!flex-row sm:-mx-6 sm:px-6 sm:pb-6 lg:static lg:mx-0 lg:border-t-0 lg:p-0">
              <button
                className="btn max-sm:!w-auto max-sm:flex-1"
                onClick={closeModal}
                disabled={saving}
              >
                Annuler
              </button>
              <button
                className="btn btn-primary max-sm:!w-auto max-sm:flex-[2]"
                onClick={handleSave}
                disabled={saving || (selected.tests || []).length === 0}
              >
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  )
}

export default Prelevement
