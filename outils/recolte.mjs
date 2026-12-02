// Récolte Wikidata + consultations de Wikipédia en français. Tout est mis en cache, on peut relancer.
import fs from 'node:fs'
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
const vf = new URL('vues.json', dir)
const vus = new Map(fs.existsSync(vf) ? Object.entries(JSON.parse(fs.readFileSync(vf))) : [])
const garder = () => fs.writeFileSync(vf, JSON.stringify(Object.fromEntries(vus)))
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
// Notoriété : médiane quotidienne des consultations sur 60 jours
const titres = [...new Set(fs.readdirSync(dir).filter(f => /\.\d\.json$/.test(f)).flatMap(f => JSON.parse(fs.readFileSync(new URL(f, dir))).map(e => e.t)))].filter(t => !vus.has(t))
console.log('titres à peser', titres.length)
let fait = 0
async function ouvrier() {
  while (titres.length) {
    const lot = titres.splice(0, 50), som = {}
    let c = {}
    try {
      for (let g = 0; g < 40; g++) {
        const p = new URLSearchParams({ action: 'query', prop: 'pageviews', pvipdays: '60', titles: lot.join('|'), format: 'json', formatversion: '2', ...c })
        const j = await get('https://fr.wikipedia.org/w/api.php', { method: 'POST', headers: form, body: p.toString() })
        for (const x of j.query?.pages || []) if (x.pageviews) { const v = Object.values(x.pageviews).filter(y => y != null).sort((a, b) => a - b); if (v.length) som[x.title] = v[v.length >> 1] }
        if (!j.continue) break
        c = j.continue
      }
    } catch (e) { console.log('!', e.message) }
    for (const t of lot) if (som[t] != null) vus.set(t, som[t])
    fait += 50
    if (fait % 1000 === 0) { console.log(fait); garder() }
  }
}
await Promise.all([1, 2, 3, 4].map(ouvrier))
garder()
console.log('fini', vus.size)
