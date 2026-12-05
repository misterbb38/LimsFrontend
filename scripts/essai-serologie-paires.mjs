// Essai "dans l'application" (serveur LOCAL uniquement) des serologies a deux
// parametres IgG + IgM : un dossier avec toutes les paires du catalogue, les
// resultats saisis avec les memes requetes que la saisie groupee, puis le PDF
// avec le statut serologique deduit des deux resultats.
//
// Usage : ESSAI_MDP=... node scripts/essai-serologie-paires.mjs [sortie]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'
import {
  trouverPaires,
  statutSerologique,
} from '../src/utils/serologiePaires.js'

const API = process.env.API_ESSAI || 'http://localhost:5000'
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(API))
  throw new Error('Essai reserve a un serveur local : ' + API)
const MDP = process.env.ESSAI_MDP
if (!MDP) throw new Error('ESSAI_MDP manquant (compte de la base d essai)')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sortie =
  process.argv[2] ||
  path.join(
    __dirname,
    '..',
    '..',
    'exemples-docteur',
    'Matières',
    'Sérologies IgG + IgM'
  )
const logo = {
  data:
    'data:image/jpeg;base64,' +
    fs.readFileSync(path.join(__dirname, 'logo-blanc.jpg')).toString('base64'),
  format: 'JPEG',
  width: 500,
  height: 500,
}

