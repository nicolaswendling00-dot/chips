import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { charger, lireIndex, lireMots } from './donnees'
import { PALIERS, SORTS, type Fiche, type Ligne, type Reps } from './jeu'
import { chercher, indexer, type Reponse } from './texte'
import { sons } from './son'

export function useQuestion(id: string | undefined) {
  const [q, setQ] = useState<{ id: string; fiche: Fiche; reponses: Reponse[]; mots: Set<string> } | null>(null)
  const [rate, setRate] = useState(false)
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    if (!id) return
    let vivant = true
    setRate(false)
    Promise.all([lireIndex(), charger(id), lireMots()]).then(([ix, reponses, mots]) => { if (vivant) setQ({ id, fiche: ix.find(f => f[0] === id)!, reponses, mots }) }).catch(() => vivant && setRate(true))
    return () => { vivant = false }
  }, [id, essai])
  return { q: q?.id === id ? q : null, rate, encore: () => setEssai(e => e + 1) }
}

export function useHorloge(pas = 200) {
  const [, set] = useState(0)
  useEffect(() => { const t = setInterval(() => set(x => x + 1), pas); return () => clearInterval(t) }, [pas])
}

export function Pastille({ palier }: { palier: number }) {
  const p = PALIERS[palier - 1]
  return <span className="inline-block rounded-full px-3 py-0.5 text-sm font-bold" style={{ background: p.couleur, color: p.encre }}>{p.nom}</span>
}

export function Consigne({ titre, texte }: { titre: string; texte?: string }) {
  return <header className="text-center"><p className="font-semibold">{titre}</p>{texte && <h1 className="mx-auto mt-1 max-w-[22ch] text-[clamp(1.5rem,5.5vw,2.75rem)]">{texte}</h1>}</header>
}

export function Attente({ rate, encore }: { rate: boolean; encore: () => void }) {
  return rate
    ? <div className="panneau text-center" role="alert"><p>La question n'a pas pu être chargée. Vérifie ta connexion.</p><button className="bouton plein mt-4" onClick={encore}>Réessayer</button></div>
    : <p className="text-center font-semibold" aria-live="polite">La question arrive…</p>
}

