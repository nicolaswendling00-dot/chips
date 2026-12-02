import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Check, Copy, Crown, Send, Share2, Volume2, VolumeX, WifiOff, X } from 'lucide-react'
import { charger, garder, lireIndex, monId, retrouver } from './donnees'
import { alea, BONUS, compter, PACKS, PALIERS, SORTS, tirer, type Bilan, type Fiche, type Ligne, type Reps } from './jeu'
import { ecouterAnnonces, nouveauCode, Salon, type Annonce, type Etat, type Look, type Vue } from './salon'
import { Attente, Consigne, MesLignes, Pastille, Saisie, useHorloge, useQuestion } from './Manche'
import { CHAPEAUX, COULEURS, Mascotte, VISAGES } from './Mascotte'
import { acquis, gagner, SUCCES } from './succes'
import { sons } from './son'

type Page = 'accueil' | 'regles' | 'perso' | 'trouver' | 'jour' | 'salon'
const nombre = (n: number) => n.toLocaleString('fr')

export default function App() {
  const [page, setPage] = useState<Page>('accueil')
  const [nom, setNom] = useState(() => retrouver('nom', ''))
  const [look, setLook] = useState<Look>(() => retrouver<Look>('look', [Math.floor(Math.random() * 6), 0, 0]))
  const [vue, setVue] = useState<Vue | null>(null)
  const [erreur, setErreur] = useState('')
  const [attente, setAttente] = useState('')
  const [code, setCode] = useState(() => location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))
  const [son, setSon] = useState(() => retrouver('son', true))
  const salon = useRef<Salon | null>(null)
  useEffect(() => garder('nom', nom), [nom])
  useEffect(() => garder('look', look), [look])
  useEffect(() => garder('son', son), [son])
  useEffect(() => { document.querySelector('h1')?.scrollIntoView?.({ block: 'nearest' }); scrollTo(0, 0) }, [page])

  const entrer = async (c: string, creer: null | { rapide: boolean }) => {
    if (!nom.trim()) { setErreur('Choisis un pseudo avant de jouer.'); document.getElementById('pseudo')?.focus(); return }
    setErreur('')
    salon.current?.quitter()
    const id = await monId()
    history.replaceState(null, '', '#' + c)
    setVue(null)
    setPage('salon')
    salon.current = new Salon(c, id, nom.trim(), look, creer, v => {
      setVue(v)
      if (v.erreur && !v.etat) { setErreur(v.erreur); sortir(false) }
      else if (v.erreur.includes('retiré')) { setErreur(v.erreur); sortir(false) }
    })
    setVue(salon.current.vue)
  }
  const sortir = (dire = true) => { if (dire) { salon.current?.quitter(); setErreur('') } salon.current = null; setVue(null); history.replaceState(null, '', location.pathname); setPage('accueil') }
  const rapide = () => {
    if (!nom.trim()) { setErreur('Choisis un pseudo avant de jouer.'); document.getElementById('pseudo')?.focus(); return }
    setAttente('On cherche une partie…')
    let l: Annonce[] = []
    const stop = ecouterAnnonces(x => { l = x })
    setTimeout(() => { stop(); setAttente(''); const s = l.filter(a => a.rapide && a.n < a.max).sort((a, b) => b.n - a.n)[0]; entrer(s?.code ?? nouveauCode(), s ? null : { rapide: true }) }, 4500)
  }
  const rejoindre = (e: FormEvent) => { e.preventDefault(); if (code.length !== 4) { setErreur('Le code du salon a quatre lettres.'); return } entrer(code, null) }

  if (page === 'salon' && vue) return <EcranSalon vue={vue} salon={salon.current!} sortir={() => sortir()} son={son} setSon={setSon} />
  if (page === 'regles') return <Cadre retour={() => setPage('accueil')}><Regles /></Cadre>
  if (page === 'perso') return <Cadre retour={() => setPage('accueil')}><Perso look={look} setLook={setLook} /></Cadre>
  if (page === 'trouver') return <Cadre retour={() => setPage('accueil')}><Trouver entrer={c => entrer(c, null)} erreur={erreur} /></Cadre>
  if (page === 'jour') return <Cadre retour={() => setPage('accueil')}><Jour /></Cadre>
  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl items-center gap-x-12 gap-y-8 px-5 py-8 lg:grid-cols-2">
      <div>
        <div className="flex items-end gap-3"><h1 className="whitespace-nowrap text-[clamp(4rem,10vw,8rem)] leading-[.85]">Chips !</h1><button onClick={() => setPage('perso')} aria-label="Personnaliser ma chips" className="shrink-0 transition-transform hover:-rotate-6"><Mascotte look={look} taille={84} /></button></div>
        <p className="mt-5 max-w-[34ch] text-xl font-medium">Trouve des réponses rares. Même réponse qu'un ami ? Chips ! Vous partagez les points.</p>
        <Paquets />
      </div>
      <div className="panneau entre">
        <h2 className="text-3xl">Jouer</h2>
        <label htmlFor="pseudo" className="mt-4 block font-semibold">Ton pseudo</label>
        <div className="mt-1 flex gap-2"><input id="pseudo" className="champ" value={nom} onChange={e => setNom(e.target.value.slice(0, 16))} placeholder="Camille" autoComplete="nickname" aria-describedby="erreur" /><button className="bouton doux" onClick={() => setPage('perso')}>Décorer</button></div>
        <p id="erreur" className="min-h-6 pt-1 font-semibold text-rouge" role="alert">{erreur}</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="bouton vif" disabled={!!attente} onClick={() => entrer(nouveauCode(), { rapide: false })}>Créer un salon</button>
          <button className="bouton plein" disabled={!!attente} onClick={() => setPage('trouver')}>Trouver un salon</button>
        </div>
        <form onSubmit={rejoindre} className="mt-2 flex gap-2"><input className="champ text-center tracking-widest uppercase" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="Code" aria-label="Code du salon, quatre lettres" autoComplete="off" /><button className="bouton doux" disabled={!!attente}>Rejoindre</button></form>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button className="bouton bg-sel" disabled={!!attente} onClick={rapide}>{attente || 'Partie rapide'}</button>
          <button className="bouton bg-sel" disabled={!!attente} onClick={() => setPage('jour')}>Paquet du jour</button>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button className="min-h-11 font-bold underline" onClick={() => setPage('regles')}>Comment jouer</button>
          <BoutonSon son={son} setSon={setSon} />
        </div>
      </div>
      <footer className="text-sm lg:col-span-2">Photos : NeoBatfreak (CC BY-SA 4.0), Ralff Nestor Nacor (CC BY-SA 4.0), Goddards Pies Limited (CC BY-SA 4.0), usembassynewzealand (CC0), Charles Haynes (CC BY-SA 2.0). Données : Wikidata, Wikipédia, Lexique 3.83, INSEE.</footer>
    </main>
  )
}

