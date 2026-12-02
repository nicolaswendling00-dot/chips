// Règles pures : points, jinx (« Chips ! »), paliers, tirage.
export const PALIERS = [
  { nom: 'Nature', points: 1000, couleur: '#ffe58a', encre: '#1c1a17', photo: 'nature' },
  { nom: 'Paprika', points: 2000, couleur: '#f4683c', encre: '#1c1a17', photo: 'paprika' },
  { nom: 'Vinaigre', points: 3000, couleur: '#7cc6f2', encre: '#1c1a17', photo: 'vinaigre' },
  { nom: 'Truffe', points: 5000, couleur: '#4a3527', encre: '#ffffff', photo: 'truffe' },
  { nom: 'Caviar', points: 8000, couleur: '#101820', encre: '#ffd21f', photo: 'caviar' },
]
export const BONUS = 500
export const PACKS: Record<string, { nom: string; detail: string }> = {
  classiques: { nom: 'Classiques', detail: 'Les catégories que tout le monde connaît' },
  melange: { nom: 'Mélange', detail: 'Classiques, cuisine, animaux, culture et sport' },
  geo: { nom: 'Géographie', detail: 'Pays, villes, fleuves, sommets' },
  culture: { nom: 'Culture', detail: 'Films, séries, livres, jeux, personnages' },
  musique: { nom: 'Musique', detail: 'Chanteurs, groupes, instruments, danses' },
  sport: { nom: 'Sport', detail: 'Champions, clubs, disciplines' },
  cuisine: { nom: 'Cuisine', detail: 'Plats, fromages, desserts, boissons' },
  animaux: { nom: 'Animaux et nature', detail: 'Bêtes, plantes, oiseaux' },
  sciences: { nom: 'Sciences', detail: 'Corps humain, chimie, savants' },
  histoire: { nom: 'Histoire et mythes', detail: 'Rois, batailles, dieux' },
  societe: { nom: 'Vie quotidienne', detail: 'Marques, maison, petits mots' },
  actu: { nom: 'Médias et politique', detail: 'Télé, radio, partis, applis' },
  mots: { nom: 'Mots et rimes', detail: 'Rimes, débuts et fins de mots' },
  prenoms: { nom: 'Prénoms', detail: 'Par lettre, par terminaison' },
  tout: { nom: 'Tout', detail: 'Toutes les questions, même les plus dures' },
}
const MELANGE = ['classiques', 'cuisine', 'animaux', 'culture', 'sport', 'geo', 'societe', 'musique']
export type Fiche = [id: string, pack: string, q: string, n: number, stricte: number]
// Questions très faciles ajoutées au pack de départ, pour qu'il dure.
const FACILES = new Set('pays-europe capitales fromages oiseaux poissons insectes fleurs arbres mammiferes animaux-ferme dessert pizza sandwich boissons petit-dej plats epices danse sept disney-persos marques-vetement chaussures pokemon-types salon prenom-g prenom-f fast-food sports-ballon corps cadeau clubs-fr chanteurs-fr acteurs-fr series-us disney applis jeux-video alcools'.split(' '))
export const dansPack = (f: Fiche, pack: string) =>
  pack === 'tout' || f[1] === pack || (pack === 'melange' && MELANGE.includes(f[1])) || (pack === 'classiques' && FACILES.has(f[0]))

export function alea(graine: number) { return () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export const famille = (id: string) => id.replace(/^(rime|debut|fin|lettre|avec|taille|voyelle|prenom-.|villes|pays|clubs)-.*/, '$1')

// Tire `n` questions en évitant les déjà vues, et deux questions de la même famille de suite.
export function tirer(index: Fiche[], pack: string, n: number, vues: string[], hasard: () => number = Math.random): string[] {
  const ok = index.filter(f => dansPack(f, pack)), neuves = ok.filter(f => !vues.includes(f[0]))
  const sac = neuves.length >= n ? neuves : ok
  const melange = sac.map(f => [hasard(), f] as const).sort((a, b) => a[0] - b[0]).map(x => x[1])
  const res: string[] = [], fam = new Set<string>()
  for (const f of melange) if (res.length < n && !fam.has(famille(f[0]))) { res.push(f[0]); fam.add(famille(f[0])) }
  for (const f of melange) if (res.length < n && !res.includes(f[0])) res.push(f[0])
  return res
}

export type Reps = [indice: number, seconde: number][]
export type Ligne = { i: number; pts: number; chips: number }
export type Bilan = { lignes: Record<string, Ligne[]>; gains: Record<string, number>; top: { j: string; i: number } | null }

export function compter(reps: Record<string, Reps>, palierDe: (i: number) => number): Bilan {
  const nb = new Map<number, number>()
  for (const r of Object.values(reps)) for (const i of new Set(r.map(x => x[0]))) nb.set(i, (nb.get(i) ?? 0) + 1)
  const lignes: Bilan['lignes'] = {}, gains: Bilan['gains'] = {}
  let top: { j: string; i: number; pts: number; t: number } | null = null
  for (const [j, r] of Object.entries(reps)) {
    const vus = new Set<number>()
    lignes[j] = []
    for (const [i, t] of r) {
      if (vus.has(i)) continue
      vus.add(i)
      const chips = nb.get(i)!, pts = Math.round(PALIERS[palierDe(i) - 1].points / chips)
      lignes[j].push({ i, pts, chips })
      if (chips === 1 && (!top || pts > top.pts || (pts === top.pts && t < top.t))) top = { j, i, pts, t }
    }
    lignes[j].sort((a, b) => b.pts - a.pts)
    gains[j] = lignes[j].reduce((s, l) => s + l.pts, 0)
  }
  if (top) gains[top.j] += BONUS
  return { lignes, gains, top: top && { j: top.j, i: top.i } }
}

export const SORTS: Record<string, { nom: string; detail: string }> = {
  minus: { nom: 'Miettes', detail: 'Ton texte devient minuscule' },
  horloge: { nom: 'Sans montre', detail: 'Le chrono disparaît' },
  flou: { nom: 'Doigts gras', detail: "La case est floue" },
  envers: { nom: 'Paquet retourné', detail: "La case est à l'envers" },
  echange: { nom: 'Mélange', detail: 'Les touches A et E sont échangées' },
  double: { nom: 'Doublé', detail: 'Chaque lettre sort parfois deux fois' },
}
