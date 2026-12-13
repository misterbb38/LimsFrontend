import { Link } from 'react-router-dom'
import PropTypes from 'prop-types' // Importez PropTypes
const NavigationBreadcrumb = ({ pageName }) => {
  return (
    <div className="mb-3 bg-base-100 flex flex-col gap-1 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <h2 className="text-title-sm font-semibold base-content sm:text-title-md2">
        {pageName}
      </h2>

      {/* Fil d'Ariane masque sur telephone : le menu y mene deja. */}
      <nav className="hidden sm:block">
        <ol className="flex items-center gap-2">
          <li>
            <Link to="/dash">Dashboard /</Link>
          </li>
          <li className="base-content">{pageName}</li>
        </ol>
      </nav>
    </div>
  )
}
// Ajoutez la validation des PropTypes
NavigationBreadcrumb.propTypes = {
  pageName: PropTypes.string.isRequired, // pageName doit être une chaîne de caractères et est obligatoire
}

export default NavigationBreadcrumb