function BoutonSon({ son, setSon }: { son: boolean; setSon: (b: boolean) => void }) {
  return <button className="bouton doux" onClick={() => setSon(!son)} aria-pressed={son}>{son ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}{son ? 'Son activé' : 'Son coupé'}</button>
}
function Cadre({ retour, children }: { retour: () => void; children: React.ReactNode }) {
  return <main className="mx-auto max-w-3xl px-5 py-6"><button className="bouton bg-sel2 mb-6" onClick={retour}><ArrowLeft size={20} aria-hidden />Accueil</button>{children}</main>
}

// Les cinq parfums : on touche une photo, on voit un exemple.
const EXEMPLES = ['pomme', 'cerise', 'grenade', 'kumquat', 'ramboutan']
function Paquets() {
  const [k, setK] = useState(0)
  return (
    <div className="mt-7">
      <div className="grid grid-cols-5 gap-2">
        {PALIERS.map((p, i) => <button key={p.nom} onClick={() => setK(i)} aria-pressed={k === i} aria-label={`${p.nom}, ${p.points} points`} className="relative aspect-[3/4] overflow-hidden rounded-2xl transition-transform hover:-translate-y-1" style={{ transform: k === i ? 'translateY(-8px)' : undefined }}><img src={`./photos/${p.photo}.jpg`} alt="" width="200" height="266" className="h-full w-full object-cover" /><span className="absolute inset-x-0 bottom-0 truncate px-1 py-1 text-center text-xs font-bold sm:text-sm" style={{ background: p.couleur, color: p.encre }}>{p.nom}</span></button>)}
      </div>
      <p className="mt-4 text-lg" aria-live="polite">{PALIERS[k].nom}, <strong>{nombre(PALIERS[k].points)} points</strong> : pour un fruit, « {EXEMPLES[k]} ».</p>
    </div>
  )
}