// La saisie : partagée entre les salons et le Paquet du jour.
export function Saisie({ id, reps, fin, heure, duree, sorts = [], repondre, refus, children }: {
  id: string; reps: Reps; fin: number; heure: () => number; duree: number; sorts?: string[]
  repondre: (i: number) => boolean; refus: (t: string) => void; children?: React.ReactNode
}) {
  useHorloge(150)
  const { q, rate, encore } = useQuestion(id)
  const ix = useMemo(() => q && indexer(q.reponses), [q])
  const [t, setT] = useState('')
  const [avis, setAvis] = useState<{ texte: string; ok: boolean; n: number } | null>(null)
  const champ = useRef<HTMLInputElement>(null)
  const reste = Math.max(0, fin - heure()), s = Math.ceil(reste / 1000)
  useEffect(() => { if (s <= 5 && s > 0) sons.tic() }, [s])
  useEffect(() => { champ.current?.focus() }, [q])
  const nbSorts = useRef(sorts.length)
  useEffect(() => { if (sorts.length > nbSorts.current) { sons.chips(); const x = SORTS[sorts.at(-1)!]; setAvis({ texte: `Chips ! ${x.nom} : ${x.detail.toLowerCase()}.`, ok: false, n: Date.now() }) } nbSorts.current = sorts.length }, [sorts])
  if (!q || !ix) return <Attente rate={rate} encore={encore} />
  const taper = (v: string) => {
    const ajout = v.length > t.length && v.startsWith(t) ? v.slice(t.length) : ''
    if (ajout && sorts.includes('echange')) v = t + ajout.replace(/[ae]/gi, c => ({ a: 'e', e: 'a', A: 'E', E: 'A' })[c]!)
    if (ajout.length === 1 && sorts.includes('double') && Math.random() < .35) v += ajout
    setT(v)
  }
  const valider = (e: FormEvent) => {
    e.preventDefault()
    champ.current?.focus()
    const v = t.trim()
    if (!v || !reste) return
    const i = chercher(v, ix, !!q.fiche[4], q.mots)
    if (i < 0) { sons.non(); refus(v); setAvis({ texte: `« ${v} » n'est pas dans le paquet.`, ok: false, n: Date.now() }); champ.current?.select(); return }
    const r = q.reponses[i]
    if (reps.some(x => x[0] === i)) setAvis({ texte: `Tu as déjà « ${r[0]} ».`, ok: false, n: Date.now() })
    else if (repondre(i)) { sons.bon(r[1]); setAvis({ texte: `${r[0]} : ${PALIERS[r[1] - 1].points.toLocaleString('fr')} points`, ok: true, n: Date.now() }) }
    setT('')
  }
  const style = { fontSize: sorts.includes('minus') ? '.4rem' : undefined, filter: sorts.includes('flou') ? 'blur(5px)' : undefined, transform: sorts.includes('envers') ? 'rotate(180deg)' : undefined }
  return (
    <div className="grid gap-5">
      <div className="panneau entre">
        <div className="flex items-center gap-4">
          <div className="h-4 flex-1 overflow-hidden rounded-full bg-brume">{!sorts.includes('horloge') && <div className="h-full origin-left rounded-full" style={{ background: s <= 5 ? 'var(--color-rouge)' : 'var(--color-nuit)', transform: `scaleX(${Math.min(1, reste / duree / 1000)})`, transition: 'transform .15s linear' }} />}</div>
          <span className="w-[2ch] text-right text-2xl font-extrabold tabular-nums" aria-label="Secondes restantes">{sorts.includes('horloge') ? '?' : s}</span>
        </div>
        <form onSubmit={valider} className="mt-4 flex gap-2">
          <input ref={champ} className="champ" style={style} value={t} onChange={e => taper(e.target.value)} placeholder="Ta réponse" aria-label="Ta réponse" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="send" maxLength={60} />
          <button className="bouton vif" aria-label="Valider la réponse"><Check aria-hidden /></button>
        </form>
        <p key={avis?.n} className={`mt-3 min-h-6 font-semibold ${avis ? (avis.ok ? 'entre' : 'non text-rouge') : ''}`} aria-live="polite">{avis?.texte ?? 'Écris une réponse et valide. Une erreur ne coûte rien.'}</p>
        {children}
      </div>
      <ul className="grid gap-2" aria-label="Tes réponses">
        {[...reps].reverse().map(([i]) => <li key={i} className="croque flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2"><strong>{q.reponses[i][0]}</strong><span className="flex items-center gap-3"><Pastille palier={q.reponses[i][1]} /><span className="tabular-nums">{PALIERS[q.reponses[i][1] - 1].points.toLocaleString('fr')}</span></span></li>)}
      </ul>
    </div>
  )
}

export function MesLignes({ id, lignes, refuses }: { id: string; lignes: Ligne[]; refuses: string[] }) {
  const { q } = useQuestion(id)
  if (!q) return <p>Chargement des réponses…</p>
  const lien = `https://github.com/nicolaswendling00-dot/chips/issues/new?title=${encodeURIComponent('Réponse à ajouter : ' + q.fiche[2])}&body=${encodeURIComponent('Réponses refusées : ' + refuses.join(', '))}`
  const oubliees = q.reponses.map((r, i) => [r, i] as const).filter(([r, i]) => r[1] === 1 && !lignes.some(l => l.i === i)).slice(0, 3).map(x => x[0][0])
  const rares = q.reponses.filter(r => r[1] >= 4)
  const perle = rares.length ? rares[(id.length * 7) % Math.min(rares.length, 40)][0] : null
  return (
    <div>
      <h2 className="text-2xl">Tes réponses</h2>
      {lignes.length ? <ul className="mt-3 grid gap-2">{lignes.map(l => <li key={l.i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl bg-brume px-4 py-2"><strong>{q.reponses[l.i][0]}</strong><span className="flex items-center gap-3">{l.chips > 1 && <span className="font-bold text-rouge">Chips ! à {l.chips}</span>}<Pastille palier={q.reponses[l.i][1]} /><span className="font-bold tabular-nums">{l.pts.toLocaleString('fr')}</span></span></li>)}</ul> : <p className="mt-2">Aucune réponse cette fois.</p>}
      {oubliees.length > 0 && <p className="mt-4">Tu aurais pu dire : {oubliees.join(', ')}{perle && `. Et tout au fond du paquet : ${perle}`}.</p>}
      {refuses.length > 0 && <p className="mt-2">Refusées : {refuses.join(', ')}. <a className="font-bold underline" href={lien} target="_blank" rel="noreferrer">Signaler une réponse juste</a></p>}
    </div>
  )
}
