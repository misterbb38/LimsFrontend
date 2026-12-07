// Essai d'une matiere "dans l'application", sur un serveur LOCAL uniquement
// (base d'essai). Pour chaque profil de la definition :
//   1. cree un patient fictif et, s'il faut des anteriorites, un dossier
//      anterieur ;
//   2. cree l'analyse avec tous les parametres de la matiere ;
//   3. saisit chaque resultat avec le meme corps de requete que le
//      formulaire d'ajout, puis applique les modifications comme le
//      formulaire "Modifier" ;
//   4. fait valider le dossier par un biologiste ;
//   5. genere le PDF a partir de la reponse de l'API (ce que recoit le
//      bouton PDF) et controle que chaque champ saisi y figure.
//
// Usage : ESSAI_MDP=... node scripts/matiere.mjs scripts/matieres/<def>.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rendre, controler } from './controle-geometrique.mjs'

const API = process.env.API_ESSAI || 'http://localhost:5000'
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(API))
  throw new Error('Essai reserve a un serveur local : ' + API)
const MDP = process.env.ESSAI_MDP
if (!MDP) throw new Error('ESSAI_MDP manquant (compte de la base d essai)')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const def = (await import(pathToFileURL(path.resolve(process.argv[2])).href))
  .default
const sortie =
  process.argv[3] ||
  path.join(__dirname, '..', '..', 'exemples-docteur', 'Matières', def.dossier)

const logo = {
  data:
    'data:image/jpeg;base64,' +
    fs.readFileSync(path.join(__dirname, 'logo-blanc.jpg')).toString('base64'),
  format: 'JPEG',
  width: 500,
  height: 500,
}

// --- Repris du formulaire d'ajout : valeurs de depart des champs speciaux et
// normalisation des virgules ---------------------------------------------------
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

const session = async (nip) => {
  const r = await fetch(API + '/api/user/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nip, password: MDP }),
  })
  const j = await r.json()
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
  return ok
}
const plat = (t) =>
  String(t)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase()
const contient = (texte, t) => plat(texte).includes(plat(t))
const fr = (v) =>
  /^-?[\d.,]+$/.test(String(v)) ? String(v).replace('.', ',') : String(v)
const contenuInterp = (it) => {
  const c = it?.content
  if (!c) return false
  if (typeof c === 'string') return c.trim() !== ''
  return (
    String(c.text || '').trim() !== '' ||
    (Array.isArray(c.rows) && c.rows.length > 0)
  )
}

const accueil = await session(process.env.ESSAI_NIP || 'L0001')
const biologiste = await session(process.env.ESSAI_NIP_BIO || 'L0003')

const catalogue = (await api(accueil, 'GET', '/api/test/analyse')).data
// Une fiche "automatique" construit ses parametres et ses saisies a partir
// du catalogue de la categorie.
if (def.construire) {
  const construit = def.construire(
    catalogue.filter(
      (c) =>
        c.categories === def.categorie && (!def.hors || !def.hors.test(c.nom))
    )
  )
  Object.assign(def, construit)
  if (construit.nonTraites?.length)
    constats.push(
      'parametres speciaux sans jeu d essai : ' +
        construit.nonTraites.join(' ; ')
    )
}
const tests = def.parametres.map((x) => {
  const [re, cle] = Array.isArray(x) ? x : [null, x.cle]
  const t = catalogue.find((c) =>
    re ? c.categories === def.categorie && re.test(c.nom) : c._id === x.id
  )
  if (!t) throw new Error('parametre absent du catalogue : ' + (re || x.id))
  return { cle, t }
})
const lireChemin = (o, chemin) =>
  chemin.split('.').reduce((x, k) => (x == null ? x : x[k]), o)
const variantes = (x) =>
  [
    ...new Set([
      String(x),
      x.toFixed(2),
      x.toFixed(1),
      String(Math.round(x)),
      String(Number(x.toFixed(2))),
      String(Number(x.toFixed(1))),
      // grands nombres imprimes avec un separateur de milliers
      String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ' '),
    ]),
  ].map((t) => t.replace('.', ','))
const oublies = catalogue.filter(
  (c) =>
    c.categories === def.categorie &&
    (!def.hors || !def.hors.test(c.nom)) &&
    !tests.some((x) => x.t._id === c._id)
)
verifier(
  oublies.length === 0,
  'parametres de la matiere non couverts : ' +
    oublies.map((c) => c.nom).join(' ; ')
)

const creerAnalyse = async (patientId, liste) => {
  const fd = new FormData()
  fd.append('userId', patientId)
  liste.forEach(({ t }) => fd.append('tests', t._id))
  fd.append('userOwn', accueil.id)
  fd.append('statusPayement', 'Impayée')
  fd.append('typeAnalyse', 'Interne')
  fd.append('prescripteur', def.prescripteur || 'Dr Aminata Ndiaye')
  return (await api(accueil, 'POST', '/api/analyse/', null, fd)).data
}