function Regles() {
  return (
    <div className="panneau grid gap-7">
      <h1 className="text-4xl">Comment jouer</h1>
      <section><h2 className="text-2xl">Une manche</h2><p className="mt-2">Une consigne apparaît, par exemple « Cite un fruit ». Écris autant de réponses que tu peux avant la fin du temps. Les petites fautes sont pardonnées et une erreur ne coûte rien.</p></section>
      <section><h2 className="text-2xl">Les parfums</h2><p className="mt-2">Plus ta réponse est rare, plus elle rapporte.</p><ul className="mt-3 grid gap-2">{PALIERS.map((p, i) => <li key={p.nom} className="flex items-center justify-between rounded-2xl bg-brume px-4 py-2"><Pastille palier={i + 1} /><span>{EXEMPLES[i]}</span><strong className="tabular-nums">{nombre(p.points)}</strong></li>)}</ul></section>
      <section><h2 className="text-2xl">Chips !</h2><p className="mt-2">Si plusieurs joueurs donnent la même réponse, ils se partagent ses points. La meilleure réponse trouvée par un seul joueur gagne {BONUS} points de plus.</p></section>
      <section><h2 className="text-2xl">Les malédictions</h2><p className="mt-2">L'hôte peut les activer. Faire chips te gêne alors jusqu'à la fin de la manche.</p><ul className="mt-2 list-disc pl-5">{Object.values(SORTS).map(s => <li key={s.nom}><strong>{s.nom}</strong> : {s.detail.toLowerCase()}</li>)}</ul></section>
      <section><h2 className="text-2xl">À savoir</h2><p className="mt-2">Jusqu'à 20 joueurs par salon, sans compte. Tu peux arriver en cours de partie, et si ta page se ferme, rouvre le lien pour retrouver ta place. Les messages passent par des relais publics : n'écris rien de privé dans le chat.</p></section>
    </div>
  )
}

function Perso({ look, setLook }: { look: Look; setLook: (l: Look) => void }) {
  const a = acquis()
  const choix = 'rounded-2xl p-1 transition-transform hover:scale-105 disabled:opacity-35'
  const fond = (b: boolean) => ({ background: b ? 'var(--color-sel)' : 'var(--color-brume)' })
  return (
    <div className="panneau">
      <div className="flex items-center gap-4"><Mascotte look={look} taille={110} titre="Ta chips" /><h1 className="text-4xl">Ma chips</h1></div>
      <h2 className="mt-6 text-xl">Couleur</h2><div className="mt-2 flex flex-wrap gap-2">{COULEURS.map((c, i) => <button key={c} aria-label={`Couleur ${i + 1}`} aria-pressed={look[0] === i} className={choix} style={fond(look[0] === i)} onClick={() => setLook([i, look[1], look[2]])}><Mascotte look={[i, look[1], 0]} taille={52} /></button>)}</div>
      <h2 className="mt-6 text-xl">Visage</h2><div className="mt-2 flex flex-wrap gap-2">{Array.from({ length: VISAGES }, (_, i) => <button key={i} aria-label={`Visage ${i + 1}`} aria-pressed={look[1] === i} className={choix} style={fond(look[1] === i)} onClick={() => setLook([look[0], i, look[2]])}><Mascotte look={[look[0], i, 0]} taille={52} /></button>)}</div>
      <h2 className="mt-6 text-xl">Chapeau</h2>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">{CHAPEAUX.map((c, i) => { const s = SUCCES[i - 1], ok = !s || a.includes(s[0]); return <li key={c}><button disabled={!ok} aria-pressed={look[2] === i} onClick={() => setLook([look[0], look[1], i])} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left disabled:opacity-60" style={fond(look[2] === i)}><Mascotte look={[look[0], look[1], i]} taille={52} /><span><strong className="block">{c}</strong>{s ? s[2] : 'Simple et croustillant'}</span></button></li> })}</ul>
    </div>
  )
}

function Trouver({ entrer, erreur }: { entrer: (c: string) => void; erreur: string }) {
  const [l, setL] = useState<Annonce[] | null>(null)
  useEffect(() => { const t = setTimeout(() => setL(x => x ?? []), 5000), s = ecouterAnnonces(x => setL([...x])); return () => { clearTimeout(t); s() } }, [])
  return (
    <div className="panneau"><h1 className="text-4xl">Trouver un salon</h1><p className="min-h-6 font-semibold text-rouge" role="alert">{erreur}</p>
      {!l ? <p aria-live="polite">On regarde qui joue…</p> : !l.length ? <p>Aucun salon ouvert à tous pour le moment. Crée le tien et ouvre-le, ou lance une partie rapide.</p> :
        <ul className="grid gap-2">{l.map(s => <li key={s.code} className="flex items-center justify-between gap-3 rounded-2xl bg-brume px-4 py-2"><span><strong>{s.code}</strong>, {PACKS[s.pack]?.nom ?? 'Classiques'}, {s.n} sur {s.max}</span><button className="bouton plein" disabled={s.n >= s.max} onClick={() => entrer(s.code)}>Rejoindre</button></li>)}</ul>}
    </div>
  )
}

