import type { Look } from './salon'
export const COULEURS = ['#ffe58a', '#f4683c', '#7cc6f2', '#7fc46b', '#f29bb7', '#e0a458', '#ffffff', '#c9b6a3']
const CORPS = 'M13 56C10 33 33 19 56 22c21 3 33 18 31 36-2 20-21 29-41 27C28 83 15 75 13 56Z'
export const VISAGES = 6
export const CHAPEAUX = ['Aucun', 'Couronne', 'Toque', 'Bonnet', 'Haut-de-forme', 'Nœud', 'Casquette', 'Paille', 'Sorcier']
function Visage({ n }: { n: number }) {
  const t = { stroke: '#1c1a17', strokeWidth: 4, fill: 'none', strokeLinecap: 'round' as const }
  const yeux = n === 2 ? <path d="M34 50q5-7 10 0M58 50q5-7 10 0" {...t} /> : n === 3 ? <><path d="M33 48h12" {...t} /><circle cx="63" cy="49" r="4.5" /></> : n === 5 ? <><rect x="29" y="43" width="18" height="11" rx="4" /><rect x="54" y="43" width="18" height="11" rx="4" /><path d="M46 47h10" {...t} /></> : <><circle cx="39" cy="49" r="4.5" /><circle cx="63" cy="49" r="4.5" /></>
  const bouche = [<path d="M39 61q12 13 24 0" {...t} />, <ellipse cx="51" cy="65" rx="6" ry="8" />, <path d="M39 61q12 13 24 0Z" fill="#1c1a17" />, <path d="M40 66q12-6 24-2" {...t} />, <path d="M40 67q11-12 22 0" {...t} />, <path d="M42 64h18" {...t} />][n]
  return <>{yeux}{bouche}</>
}
function Chapeau({ n }: { n: number }) {
  switch (n) {
    case 1: return <path d="M28 26 25 4l14 10L50 1l11 13L75 4l-3 22Z" fill="#e0a100" />
    case 2: return <path d="M32 27v-9c-9-2-8-15 3-14 5-7 25-7 30 0 11-1 12 12 3 14v9Z" fill="#fff" stroke="#1c1a17" strokeWidth="2" />
    case 3: return <><path d="M26 28C26 4 74 4 75 28Z" fill="#c81e35" /><rect x="22" y="23" width="57" height="9" rx="4.5" fill="#fff" /><circle cx="50" cy="7" r="6" fill="#fff" /></>
    case 4: return <><rect x="33" y="0" width="34" height="25" fill="#1c1a17" /><rect x="33" y="17" width="34" height="6" fill="#c81e35" /><rect x="22" y="23" width="56" height="6" rx="3" fill="#1c1a17" /></>
    case 5: return <path d="M50 20 30 9v20l20-9 20 9V9Z" fill="#c81e35" />
    case 6: return <path d="M28 27C28 6 72 6 74 26l20 1c2 5-4 6-10 6H28Z" fill="#1f6fb2" />
    case 7: return <><path d="M32 25C32 5 68 5 70 25Z" fill="#e8c46a" /><ellipse cx="51" cy="26" rx="36" ry="6" fill="#d8ae48" /></>
    case 8: return <><path d="M34 25 56 0l12 25Z" fill="#2c4a7c" /><ellipse cx="51" cy="26" rx="34" ry="6" fill="#223a61" /></>
    default: return null
  }
}
export function Mascotte({ look, taille = 56, titre }: { look: Look; taille?: number; titre?: string }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 100 100" role={titre ? 'img' : undefined} aria-label={titre} aria-hidden={titre ? undefined : true} className="shrink-0">
      <path d={CORPS} fill={COULEURS[look[0] % COULEURS.length]} stroke="#1c1a17" strokeWidth="3" />
      <path d="M24 66c6 9 18 12 28 11" stroke="#1c1a17" strokeOpacity=".18" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Visage n={look[1] % VISAGES} />
      <Chapeau n={look[2] % CHAPEAUX.length} />
    </svg>
  )
}
