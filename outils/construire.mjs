// Assemble public/data : index.json, mots.json et une fiche par question.
import fs from 'node:fs'
import L from './wikidata.mjs'
import { cle } from '../src/texte.ts'
import { palier, reponses } from './wd.mjs'
import { mots, prenoms, courants } from './mots.mjs'
const ici = new URL('./', import.meta.url), out = new URL('../public/data/', import.meta.url)
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(new URL('q/', out), { recursive: true })
const corr = JSON.parse(fs.readFileSync(new URL('corrections.json', ici)))
const descF = new URL('cache/descriptions.json', ici), desc = fs.existsSync(descF) ? JSON.parse(fs.readFileSync(descF)) : {}
const index = [], vuesF = new URL('cache/vues.json', ici), vues = fs.existsSync(vuesF) ? JSON.parse(fs.readFileSync(vuesF)) : {}

function ecrire(id, pack, q, rep, stricte = 0) {
  // une réponse = une clé ; le premier nom gagne, les doublons deviennent des autres noms
  const parCle = new Map(), noms = new Set(rep.map(r => cle(r[0]))), res = []
  for (const r of rep) {
    const c = cle(r[0]); if (!c || c.length < 2 && !stricte) continue
    if (parCle.has(c)) { parCle.get(c).push(...r.slice(2)); continue }
    parCle.set(c, r); if (!stricte) r[0] = r[0][0].toUpperCase() + r[0].slice(1)
    res.push(r)
  }
  const pris = new Set(noms)
  for (const r of res) { const a = []; for (const x of r.slice(2)) { const c = cle(x); if (c.length < 2 || pris.has(c)) continue; pris.add(c); a.push(x) } r.splice(2, Infinity, ...a) }
  if (res.length < 8) { console.log('trop court', id, res.length); return }
  index.push([id, pack, q, res.length, stricte])
  fs.writeFileSync(new URL(`q/${id}.json`, out), JSON.stringify(res))
}
const plus = {}
{
  let t, p
  for (const l of fs.readFileSync(new URL('complements.txt', ici), 'utf8').split(/\r?\n/).slice(1)) {
    if (l[0] === '@') { t = plus[l.slice(1)] = []; p = 0 }
    else if (t) { p++; for (const x of l.split(',')) { const [n, ...a] = x.trim().split('='); if (n) t.push([n, p, ...a]) } }
  }
}
// Listes de noms propres : majuscule à chaque mot, chiffres romains compris.
const PROPRES = new Set('harry-potter star-wars disney-persos simpson asterix tintin one-piece pokemon-types mario kaamelott bible rois marques-tech marques-vetement fast-food supermarche gouter applis bond'.split(' '))
const propre = n => n.replace(/[\p{L}\p{N}'’&.]+/gu, m => /^(de|du|des|la|le|les|et|en|aux|au|à|sur|un|une|ni|ma|sa|qui)$/.test(m) ? m : /^[ivx]+$/.test(m) && m !== 'x' ? m.toUpperCase() : m.replace(/^([dl]')?(\p{L})/u, (_, a, b) => (a ?? '') + b.toUpperCase()))
// 1. listes écrites à la main
for (const f of fs.readdirSync(ici).filter(f => /^listes\d\.txt$/.test(f)).sort()) {
  let t = null
  const fin = () => t && PROPRES.has(t.id) && t.rep.forEach(r => { r[0] = propre(r[0]) })
  const poser = () => { fin(); return t && ecrire(t.id, t.pack, t.q, t.rep) }
  for (const l of fs.readFileSync(new URL(f, ici), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^# (\S+) (\S+) \| (.+)/)
    if (m) { poser(); t = { id: m[1], pack: m[2], q: m[3], rep: [], p: 0 } }
    else if (l.trim()) { t.p++; for (const x of l.split(',')) { const [n, ...a] = x.trim().split('='); if (n) t.rep.push([n, t.p, ...a]) } }
  }
  poser()
}
// 2. Wikidata
const fus = new Map()
for (const [id, pack, q, , , opt] of L) if (!fus.has(id)) fus.set(id, { id, pack, q, p: opt?.p })
for (const g of fus.values()) {
  if (corr.ecarter.includes(g.id)) continue
  const m = new Map()
  for (const f of fs.readdirSync(new URL('cache/', ici)).filter(f => f.startsWith(g.id + '.') && /\.\d\.json$/.test(f))) for (const e of JSON.parse(fs.readFileSync(new URL('cache/' + f, ici)))) m.set(e.t, e)
  const rep = reponses(g, [...m.values()], vues, desc, corr)
  const dejas = new Map((plus[g.id] || []).flatMap(r => r.slice(2).map(a => [cle(a), r])))
  const reste = rep.filter(r => { const d = dejas.get(cle(r[0])) ?? (r[2] && dejas.get(cle(r[2]))); if (d) d.push(...r.slice(2)); return !d })
  ecrire(g.id, g.pack, g.q, [...(plus[g.id] || []), ...reste])
}
// 3. mots et prénoms
for (const w of mots()) ecrire(w.id, 'mots', w.q, w.l.map((x, k) => [x, palier(k, w.l.length)]), 1)
for (const w of prenoms()) ecrire(w.id, 'prenoms', w.q, w.l.map((x, k) => [x, palier(k, w.l.length)]), 1)

fs.writeFileSync(new URL('index.json', out), JSON.stringify(index))
fs.writeFileSync(new URL('mots.json', out), JSON.stringify([...new Set(courants().map(cle))]))
const par = {}; for (const [, p, , n] of index) { par[p] ??= [0, 0]; par[p][0]++; par[p][1] += n }
console.table(par); console.log(index.length, 'questions,', index.reduce((s, x) => s + x[3], 0), 'réponses')
