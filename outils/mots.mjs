// Questions de mots (Lexique 3.83) et de prénoms (INSEE). Chemins : variables LEXIQUE et PRENOMS.
import fs from 'node:fs'
import { cle } from '../src/texte.ts'
const BAN = /^(bougnoul|nègre|négr|youpin|bicot|pédé|pédale|tapette|tarlouze|gouine|chinetoque|bamboula|raton$|melon$|niakou|enculé|salope|pute|putain|pouffiasse|connasse|viol(er|eur)?$|métèque|crouille|romanichel|mongol)/
const L = fs.readFileSync(process.env.LEXIQUE, 'utf8').split(/\r?\n/).slice(1).map(l => l.split('\t')).filter(c => c.length > 10)
const formes = new Map()
for (const c of L) {
  const [o, phon, lem, cat, , nb, , , ff, fl, inf] = c
  if (!/^[\p{Ll}]+(-[\p{Ll}]+)*$/u.test(o) || BAN.test(o)) continue
  const nom = /^(NOM|ADJ)/.test(cat) && nb !== 'p', ver = cat === 'VER' && /inf/.test(inf), adv = cat === 'ADV'
  if (!nom && !ver && !adv) continue
  const f = Math.max(+ff, +fl) , e = formes.get(o)
  if (e) { e.f = Math.max(e.f, f); e.c.add(cat) } else formes.set(o, { o, phon, f, c: new Set([cat]) })
}
const T = [...formes.values()].filter(x => x.f >= .05 && x.o.length > 1).sort((a, b) => b.f - a.f)
export const courants = () => T.filter(x => x.f > .6 && x.o.length >= 5).map(x => x.o)
const nu = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe')
export function mots() {
  const R = [], add = (id, q, f, max = 3000) => { const s = new Set(), l = []; for (const x of T) { if (!f(x, nu(x.o))) continue; const k = cle(x.o); if (s.has(k)) continue; s.add(k); l.push(x.o) } if (l.length >= 18) R.push({ id, q, l: l.slice(0, max) }); else console.log('peu', id, l.length) }
  const rimes = { fromage: 'aZ', chanson: 's§', bonheur: '9R', miroir: 'waR', voiture: 'yR', musique: 'ik', bouche: 'uS', famille: 'ij', poubelle: 'El', cuisine: 'in', vacances: '@s', valise: 'iz', salade: 'ad', bateau: 'to', genou: 'u', orange: '@Z', bataille: 'aj', rivière: 'jER', princesse: 'Es', carotte: 'Ot', grenouille: 'uj', table: 'abl', cabane: 'an', légume: 'ym', chose: 'oz', police: 'is', crevette: 'Et', chocolat: 'la', patin: 't5', cochon: 'S§', lapin: 'p5', souris: 'Ri', citron: 'tR§', pantalon: 'l§', chemise: 'miz', moustache: 'aS', girafe: 'af', banane: 'nan', dragon: 'g§', pirate: 'at', lune: 'yn', montagne: 'aN', soleil: 'Ej', abeille: 'Ej', fauteuil: '9j', parfum: 'f1', fantôme: 'om', hiver: 'vER', trésor: 'OR', magie: 'Zi', étoile: 'al', marmite: 'it', biscotte: 'kOt', chaussure: 'syR', pyjama: 'ma', cactus: 'ys', vélo: 'lo', ami: 'mi', guitare: 'taR', peluche: 'yS', domino: 'no', escargot: 'go', robot: 'bo', dentiste: 'ist', planète: 'nEt', fontaine: 'tEn', panique: 'nik', canapé: 'pe', café: 'fe', beauté: 'te', journal: 'nal', cheval: 'val', poison: 'z§', violon: 'l§', avion: 'j§', jardin: 'd5', serpent: 'p@', éléphant: 'f@', argent: 'Z@' }
  const faits = new Set()
  for (const [m, s] of Object.entries(rimes)) { if (faits.has(s)) continue; faits.add(s); add('rime-' + nu(m), `Trouve un mot qui rime avec « ${m} »`, x => x.phon.endsWith(s) && x.o !== m) }
  for (const p of 'bla bou cha chou cri dra fra gla gri hy jou ka ma mou no ou par plu pou qua ra sa spo tri ver vo pre inc con dé'.split(' ')) add('debut-' + nu(p), `Trouve un mot qui commence par « ${p.toUpperCase()} »`, (x, n) => n.startsWith(nu(p)) && n !== nu(p), 2500)
  for (const l of 'AEIJKLOPQUVWYZ') add('lettre-' + l.toLowerCase(), `Trouve un mot qui commence par la lettre ${l}`, (x, n) => n[0] === l.toLowerCase(), 4000)
  for (const p of 'age ette oir ment eur ique tion ade isme eux ant ille ard esse ule ière al if on in euse able oche eau ou is ot aire ure'.split(' ')) add('fin-' + nu(p), `Trouve un mot qui finit par « ${p.toUpperCase()} »`, (x, n) => n.endsWith(nu(p)) && n !== nu(p), 3000)
  for (const p of 'ph oo k w y z x mm rr qu gn ouill eau œ j zz th cc h'.split(' ')) add('avec-' + nu(p), `Trouve un mot qui contient « ${p.toUpperCase()} »`, (x, n) => n.includes(nu(p)), 4000)
  for (const n of [3, 4, 5, 10]) add('taille-' + n, `Trouve un mot de ${n} lettres`, x => nu(x.o).length === n && !x.o.includes('-'), 4000)
  add('taille-13', 'Trouve un mot de 13 lettres ou plus', x => x.o.length >= 13 && !x.o.includes('-'), 4000)
  add('verbe-ir', 'Trouve un verbe qui finit par « IR »', x => x.c.has('VER') && x.o.endsWith('ir'))
  add('verbe-re', 'Trouve un verbe qui finit par « RE »', x => x.c.has('VER') && x.o.endsWith('re'))
  add('verbe-er', 'Trouve un verbe qui finit par « ER »', x => x.c.has('VER') && x.o.endsWith('er'), 4000)
  add('adverbe', 'Trouve un adverbe qui finit par « MENT »', x => x.c.has('ADV') && x.o.endsWith('ment'))
  add('tiret', "Trouve un mot composé avec un trait d'union", x => x.o.includes('-'))
  add('memes', 'Trouve un mot qui commence et finit par la même lettre', (x, n) => n.length > 2 && n[0] === n.at(-1), 4000)
  for (const v of 'aeiou') add('voyelle-' + v, `Trouve un mot dont la seule voyelle est ${v.toUpperCase()}`, (x, n) => n.length > 2 && !n.includes('-') && n.includes(v) && ![...'aeiouy'].some(y => y !== v && n.includes(y)), 2500)
  add('sans-e', 'Trouve un mot de 6 lettres ou plus sans la lettre E', (x, n) => n.length > 5 && !n.includes('e') && !n.includes('-'), 4000)
  add('double', 'Trouve un mot avec deux L à la suite', (x, n) => n.includes('ll'), 4000)
  for (const p of ['re', 'dé', 'in', 'anti', 'para', 'super', 'télé', 'auto', 'sous', 'contre', 'entre', 'trans', 'inter', 'tri', 'mal']) if (!R.some(r => r.id === 'debut-' + nu(p))) add('debut-' + nu(p), `Trouve un mot qui commence par « ${p.toUpperCase()} »`, (x, n) => n.startsWith(nu(p)) && n !== nu(p), 2500)
  return R
}
export function prenoms() {
  const s = { 1: new Map(), 2: new Map() }
  for (const l of fs.readFileSync(process.env.PRENOMS, 'utf8').split(/\r?\n/).slice(1)) { const [x, n, , k] = l.split(';'); if (!n || n.startsWith('_') || n.length < 2) continue; s[x].set(n, (s[x].get(n) || 0) + +k) }
  const R = [], beau = n => n.toLowerCase().replace(/(^|[-' ])\p{L}/gu, c => c.toUpperCase())
  for (const [x, g] of [[1, 'de garçon'], [2, 'de fille']]) {
    const t = [...s[x]].filter(e => e[1] >= 400).sort((a, b) => b[1] - a[1]).map(e => beau(e[0]))
    const k = x == 1 ? 'g' : 'f'
    R.push({ id: 'prenom-' + k, q: 'Cite un prénom ' + g, l: t })
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWYZ') { const l = t.filter(n => nu(n)[0] === L); if (l.length >= 30) R.push({ id: `prenom-${k}-${L.toLowerCase()}`, q: `Cite un prénom ${g} qui commence par ${L}`, l }) }
    for (const [f, txt] of [['a', 'A'], ['o', 'O'], ['ine', 'INE'], ['ie', 'IE'], ['n', 'N'], ['el', 'EL'], ['ette', 'ETTE'], ['is', 'IS']]) { const l = t.filter(n => nu(n).toLowerCase().endsWith(f)); if (l.length >= 30) R.push({ id: `prenom-${k}-fin-${f}`, q: `Cite un prénom ${g} qui finit par ${txt}`, l }) }
    const comp = t.filter(n => n.includes('-')); R.push({ id: `prenom-${k}-compose`, q: `Cite un prénom ${g} composé`, l: comp })
  }
  return R
}
