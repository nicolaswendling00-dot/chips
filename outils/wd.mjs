// Passe de la récolte Wikidata aux réponses d'une question.
import { cle } from '../src/texte.ts'

const TYPES = /^(château|lac|îles?|mont|pic|aiguille|mer|océan|désert|volcan|pont|viaduc|musée|stade|parc national|bataille|guerre|traité|accords?|monts?|canton|syndrome|maladie) (de la |du |de l'|des |de |d'|le |la |l')?/i
const CLUB = /\b(association football club|football club|futbol club|club de fútbol|football|club de|club|calcio|olympique|sporting|f\.?c\.?|a\.?f\.?c\.?|c\.?f\.?|a\.?s\.?|s\.?c\.?|a\.?c\.?|u\.?s\.?|racing|associazione|sportiva|società|unione|\d{2,4})\b/gi
const INTRUS = /^(liste|histoire|chronologie|personnages?|saison|univers|mediawiki|équipe|préfecture|circonscription|arrondissement) ?|^Q\d+$/i
const PARENTHESE = /commune déléguée|commue déléguée|\(province\)|\(personnage/

export const palier = (k, n) => {
  const b = (p, lo, hi) => Math.min(hi, Math.max(lo, Math.round(n * p)))
  return k < b(.1, 3, 14) ? 1 : k < b(.27, 7, 45) ? 2 : k < b(.52, 12, 120) ? 3 : k < b(.78, 18, 300) ? 4 : 5
}

export function reponses(g, entites, vues, desc, corr) {
  const enlever = (corr.enlever[g.id] || []).map(cle)
  const facile = (corr.facile[g.id.startsWith('pays') ? 'pays' : g.id.startsWith('capitales') ? 'capitales' : g.id] || []).map(cle)
  const metier = corr.metiers[g.id] && new RegExp(corr.metiers[g.id], 'i')
  const francais = /-fr$/.test(g.id)
  const club = g.id.startsWith('clubs')
  const liste = entites.map(e => {
    const d = desc[e.t] ?? '', nom = club && e.l ? e.l : e.t.replace(/ \([^)]*\)$/, '')
    const hors = !!(g.p && d && ((metier && !metier.test(d)) || (francais && !/fran[cç]/i.test(d))))
    return { ...e, nom, d, hors, v: vues[e.t] ?? 0 }
  }).filter(e => !INTRUS.test(e.nom) && !PARENTHESE.test(e.t) && !enlever.includes(cle(e.nom))
    && !(g.p && /personnage|film|chienne/i.test(e.d)) && !/\p{Script=Han}|\p{Script=Arabic}|\p{Script=Cyrillic}/u.test(e.nom)
    && !(g.id === 'departements' && e.n < 60))
    .sort((a, b) => a.hors - b.hors || b.v - a.v || b.n - a.n)
  const nets = liste.filter(e => !e.hors).length
  const rep = liste.map((e, k) => {
    const a = [e.t.replace(/ \([^)]*\)$/, ''), e.l, ...e.a]
    if (g.p) {
      const m = e.nom.split(' ')
      if (m.length > 1) {
        if (cle(m.at(-1)).length > 2 && !/^(jr|sr|i+|iv|v)\.?$/i.test(m.at(-1))) a.push(m.at(-1))
        if (m.length > 2) a.push(m.slice(1).join(' '), m.slice(2).join(' '))
      }
    } else { const s = e.nom.replace(TYPES, ''); if (s !== e.nom && s.length > 2) a.push(s) }
    if (club) { const s = e.nom.replace(CLUB, '').replace(/\s+/g, ' ').trim(); if (s.length > 2) a.push(s, s.replace(/^(de|du|di|des) /, '')) }
    if (g.id === 'nba') a.push(e.nom.split(/ (?:de |d'|du )/)[0])
    if (/:| - /.test(e.nom)) a.push(e.nom.split(/ ?:| - /)[0])
    // métier secondaire : accepté, mais ni facile ni très payant
    let p = e.hors ? 3 : palier(k, nets)
    if (facile.length) p = facile.includes(cle(e.nom)) ? 1 : Math.max(2, p)
    return [e.nom, p, ...a.filter(x => x && x.length < 45 && x.length > 1)]
  })
  return [...(corr.ajouter[g.id] || []), ...rep]
}
