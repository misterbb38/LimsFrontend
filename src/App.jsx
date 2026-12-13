import { useState, useEffect } from 'react'
import { themeChange } from 'theme-change'
import PropTypes from 'prop-types'
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  Navigate,
  useLocation,
} from 'react-router-dom'

import TopBar from './components/TopBar'
import Sidebar from './components/Sidebar'
import PDFViewer from './components/PDFViewer'
import SidebarPatient from './components/SidebarPatient'
import SidebarPartenaire from './components/SidebarPartenaire'
import PartenaireCliniqueList from './pages/PartenaireCliniqueList'
import SignIn from './components/Auth/SignIn'
import HomeContent from './components/index'
import Analyse from './pages/Analyse'
import PatientHome from './pages/PatientHome'
import PartenaireClinique from './pages/partenaireCliniqueHome'
import Ettiquette from './pages/Ettiquette'
import Parametre from './pages/Parametre'
import PatientList from './pages/patientList'
import Personnel from './pages/Personnel'
import TestList from './pages/TestList'
import PartenaireList from './pages/PartenaireList'
import PartenaireFacture from './pages/PartenaireFacture'
import Compta from './pages/Compta'
import Logs from './pages/Logs'
import DemandePayement from './pages/DemandePayement'
import Prelevement from './pages/Prelevement'

import Notifications from './components/Notifications'
import { isSessionExpired, clearSession } from './utils/auth'
import { STANDARD, FINANCE, AVEC_TECHNICIEN, espaceDe } from './utils/roles'

// Garde de route : le menu masque deja les pages interdites a un role, mais
// l'adresse tapee a la main y menait quand meme.
function Role({ allow, children }) {
  const userInfo = JSON.parse(localStorage.getItem('userInfo') || 'null')
  const type = userInfo?.userType
  if (allow.includes(type)) return children
  // Le technicien n'a pas de tableau de bord : sa page d'accueil est Analyse.
  return (
    <Navigate to={type === 'technicien' ? '/dash/Analyse' : '/dash'} replace />
  )
}

// Coquille commune aux trois espaces : menu lateral + barre du haut + page.
// - Ordinateur (>= 1024px) : menu en colonne fixe, repliable par le bouton.
// - Telephone et tablette : le menu est un tiroir ouvert par le meme bouton ;
//   il se referme a chaque changement de page.
const ORDINATEUR = '(min-width: 1024px)'

