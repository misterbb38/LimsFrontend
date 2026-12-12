// Acces par type d'utilisateur, partage par le menu (Sidebar) et par les
// gardes de routes (App.jsx). Le serveur applique les memes regles.
//
// - superadmin, medecin, docteur : tout.
// - preleveur, accueil : acces complet (non restreints pour le moment).
// - biologiste : tout SAUF les pages financieres.
// - technicien : uniquement Analyse, Prelevement, Patient et Profil.
export const FULL_ACCESS = [
  'superadmin',
  'medecin',
  'docteur',
  'preleveur',
  'accueil',
  'acceuil',
]
// Pages generales (non financieres) : + biologiste
export const STANDARD = [...FULL_ACCESS, 'biologiste']
// Pages financieres : PAS de biologiste ni technicien
export const FINANCE = FULL_ACCESS
// Pages du technicien : Analyse, Prelevement, Patient, Profil
export const AVEC_TECHNICIEN = [...STANDARD, 'technicien']

// Espace (layout) de chaque type de compte.
export const espaceDe = (userType) =>
  userType === 'patient'
    ? '/patient-dash'
    : userType === 'partenaire'
      ? '/partenaire-dash'
      : '/dash'
