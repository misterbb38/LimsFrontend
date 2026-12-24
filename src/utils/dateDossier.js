// Date du dossier (champ « Date du dossier » des formulaires d'analyse).
//
// Un dossier porte par defaut la date du jour de sa saisie. Pour un ancien
// resultat enregistre apres coup, on met la vraie date : le compte rendu,
// les anteriorites et la facturation suivent cette date (createdAt).

const pad = (n) => String(n).padStart(2, '0')

// Date du jour au format des champs <input type="date"> (AAAA-MM-JJ).
export const aujourdhui = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Jour d'une date enregistree, au meme format. Lu en UTC, comme le serveur
// (qui ne change que le jour et garde l'heure d'origine).
export const jourDuDossier = (date) => {
  if (!date) return ''
  const d = new Date(date)
  if (isNaN(d)) return ''
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
