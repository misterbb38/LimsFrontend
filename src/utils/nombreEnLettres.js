// Montant en toutes lettres (francais), pour la ligne "Arrêtée à la somme
// de" des factures partenaires et des demandes de paiement.

const UNITES = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
]
const DIZAINES = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante']

// `fin` : le nombre termine l'expression (accord de "cents" et "vingts").
const sousCent = (n, fin) => {
  if (n < 20) return UNITES[n]
  const d = Math.floor(n / 10)
  const u = n % 10
  if (d <= 6) {
    if (u === 0) return DIZAINES[d]
    return DIZAINES[d] + (u === 1 ? '-et-un' : '-' + UNITES[u])
  }
  if (d === 7) return 'soixante' + (u === 1 ? '-et-onze' : '-' + UNITES[10 + u])
  // 80 a 99
  if (n === 80) return fin ? 'quatre-vingts' : 'quatre-vingt'
  return 'quatre-vingt-' + UNITES[n - 80]
}

const sousMille = (n, fin) => {
  if (n < 100) return sousCent(n, fin)
  const c = Math.floor(n / 100)
  const r = n % 100
  const tete = c === 1 ? 'cent' : UNITES[c] + (r === 0 && fin ? ' cents' : ' cent')
  return r ? tete + ' ' + sousCent(r, fin) : tete
}

export const nombreEnLettres = (valeur) => {
  let n = Math.round(Number(valeur))
  if (!Number.isFinite(n)) return ''
  if (n < 0) return 'moins ' + nombreEnLettres(-n)
  if (n === 0) return UNITES[0]

  const parts = []
  const milliards = Math.floor(n / 1e9)
  n %= 1e9
  const millions = Math.floor(n / 1e6)
  n %= 1e6
  const milliers = Math.floor(n / 1000)
  const reste = n % 1000

  if (milliards)
    parts.push(
      sousMille(milliards, true) + (milliards > 1 ? ' milliards' : ' milliard')
    )
  if (millions)
    parts.push(
      sousMille(millions, true) + (millions > 1 ? ' millions' : ' million')
    )
  if (milliers)
    parts.push(milliers === 1 ? 'mille' : sousMille(milliers, false) + ' mille')
  if (reste) parts.push(sousMille(reste, true))
  return parts.join(' ')
}

// Phrase complete d'un montant : « un million de francs CFA » (et non « un
// million francs ») quand le montant est un nombre rond de millions.
export function montantEnLettres(valeur) {
  const n = Math.round(Number(valeur))
  const mots = nombreEnLettres(valeur)
  if (!mots) return ''
  const rond = Number.isFinite(n) && n !== 0 && Math.abs(n) % 1e6 === 0
  return `${mots}${rond ? ' de' : ''} francs CFA`
}

export default nombreEnLettres
