// Essai "dans l'application" (serveur LOCAL uniquement) des retours du docteur
// sur l'auto-immunite et la biochimie : les resultats sont enregistres avec les
// memes requetes que les formulaires (ECT a 7 anticorps, HOMA IR calcule,
// electrophorese des proteines, "Résultat contrôlé"), modifies, relus, puis
// rendus en PDF.
//
// Usage : ESSAI_MDP=... node scripts/essai-retours-docteur.mjs [sortie]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'
import {
  commentaireEct,
  ectAnticorps,
  categorieSpeciale,
  homaIr,
} from '../src/utils/parametresSpeciaux.js'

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
    'Retours auto-immunité et biochimie'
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
const du = (re) => {
  const t = catalogue.find((c) => re.test(c.nom))
  if (!t) throw new Error('test absent du catalogue : ' + re)
  return t
}
const T = {
  ect: du(/ANTINUCLEAIRES SOLUBLES/i),
  dna: du(/ANTI DNA NATIF/i),
  homa: du(/^HOMA/i),
  clairance: du(/^CLAIRANCE CREATININE/i),
  creatinine: du(/^CREATININE$/i),
  calcium: du(/^CALCIUM CORRIGE/i),
  electro: du(/^ELECTROPHORESE PROTEINES/i),
}
verifier(categorieSpeciale(T.ect.nom) === 'ect', 'ECT non reconnu par son nom')
verifier(categorieSpeciale(T.homa.nom) === 'homa', 'HOMA non reconnu')
verifier(
  categorieSpeciale(T.electro.nom) === 'electrophoreseProteines',
  'electrophorese non reconnue'
)

const patient = await api(accueil, 'POST', '/api/user/signup', {
  prenom: 'Ousmane',
  nom: 'Diallo',
  age: 58,
  sexe: 'homme',
  telephone: '+22170' + String(Date.now()).slice(-7),
  password: 'essai-' + Date.now(),
  userType: 'patient',
  forcePhone: true,
})
const fd = new FormData()
fd.append('userId', patient._id)
Object.values(T).forEach((t) => fd.append('tests', t._id))
fd.append('userOwn', accueil.id)
fd.append('statusPayement', 'Impayée')
fd.append('typeAnalyse', 'Interne')
fd.append('prescripteur', 'Dr Rokhaya Dieng')
const analyse = (await api(accueil, 'POST', '/api/analyse/', null, fd)).data

const commun = {
  statutMachine: true,
  typePrelevement: 'Sérum',
  lieuPrelevement: 'Prélevé(es) au laboratoire',
  datePrelevement: '2026-12-05T08:30',
  updatedBy: accueil.id,
  analyseId: analyse._id,
  patientId: patient._id,
  remarque: '',
}
const creer = async (t, corps) =>
  (
    await api(accueil, 'POST', '/api/resultats/', {
      ...commun,
      testId: t._id,
      statutInterpretation: ['mixed', 'table'].includes(
        t.interpretationA?.type
      ),
      ...corps,
    })
  ).data
const commentaire = (cle) => commentaireEct(cle, 'Positif')

// --- ECT : deux positifs, puis un troisieme ajoute a la modification -------
const ect = Object.fromEntries(
  ectAnticorps().map(([k]) => [k, { statut: 'Négatif', commentaire: '' }])
)
ect.ssa = { statut: 'Positif', commentaire: commentaire('ssa') }
ect.ro52 = { statut: 'Positif', commentaire: '' }
const rEct = await creer(T.ect, {
  qualitatif: 'Positif',
  statutInterpretation: false,
  exceptions: { ect },
})
verifier(
  rEct.exceptions?.ect?.ssa?.statut === 'Positif' &&
    rEct.exceptions.ect.ssa.commentaire === commentaire('ssa') &&
    rEct.exceptions.ect.jo1.statut === 'Négatif',
  'ECT : anticorps mal enregistres'
)
const ect2 = {
  ...ect,
  ssb: { statut: 'Positif', commentaire: commentaire('ssb') },
}
const rEct2 = (
  await api(accueil, 'PUT', `/api/resultats/${rEct._id}`, {
    exceptions: { ect: ect2 },
    controle: true,
  })
).data
verifier(
  rEct2.exceptions?.ect?.ssb?.statut === 'Positif' &&
    rEct2.exceptions.ect.ssa.statut === 'Positif' &&
    rEct2.controle === true,
  'ECT : modification (3e positif, resultat controle) non enregistree'
)

// --- DNA natif : commentaire du catalogue -----------------------------------
const rDna = await creer(T.dna, {
  valeur: '22',
  qualitatif: 'Positif',
  conclusion: (T.dna.conclusions || [])[0] || undefined,
})
verifier(
  !(T.dna.conclusions || []).length || rDna.conclusion === T.dna.conclusions[0],
  'DNA natif : commentaire non enregistre'
)