function Coquille({ menu: Menu }) {
  const [menuOuvert, setMenuOuvert] = useState(true)
  const [tiroirOuvert, setTiroirOuvert] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setTiroirOuvert(false)
  }, [location.pathname])

  // Ecran agrandi au-dela du seuil pendant que le tiroir est ouvert : on le
  // referme pour ne pas le retrouver ouvert en revenant a une petite largeur.
  useEffect(() => {
    const mq = window.matchMedia(ORDINATEUR)
    const surChangement = (e) => {
      if (e.matches) setTiroirOuvert(false)
    }
    mq.addEventListener('change', surChangement)
    return () => mq.removeEventListener('change', surChangement)
  }, [])

  const basculerMenu = () => {
    if (window.matchMedia(ORDINATEUR).matches) setMenuOuvert((o) => !o)
    else setTiroirOuvert((o) => !o)
  }

  return (
    <div className="flex h-screen h-[100dvh] bg-base-200">
      <Menu
        ouvert={menuOuvert}
        tiroirOuvert={tiroirOuvert}
        onFermer={() => setTiroirOuvert(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar toggleSidebar={basculerMenu} isSidebarOpen={menuOuvert} />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

Coquille.propTypes = {
  menu: PropTypes.elementType.isRequired,
}

function AppLayout() {
  // Seuls les EMPLOYES accedent au tableau de bord /dash. Les clients
  // (patient) et les partenaires sont rediriges vers leur propre espace.
  const userInfo = JSON.parse(localStorage.getItem('userInfo') || 'null')
  // Session terminee (token expire) ou absente : on nettoie et on renvoie
  // vers la page de connexion.
  if (!userInfo || isSessionExpired()) {
    clearSession()
    return <Navigate to="/" replace />
  }
  if (userInfo.userType === 'patient')
    return <Navigate to="/patient-dash" replace />
  if (userInfo.userType === 'partenaire')
    return <Navigate to="/partenaire-dash" replace />

  return <Coquille menu={Sidebar} />
}

function PatientDashboardLayout() {
  // Session terminee ou absente : retour a la connexion.
  const userInfo = JSON.parse(localStorage.getItem('userInfo') || 'null')
  if (!userInfo || isSessionExpired()) {
    clearSession()
    return <Navigate to="/" replace />
  }
  // Cet espace est celui des patients : les autres comptes vont au leur.
  if (userInfo.userType !== 'patient')
    return <Navigate to={espaceDe(userInfo.userType)} replace />
  return <Coquille menu={SidebarPatient} />
}

function PartenaireDashboardLayout() {
  // Session terminee ou absente : retour a la connexion.
  const userInfo = JSON.parse(localStorage.getItem('userInfo') || 'null')
  if (!userInfo || isSessionExpired()) {
    clearSession()
    return <Navigate to="/" replace />
  }
  // Cet espace est celui des cliniques partenaires.
  if (userInfo.userType !== 'partenaire')
    return <Navigate to={espaceDe(userInfo.userType)} replace />
  return <Coquille menu={SidebarPartenaire} />
}

function App() {
  useEffect(() => themeChange(false), [])

  // Deconnexion automatique quand la session (token JWT) expire, meme si
  // l'utilisateur reste sur une page sans naviguer. Verifie au montage
  // puis toutes les 30 secondes.
  useEffect(() => {
    const verifierSession = () => {
      const info = JSON.parse(localStorage.getItem('userInfo') || 'null')
      if (info && isSessionExpired()) {
        clearSession()
        if (window.location.pathname !== '/') {
          window.location.href = '/'
        }
      }
    }
    verifierSession()
    const id = setInterval(verifierSession, 30000)
    return () => clearInterval(id)
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        {/* <Route path="/" element={<Home />} /> */}
        <Route path="/" element={<SignIn />} />

        {/* Pas de page d'inscription publique : les comptes sont crees par
            le personnel depuis les pages Patient et Personnel. */}

        <Route path="/dash" element={<AppLayout />}>
          <Route
            index
            element={
              <Role allow={STANDARD}>
                <HomeContent />
              </Role>
            }
          />
          <Route
            path="Analyse"
            element={
              <Role allow={AVEC_TECHNICIEN}>
                <Analyse />
              </Role>
            }
          />
          <Route
            path="patient"
            element={
              <Role allow={AVEC_TECHNICIEN}>
                <PatientList />
              </Role>
            }
          />
          <Route
            path="personnel"
            element={
              <Role allow={STANDARD}>
                <Personnel />
              </Role>
            }
          />
          <Route
            path="partenaireclinique"
            element={
              <Role allow={STANDARD}>
                <PartenaireCliniqueList />
              </Role>
            }
          />
          <Route
            path="test"
            element={
              <Role allow={STANDARD}>
                <TestList />
              </Role>
            }
          />
          <Route
            path="partenaire"
            element={
              <Role allow={STANDARD}>
                <PartenaireList />
              </Role>
            }
          />
          <Route
            path="ettiquette"
            element={
              <Role allow={STANDARD}>
                <Ettiquette />
              </Role>
            }
          />
          <Route
            path="partenairefacture"
            element={
              <Role allow={FINANCE}>
                <PartenaireFacture />
              </Role>
            }
          />
          <Route
            path="compta"
            element={
              <Role allow={FINANCE}>
                <Compta />
              </Role>
            }
          />
          <Route
            path="logs"
            element={
              <Role allow={STANDARD}>
                <Logs />
              </Role>
            }
          />
          <Route
            path="demande-payement"
            element={
              <Role allow={FINANCE}>
                <DemandePayement />
              </Role>
            }
          />
          <Route
            path="prelevement"
            element={
              <Role allow={AVEC_TECHNICIEN}>
                <Prelevement />
              </Role>
            }
          />
          <Route path="notification" element={<Notifications />} />

          <Route path="parametre" element={<Parametre />} />
          {/* Adresse inconnue sous /dash : retour a l'accueil. */}
          <Route path="*" element={<Navigate to="/dash" replace />} />
        </Route>

        <Route path="/patient-dash" element={<PatientDashboardLayout />}>
          <Route index element={<PatientHome />} />{' '}
          {/* Page d'accueil des patients */}
          {/* <Route path="profile" element={<PatientProfile />} />{' '} */}
          {/* Profil du patient */}
          <Route path="parametre" element={<Parametre />} />{' '}
          {/* Adresse inconnue dans l'espace patient : retour a son accueil
              (elle renvoyait a la page de connexion alors que la session
              etait toujours ouverte). */}
          <Route path="*" element={<Navigate to="/patient-dash" replace />} />
        </Route>

        <Route path="/partenaire-dash" element={<PartenaireDashboardLayout />}>
          <Route index element={<PartenaireClinique />} />{' '}
          {/* Page d'accueil des patients */}
          {/* <Route path="profile" element={<PatientProfile />} />{' '} */}
          {/* Profil du patient */}
          <Route path="parametre" element={<Parametre />} />{' '}
          <Route
            path="*"
            element={<Navigate to="/partenaire-dash" replace />}
          />
        </Route>
        <Route path="pdf-viewer" element={<PDFViewer />} />
        {/* Adresse inconnue : retour a la connexion (page blanche sinon). */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
