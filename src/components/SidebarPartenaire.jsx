import PropTypes from 'prop-types'
import { faHome, faCog } from '@fortawesome/free-solid-svg-icons'
import MenuLateral from './MenuLateral'

const ENTREES = [
  { id: 1, label: 'Accueil', route: '/partenaire-dash', icon: faHome },
  {
    id: 10,
    label: 'Paramètres',
    route: '/partenaire-dash/parametre',
    icon: faCog,
  },
]

function SidebarPartenaire({ ouvert, tiroirOuvert, onFermer }) {
  return (
    <MenuLateral
      items={ENTREES}
      ouvert={ouvert}
      tiroirOuvert={tiroirOuvert}
      onFermer={onFermer}
    />
  )
}

SidebarPartenaire.propTypes = {
  ouvert: PropTypes.bool,
  tiroirOuvert: PropTypes.bool,
  onFermer: PropTypes.func,
}

export default SidebarPartenaire
