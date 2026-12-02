import type { Fiche } from './jeu'
import type { Reponse } from './texte'
const base = import.meta.env.BASE_URL + 'data/'
const cache = new Map<string, Promise<any>>()
function lire<T>(f: string): Promise<T> {
  let p = cache.get(f)
  if (!p) {
    p = fetch(base + f).then(r => { if (!r.ok) throw Error(String(r.status)); return r.json() })
    p.catch(() => cache.delete(f))
    cache.set(f, p)
  }
  return p
}
export const lireIndex = () => lire<Fiche[]>('index.json')
export const charger = (id: string) => lire<Reponse[]>(`q/${encodeURIComponent(id)}.json`)
export const lireMots = () => lire<string[]>('mots.json').then(l => new Set(l))

export function garder<T>(k: string, v: T) { try { localStorage.setItem('chips.' + k, JSON.stringify(v)) } catch { /* stockage plein ou interdit */ } }
export function retrouver<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem('chips.' + k)!) ?? d } catch { return d } }
export const questionsVues = () => retrouver<string[]>('vues', [])
export const noterVue = (id: string) => garder('vues', [...questionsVues().filter(x => x !== id), id].slice(-150))

// Une identité par onglet : un rechargement garde la place, un second onglet est un autre joueur.
export async function monId(): Promise<string> {
  let id = sessionStorage.getItem('chips.id') ?? retrouver('id', '')
  const libre = (x: string) => new Promise<boolean>(r => navigator.locks ? navigator.locks.request('chips-' + x, { ifAvailable: true }, l => { r(!!l); return l ? new Promise(() => {}) : undefined }) : r(true))
  if (!id || !(await libre(id))) { id = 'j' + Math.random().toString(36).slice(2, 12); await libre(id) }
  sessionStorage.setItem('chips.id', id)
  garder('id', id)
  return id
}