// ---------- salon ----------
function EcranSalon({ vue, salon, sortir, son, setSon }: { vue: Vue; salon: Salon; sortir: () => void; son: boolean; setSon: (b: boolean) => void }) {
  const e = vue.etat
  const [refuses, setRefuses] = useState<string[]>([])
  const cle = e ? `${e.partie}.${e.manche}` : ''
  useEffect(() => setRefuses([]), [cle])
  useEffect(() => { scrollTo(0, 0); if (e?.phase === 'manche') sons.depart(); if (e?.phase === 'bilan') sons.fin() }, [e?.phase])
  const [neufs, setNeufs] = useState<string[]>([])
  useEffect(() => {
    if (!e) return
    const moi = e.joueurs[vue.moi], multi = Object.keys(e.joueurs).length > 1
    if (!moi || !multi) return
    const k: Parameters<typeof gagner> = []
    if (e.phase === 'bilan' && e.bilan) {
      const l = e.bilan.lignes[vue.moi] ?? []
      if (l.length >= 10) k.push('dix')
      if (!l.length) k.push('aucune')
      if (l.filter(x => x.chips > 1).length >= 3) k.push('chips')
      if (moi.caviars) k.push('caviar')
    }
    if (e.phase === 'fin') {
      const max = Math.max(...Object.values(e.joueurs).map(j => j.score))
      if (moi.score === max && max) k.push('victoire')
      if (!moi.chips && moi.score) k.push('seul')
      if (moi.score >= 25000) k.push('mille')
    }
    const n = gagner(...k)
    if (n.length) setNeufs(n)
  }, [e?.phase])
  if (!e) return <main className="grid min-h-dvh place-items-center px-5"><div className="text-center"><h1 className="text-4xl">Salon {salon.code}</h1><p className="mt-3" aria-live="polite">{vue.ouvert ? "On attend la réponse de l'hôte…" : 'Connexion…'}</p><button className="bouton plein mt-5" onClick={sortir}>Annuler</button></div></main>
  const moi = e.joueurs[vue.moi], hote = e.hote === vue.moi, heure = () => salon.heure
  return (
    <main className="mx-auto max-w-6xl px-5 py-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <button className="bouton bg-sel2" onClick={sortir}><ArrowLeft size={20} aria-hidden />Quitter</button>
        {!vue.ouvert && <p className="flex items-center gap-2 font-bold text-rouge" role="alert"><WifiOff size={20} aria-hidden />Reconnexion…</p>}
        <BoutonSon son={son} setSon={setSon} />
      </div>
      {neufs.length > 0 && <div className="panneau croque mb-5 flex items-center justify-between gap-3" role="status"><p><strong>Succès débloqué : {neufs.join(', ')}.</strong> Un nouveau chapeau t'attend.</p><button className="bouton doux" aria-label="Fermer" onClick={() => setNeufs([])}><X size={20} aria-hidden /></button></div>}
      {vue.erreur && <p className="mb-4 font-bold text-rouge" role="alert">{vue.erreur}</p>}
      {e.phase === 'salon' && <Attendre e={e} salon={salon} vue={vue} hote={hote} />}
      {(e.phase === 'pret' || e.phase === 'manche') && <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        <div className="grid content-start gap-5">
          <Titre e={e} />
          {e.phase === 'pret' ? <Compte fin={e.fin} heure={heure} /> :
            <Saisie key={cle} id={e.qids[e.manche]} reps={vue.mesReps} fin={e.fin} heure={heure} duree={e.reglages.duree} sorts={moi?.sorts} repondre={i => salon.repondre(i)} refus={t => setRefuses(r => r.includes(t) ? r : [...r, t].slice(-12))}>
              {!e.rapide && <button className="bouton doux mt-3 w-full" disabled={moi?.fini} onClick={() => salon.terminer()}>{moi?.fini ? 'On attend les autres' : "Je n'ai plus d'idée"}</button>}
            </Saisie>}
        </div>
        <Joueurs e={e} salon={salon} moi={vue.moi} />
      </div>}
      {e.phase === 'bilan' && e.bilan && <VueBilan e={e} b={e.bilan} vue={vue} salon={salon} hote={hote} refuses={refuses} heure={heure} />}
      {e.phase === 'fin' && <Fin e={e} vue={vue} salon={salon} hote={hote} heure={heure} />}
    </main>
  )
}
function Titre({ e }: { e: Etat }) {
  const { q, rate, encore } = useQuestion(e.qids[e.manche])
  return q ? <Consigne titre={`Manche ${e.manche + 1} sur ${e.qids.length}`} texte={q.fiche[2]} /> : <Attente rate={rate} encore={encore} />
}
function Compte({ fin, heure }: { fin: number; heure: () => number }) {
  useHorloge()
  const s = Math.max(1, Math.ceil((fin - heure()) / 1000))
  useEffect(() => { if (s <= 3) sons.tic() }, [s])
  return <p key={s} className="croque text-center text-[clamp(5rem,20vw,9rem)] leading-none font-extrabold tabular-nums" aria-live="polite">{Math.min(s, 4)}</p>
}
function Joueurs({ e, salon, moi, scores = false }: { e: Etat; salon: Salon; moi: string; scores?: boolean }) {
  const l = Object.entries(e.joueurs).sort((a, b) => scores ? b[1].score - a[1].score : 0)
  return <aside className="panneau self-start"><h2 className="text-xl">Joueurs</h2><ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-1">{l.map(([k, j]) => <li key={k} className={`flex items-center gap-2 ${salon.present(k) ? '' : 'opacity-40'}`}><Mascotte look={j.look} taille={40} /><span className="min-w-0"><strong className="block truncate">{j.nom}{k === moi && ' (toi)'}</strong><span className="block text-sm">{scores ? nombre(j.score) : j.fini ? 'A fini' : `${j.nb} ${j.nb > 1 ? 'réponses' : 'réponse'}`}</span></span></li>)}</ul></aside>
}

function Attendre({ e, salon, vue, hote }: { e: Etat; salon: Salon; vue: Vue; hote: boolean }) {
  useHorloge(500)
  const [copie, setCopie] = useState('')
  const [index, setIndex] = useState<Fiche[]>([])
  useEffect(() => { lireIndex().then(setIndex).catch(() => {}) }, [])
  const lien = location.origin + location.pathname + '#' + e.code
  const partager = async () => { try { if (navigator.share) await navigator.share({ title: 'Chips !', text: `Rejoins mon salon ${e.code}`, url: lien }); else { await navigator.clipboard.writeText(lien); setCopie('Lien copié') } } catch { setCopie('Partage annulé') } }
  const r = e.reglages, opt = 'champ !min-h-12 !text-base'
  const reste = e.rapide && e.fin ? Math.max(0, Math.ceil((e.fin - salon.heure) / 1000)) : 0
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="panneau">
        <h1 className="text-4xl">Salon {e.code}</h1>
        <p className="mt-2">{e.rapide ? `La partie commence ${reste ? `dans ${reste} s` : 'tout de suite'}.` : 'Donne le code ou le lien à tes amis.'}</p>
        {!e.rapide && <div className="mt-4 flex flex-wrap gap-2"><button className="bouton vif" onClick={partager}><Share2 size={20} aria-hidden />Inviter</button><button className="bouton doux" onClick={() => navigator.clipboard.writeText(e.code).then(() => setCopie('Code copié'), () => setCopie('Copie impossible'))}><Copy size={20} aria-hidden />Copier le code</button></div>}
        <p className="min-h-6 pt-1 font-semibold" aria-live="polite">{copie}</p>
        <h2 className="mt-2 text-2xl">Joueurs</h2>
        <ul className="mt-3 grid gap-2">{Object.entries(e.joueurs).map(([k, j]) => <li key={k} className={`entre flex items-center gap-3 rounded-2xl bg-brume px-3 py-2 ${salon.present(k) ? '' : 'opacity-40'}`}><Mascotte look={j.look} taille={48} /><strong className="min-w-0 flex-1 truncate">{j.nom}{k === vue.moi && ' (toi)'}{j.bot && ', robot'}</strong>{k === e.hote && <Crown size={20} aria-label="Hôte" />}{hote && k !== vue.moi && !j.bot && <button className="grid size-11 place-items-center rounded-full" aria-label={`Retirer ${j.nom}`} onClick={() => salon.exclure(k)}><X size={20} aria-hidden /></button>}</li>)}</ul>
      </section>
      <section className="panneau">
        <h2 className="text-2xl">Réglages</h2>
        <fieldset disabled={!hote || e.rapide} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="font-semibold sm:col-span-2">Questions<select className={opt} value={r.pack} onChange={x => salon.regler({ pack: x.target.value })}>{Object.entries(PACKS).map(([k, p]) => <option key={k} value={k}>{p.nom}</option>)}</select><span className="mt-1 block font-normal">{PACKS[r.pack]?.detail}{index.length > 0 && `, ${tirer(index, r.pack, 9999, []).length} questions`}</span></label>
          <label className="font-semibold">Manches<select className={opt} value={r.manches} onChange={x => salon.regler({ manches: +x.target.value })}>{[3, 5, 7, 10, 15].map(n => <option key={n}>{n}</option>)}</select></label>
          <label className="font-semibold">Durée<select className={opt} value={r.duree} onChange={x => salon.regler({ duree: +x.target.value })}>{[20, 30, 45, 60, 90].map(n => <option key={n} value={n}>{n} secondes</option>)}</select></label>
          <label className="font-semibold">Malédictions<select className={opt} value={r.sorts} onChange={x => salon.regler({ sorts: x.target.value as any })}><option value="non">Aucune</option><option value="oui">Une par manche</option><option value="tous">À chaque chips</option></select></label>
          <label className="font-semibold">Joueurs au plus<select className={opt} value={r.max} onChange={x => salon.regler({ max: +x.target.value })}>{[2, 4, 6, 8, 10, 15, 20].map(n => <option key={n}>{n}</option>)}</select></label>
          <label className="flex min-h-11 items-center gap-3 font-semibold sm:col-span-2"><input type="checkbox" className="size-6 accent-black" checked={r.public} onChange={x => salon.regler({ public: x.target.checked })} />Salon ouvert à tous</label>
        </fieldset>
        {!e.rapide && (hote ? <button className="bouton vif mt-5 w-full text-lg" onClick={() => salon.commencer()}>Commencer</button> : <p className="mt-5 font-semibold">L'hôte lance la partie quand tout le monde est là.</p>)}
        <Chat vue={vue} salon={salon} />
      </section>
    </div>
  )
}
function Chat({ vue, salon }: { vue: Vue; salon: Salon }) {
  const [t, setT] = useState('')
  const [cache, setCache] = useState(() => retrouver('sanschat', false))
  const bas = useRef<HTMLUListElement>(null)
  useEffect(() => { bas.current?.scrollTo(0, 9e9) }, [vue.chat])
  if (cache) return <button className="mt-5 min-h-11 font-bold underline" onClick={() => { setCache(false); garder('sanschat', false) }}>Afficher le chat</button>
  return (
    <div className="mt-6"><div className="flex items-center justify-between"><h2 className="text-xl">Chat</h2><button className="min-h-11 font-bold underline" onClick={() => { setCache(true); garder('sanschat', true) }}>Masquer</button></div>
      <ul ref={bas} className="max-h-36 overflow-y-auto" aria-live="polite">{vue.chat.length ? vue.chat.map(m => <li key={m.n} className="break-words"><strong>{m.nom} :</strong> {m.texte}</li>) : <li>Personne n'a encore parlé.</li>}</ul>
      <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); salon.dire(t); setT('') }}><input className="champ" value={t} onChange={e => setT(e.target.value.slice(0, 140))} placeholder="Message" aria-label="Message" /><button className="bouton doux" aria-label="Envoyer"><Send size={20} aria-hidden /></button></form>
    </div>
  )
}