// Corps de requete du formulaire d'ajout (vue simple).
const corpsAjout = (analyse, patientId, t, p, s) => {
  const statutMachine = s.machineA ?? p.machineA
  const interp = statutMachine ? t.interpretationA : t.interpretationB
  // Le formulaire met "Interpretation = Oui" d'office pour un tableau de
  // seuils ; pour un texte, l'utilisateur la met sur Oui : on le fait des que
  // le catalogue contient une interpretation.
  const statutInterpretation = s.interp ?? contenuInterp(interp)
  const conclusion = s.conclusion
    ? (t.conclusions || []).find((c) => contient(c, s.conclusion))
    : undefined
  if (s.conclusion)
    verifier(
      !!conclusion,
      `${t.nom} : conclusion "${s.conclusion}" absente de la liste du catalogue`
    )
  return normalizeDecimals({
    analyseId: analyse._id,
    testId: t._id,
    patientId,
    valeur: s.valeur || '',
    methode: s.methode ?? p.methode,
    machineA: t.machineA || 'pas de machine A',
    machineB: t.machineB || 'Pas de machine B',
    statutMachine,
    statutInterpretation,
    typePrelevement: s.typePrelevement ?? p.typePrelevement ?? 'Sérum',
    qualitatif: s.qualitatif || '',
    lieuPrelevement: 'Prélevé(es) au laboratoire',
    datePrelevement: p.datePrelevement,
    remarque: s.remarque || '',
    updatedBy: accueil.id,
    observations: {},
    conclusion,
    exceptions: s.exceptions
      ? { ...EXCEP_INITIAL, ...s.exceptions }
      : EXCEP_INITIAL,
  })
}

