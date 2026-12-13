import PropTypes from 'prop-types'

/**
 * Pagination — numeros de page fenetres, avec precedent / suivant.
 * - Ordinateur et tablette : jusqu'a `fenetre` numeros (10 par defaut),
 *   centres autour de la page courante.
 * - Telephone : la page courante et ses deux voisines seulement, pour que
 *   la barre tienne sur la largeur de l'ecran avec des boutons de 44px.
 *
 * Usage :
 *   <Pagination page={currentPage} total={totalPageCount} onChange={paginate} />
 *
 * Props :
 *  - page     : page courante (a partir de 1)
 *  - total    : nombre de pages ; rien n'est affiche s'il n'y en a qu'une
 *  - onChange : fn(numeroDePage)
 *  - fenetre  : nombre maximal de numeros affiches sur grand ecran
 */
function Pagination({ page, total, onChange, fenetre = 10, className = '' }) {
  if (!total || total <= 1) return null

  const debut = Math.max(
    1,
    Math.min(page - Math.floor(fenetre / 2), total - fenetre + 1)
  )
  const fin = Math.min(total, debut + fenetre - 1)
  const numeros = []
  for (let p = debut; p <= fin; p++) numeros.push(p)

  // Sur telephone : la page courante et ses voisines (3 numeros au plus),
  // en gardant 3 numeros aux extremites.
  const centre = Math.min(Math.max(page, 2), Math.max(total - 1, 2))
  const procheSurTelephone = (p) => Math.abs(p - centre) <= 1

  return (
    <nav
      className={`mt-4 flex flex-wrap items-center justify-center gap-2 ${className}`}
      aria-label="Pagination"
    >
      <div className="join">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className="join-item btn btn-sm btn-ghost"
          aria-label="Page précédente"
        >
          «
        </button>
        {numeros.map((p) => (
          <button
            type="button"
            key={p}
            onClick={() => onChange(p)}
            aria-current={page === p ? 'page' : undefined}
            className={`join-item btn btn-sm ${page === p ? 'btn-primary' : 'btn-ghost'} ${
              procheSurTelephone(p) ? '' : 'hidden sm:inline-flex'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(Math.min(total, page + 1))}
          disabled={page === total}
          className="join-item btn btn-sm btn-ghost"
          aria-label="Page suivante"
        >
          »
        </button>
      </div>
      <span className="text-sm opacity-70">
        Page {page} / {total}
      </span>
    </nav>
  )
}

Pagination.propTypes = {
  page: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  fenetre: PropTypes.number,
  className: PropTypes.string,
}

export default Pagination
