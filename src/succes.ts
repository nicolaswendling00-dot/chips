import { garder, retrouver } from './donnees'
// Chaque succès débloque le chapeau du même rang.
export const SUCCES = [
  ['victoire', 'Roi de la friture', 'Gagne une partie à plusieurs'],
  ['caviar', 'Fine bouche', 'Trouve une réponse Caviar'],
  ['dix', 'Bavard', 'Trouve dix réponses dans une manche'],
  ['aucune', 'Paquet vide', 'Finis une manche sans aucune réponse'],
  ['chips', 'Âmes sœurs', 'Fais trois fois chips dans une manche'],
  ['seul', 'Hors norme', 'Finis une partie à plusieurs sans un seul chips'],
  ['serie', 'Habitué du bar', 'Joue le Paquet du jour trois jours de suite'],
  ['mille', 'Gros mangeur', 'Marque 25 000 points dans une partie'],
] as const
export type Cle = (typeof SUCCES)[number][0]
export const acquis = () => retrouver<Cle[]>('succes', [])
export function gagner(...k: Cle[]): string[] {
  const a = acquis(), neufs = k.filter(x => !a.includes(x))
  if (neufs.length) garder('succes', [...a, ...new Set(neufs)])
  return neufs.map(x => SUCCES.find(s => s[0] === x)![1])
}
