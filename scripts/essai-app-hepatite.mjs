// Essai "dans l'application" de la matiere Serologie hepatite, sur un serveur
// LOCAL uniquement (base d'essai) : cree une analyse avec les 15 parametres,
// saisit chaque resultat avec le meme corps de requete que le formulaire
// d'ajout, les relit, les modifie comme le formulaire de modification, puis
// genere le PDF a partir de la reponse de l'API (ce que recoit le bouton PDF).
//
// Usage : node scripts/essai-app-hepatite.mjs [sortie]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'

const API = process.env.API_ESSAI || 'http://localhost:5000'
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(API))
  throw new Error('Essai reserve a un serveur local : ' + API)

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sortie =
  process.argv[2] ||
  path.join(
    __dirname,
    '..',
    '..',
    'exemples-docteur',
    'Matières',
    '01 - Sérologie hépatite'
  )

// --- Morceaux repris du formulaire d'ajout (memes valeurs de depart, meme
// normalisation des virgules) -------------------------------------------------
const src = fs
  .readFileSync(
    path.join(__dirname, '..', 'src', 'components', 'AddResultatForm.jsx'),
    'utf8'
  )
  .split(/\r?\n/)
const a = src.findIndex((l) =>
  l.includes('const [excepValues, setExcepValues] = useState({')
)
let b = a
while (!/^ {2}\}\)\s*$/.test(src[b])) b++
const EXCEP_INITIAL = (0, eval)('({' + src.slice(a + 1, b).join('\n') + '})')
const normalizeDecimals = (input) => {
  if (input == null) return input
  if (typeof input === 'string')
    return /^-?\d+,\d+$/.test(input.trim())
      ? input.trim().replace(',', '.')
      : input
  if (Array.isArray(input)) return input.map(normalizeDecimals)
  if (typeof input === 'object') {
    const out = {}
    for (const k in input) out[k] = normalizeDecimals(input[k])
    return out
  }
  return input
}

