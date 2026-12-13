import PropTypes from 'prop-types'
import { faHome, faCog } from '@fortawesome/free-solid-svg-icons'
import MenuLateral from './MenuLateral'

const ENTREES = [
  { id: 1, label: 'Accueil', route: '/patient-dash', icon: faHome },
  {
    id: 10,
    label: 'Paramètres',
    route: '/patient-dash/parametre',
    icon: faCog,
  },
]

function SidebarPatient({ ouvert, tiroirOuvert, onFermer }) {
  return (
    <MenuLateral
      items={ENTREES}
      ouvert={ouvert}
      tiroirOuvert={tiroirOuvert}
      onFermer={onFermer}
    />
  )
}

SidebarPatient.propTypes = {
  ouvert: PropTypes.bool,
  tiroirOuvert: PropTypes.bool,
  onFermer: PropTypes.func,
}

export default SidebarPatient
