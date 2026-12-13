import { useEffect } from 'react'
import PropTypes from 'prop-types'
import { Link, useLocation } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import logo from '../images/bioramlogo.png'

/**
 * MenuLateral — menu de navigation commun aux trois espaces (personnel,
 * patient, partenaire).
 *
 * - Ordinateur (>= 1024px) : colonne fixe a gauche, repliable (`ouvert`).
 * - Telephone et tablette : tiroir qui glisse depuis la gauche, avec les
 *   libelles (`tiroirOuvert`). Il se ferme en touchant le voile, la croix,
 *   la touche Echap ou une entree du menu.
 *
 * Props :
 *  - items        : [{ id, label, route, icon }] deja filtres selon le role
 *  - ouvert       : colonne affichee sur ordinateur
 *  - tiroirOuvert : tiroir affiche sur telephone / tablette
 *  - onFermer     : ferme le tiroir
 */
function MenuLateral({ items, ouvert = true, tiroirOuvert = false, onFermer }) {
  const location = useLocation()

  // L'entree surlignee suit l'adresse de la page : elle reste juste apres
  // un rechargement, un lien direct ou la reouverture du menu.
  const chemin = location.pathname.replace(/\/+$/, '').toLowerCase()
  const actif = (
    items.find((item) => item.route.toLowerCase() === chemin) ||
    items[0] ||
    {}
  ).id

  useEffect(() => {
    if (!tiroirOuvert) return
    const surTouche = (e) => {
      if (e.key === 'Escape') onFermer?.()
    }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [tiroirOuvert, onFermer])

  return (
    <>
      {/* Voile derriere le tiroir (telephone / tablette) */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 lg:hidden ${tiroirOuvert ? '' : 'hidden'}`}
        onClick={onFermer}
        aria-hidden="true"
      />

      <aside
        aria-label="Menu principal"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-base-300 shadow-xl transition-[transform,visibility] duration-200 ${
          tiroirOuvert ? 'translate-x-0 visible' : '-translate-x-full invisible'
        } lg:visible lg:static lg:z-auto lg:w-64 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
          ouvert ? 'lg:flex' : 'lg:hidden'
        }`}
      >
        <div className="relative flex items-center justify-center p-3 lg:p-4">
          <img src={logo} alt="Bioram" className="h-14 w-14 lg:h-20 lg:w-20" />
          <button
            type="button"
            className="btn btn-ghost btn-circle absolute right-2 top-2 lg:hidden"
            onClick={onFermer}
            aria-label="Fermer le menu"
          >
            <FontAwesomeIcon icon={faXmark} className="text-xl" />
          </button>
        </div>
        <h3 className="text-center text-lg font-bold lg:mt-4">MENU</h3>
        <nav className="mt-2 flex-1 overflow-y-auto overscroll-contain pb-4 lg:mt-4">
          <ul className="w-full">
            {items.map((item) => (
              <li key={item.id} className="mt-1 lg:mt-2">
                <Link
                  to={item.route}
                  onClick={onFermer}
                  aria-current={actif === item.id ? 'page' : undefined}
                  className={`flex min-h-[2.75rem] w-full items-center px-4 py-2 text-lg font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:min-h-0 lg:px-1 lg:py-1 ${
                    actif === item.id ? 'bg-primary text-white' : ''
                  }`}
                >
                  <FontAwesomeIcon
                    icon={item.icon}
                    className="mr-3 w-5 shrink-0 lg:mr-2"
                  />
                  <span className="min-w-0 break-words">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  )
}

MenuLateral.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number.isRequired,
      label: PropTypes.string.isRequired,
      route: PropTypes.string.isRequired,
      icon: PropTypes.object.isRequired,
    })
  ).isRequired,
  ouvert: PropTypes.bool,
  tiroirOuvert: PropTypes.bool,
  onFermer: PropTypes.func,
}

export default MenuLateral
