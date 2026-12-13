import { useState, useEffect, useMemo, Fragment } from 'react'
import PropTypes from 'prop-types'
import NavigationBreadcrumb from '../components/NavigationBreadcrumb'
import Chatbot from '../components/Chatbot'
import GenerateFacturePartenaire from '../components/GenerateFacturePartenaire'
import GenerateFactureGroupePartenaire from '../components/GenerateFactureGroupePartenaire'
import EditDateEtiquetteButton from '../components/EditDateEtiquetteButton'

const apiUrl = import.meta.env.VITE_APP_API_BASE_URL

// Cle de regroupement : on prend le premier "mot" du nom du partenaire
// (separateur = espace, casse uniformisee). AXA BOYA / AXA EDUCO / AXA ADM
// sont alors regroupes sous "AXA". Un partenaire dont le nom n'a qu'un
// seul mot forme un groupe a un seul element.
const getGroupKey = (name = '') => {
  const first = String(name).trim().split(/\s+/)[0] || ''
  return first.toUpperCase()
}

// Affichage court d'une date (jj/mm/aaaa) ; '' si absente.
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '')

// Période d'un partenaire : "première → dernière" étiquette, ou la date
// seule si les deux sont identiques, ou '-' si aucune.
const periode = (premiere, derniere) => {
  const a = fmtDate(premiere)
  const b = fmtDate(derniere)
  if (!a && !b) return '-'
  return a === b ? a : `${a} → ${b}`
}