fs.mkdirSync(sortie, { recursive: true })
let n = 0
for (const p of def.profils) {
  n++
  // 1. Patient fictif neuf (pas d'anteriorites heritees d'un essai precedent).
  const tel = '+22170' + String(Date.now()).slice(-6) + n
  const patient = await api(accueil, 'POST', '/api/user/signup', {
    ...p.patient,
    telephone: tel,
    password: 'essai-' + Date.now(),
    userType: 'patient',
    forcePhone: true,
  })

  const avecAnt = tests.filter(({ cle }) => p.saisie[cle]?.ant)
  if (avecAnt.length) {
    const ancien = await creerAnalyse(patient._id, avecAnt)
    for (const { cle, t } of avecAnt)
      await api(
        accueil,
        'POST',
        '/api/resultats/',
        corpsAjout(ancien, patient._id, t, p, { valeur: p.saisie[cle].ant })
      )
  }

  // 2-3. Analyse, saisie de chaque parametre.
  const analyse = await creerAnalyse(patient._id, tests)
  const proposes = (
    await api(accueil, 'GET', `/api/analyse/${analyse._id}/tests`)
  ).data
  verifier(
    proposes.length === tests.length,
    `formulaire d'ajout : ${proposes.length} parametres proposes au lieu de ${tests.length}`
  )
  const crees = {}
  for (const { cle, t } of tests) {
    const s = p.saisie[cle]
    if (!s) throw new Error(`profil ${p.fichier} : pas de saisie pour ${cle}`)
    const corps = corpsAjout(analyse, patient._id, t, p, s)
    const r = (await api(accueil, 'POST', '/api/resultats/', corps)).data
    crees[cle] = r._id
    for (const k of [
      'valeur',
      'qualitatif',
      'methode',
      'typePrelevement',
      'remarque',
      'statutMachine',
      'statutInterpretation',
    ])
      verifier(
        String(r[k] ?? '') === String(corps[k] ?? ''),
        `${t.nom} : ${k} enregistre "${r[k]}" au lieu de "${corps[k]}"`
      )
    verifier(
      (r.conclusion || '') === (corps.conclusion || ''),
      `${t.nom} : conclusion non enregistree`
    )
    verifier(
      !!r.datePrelevement,
      `${t.nom} : date de prelevement non enregistree`
    )
    if (s.ant)
      verifier(
        String(r.dernierResultatAnterieur?.valeur) ===
          String(normalizeDecimals(s.ant)),
        `${t.nom} : anteriorite "${r.dernierResultatAnterieur?.valeur}" au lieu de "${s.ant}"`
      )
    else
      verifier(
        !r.dernierResultatAnterieur?.valeur,
        `${t.nom} : anteriorite inattendue`
      )
    // Valeurs calculees par le serveur (formule refaite dans la fiche).
    for (const [chemin, attendu] of s.calcul || []) {
      const obtenu = Number(lireChemin(r.exceptions, chemin))
      verifier(
        Math.abs(obtenu - attendu) <= 0.011,
        `${t.nom} : calcul ${chemin} = ${obtenu}, attendu ${attendu}`
      )
    }
    // Un parametre calcule rouvert et reenregistre sans changement (formulaire
    // "Modifier") doit garder ses entrees et son resultat.
    if (s.calcul) {
      const d = (await api(accueil, 'GET', `/api/resultats/${r._id}`)).data
      const r2 = (
        await api(accueil, 'PUT', `/api/resultats/${r._id}`, {
          testId: d.testId._id,
          valeur: d.valeur || '',
          statutInterpretation: d.statutInterpretation,
          typePrelevement: d.typePrelevement,
          qualitatif: d.qualitatif,
          lieuPrelevement: d.lieuPrelevement,
          datePrelevement: new Date(d.datePrelevement)
            .toISOString()
            .slice(0, 16),
          remarque: d.remarque,
          methode: d.methode,
          statutMachine: d.statutMachine,
          exceptions: d.exceptions,
        })
      ).data
      for (const [chemin, attendu] of s.calcul) {
        const obtenu = Number(lireChemin(r2.exceptions, chemin))
        verifier(
          Math.abs(obtenu - attendu) <= 0.011,
          `${t.nom} : apres reenregistrement, ${chemin} = ${obtenu}, attendu ${attendu}`
        )
      }
    }
  }

  // Modification, comme le formulaire "Modifier" (tout le formulaire renvoye).
  for (const [cle, chg] of Object.entries(p.modifs || {})) {
    const d = (await api(accueil, 'GET', `/api/resultats/${crees[cle]}`)).data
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
        accueil,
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
    verifier(
      new Date(d.datePrelevement).getTime() ===
        new Date(r.datePrelevement).getTime(),
      `modification ${cle} : la date de prelevement a change`
    )
    for (const k of ['qualitatif', 'methode', 'typePrelevement', 'conclusion'])
      if (!(k in chg))
        verifier(
          (r[k] || '') === (d[k] || ''),
          `modification ${cle} : ${k} perdu`
        )
  }

  // 4. Validation par le biologiste.
  await api(biologiste, 'POST', '/api/hist/', {
    analyseId: analyse._id,
    status: 'Validé',
    description: 'Validation biologique',
  })

  // 5. PDF a partir de la liste des analyses (source du bouton PDF).
  const dossier = (await api(accueil, 'GET', '/api/analyse')).data.find(
    (x) => x._id === analyse._id
  )
  verifier(
    dossier.resultat.length === tests.length,
    `dossier : ${dossier.resultat.length} resultats au lieu de ${tests.length}`
  )
  const r = rendre(dossier, { logo, signature: null })
  ;[
    ...new Set(
      controler(r, { sautVoulu: true }).filter((e) =>
        /chevauchement|hors marges|pied de page/.test(e)
      )
    ),
  ].forEach((e) => constats.push(`PDF ${p.fichier} : ${e}`))
  const texte = r.boxes.map((x) => x.s).join('\n')
  for (const { cle, t } of tests) {
    const s = { ...p.saisie[cle], ...(p.modifs?.[cle] || {}) }
    verifier(contient(texte, t.nom), `PDF : titre absent pour ${t.nom}`)
    for (const texteAttendu of s.pdf || [])
      verifier(
        contient(texte, texteAttendu),
        `PDF : "${texteAttendu}" absent (${t.nom})`
      )
    for (const [chemin, attendu] of s.calcul || [])
      verifier(
        variantes(attendu).some((x) => contient(texte, x)),
        `PDF : valeur calculee ${attendu} absente (${t.nom}, ${chemin})`
      )
    for (const k of ['valeur', 'qualitatif', 'remarque', 'ant'])
      if (s[k])
        verifier(
          contient(texte, fr(s[k])),
          `PDF : ${k} "${s[k]}" absent (${t.nom})`
        )
    const res = dossier.resultat.find((x) => x._id === crees[cle])
    if (res?.conclusion)
      verifier(
        contient(texte, res.conclusion.trim().slice(0, 40)),
        `PDF : conclusion absente (${t.nom})`
      )
  }
  verifier(
    contient(texte, 'Bio Essai') || contient(texte, 'Essai'),
    'PDF : nom du biologiste validant absent'
  )
  fs.writeFileSync(
    path.join(sortie, `${p.fichier}.pdf`),
    Buffer.from(r.doc.output('arraybuffer'))
  )
  console.log(
    `${p.fichier} : dossier ${analyse.identifiant}, ${tests.length} parametres, ${r.pages} page(s)`
  )
}

console.log(`\nPDF ecrits dans ${sortie}`)
console.log(
  constats.length
    ? `CONSTATS (${constats.length}) :\n - ` + constats.join('\n - ')
    : 'Aucun ecart constate.'
)