let token = ''
const api = async (method, url, body, form) => {
  const r = await fetch(API + url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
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

const ORDRE = [
  [/HAV IgM/i, 'havM'],
  [/HAV\s+IgG/i, 'havG'],
  [/HAV TOTAUX/i, 'havT'],
  [/ANTIGENE HBS/i, 'agHbs'],
  [/ANTI HBS/i, 'acHbs'],
  [/HBC IgM/i, 'hbcM'],
  [/HBC IgG/i, 'hbcG'],
  [/HBC TOTAUX/i, 'hbcT'],
  [/ANTIGENE HBE/i, 'agHbe'],
  [/ANTI HBE/i, 'acHbe'],
  [/ANTI HCV/i, 'hcv'],
  [/VHD/i, 'vhd'],
  [/ANTI HEPATITE E/i, 'vhe'],
  [/VHE IGG/i, 'vheG'],
  [/VHE IGM/i, 'vheM'],
]
// Saisie : [valeur tapee, qualitatif]. Les virgules sont tapees comme au labo.
const SAISIE = {
  havM: ['0,3', 'Négatif'],
  havG: ['', 'Positif'],
  havT: ['86', 'Positif'],
  agHbs: ['250', 'Positif'],
  acHbs: ['2,1', 'Négatif'],
  hbcM: ['0,4', 'Négatif'],
  hbcG: ['', 'Positif'],
  hbcT: ['8,6', 'Positif'],
  agHbe: ['0,8', 'Négatif'],
  acHbe: ['20,3', 'Positif'],
  hcv: ['', 'Négatif'],
  vhd: ['', 'Négatif'],
  vhe: ['', 'Négatif'],
  vheG: ['', 'Négatif'],
  vheM: ['', 'Négatif'],
}
// Modification (formulaire "Modifier") : nouvelle valeur, autre machine...
const MODIF = {
  agHbs: { valeur: '310,5', remarque: 'Résultat contrôlé.' },
  acHbs: {
    valeur: '12,4',
    qualitatif: 'Positif',
    statutMachine: true,
    methode: 'ELFA',
  },
  hcv: {
    qualitatif: 'Douteux',
    remarque: 'À contrôler sur un nouveau prélèvement.',
  },
}

const constats = []
const verifier = (ok, texte) => {
  if (!ok) constats.push(texte)
  return ok
}

const login = await api('POST', '/api/user/login', {
  nip: process.env.ESSAI_NIP || 'L0001',
  password: process.env.ESSAI_MDP, // compte de la base d'essai (voir le lanceur local)
})
token = login.token
const admin = login._id

const lu = await api('GET', '/api/user/simpleusers')
const patients = lu.data || lu.users || lu
const patient = patients.find((u) => u.nip === 'L0002')
const catalogue = (await api('GET', '/api/test/analyse')).data
const tests = ORDRE.map(([re, cle]) => {
  const t = catalogue.find(
    (c) => c.categories === 'IMMUNOLOGIE-SEROLOGIE VIRALE' && re.test(c.nom)
  )
  if (!t) throw new Error('parametre absent : ' + re)
  return { cle, t }
})

// 1. Creation de l'analyse (formulaire "Nouvelle analyse", multipart).
const fd = new FormData()
fd.append('userId', patient._id)
tests.forEach(({ t }) => fd.append('tests', t._id))
fd.append('userOwn', admin)
fd.append('statusPayement', 'Impayée')
fd.append('typeAnalyse', 'Interne')
fd.append('prescripteur', 'Dr Aminata Ndiaye')
const analyse = (await api('POST', '/api/analyse/', null, fd)).data
console.log(
  'Analyse creee :',
  analyse.identifiant,
  '|',
  tests.length,
  'parametres'
)

// Les parametres proposes par le formulaire d'ajout pour cette analyse.
const proposes = (await api('GET', `/api/analyse/${analyse._id}/tests`)).data
verifier(
  proposes.length === tests.length,
  `formulaire d'ajout : ${proposes.length} parametres proposes au lieu de ${tests.length}`
)

// 2. Saisie de chaque resultat (corps identique a AddResultatForm, vue simple).
const datePrelevement = '2026-12-03T08:20'
const crees = {}
for (const { cle, t } of tests) {
  const [valeur, qualitatif] = SAISIE[cle]
  const statutMachine = false // machine B (Maglumi)
  // Comme le formulaire : "Interpretation = Oui" d'office si elle est de type
  // tableau + texte ; l'utilisateur la met sur Oui pour les autres.
  const interp = statutMachine ? t.interpretationA : t.interpretationB
  const statutInterpretation = interp?.type === 'mixed' || true
  const corps = normalizeDecimals({
    analyseId: analyse._id,
    testId: t._id,
    patientId: patient._id,
    valeur,
    methode: 'CLIA',
    machineA: t.machineA || 'pas de machine A',
    machineB: t.machineB || 'Pas de machine B',
    statutMachine,
    statutInterpretation,
    typePrelevement: 'Sérum',
    qualitatif,
    lieuPrelevement: 'Prélevé(es) au laboratoire',
    datePrelevement,
    remarque: '',
    updatedBy: admin,
    observations: {},
    culture: undefined,
    gram: undefined,
    conclusion: undefined,
    exceptions: EXCEP_INITIAL,
  })
  const r = (await api('POST', '/api/resultats/', corps)).data
  crees[cle] = r._id
  const attendu = normalizeDecimals(valeur)
  verifier(
    (r.valeur || '') === attendu,
    `${t.nom} : valeur enregistree "${r.valeur}" au lieu de "${attendu}"`
  )
  verifier(
    r.qualitatif === qualitatif,
    `${t.nom} : qualitatif enregistre "${r.qualitatif}"`
  )
  verifier(
    r.statutMachine === false && r.methode === 'CLIA',
    `${t.nom} : machine/methode non enregistrees`
  )
  verifier(
    r.typePrelevement === 'Sérum' && !!r.datePrelevement,
    `${t.nom} : prelevement non enregistre`
  )
}
console.log('Resultats saisis :', Object.keys(crees).length)

const lireDossier = async () => {
  const liste = (await api('GET', '/api/analyse')).data
  const d = liste.find((x) => x._id === analyse._id)
  if (!d) throw new Error('analyse absente de la liste')
  return d
}
const pdf = (invoice, nom) => {
  const r = rendre(invoice, { signature: null })
  const errs = [
    ...new Set(
      controler(r, { sautVoulu: true }).filter((e) =>
        /chevauchement|hors marges|pied de page/.test(e)
      )
    ),
  ]
  errs.forEach((e) => constats.push(`PDF ${nom} : ${e}`))
  fs.mkdirSync(sortie, { recursive: true })
  fs.writeFileSync(
    path.join(sortie, nom + '.pdf'),
    Buffer.from(r.doc.output('arraybuffer'))
  )
  return r.boxes.map((x) => x.s).join('\n')
}
const fr = (v) =>
  /^-?[\d.,]+$/.test(String(v)) ? String(v).replace('.', ',') : String(v)
const plat = (t) =>
  String(t)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/s+/g, ' ')
    .toUpperCase()
const contient = (texte, t) => plat(texte).includes(plat(t))

// 3. PDF apres saisie : chaque valeur et chaque mention saisie y figure.
let dossier = await lireDossier()
verifier(
  dossier.resultat.length === tests.length,
  `dossier : ${dossier.resultat.length} resultats au lieu de ${tests.length}`
)
let texte = pdf(dossier, 'App - 1 après saisie')
for (const { cle, t } of tests) {
  const [valeur, qualitatif] = SAISIE[cle]
  verifier(contient(texte, t.nom), `PDF : titre absent pour ${t.nom}`)
  if (valeur)
    verifier(
      texte.includes(fr(valeur)),
      `PDF : valeur ${valeur} absente (${t.nom})`
    )
  verifier(
    texte.includes(qualitatif),
    `PDF : "${qualitatif}" absent (${t.nom})`
  )
}

// 4. Modification : on relit le resultat comme le formulaire "Modifier", on
// change quelques champs et on renvoie tout le formulaire.
for (const [cle, chg] of Object.entries(MODIF)) {
  const d = (await api('GET', `/api/resultats/${crees[cle]}`)).data
  const formData = {
    testId: d.testId._id || '',
    valeur: d.valeur || '',
    statutInterpretation: d.statutInterpretation,
    typePrelevement: d.typePrelevement,
    qualitatif: d.qualitatif,
    lieuPrelevement: d.lieuPrelevement,
    datePrelevement: d.datePrelevement
      ? new Date(d.datePrelevement).toISOString().slice(0, 16)
      : '',
    remarque: d.remarque,
    methode: d.methode,
    statutMachine: d.statutMachine,
    observations: d.observations || {},
    culture: {
      description: d.culture?.description || '',
      culture: d.culture?.culture || '',
      germeIdentifie: [],
    },
    gram: d.gram || '',
    conclusion: d.conclusion || '',
    exceptions: d.exceptions || {},
    ...chg,
  }
  const r = (
    await api(
      'PUT',
      `/api/resultats/${crees[cle]}`,
      normalizeDecimals(formData)
    )
  ).data
  for (const [k, v] of Object.entries(chg))
    verifier(
      String(r[k]) === String(normalizeDecimals(v)),
      `modification ${cle}.${k} : "${r[k]}" au lieu de "${normalizeDecimals(v)}"`
    )
  const avant = new Date(d.datePrelevement).getTime()
  const apres = new Date(r.datePrelevement).getTime()
  verifier(
    avant === apres,
    `modification ${cle} : la date de prelevement a bouge de ${(apres - avant) / 60000} min`
  )
}
dossier = await lireDossier()
texte = pdf(dossier, 'App - 2 après modification')
for (const [cle, chg] of Object.entries(MODIF))
  for (const v of Object.values(chg))
    if (typeof v === 'string')
      verifier(
        contient(texte, fr(v)),
        `PDF apres modification : "${v}" absent (${cle})`
      )

console.log(`\nPDF ecrits dans ${sortie}`)
console.log(
  constats.length
    ? `CONSTATS (${constats.length}) :\n - ` + constats.join('\n - ')
    : 'Aucun ecart constate.'
)