// Detail des dossiers d'un partenaire, replie par defaut. Sert surtout a
// corriger la DATE DE FACTURATION d'un dossier : c'est elle qui decide du
// mois de la facture, et un dossier saisi ou re-affecte en retard peut se
// retrouver dans le mauvais mois.
function DetailEtiquettes({ partner, colSpan, onUpdated }) {
  const lignes = Array.isArray(partner?.etiquettes) ? partner.etiquettes : []
  if (lignes.length === 0) {
    return (
      <tr className="max-md:!border-0 max-md:!bg-transparent max-md:!p-0">
        <td colSpan={colSpan} className="bg-base-200 text-sm italic opacity-70 max-md:rounded-xl max-md:!p-3">
          Aucun dossier sur la période.
        </td>
      </tr>
    )
  }
  const triees = [...lignes].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  )
  // Telephone : le detail est un bloc gris sous la carte du partenaire ;
  // chaque dossier y est une carte (patient en titre, bouton de date a
  // cote de la date).
  return (
    <tr className="max-md:!border-0 max-md:!bg-transparent max-md:!p-0">
      <td colSpan={colSpan} className="bg-base-200 p-0 max-md:rounded-xl max-md:!p-2">
        <table className="table table-sm w-full table-cartes">
          <thead>
            <tr>
              <th>Date de facturation</th>
              <th>Dossier</th>
              <th>Patient</th>
              <th>Somme</th>
              <th>Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {triees.map((e) => (
              <tr
                key={e._id}
                className="max-md:!flex max-md:flex-wrap max-md:items-center max-md:gap-x-2 max-md:last:!mb-0"
              >
                <td data-label="Facturation" className="max-md:-order-1 max-md:flex-1">
                  {fmtDate(e.createdAt)}
                </td>
                <td data-label="Dossier" className="whitespace-nowrap max-md:w-full">
                  {e.analyse?.identifiant || '-'}
                </td>
                <td data-titre className="max-md:-order-2 max-md:w-full">
                  {[e.analyse?.user?.prenom, e.analyse?.user?.nom]
                    .filter(Boolean)
                    .join(' ') || '-'}
                </td>
                <td data-label="Somme" className="max-md:w-full">
                  {e.sommeAPayer}
                </td>
                <td data-label="Statut" className="max-md:w-full">
                  {e.statusPayement}
                </td>
                {/* data-plein : la fenetre de date s'ouvre dans cette
                    cellule, son texte doit rester aligne a gauche. */}
                <td data-plein className="max-md:-order-1 max-md:flex-none">
                  <EditDateEtiquetteButton
                    etiquette={e}
                    onUpdated={onUpdated}
                    size="sm"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </td>
    </tr>
  )
}

DetailEtiquettes.propTypes = {
  partner: PropTypes.object.isRequired,
  colSpan: PropTypes.number.isRequired,
  onUpdated: PropTypes.func,
}

function PartenaireFacture() {
  const [partners, setPartners] = useState([])
  const [loading, setLoading] = useState(true)
  const [mois, setMois] = useState('')
  const [annee, setAnnee] = useState('')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [selectedPartner, setSelectedPartner] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [viewMode, setViewMode] = useState('simple') // 'simple' | 'groupe'
  const [expandedGroups, setExpandedGroups] = useState({})
  // Detail des dossiers, par partenaire (cle = partenaireId).
  const [expandedPartners, setExpandedPartners] = useState({})
  // Incremente pour forcer un re-fetch apres modification d'une date.
  const [reload, setReload] = useState(0)

  // Re-fetch automatique des le changement de mois/annee. Tableau de
  // dependance vide en plus de [mois, annee] : couvre aussi le 1er
  // chargement (mois='' et annee='').
  useEffect(() => {
    const ctrl = new AbortController()
    const fetchPartners = async () => {
      setLoading(true)
      try {
        const userInfo = JSON.parse(localStorage.getItem('userInfo'))
        const token = userInfo?.token
        const query = new URLSearchParams()
        if (mois) query.append('mois', mois)
        if (annee) query.append('annee', annee)
        if (dateDebut) query.append('dateDebut', dateDebut)
        if (dateFin) query.append('dateFin', dateFin)
        const qs = query.toString()
        const url = `${apiUrl}/api/eti/etiquettes${qs ? '?' + qs : ''}`

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          signal: ctrl.signal,
        })

        const data = await response.json()
        if (data.success) setPartners(data.data)
      } catch (error) {
        if (error.name !== 'AbortError') console.error('Erreur:', error)
      } finally {
        if (!ctrl.signal.aborted) setLoading(false)
      }
    }
    fetchPartners()
    return () => ctrl.abort()
  }, [mois, annee, dateDebut, dateFin, reload])

  // Listes uniques pour alimenter les selects. Tous les types sont
  // listes (cliniques incluses) : permet de suivre les analyses
  // referees par les cliniques meme si elles ne sont pas facturees.
  const partnerOptions = useMemo(
    () =>
      Array.from(
        new Set(partners.map((p) => p.partenaire).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b, 'fr')),
    [partners]
  )
  const TYPES_FIXES = ['assurance', 'ipm', 'sococim', 'clinique']
  const typeOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...TYPES_FIXES,
          ...partners.map((p) => p.typePartenaire).filter(Boolean),
        ])
      ).sort((a, b) => a.localeCompare(b, 'fr')),
    [partners]
  )

  // Application des filtres front (partenaire + type) AVANT regroupement.
  const filteredPartners = useMemo(
    () =>
      partners.filter((p) => {
        if (selectedPartner && p.partenaire !== selectedPartner) return false
        if (selectedType && p.typePartenaire !== selectedType) return false
        return true
      }),
    [partners, selectedPartner, selectedType]
  )

  // Regroupement par prefixe pour la vue "groupe". On agrege somme et
  // count, on prend le type le plus frequent du groupe pour l'affichage.
  const groupedPartners = useMemo(() => {
    const map = new Map()
    filteredPartners.forEach((p) => {
      const key = getGroupKey(p.partenaire)
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: key,
          totalSomme: 0,
          totalCount: 0,
          premiereDate: null,
          derniereDate: null,
          types: {},
          filiales: [],
        })
      }
      const g = map.get(key)
      const somme = Number(p.totalSomme) || 0
      const count = Number(p.count) || 0
      g.totalSomme += somme
      g.totalCount += count
      // Bornes de periode du groupe (min des premieres, max des dernieres).
      if (p.premiereDate) {
        const d = new Date(p.premiereDate)
        if (!g.premiereDate || d < g.premiereDate) g.premiereDate = d
      }
      if (p.derniereDate) {
        const d = new Date(p.derniereDate)
        if (!g.derniereDate || d > g.derniereDate) g.derniereDate = d
      }
      const t = p.typePartenaire || '-'
      g.types[t] = (g.types[t] || 0) + 1
      g.filiales.push(p)
    })
    // type majoritaire du groupe
    return Array.from(map.values())
      .map((g) => {
        const dominantType =
          Object.entries(g.types).sort((a, b) => b[1] - a[1])[0]?.[0] || '-'
        return { ...g, dominantType }
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [filteredPartners])

  const toggleGroup = (key) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }))

  const togglePartner = (key) =>
    setExpandedPartners((prev) => ({ ...prev, [key]: !prev[key] }))

  // Une date de facturation a change : les totaux et les bornes de
  // periode sont recalcules cote serveur, on refait la requete.
  const handleDateUpdated = () => setReload((n) => n + 1)

  // Page financiere : interdite aux techniciens et biologistes.
  const currentUserInfo = JSON.parse(localStorage.getItem('userInfo') || 'null')
  if (
    ![
      'superadmin',
      'medecin',
      'docteur',
      'preleveur',
      'acceuil',
      'accueil',
    ].includes(currentUserInfo?.userType)
  ) {
    return (
      <div role="alert" className="alert alert-warning">
        <span>
          Informations non autorisées. Vous n&apos;avez pas le droit
          d&apos;accéder à cette page.
        </span>
      </div>
    )
  }

  return (
    <div className="base-content bg-base-100 mx-auto px-3 pt-4 pb-20 sm:px-4 lg:pb-4 min-h-[800px]">
      <Chatbot />
      <NavigationBreadcrumb pageName="Partenaires" />
      <div className="divider"></div>

      {/* Telephone : filtres sur deux colonnes, partenaire et choix de vue en pleine largeur */}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-4 items-center">
        <select
          className="select select-bordered w-full sm:w-auto"
          value={mois}
          onChange={(e) => {
            setMois(e.target.value)
            // Un mois sans annee additionnait ce mois sur toutes les
            // annees : l'annee en cours est proposee par defaut.
            if (e.target.value && !annee && !dateDebut && !dateFin)
              setAnnee(String(new Date().getFullYear()))
          }}
        >
          <option value="">Mois (tous)</option>
          {[
            'Janvier',
            'Février',
            'Mars',
            'Avril',
            'Mai',
            'Juin',
            'Juillet',
            'Août',
            'Septembre',
            'Octobre',
            'Novembre',
            'Décembre',
          ].map((nom, idx) => (
            <option key={nom} value={idx + 1}>
              {nom}
            </option>
          ))}
        </select>

        <input
          type="number"
          className="input input-bordered w-full sm:w-32"
          placeholder="Année"
          value={annee}
          onChange={(e) => setAnnee(e.target.value)}
        />

        <label className="flex flex-col items-stretch gap-1 text-sm sm:flex-row sm:items-center">
          Du
          <input
            type="date"
            className="input input-bordered w-full sm:w-auto"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
          />
        </label>
        <label className="flex flex-col items-stretch gap-1 text-sm sm:flex-row sm:items-center">
          Au
          <input
            type="date"
            className="input input-bordered w-full sm:w-auto"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
          />
        </label>

        <select
          className="select select-bordered col-span-2 w-full max-w-full sm:w-auto"
          value={selectedPartner}
          onChange={(e) => setSelectedPartner(e.target.value)}
        >
          <option value="">Partenaire (tous)</option>
          {partnerOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          className="select select-bordered w-full sm:w-auto"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        >
          <option value="">Type (tous)</option>
          {typeOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        {(selectedPartner ||
          selectedType ||
          mois ||
          annee ||
          dateDebut ||
          dateFin) && (
          <button
            className="btn btn-ghost"
            onClick={() => {
              setSelectedPartner('')
              setSelectedType('')
              setMois('')
              setAnnee('')
              setDateDebut('')
              setDateFin('')
            }}
          >
            Réinitialiser
          </button>
        )}

        {/* Toggle vue Simple / Groupée */}
        <div className="join col-span-2 w-full sm:ml-auto sm:w-auto">
          <button
            className={`btn join-item flex-1 sm:flex-none ${viewMode === 'simple' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewMode('simple')}
          >
            Vue simple
          </button>
          <button
            className={`btn join-item flex-1 sm:flex-none ${viewMode === 'groupe' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewMode('groupe')}
          >
            Vue groupée
          </button>
        </div>
      </div>

      <div className="divider"></div>

      {loading ? (
        <div className="loading loading-spinner text-primary">
          Chargement...
        </div>
      ) : viewMode === 'simple' ? (
        <div className="overflow-x-auto">
          {/* Telephone : une carte par partenaire, avec en tete le
              chevron, le nom et le bouton PDF sur une meme ligne. */}
          <table className="table w-full table-cartes md:max-lg:[&_td]:px-2 md:max-lg:[&_th]:whitespace-normal md:max-lg:[&_th]:px-2 md:max-lg:[&_th]:!text-base">
            <thead>
              <tr>
                <th className="font-bold text-lg text-base-content w-8"></th>
                <th className="font-bold text-lg text-base-content">Nom</th>
                <th className="font-bold text-lg text-base-content">
                  Type Partenaire
                </th>
                <th className="font-bold text-lg text-base-content">Somme</th>
                <th className="font-bold text-lg text-base-content">Facture</th>
                <th className="font-bold text-lg text-base-content">Période</th>
                <th className="font-bold text-lg text-base-content">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPartners.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center opacity-60 py-6">
                    Aucun partenaire à facturer pour ces critères.
                  </td>
                </tr>
              )}
              {filteredPartners.map((partner) => {
                const isOpen = !!expandedPartners[partner.partenaireId]
                return (
                  <Fragment key={partner.partenaireId}>
                    <tr className="max-md:!flex max-md:flex-wrap max-md:items-center max-md:gap-x-2">
                      <td className="max-md:-order-2 max-md:flex-none">
                        <button
                          className="btn btn-ghost btn-xs"
                          onClick={() => togglePartner(partner.partenaireId)}
                          aria-label={
                            isOpen
                              ? 'Masquer les dossiers'
                              : 'Voir les dossiers'
                          }
                          title="Voir les dossiers (et corriger leur date)"
                        >
                          {isOpen ? '▼' : '▶'}
                        </button>
                      </td>
                      <td data-titre className="max-md:-order-2 max-md:min-w-0 max-md:flex-1">
                        {partner.partenaire}
                      </td>
                      <td data-label="Type partenaire" className="max-md:w-full">
                        {partner.typePartenaire}
                      </td>
                      <td data-label="Somme" className="max-md:w-full">
                        {partner.totalSomme}
                      </td>
                      <td data-label="Nb factures" className="max-md:w-full">
                        {partner.count}
                      </td>
                      <td data-label="Période" className="text-sm max-md:w-full">
                        {periode(partner.premiereDate, partner.derniereDate)}
                      </td>
                      <td className="max-md:-order-1 max-md:flex-none">
                        <GenerateFacturePartenaire
                          partner={partner}
                          mois={mois}
                          annee={annee}
                          dateDebut={dateDebut}
                          dateFin={dateFin}
                        />
                      </td>
                    </tr>
                    {isOpen && (
                      <DetailEtiquettes
                        partner={partner}
                        colSpan={7}
                        onUpdated={handleDateUpdated}
                      />
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table w-full table-cartes md:max-lg:[&_td]:px-2 md:max-lg:[&_th]:whitespace-normal md:max-lg:[&_th]:px-2 md:max-lg:[&_th]:!text-base">
            <thead>
              <tr>
                <th className="font-bold text-lg text-base-content w-8"></th>
                <th className="font-bold text-lg text-base-content">Groupe</th>
                <th className="font-bold text-lg text-base-content">
                  Type Partenaire
                </th>
                <th className="font-bold text-lg text-base-content">
                  Somme totale
                </th>
                <th className="font-bold text-lg text-base-content">
                  Nb factures
                </th>
                <th className="font-bold text-lg text-base-content">Période</th>
                <th className="font-bold text-lg text-base-content">
                  Filiales
                </th>
                <th className="font-bold text-lg text-base-content">Actions</th>
              </tr>
            </thead>
            <tbody>
              {groupedPartners.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center opacity-60 py-6">
                    Aucun partenaire à facturer pour ces critères.
                  </td>
                </tr>
              )}
              {groupedPartners.map((g) => {
                const isOpen = !!expandedGroups[g.key]
                const hasMultiple = g.filiales.length > 1
                return (
                  <Fragment key={g.key}>
                    <tr
                      className={`max-md:!flex max-md:flex-wrap max-md:items-center max-md:gap-x-2 ${hasMultiple ? 'font-semibold bg-base-200' : ''}`}
                    >
                      <td className="max-md:-order-2 max-md:flex-none">
                        {hasMultiple ? (
                          <button
                            className="btn btn-ghost btn-xs"
                            onClick={() => toggleGroup(g.key)}
                            aria-label={isOpen ? 'Replier' : 'Déplier'}
                          >
                            {isOpen ? '▼' : '▶'}
                          </button>
                        ) : (
                          // Groupe a un seul partenaire : le chevron ouvre
                          // directement le detail de ses dossiers.
                          <button
                            className="btn btn-ghost btn-xs"
                            onClick={() =>
                              togglePartner(g.filiales[0]?.partenaireId)
                            }
                            title="Voir les dossiers (et corriger leur date)"
                          >
                            {expandedPartners[g.filiales[0]?.partenaireId]
                              ? '▼'
                              : '▶'}
                          </button>
                        )}
                      </td>
                      <td data-titre className="max-md:-order-2 max-md:min-w-0 max-md:flex-1">
                        {g.name}
                      </td>
                      <td data-label="Type partenaire" className="max-md:w-full">
                        {g.dominantType}
                      </td>
                      <td data-label="Somme totale" className="max-md:w-full">
                        {g.totalSomme}
                      </td>
                      <td data-label="Nb factures" className="max-md:w-full">
                        {g.totalCount}
                      </td>
                      <td data-label="Période" className="text-sm max-md:w-full">
                        {periode(g.premiereDate, g.derniereDate)}
                      </td>
                      <td data-label="Filiales" className="max-md:w-full">
                        {g.filiales.length}
                      </td>
                      <td className="max-md:-order-1 max-md:flex-none">
                        {hasMultiple ? (
                          <GenerateFactureGroupePartenaire
                            group={g}
                            mois={mois}
                            annee={annee}
                          />
                        ) : (
                          <GenerateFacturePartenaire
                            partner={g.filiales[0]}
                            mois={mois}
                            annee={annee}
                            dateDebut={dateDebut}
                            dateFin={dateFin}
                          />
                        )}
                      </td>
                    </tr>
                    {/* Groupe a un seul partenaire : detail directement sous
                        la ligne du groupe. */}
                    {!hasMultiple &&
                      expandedPartners[g.filiales[0]?.partenaireId] && (
                        <DetailEtiquettes
                          partner={g.filiales[0]}
                          colSpan={8}
                          onUpdated={handleDateUpdated}
                        />
                      )}
                    {hasMultiple && isOpen
                      ? g.filiales.map((p) => (
                          <Fragment key={p.partenaireId}>
                            {/* Telephone : carte de filiale en retrait sous son groupe */}
                            <tr className="bg-base-100 max-md:ml-4 max-md:!flex max-md:flex-wrap max-md:items-center max-md:gap-x-2">
                              <td className="max-md:-order-2 max-md:flex-none">
                                <button
                                  className="btn btn-ghost btn-xs"
                                  onClick={() => togglePartner(p.partenaireId)}
                                  title="Voir les dossiers (et corriger leur date)"
                                >
                                  {expandedPartners[p.partenaireId]
                                    ? '▼'
                                    : '▶'}
                                </button>
                              </td>
                              <td data-titre className="pl-8 max-md:-order-2 max-md:min-w-0 max-md:flex-1">
                                ↳ {p.partenaire}
                              </td>
                              <td data-label="Type partenaire" className="max-md:w-full">
                                {p.typePartenaire}
                              </td>
                              <td data-label="Somme" className="max-md:w-full">
                                {p.totalSomme}
                              </td>
                              <td data-label="Nb factures" className="max-md:w-full">
                                {p.count}
                              </td>
                              <td data-label="Période" className="text-sm max-md:w-full">
                                {periode(p.premiereDate, p.derniereDate)}
                              </td>
                              <td></td>
                              <td className="max-md:-order-1 max-md:flex-none">
                                <GenerateFacturePartenaire
                                  partner={p}
                                  mois={mois}
                                  annee={annee}
                                  dateDebut={dateDebut}
                                  dateFin={dateFin}
                                />
                              </td>
                            </tr>
                            {expandedPartners[p.partenaireId] && (
                              <DetailEtiquettes
                                partner={p}
                                colSpan={8}
                                onUpdated={handleDateUpdated}
                              />
                            )}
                          </Fragment>
                        ))
                      : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default PartenaireFacture
