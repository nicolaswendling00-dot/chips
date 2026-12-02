// Comparaison des réponses, partagée entre le jeu et l'outil qui construit la base.
const ARTICLES = /^(le|la|les|l|un|une|des|du|de la|de l|d) (?=\S)/

export function norme(s: string): string {
  let t = s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' et ').replace(/\+/g, ' plus ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/\bste\b/g, 'sainte').replace(/\bst\b/g, 'saint')
  const sans = t.replace(ARTICLES, '')
  if (sans.length > 1) t = sans
  return t
}

// Clé exacte : sans espaces ni pluriels.
export const cle = (s: string) => norme(s).split(' ').map(m => (m.length > 3 ? m.replace(/[sx]$/, '') : m)).join('')

// Clé à l'oreille : « nefrologue » et « néphrologue » donnent la même.
export const oreille = (c: string) => c.replace(/ph/g, 'f').replace(/th/g, 't').replace(/y/g, 'i').replace(/qu|ck|k/g, 'c')
  .replace(/h/g, (_, i, t) => (t[i - 1] === 'c' || t[i - 1] === 's' ? 'h' : '')).replace(/(.)\1+/g, '$1').replace(/([^aeiou])e$/, '$1')

// Distance de frappe : remplacement, ajout, oubli, inversion de deux lettres.
export function ecart(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let pp: number[] = [], p = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const l = [i]
    let min = i
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1)
      l.push(v)
      if (v < min) min = v
    }
    if (min > max) return max + 1
    pp = p
    p = l
  }
  return p[b.length]
}

export type Reponse = [nom: string, palier: number, ...autres: string[]]
export type Index = { exact: Map<string, number>; oreille: Map<string, number> }

export function indexer(reponses: Reponse[]): Index {
  const exact = new Map<string, number>(), ore = new Map<string, number>()
  reponses.forEach((r, i) => { const c = cle(r[0]); if (c && !exact.has(c)) exact.set(c, i) })
  reponses.forEach((r, i) => r.slice(2).forEach(a => { const c = cle(a as string); if (c && !exact.has(c)) exact.set(c, i) }))
  for (const [c, i] of exact) { const o = oreille(c); ore.set(o, ore.has(o) && ore.get(o) !== i ? -1 : i) }
  return { exact, oreille: ore }
}

// Rend l'indice de la réponse, ou -1. `mots` : mots courants, jamais corrigés vers un autre mot.
export function chercher(texte: string, ix: Index, stricte: boolean, mots?: Set<string>): number {
  const c = cle(texte)
  if (!c) return -1
  const direct = ix.exact.get(c)
  if (direct !== undefined) return direct
  if (stricte) return -1
  const o = oreille(c), parOreille = ix.oreille.get(o)
  if (parOreille !== undefined && parOreille >= 0 && c.length > 3) return parOreille
  if (c.length < 5 || mots?.has(c) || /\d/.test(c)) return -1
  const max = o.length >= 9 ? 2 : 1
  let mieux = max + 1, trouve = -1, doute = false
  for (const [k, i] of ix.oreille) {
    if (k[0] !== o[0] || k.length < 4) continue
    const d = ecart(o, k, Math.min(max, mieux))
    if (d < mieux) { mieux = d; trouve = i; doute = false } else if (d === mieux && i !== trouve) doute = true
  }
  return mieux <= max && !doute ? trouve : -1
}