// --- HOMA IR : calcule par le serveur, recalcule a la modification ----------
const rHoma = await creer(T.homa, {
  exceptions: {
    homa: {
      insuline: { valeur: '14.2', unite: 'µUI/mL' },
      glycemie: { valeur: '1.04', unite: 'g/L' },
    },
  },
})
verifier(
  String(rHoma.exceptions?.homa?.indice?.valeur) ===
    String(parseFloat(homaIr('14.2', '1.04'))),
  `HOMA IR : ${rHoma.exceptions?.homa?.indice?.valeur} au lieu de ${homaIr('14.2', '1.04')}`
)
const rHoma2 = (
  await api(accueil, 'PUT', `/api/resultats/${rHoma._id}`, {
    exceptions: {
      homa: {
        insuline: { valeur: '8', unite: 'µUI/mL' },
        glycemie: { valeur: '0.9', unite: 'g/L' },
      },
    },
  })
).data
verifier(
  String(rHoma2.exceptions?.homa?.indice?.valeur) ===
    String(parseFloat(homaIr('8', '0.9'))),
  `HOMA IR modifie : ${rHoma2.exceptions?.homa?.indice?.valeur} au lieu de ${homaIr('8', '0.9')}`
)

// --- Clairance, creatinine (resultat controle), calcium corrige -------------
const rClair = await creer(T.clairance, {
  exceptions: {
    clairanceCreatinine: {
      age: { valeur: '58', unite: 'ans' },
      poids: { valeur: '78', unite: 'kg' },
      sexe: 'M',
      creatinineMgL: { valeur: '11', unite: 'mg/L' },
    },
  },
})
verifier(
  rClair.exceptions?.clairanceCreatinine?.clairance?.valeur > 0,
  'Clairance non calculee'
)
const rCreat = await creer(T.creatinine, { valeur: '11', controle: true })
verifier(rCreat.controle === true, 'Créatinine : "résultat contrôlé" perdu')
const rCa = await creer(T.calcium, {
  statutInterpretation: false,
  exceptions: {
    calciumCorrige: {
      calciumMesure: { valeur: '92', unite: 'mg/L' },
      albumine: { valeur: '34', unite: 'g/L' },
    },
  },
})
verifier(
  rCa.exceptions?.calciumCorrige?.calciumCorrige?.valeur === 2.45,
  `Calcium corrige : ${rCa.exceptions?.calciumCorrige?.calciumCorrige?.valeur} au lieu de 2,45`
)

// --- Electrophorese des proteines -------------------------------------------
const rEl = await creer(T.electro, {
  remarque: 'Profil électrophorétique sans anomalie décelable.',
  exceptions: {
    electrophoreseProteines: {
      proteinesTotales: { valeur: '72', unite: 'g/L' },
      albumine: { valeur: '43.1', pourcentage: '59.9' },
      alpha1: { valeur: '2.6', pourcentage: '3.6' },
      alpha2: { valeur: '7.3', pourcentage: '10.1' },
      beta: { valeur: '8.4', pourcentage: '11.7' },
      gamma: { valeur: '10.6', pourcentage: '14.7' },
      courbe: '',
    },
  },
})
verifier(
  rEl.exceptions?.electrophoreseProteines?.gamma?.valeur === 10.6 &&
    rEl.exceptions.electrophoreseProteines.albumine.pourcentage === 59.9,
  'Electrophorese : fractions mal enregistrees'
)

await api(biologiste, 'POST', '/api/hist/', {
  analyseId: analyse._id,
  status: 'Validé',
  description: 'Validation biologique',
})

// --- Dossier tel que l'application le charge, puis PDF ----------------------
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
const attendu = (t, quoi) =>
  verifier(texte.includes(plat(t)), `PDF : ${quoi} absent ("${t}")`)
attendu('SS-A native (SSA)', 'anticorps ECT')
attendu("Présence d'anticorps anti-SS-B", 'commentaire du 3e positif')
attendu('COMMENTAIRES', 'rubrique Commentaires (auto-immunite)')
attendu('HOMA IR', 'titre HOMA IR')
attendu('Insuline', 'insuline du HOMA')
attendu('Glycemie', 'glycemie du HOMA')
attendu(homaIr('8', '0.9').replace('.', ','), 'indice HOMA recalcule')
attendu('Gamma', 'fraction gamma')
attendu('Normes %', 'normes en pourcentage')
attendu('Resultat controle', 'mention resultat controle')
// Les en-tetes "Normes %" et "Normes conc." de l'electrophorese sont voulus.
verifier(
  !texte.replace(/NORMES (%|CONC)/g, '').includes('NORME'),
  'PDF : le mot "Norme" est encore imprime'
)
verifier(
  texte.split('RESULTAT CONTROLE').length - 1 === 2,
  `PDF : ${texte.split('RESULTAT CONTROLE').length - 1} mentions "resultat controle" pour 2 attendues`
)

fs.mkdirSync(sortie, { recursive: true })
fs.writeFileSync(
  path.join(sortie, 'Essai application - dossier complet.pdf'),
  Buffer.from(r.doc.output('arraybuffer'))
)
console.log(
  `Dossier ${analyse.identifiant} : ${dossier.resultat.length} resultats, ${r.pages} page(s)`
)
console.log(`PDF ecrit dans ${sortie}`)
console.log(
  constats.length
    ? `CONSTATS (${constats.length}) :\n - ` + constats.join('\n - ')
    : 'Aucun ecart constate.'
)