function VueBilan({ e, b, vue, salon, hote, refuses, heure }: { e: Etat; b: Bilan; vue: Vue; salon: Salon; hote: boolean; refuses: string[]; heure: () => number }) {
  useHorloge(500)
  const id = e.qids[e.manche], { q } = useQuestion(id)
  const best: (Ligne & { j: string })[] = q ? Object.entries(b.lignes).flatMap(([j, l]) => l.map(x => ({ ...x, j }))).sort((a, c) => c.pts - a.pts).slice(0, 5) : []
  const chips = new Map<number, string[]>()
  for (const [j, l] of Object.entries(b.lignes)) for (const x of l) if (x.chips > 1) chips.set(x.i, [...(chips.get(x.i) ?? []), e.joueurs[j]?.nom ?? 'Parti'])
  const derniere = e.manche + 1 >= e.qids.length
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
      <div className="grid content-start gap-5">
        <Titre e={e} />
        <section className="panneau"><h2 className="text-2xl">Les meilleures</h2>
          {!q ? <p>Chargement…</p> : best.length ? <ol className="mt-3 grid gap-2">{best.map((x, k) => <li key={x.j + x.i} className="croque flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-brume px-4 py-2" style={{ animationDelay: `${(best.length - k) * .35}s` }}><Mascotte look={e.joueurs[x.j]?.look ?? [0, 0, 0]} taille={40} /><span className="min-w-0 flex-1"><strong className="block">{q.reponses[x.i][0]}</strong>{e.joueurs[x.j]?.nom ?? 'Parti'}{b.top?.j === x.j && b.top.i === x.i && `, meilleure de la manche, ${BONUS} points de plus`}</span><Pastille palier={q.reponses[x.i][1]} /><strong className="tabular-nums">{nombre(x.pts)}</strong></li>)}</ol> : <p className="mt-2">Personne n'a trouvé de réponse.</p>}
          {q && chips.size > 0 && <><h3 className="mt-5 text-xl">Chips !</h3><ul className="mt-2 grid gap-1">{[...chips].map(([i, l]) => <li key={i}><strong>{q.reponses[i][0]}</strong> : {l.join(', ')}</li>)}</ul></>}
        </section>
        <section className="panneau"><MesLignes id={id} lignes={b.lignes[vue.moi] ?? []} refuses={refuses} /></section>
      </div>
      <div className="grid content-start gap-5">
        {hote && <button className="bouton vif w-full" onClick={() => salon.suivante()}>{derniere ? 'Voir le classement' : 'Manche suivante'}</button>}
        {!hote && <p className="text-center font-semibold">{derniere ? 'Classement' : 'Manche suivante'} dans {Math.max(0, Math.ceil((e.fin - heure()) / 1000))} s au plus</p>}
        <Joueurs e={e} salon={salon} moi={vue.moi} scores />
        <div className="panneau"><Chat vue={vue} salon={salon} /></div>
      </div>
    </div>
  )
}
function Fin({ e, vue, salon, hote, heure }: { e: Etat; vue: Vue; salon: Salon; hote: boolean; heure: () => number }) {
  useHorloge(500)
  const l = Object.entries(e.joueurs).sort((a, b) => b[1].score - a[1].score)
  const ex = l.filter(x => x[1].score === l[0]?.[1].score)
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <h1 className="text-center text-[clamp(2rem,7vw,4rem)]">{ex.length > 1 ? 'Égalité parfaite !' : `${l[0]?.[1].nom} gagne !`}</h1>
      <div className="flex justify-center gap-4">{ex.slice(0, 3).map(([k, j]) => <span key={k} className="croque"><Mascotte look={j.look} taille={150} titre={j.nom} /></span>)}</div>
      <section className="panneau"><h2 className="text-2xl">Classement</h2><ol className="mt-3 grid gap-2">{l.map(([k, j], i) => <li key={k} className="entre flex items-center gap-3 rounded-2xl bg-brume px-4 py-2" style={{ animationDelay: `${i * .08}s` }}><strong className="w-[2ch] tabular-nums">{i + 1}</strong><Mascotte look={j.look} taille={44} /><strong className="min-w-0 flex-1 truncate">{j.nom}</strong><span className="text-sm">{j.chips} chips</span><strong className="tabular-nums">{nombre(j.score)}</strong></li>)}</ol>
        {e.rapide ? <p className="mt-4">Nouvelle partie dans {Math.max(0, Math.ceil((e.fin - heure()) / 1000))} s.</p> : hote ? <div className="mt-5 grid gap-2 sm:grid-cols-2"><button className="bouton vif" onClick={() => salon.commencer()}>Rejouer</button><button className="bouton doux" onClick={() => salon.retourSalon()}>Retour au salon</button></div> : <p className="mt-4">L'hôte peut relancer une partie.</p>}
        <Chat vue={vue} salon={salon} />
      </section>
    </div>
  )
}

