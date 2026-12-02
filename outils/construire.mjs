// Assemble public/data : index.json, mots.json et une fiche par question.
import fs from 'node:fs'
import L from './wikidata.mjs'
import { cle, indexer } from '../src/texte.ts'
import { mots, prenoms, courants } from './mots.mjs'
const ici = new URL('./', import.meta.url), out = new URL('../public/data/', import.meta.url)
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(new URL('q/', out), { recursive: true })
const corr = JSON.parse(fs.readFileSync(new URL('corrections.json', ici)))
const index = [], vuesF = new URL('cache/vues.json', ici), vues = fs.existsSync(vuesF) ? JSON.parse(fs.readFileSync(vuesF)) : {}

function ecrire(id, pack, q, rep, stricte = 0) {
  // une réponse = une clé ; le premier nom gagne, les doublons deviennent des autres noms
  const parCle = new Map(), noms = new Set(rep.map(r => cle(r[0]))), res = []
  for (const r of rep) {
    const c = cle(r[0]); if (!c || c.length < 2 && !stricte) continue
    if (parCle.has(c)) continue
    parCle.set(c, r); if (!stricte) r[0] = r[0][0].toUpperCase() + r[0].slice(1)
    res.push(r)
  }
  const pris = new Set(noms)
  for (const r of res) { const a = []; for (const x of r.slice(2)) { const c = cle(x); if (c.length < 2 || pris.has(c)) continue; pris.add(c); a.push(x) } r.splice(2, Infinity, ...a) }
  if (res.length < 8) { console.log('trop court', id, res.length); return }
  index.push([id, pack, q, res.length, stricte])
  fs.writeFileSync(new URL(`q/${id}.json`, out), JSON.stringify(res))
}
export const palier = (k, n) => { const b = (p, lo, hi) => Math.min(hi, Math.max(lo, Math.round(n * p)))
  return k < b(.1, 3, 14) ? 1 : k < b(.27, 7, 45) ? 2 : k < b(.52, 12, 120) ? 3 : k < b(.78, 18, 300) ? 4 : 5 }

// 1. listes écrites à la main
for (const f of fs.readdirSync(ici).filter(f => /^listes\d\.txt$/.test(f)).sort()) {
  let t = null
  const fin = () => t && ecrire(t.id, t.pack, t.q, t.rep)
  for (const l of fs.readFileSync(new URL(f, ici), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^# (\S+) (\S+) \| (.+)/)
    if (m) { fin(); t = { id: m[1], pack: m[2], q: m[3], rep: [], p: 0 } }
    else if (l.trim()) { t.p++; for (const x of l.split(',')) { const [n, ...a] = x.trim().split('='); if (n) t.rep.push([n, t.p, ...a]) } }
  }
  fin()
}
// 2. Wikidata
const TYPES = /^(château|lac|îles?|mont|pic|aiguille|mer|océan|désert|volcan|pont|viaduc|musée|stade|parc national|bataille|guerre|traité|accords?|monts?|groupe|chien|fleuve|rivière|canton|aéroport|club|royaume|république) (de la |du |de l'|des |de |d'|le |la |l')?/i
const CLUB = /\b(football club|futbol club|fußball|association football club|football|club de|club|calcio|olympique|sporting|f\.?c\.?|a\.?f\.?c\.?|c\.?f\.?|a\.?s\.?|s\.?c\.?|a\.?c\.?|u\.?s\.?|stade|racing|real|associazione|sportiva|società|unione|\d{2,4})\b/gi
const fus = new Map()
for (const [id, pack, q, , , opt] of L) if (!fus.has(id)) fus.set(id, { id, pack, q, p: opt?.p })
for (const g of fus.values()) {
  if (corr.ecarter.includes(g.id)) continue
  const m = new Map()
  for (const f of fs.readdirSync(new URL('cache/', ici)).filter(f => f.startsWith(g.id + '.') && /\.\d\.json$/.test(f))) for (const e of JSON.parse(fs.readFileSync(new URL('cache/' + f, ici)))) m.set(e.t, e)
  const moins = (corr.enlever[g.id] || []).map(cle)
  const liste = [...m.values()].map(e => ({ ...e, nom: e.t.replace(/ \([^)]*\)$/, ''), v: (vues[e.t] ?? 0) }))
    .filter(e => !/^(liste|histoire|chronologie|personnages?|saison|univers) /i.test(e.nom) && !/^Q\d+$/.test(e.nom) && !moins.includes(cle(e.nom)) && !/\p{Script=Han}|\p{Script=Arabic}|\p{Script=Cyrillic}/u.test(e.nom))
    .filter(e => !(g.id === 'departements' && e.n < 60))
    .sort((a, b) => b.v - a.v || b.n - a.n)
  const rep = liste.map((e, k) => {
    const a = [e.l, ...e.a]
    if (g.p) { const mm = e.nom.split(' '); if (mm.length > 1) { const der = mm.at(-1); if (cle(der).length > 2 && !/^(jr|sr|i+|iv|v)\.?$/i.test(der)) a.push(der); if (mm.length > 2) a.push(mm.slice(1).join(' '), mm.slice(2).join(' ')) } }
    else { const s = e.nom.replace(TYPES, ''); if (s !== e.nom && s.length > 2) a.push(s) }
    if (g.id.startsWith('clubs')) { const s = e.nom.replace(CLUB, '').replace(/\s+/g, ' ').trim(); if (s.length > 2) a.push(s, s.replace(/^(de|du|di) /, '')) }
    if (g.id === 'nba') { a.push(e.nom.split(/ (de |d'|du )/)[0], e.nom.split(' ').at(-1)) }
    if (/:| - /.test(e.nom)) a.push(e.nom.split(/ ?:| - /)[0])
    return [e.nom, palier(k, liste.length), ...a.filter(x => x && x.length < 45 && x.length > 1)]
  })
  for (const x of corr.ajouter[g.id] || []) rep.push(x)
  ecrire(g.id, g.pack, g.q, rep)
}
// 3. mots et prénoms
for (const w of mots()) ecrire(w.id, 'mots', w.q, w.l.map((x, k) => [x, palier(k, w.l.length)]), 1)
for (const w of prenoms()) ecrire(w.id, 'prenoms', w.q, w.l.map((x, k) => [x, palier(k, w.l.length)]), 1)

fs.writeFileSync(new URL('index.json', out), JSON.stringify(index))
fs.writeFileSync(new URL('mots.json', out), JSON.stringify([...new Set(courants().map(cle))]))
const par = {}; for (const [, p, , n] of index) { par[p] ??= [0, 0]; par[p][0]++; par[p][1] += n }
console.table(par); console.log(index.length, 'questions,', index.reduce((s, x) => s + x[3], 0), 'réponses')
