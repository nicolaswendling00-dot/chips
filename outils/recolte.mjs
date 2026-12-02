// Récolte Wikidata + consultations de Wikipédia en français. Tout est mis en cache, on peut relancer.
import fs from 'node:fs'
import zlib from 'node:zlib'
import readline from 'node:readline'
import { Readable } from 'node:stream'
import L from './wikidata.mjs'
const dir = new URL('./cache/', import.meta.url)
fs.mkdirSync(dir, { recursive: true })
const dodo = ms => new Promise(r => setTimeout(r, ms))
async function get(u, o = {}) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(u, { ...o, headers: { 'User-Agent': 'quiz-data-builder/1.0', Accept: 'application/json', ...o.headers }, signal: AbortSignal.timeout(62000) })
      if (r.ok) return await r.json()
      if (r.status !== 429 && k > 0) break
      await dodo((+r.headers.get('retry-after') || 4) * 1000)
    } catch (e) { if (k > 0) throw e }
    await dodo(3000)
  }
  throw Error('échec')
}
const form = { 'Content-Type': 'application/x-www-form-urlencoded' }
const sparql = q => get('https://query.wikidata.org/sparql?format=json', { method: 'POST', headers: form, body: 'query=' + encodeURIComponent(q) }).then(j => j.results.bindings)
const rang = {}, file = L.map(([id, , , where, min]) => { rang[id] = (rang[id] || 0) + 1; return [id, where, min, new URL(`${id}.${rang[id]}.json`, dir)] }).filter(x => !fs.existsSync(x[3]))
async function moissonneur() { for (let x; (x = file.shift());) {
  const [id, where, min, f] = x
  try {
    const b = await sparql(`SELECT DISTINCT ?i ?t ?n WHERE{ ${where} . ?i wikibase:sitelinks ?n FILTER(?n>=${min}) ?a schema:about ?i; schema:isPartOf <https://fr.wikipedia.org/>; schema:name ?t } ORDER BY DESC(?n) LIMIT 1500`)
    const m = new Map()
    for (const x of b) m.set(x.i.value.split('/').pop(), { t: x.t.value, n: +x.n.value, l: '', a: [] })
    const ids = [...m.keys()]
    for (let k = 0; k < ids.length; k += 250) {
      const r = await sparql(`SELECT ?i ?l ?al WHERE{VALUES ?i{${ids.slice(k, k + 250).map(x => 'wd:' + x).join(' ')}} {?i rdfs:label ?l FILTER(LANG(?l)="fr")} UNION {?i skos:altLabel ?al FILTER(LANG(?al)="fr")}}`)
      for (const x of r) { const e = m.get(x.i.value.split('/').pop()); if (x.l) e.l = x.l.value; if (x.al) e.a.push(x.al.value) }
    }
    fs.writeFileSync(f, JSON.stringify([...m.values()]))
    console.log(id, m.size)
  } catch (e) { console.log('!!', id, e.message) }
  await dodo(300)
} }
await Promise.all([1, 2, 3, 4].map(moissonneur))
// Notoriété : lectures de Wikipédia en français, sur quelques heures réparties dans un mois.
const titres = new Set(fs.readdirSync(dir).filter(f => /\.\d\.json$/.test(f)).flatMap(f => JSON.parse(fs.readFileSync(new URL(f, dir))).map(e => e.t.replace(/ /g, "_"))))
console.log("titres à peser", titres.size)
const MOIS = process.env.MOIS || "2026-11", cumul = new Map(), vus = {}
for (const [j, h] of [["03", "19"], ["05", "12"], ["08", "15"], ["10", "20"], ["12", "18"], ["14", "21"], ["16", "14"], ["19", "19"], ["21", "16"], ["23", "20"], ["26", "18"], ["28", "15"]]) {
  try {
    const r = await fetch(`https://dumps.wikimedia.org/other/pageviews/${MOIS.slice(0, 4)}/${MOIS}/pageviews-${MOIS.replace("-", "")}${j}-${h}0000.gz`, { headers: { "User-Agent": "quiz-data-builder/1.0" } })
    if (!r.ok) throw Error(r.status)
    for await (const l of readline.createInterface({ input: Readable.fromWeb(r.body).pipe(zlib.createGunzip()) })) {
      if (!l.startsWith("fr ") && !l.startsWith("fr.m ")) continue
      const c = l.split(" ")
      if (titres.has(c[1])) { const t = c[1], m = cumul.get(t) ?? {}; m[j] = (m[j] || 0) + +c[2]; cumul.set(t, m) }
    }
    console.log("heure lue", j, h, cumul.size)
  } catch (e) { console.log("!!", j, h, e.message) }
}
// la plus forte heure est ignorée : un sujet d'actualité ne devient pas célèbre pour autant
for (const [t, m] of cumul) { const v = Object.values(m); vus[t.replace(/_/g, " ")] = v.reduce((a, b) => a + b, 0) - (v.length > 2 ? Math.max(...v) : 0) }
fs.writeFileSync(new URL("vues.json", dir), JSON.stringify(vus))
console.log("fini", cumul.size)