// ---------- Paquet du jour ----------
type Partie = { jour: string; ids: string[]; reps: Reps[]; scores: number[]; etape: number }
const jourParis = (d = new Date()) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(d)
const DUREE_JOUR = 30
function Jour() {
  const auj = jourParis()
  const [p, setP] = useState<Partie | null>(() => { const x = retrouver<Partie | null>('jour', null); return x?.jour === auj ? x : null })
  const [phase, setPhase] = useState<'debut' | 'pret' | 'manche' | 'bilan'>(() => (p && p.reps.length > p.etape ? 'bilan' : 'debut'))
  const [fin, setFin] = useState(0)
  const [reps, setReps] = useState<Reps>([])
  const [refuses, setRefuses] = useState<string[]>([])
  const [erreur, setErreur] = useState('')
  const [copie, setCopie] = useState('')
  const ref = useRef<Reps>([])
  useHorloge(300)
  const ecrire = (x: Partie) => { garder('jour', x); setP(x) }
  const lancer = async (etape: number) => {
    try {
      let x = p
      if (!x) {
        const ix = await lireIndex(), g = [...auj].reduce((s, c) => (s * 31 + c.charCodeAt(0)) | 0, 7)
        x = { jour: auj, ids: tirer(ix, 'melange', 3, [], alea(g)), reps: [], scores: [], etape: 0 }
      }
      ecrire({ ...x, etape }); ref.current = []; setReps([]); setRefuses([]); setPhase('pret'); setFin(Date.now() + 4000)
    } catch { setErreur('Le Paquet du jour ne se charge pas. Vérifie ta connexion.') }
  }
  useEffect(() => {
    if (!p) return
    if (phase === 'pret' && Date.now() > fin) { setPhase('manche'); setFin(Date.now() + DUREE_JOUR * 1000); sons.depart() }
    else if (phase === 'manche' && Date.now() > fin) {
      setPhase('bilan'); sons.fin()
      charger(p.ids[p.etape]).then(f => {
        const g = compter({ moi: ref.current }, i => f[i][1]).gains.moi ?? 0
        ecrire({ ...p, reps: [...p.reps, ref.current], scores: [...p.scores, g] })
        if (p.etape === 2) { const s = retrouver('serie', { dernier: '', n: 0 }), hier = jourParis(new Date(Date.now() - 864e5)), n = s.dernier === hier ? s.n + 1 : 1; garder('serie', { dernier: auj, n }); if (n >= 3) gagner('serie') }
      }).catch(() => setErreur('La manche n\'a pas pu être comptée.'))
    }
  })
  const total = p?.scores.reduce((a, b) => a + b, 0) ?? 0
  const serie = retrouver('serie', { dernier: '', n: 0 })
  const partager = async () => { const t = `Chips ! Paquet du ${auj.split('-').reverse().join('/')} : ${nombre(total)} points. ${location.origin + location.pathname}`; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); setCopie('Score copié') } } catch { setCopie('Partage annulé') } }
  if (erreur) return <div className="panneau" role="alert"><p>{erreur}</p><button className="bouton plein mt-4" onClick={() => { setErreur(''); setPhase('debut') }}>Réessayer</button></div>
  if (phase === 'debut') return <div className="panneau"><h1 className="text-4xl">Paquet du jour</h1><p className="mt-3">Trois questions, les mêmes pour tout le monde, de nouvelles chaque nuit à minuit. Tu joues seul, {DUREE_JOUR} secondes par question.</p><button className="bouton vif mt-5" onClick={() => lancer(p?.etape ?? 0)}>Commencer</button></div>
  if (!p) return null
  const id = p.ids[p.etape]
  return (
    <div className="grid gap-5">
      <TitreJour id={id} n={p.etape} />
      {phase === 'pret' && <Compte fin={fin} heure={Date.now} />}
      {phase === 'manche' && <Saisie id={id} reps={reps} fin={fin} heure={Date.now} duree={DUREE_JOUR} refus={t => setRefuses(r => [...r, t].slice(-12))} repondre={i => { if (Date.now() > fin) return false; ref.current = [...ref.current, [i, (Date.now() - fin) / 1000 + DUREE_JOUR]]; setReps(ref.current); return true }} />}
      {phase === 'bilan' && <div className="panneau">
        <ResumeJour id={id} reps={p.reps[p.etape] ?? reps} refuses={refuses} />
        <p className="mt-5 text-xl">Total : <strong>{nombre(total)} points</strong></p>
        {p.reps.length <= p.etape ? <p>On compte…</p> : p.etape < 2 ? <button className="bouton vif mt-3" onClick={() => lancer(p.etape + 1)}>Question suivante</button> : <><p className="mt-2">À demain ! Série en cours : {serie.n} {serie.n > 1 ? 'jours' : 'jour'}.</p><button className="bouton vif mt-3" onClick={partager}><Share2 size={20} aria-hidden />Partager mon score</button><span className="ml-3" aria-live="polite">{copie && <><Check size={16} className="inline" aria-hidden /> {copie}</>}</span></>}
      </div>}
    </div>
  )
}
function TitreJour({ id, n }: { id: string; n: number }) { const { q, rate, encore } = useQuestion(id); return q ? <Consigne titre={`Question ${n + 1} sur 3`} texte={q.fiche[2]} /> : <Attente rate={rate} encore={encore} /> }
function ResumeJour({ id, reps, refuses }: { id: string; reps: Reps; refuses: string[] }) {
  const { q } = useQuestion(id)
  return q ? <MesLignes id={id} refuses={refuses} lignes={compter({ moi: reps }, i => q.reponses[i][1]).lignes.moi ?? []} /> : null
}
