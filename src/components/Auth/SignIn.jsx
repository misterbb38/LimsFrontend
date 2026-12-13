import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons'
import LogoText from '../../images/bioramlogo.png'
// import Logo from '../../images/logo/logo.png';

const SignIn = () => {
  const [nip, setNip] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false) // Ajout d'un état pour le chargement
  const [showPassword, setShowPassword] = useState(false)

  const navigate = useNavigate()

  const toggleShowPassword = () => {
    setShowPassword(!showPassword)
  }

  const apiUrl = import.meta.env.VITE_APP_API_BASE_URL
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true) // Début du chargement
    try {
      const response = await fetch(`${apiUrl}/api/user/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nip, password }),
      })

      if (!response.ok) {
        throw new Error(
          'Échec de la connexion. Veuillez vérifier vos identifiants.'
        )
      }

      const data = await response.json()
      setLoading(false) // Arrêt du chargement

      // Stocker les infos de l'utilisateur et le token dans localStorage
      localStorage.setItem('userInfo', JSON.stringify(data))

      if (data.userType === 'patient') {
        // Si l'abonnement expire dans 7 jours ou moins, rediriger vers /key
        navigate('/patient-dash')
      } else if (data.userType === 'partenaire') {
        navigate('/partenaire-dash')
      } else {
        // Pour les autres types d'utilisateurs, rediriger vers /KeyGen
        navigate('/dash')
      }
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false) // Fin du chargement
    }
  }

  return (
    <>
      {/* Sous 1024px : logo puis formulaire, centrés dans l'écran, sans cadre. */}
      <div className="flex min-h-screen min-h-[100dvh] flex-col justify-center bg-base-100 lg:block lg:min-h-0 lg:rounded-sm lg:border lg:border-stroke lg:bg-white lg:shadow-default dark:border-strokedark dark:bg-boxdark">
        <div className="flex flex-wrap items-center">
          <div className="w-full lg:hidden xl:block xl:w-1/2">
            <div className="px-5 pt-6 text-center xl:py-17.5 xl:px-26">
              <Link className="hidden xl:mb-5.5 xl:inline-block" to="/">
                {/* <img className="hidden dark:block" src={Logo} alt="Logo" /> */}
              </Link>
              <p className="2xl:px-20"></p>
              <img
                className="mx-auto block w-40 xl:mx-0 xl:hidden xl:w-auto xl:dark:block"
                src={LogoText}
                alt="Logo"
              />
            </div>
          </div>

          <div className="w-full border-stroke dark:border-strokedark xl:w-1/2 xl:border-l-2">
            <div className="mx-auto w-full max-w-md px-5 pb-8 pt-2 lg:mx-0 lg:max-w-none lg:p-12.5 xl:p-17.5">
              <span className="mb-1.5 block font-medium"></span>
              <h2 className="mb-6 text-center text-2xl font-bold base-content lg:mb-9 lg:text-left">
                Connectez-vous à{' '}
                <span className="text-grenn-100 font-bold">Bioram</span>
                <span className="text-orange-500 font-bold"></span>
              </h2>

              <form onSubmit={handleSubmit}>
                <div className="mb-4">
                  <label className="mb-2.5 block font-medium base-content">
                    Nip
                  </label>
                  <input
                    type="text"
                    placeholder="Entrez votre NIP"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    className="input input-bordered input-primary w-full lg:max-w-xs"
                  />
                </div>

                <div className="mb-6 relative">
                  <label className="mb-2.5 block font-medium base-content">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Entrez votre mot de passe"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input input-bordered input-primary w-full pr-12 pl-4 lg:max-w-xs lg:pr-10"
                    />
                    {/* Sous 1024px : œil calé à droite du champ, zone de 48px pour le doigt. */}
                    <span
                      onClick={toggleShowPassword}
                      className="absolute inset-y-0 right-0 w-12 justify-center pl-0 flex items-center cursor-pointer lg:left-70 lg:right-auto lg:w-auto lg:justify-start"
                    >
                      <FontAwesomeIcon
                        icon={showPassword ? faEyeSlash : faEye}
                      />
                    </span>
                  </div>
                </div>

                {error && <div className="mb-4 text-red-500">{error}</div>}

                {loading ? (
                  <div className="flex justify-center items-center">
                    <span className="loading loading-spinner text-primary"></span>
                  </div>
                ) : (
                  <input
                    type="submit"
                    value="Se connecter"
                    className="btn btn-primary w-full"
                  />
                )}
                {/*  */}
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default SignIn
