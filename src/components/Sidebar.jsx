import PropTypes from 'prop-types'
import {
  faHome,
  faUsers,
  faClipboardList,
  faCog,
  faFileMedical,
  faBuilding,
  faFileInvoice,
  faFlask,
  faChartLine,
  faClipboardCheck,
  faHandHoldingDollar,
  faSyringe, // Icone pour Prelevement
} from '@fortawesome/free-solid-svg-icons'
import MenuLateral from './MenuLateral'
import { STANDARD, FINANCE, AVEC_TECHNICIEN } from '../utils/roles'

function Sidebar({ ouvert, tiroirOuvert, onFermer }) {
  const userInfo = JSON.parse(localStorage.getItem('userInfo'))
  const userType = userInfo?.userType

  // ============ ACCES PAR TYPE D'UTILISATEUR ============
  // - superadmin, medecin, docteur : TOUT (le superadmin peut en plus
  //   modifier les comptes des autres via Personnel/Patient).
  // - biologiste : tout SAUF les pages financieres (Compta,
  //   Facture(Partenaire), Demandes paiement).
  // - technicien : uniquement Analyse, Patient (contacts) et Profil.
  // - preleveur, accueil : acces complet (non restreints pour le moment).
  // Les listes de roles sont dans utils/roles.js (partagees avec App.jsx).

  const menuItems = [
    {
      id: 1,
      label: 'Accueil',
      route: '/dash',
      icon: faHome,
      allowedUserTypes: STANDARD,
    },
    {
      id: 2,
      label: 'Analyse',
      route: '/dash/Analyse',
      icon: faFileMedical,
      allowedUserTypes: AVEC_TECHNICIEN,
    },
    {
      id: 14,
      label: 'Prélèvement',
      route: '/dash/prelevement',
      icon: faSyringe,
      allowedUserTypes: AVEC_TECHNICIEN,
    },
    {
      id: 3,
      label: 'Parametre',
      route: '/dash/test',
      icon: faFlask,
      allowedUserTypes: STANDARD,
    },
    {
      id: 4,
      label: 'Patient',
      route: '/dash/patient',
      icon: faUsers,
      allowedUserTypes: AVEC_TECHNICIEN,
    },
    {
      id: 5,
      label: 'Personnel',
      route: '/dash/personnel',
      icon: faUsers,
      allowedUserTypes: STANDARD,
    },
    {
      id: 6,
      label: 'Clinique',
      route: '/dash/partenaireclinique',
      icon: faBuilding,
      allowedUserTypes: STANDARD,
    },
    {
      id: 7,
      label: 'Assurance/IPM',
      route: '/dash/partenaire',
      icon: faFileMedical,
      allowedUserTypes: STANDARD,
    },
    {
      id: 8,
      label: 'Ettiquette',
      route: '/dash/ettiquette',
      icon: faClipboardList,
      allowedUserTypes: STANDARD,
    },
    {
      id: 9,
      label: 'Facture(Partenaire)',
      route: '/dash/partenairefacture',
      icon: faFileInvoice,
      allowedUserTypes: FINANCE,
    },
    {
      id: 11,
      label: 'Compta',
      route: '/dash/compta',
      icon: faChartLine,
      allowedUserTypes: FINANCE,
    },
    {
      id: 13,
      label: 'Demandes paiement',
      route: '/dash/demande-payement',
      icon: faHandHoldingDollar,
      allowedUserTypes: FINANCE,
    },
    {
      id: 12,
      label: 'Logs',
      route: '/dash/logs',
      icon: faClipboardCheck,
      allowedUserTypes: STANDARD,
    },
    {
      id: 10,
      label: 'Profil',
      route: '/dash/parametre',
      icon: faCog,
      allowedUserTypes: AVEC_TECHNICIEN,
    },
  ]

  // Filtrage par role : chaque item liste explicitement les types
  // autorises. Les clients (patient) et partenaires n'ont pas acces a ce
  // menu (ils ont leur propre tableau de bord).
  const filteredMenuItems = menuItems.filter((item) =>
    item.allowedUserTypes.includes(userType)
  )

  return (
    <MenuLateral
      items={filteredMenuItems}
      ouvert={ouvert}
      tiroirOuvert={tiroirOuvert}
      onFermer={onFermer}
    />
  )
}

Sidebar.propTypes = {
  ouvert: PropTypes.bool,
  tiroirOuvert: PropTypes.bool,
  onFermer: PropTypes.func,
}

export default Sidebar
