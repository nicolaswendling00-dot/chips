// Courte description de chaque personne (« actrice française »), pour écarter les métiers secondaires.
import fs from 'node:fs'
import L from './wikidata.mjs'
const dir = new URL('./cache/', import.meta.url), out = new URL('descriptions.json', dir)
const fait = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {}
const ids = new Set(L.filter(x => x[5]?.p).map(x => x[0]))
const titres = [...new Set(fs.readdirSync(dir).filter(f => /\.\d\.json$/.test(f) && ids.has(f.replace(/\.\d\.json$/, ''))).flatMap(f => JSON.parse(fs.readFileSync(new URL(f, dir))).map(e => e.t)))].filter(t => !(t in fait))
console.log(titres.length, 'personnes')
async function ouvrier() {
  while (titres.length) {
    const lot = titres.splice(0, 300)
    for (let k = 0; k < 4; k++) {
      try {
        const q = `SELECT ?t ?d WHERE{VALUES ?t{${lot.map(t => JSON.stringify(t) + '@fr').join(' ')}} ?a schema:name ?t; schema:isPartOf <https://fr.wikipedia.org/>; schema:about ?i. ?i schema:description ?d FILTER(LANG(?d)="fr")}`
        const r = await fetch('https://query.wikidata.org/sparql?format=json', { method: 'POST', body: new URLSearchParams({ query: q }), headers: { 'User-Agent': 'quiz-data-builder/1.0' }, signal: AbortSignal.timeout(60000) })
        if (!r.ok) throw Error(r.status)
        for (const t of lot) fait[t] ??= ''
        for (const x of (await r.json()).results.bindings) fait[x.t.value] = x.d.value
        console.log(titres.length)
        break
      } catch (e) { console.log('!', e.message); await new Promise(r => setTimeout(r, 4000 * (k + 1))) }
    }
  }
}
await Promise.all([1, 2, 3].map(ouvrier))
fs.writeFileSync(out, JSON.stringify(fait))
console.log('fini', Object.keys(fait).length, 'dont vides', Object.values(fait).filter(x => !x).length)