const session = async (nip) => {
  const j = await (
    await fetch(API + '/api/user/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nip, password: MDP }),
    })
  ).json()
  if (!j.token) throw new Error('connexion refusee pour ' + nip)
  return { token: j.token, id: j._id }
}
const api = async (qui, method, url, body, form) => {
  const r = await fetch(API + url, {
    method,
    headers: {
      Authorization: `Bearer ${qui.token}`,
      ...(form ? {} : { 'Content-Type': 'application/json' }),
    },
    body: form || (body ? JSON.stringify(body) : undefined),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok)
    throw new Error(
      `${method} ${url} -> ${r.status} ${JSON.stringify(j).slice(0, 300)}`
    )
  return j
}
const constats = []
const verifier = (ok, texte) => {
  if (!ok) constats.push(texte)
}
const plat = (t) =>
  String(t)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase()

const accueil = await session(process.env.ESSAI_NIP || 'L0001')
const biologiste = await session(process.env.ESSAI_NIP_BIO || 'L0003')
const catalogue = (await api(accueil, 'GET', '/api/test/analyse')).data
const paires = trouverPaires(catalogue)
console.log('Paires IgG/IgM du catalogue :', paires.length)

// Un cas par paire, a tour de role ; la derniere paire reste incomplete (IgG
// seul) et une paire recoit une conclusion choisie a la main.
const CAS = [
  ['Négatif', 'Négatif'],
  ['Positif', 'Négatif'],
  ['Négatif', 'Positif'],
  ['Positif', 'Positif'],
  ['Douteux', 'Négatif'],
]
const VALEURS = { Négatif: '0,2', Positif: '48', Douteux: '1,1' }

const patient = await api(accueil, 'POST', '/api/user/signup', {
  prenom: 'Mariama',
  nom: 'Seck',
  age: 29,
  sexe: 'femme',
  telephone: '+22170' + String(Date.now()).slice(-7),
  password: 'essai-' + Date.now(),
  userType: 'patient',
  forcePhone: true,
})
const fd = new FormData()
fd.append('userId', patient._id)
paires.forEach((p) => {
  fd.append('tests', p.G._id)
  fd.append('tests', p.M._id)
})
fd.append('userOwn', accueil.id)
fd.append('statusPayement', 'Impayée')
fd.append('typeAnalyse', 'Interne')
fd.append('prescripteur', 'Dr Rokhaya Dieng')
const analyse = (await api(accueil, 'POST', '/api/analyse/', null, fd)).data

const tests = (await api(accueil, 'GET', `/api/analyse/${analyse._id}/tests`))
  .data
const pairesDossier = trouverPaires(tests)
verifier(
  pairesDossier.length === paires.length,
  `saisie groupee : ${pairesDossier.length} paires proposees au lieu de ${paires.length}`
)

// Requetes de la saisie groupee (SaisieSerologieForm) ; l'IgM est saisi avant
// l'IgG une fois sur deux, pour verifier que le compte rendu les remet dans
// l'ordre.
const decimal = (v) => (/^-?\d+,\d+$/.test(v) ? v.replace(',', '.') : v)
const attendus = []
for (const [i, p] of pairesDossier.entries()) {
  const incomplet = i === pairesDossier.length - 1
  const [qG, qM] = CAS[i % CAS.length]
  const statutMachine = i % 2 === 0
  const ordre = i % 2 ? ['M', 'G'] : ['G', 'M']
  for (const ig of ordre) {
    if (incomplet && ig === 'M') continue
    const t = p[ig]
    const q = ig === 'G' ? qG : qM
    const interp = statutMachine ? t.interpretationA : t.interpretationB
    const r = (
      await api(accueil, 'POST', '/api/resultats/', {
        valeur: decimal(VALEURS[q]),
        qualitatif: q,
        statutMachine,
        methode: statutMachine ? 'ELFA' : 'CLIA',
        typePrelevement: 'Sérum',
        lieuPrelevement: 'Prélevé(es) au laboratoire',
        datePrelevement: '2026-12-04T08:30',
        updatedBy: accueil.id,
        analyseId: analyse._id,
        testId: t._id,
        patientId: patient._id,
        statutInterpretation: ['mixed', 'table'].includes(interp?.type),
        remarque: '',
      })
    ).data
    verifier(
      r.qualitatif === q &&
        r.valeur === decimal(VALEURS[q]) &&
        r.statutMachine === statutMachine,
      `${t.nom} : resultat mal enregistre`
    )
    p['r' + ig] = r
  }
  const conclusions = [...(p.G.conclusions || []), ...(p.M.conclusions || [])]
  attendus.push({
    p,
    statut: incomplet ? '' : statutSerologique(qG, qM, conclusions),
    incomplet,
  })
}

// Correction par la saisie groupee : un resultat deja saisi est modifie (PUT)
// et le statut suit.
const corrige = attendus[1]
await api(accueil, 'PUT', `/api/resultats/${corrige.p.rM._id}`, {
  valeur: '3.6',
  qualitatif: 'Positif',
  statutMachine: corrige.p.rM.statutMachine,
  methode: corrige.p.rM.methode,
  typePrelevement: 'Sérum',
  lieuPrelevement: 'Prélevé(es) au laboratoire',
  datePrelevement: '2026-12-04T08:30',
  updatedBy: accueil.id,
})
corrige.statut = statutSerologique('Positif', 'Positif', [
  ...(corrige.p.G.conclusions || []),
  ...(corrige.p.M.conclusions || []),
])

await api(biologiste, 'POST', '/api/hist/', {
  analyseId: analyse._id,
  status: 'Validé',
  description: 'Validation biologique',
})

const dossier = (await api(accueil, 'GET', '/api/analyse')).data.find(
  (x) => x._id === analyse._id
)
const r = rendre(dossier, { logo, signature: null })
;[
  ...new Set(
    controler(r, { sautVoulu: true }).filter((e) =>
      /chevauchement|hors marges|pied de page/.test(e)
    )
  ),
].forEach((e) => constats.push('PDF : ' + e))
const texte = plat(r.boxes.map((x) => x.s).join(' '))
for (const { p, statut, incomplet } of attendus) {
  const iG = texte.indexOf(plat(p.G.nom))
  const iM = texte.indexOf(plat(p.M.nom))
  verifier(iG >= 0, `PDF : ${p.G.nom} absent`)
  if (incomplet) {
    verifier(iM < 0, `PDF : ${p.M.nom} present alors qu'il n'a pas de resultat`)
    continue
  }
  verifier(iM > iG, `PDF : ${p.M.nom} n'est pas place apres ${p.G.nom}`)
  const iS = texte.indexOf(plat(statut).slice(0, 45), iM)
  verifier(
    iS > iM,
    `PDF : statut absent apres ${p.M.nom} ("${statut.slice(0, 50)}...")`
  )
  // Aucun autre parametre entre l'IgG et l'IgM.
  const entre = texte.slice(iG, iM)
  verifier(
    !attendus.some((a) => a.p !== p && entre.includes(plat(a.p.G.nom))),
    `PDF : un autre parametre s'intercale entre ${p.G.nom} et ${p.M.nom}`
  )
}
const nbStatuts = texte.split('STATUT SEROLOGIQUE').length - 1
verifier(
  nbStatuts === attendus.filter((a) => a.statut).length,
  `PDF : ${nbStatuts} statuts affiches pour ${attendus.filter((a) => a.statut).length} paires completes`
)

fs.mkdirSync(sortie, { recursive: true })
fs.writeFileSync(
  path.join(sortie, 'Exemple - statut sérologique IgG + IgM.pdf'),
  Buffer.from(r.doc.output('arraybuffer'))
)
console.log(
  `Dossier ${analyse.identifiant} : ${dossier.resultat.length} resultats, ${r.pages} page(s), ${nbStatuts} statuts`
)
console.log(`PDF ecrit dans ${sortie}`)
console.log(
  constats.length
    ? `CONSTATS (${constats.length}) :\n - ` + constats.join('\n - ')
    : 'Aucun ecart constate.'
)
