// Salon en ligne : un joueur (l'hôte) arbitre, les autres lui envoient leurs réponses.
// Si l'hôte disparaît, un autre joueur reprend l'arbitrage avec le dernier état connu.
import { Canal } from './mqtt'
import { compter, tirer, SORTS, type Bilan, type Reps } from './jeu'
import { charger, lireIndex, questionsVues, noterVue } from './donnees'

export type Look = [couleur: number, visage: number, chapeau: number]
export type Joueur = { nom: string; look: Look; score: number; vu: number; bot?: boolean; nb: number; fini: boolean; sorts: string[]; chips: number; caviars: number }
export type Reglages = { pack: string; manches: number; duree: number; sorts: 'non' | 'oui' | 'tous'; public: boolean; max: number }
export type Etat = {
  code: string; hote: string; terme: number; phase: 'salon' | 'pret' | 'manche' | 'bilan' | 'fin'
  joueurs: Record<string, Joueur>; exclus: string[]; reglages: Reglages; rapide: boolean
  manche: number; qids: string[]; fin: number; heure: number; bilan: Bilan | null; partie: number
}
export type Message = { nom: string; texte: string; n: number }
export type Vue = { etat: Etat | null; moi: string; ouvert: boolean; mesReps: Reps; chat: Message[]; erreur: string; decalage: number }

export const REGLAGES: Reglages = { pack: 'classiques', manches: 5, duree: 30, sorts: 'non', public: false, max: 20 }
const PRET = 4000, GRACE = 1500, ABSENT = 7000
const NOMS_BOTS = ['Frite', 'Bintje', 'Charlotte', 'Ratte', 'Monalisa', 'Agata']
const court = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const entier = (x: unknown, max: number) => Math.max(0, Math.min(max, Math.floor(Number(x) || 0)))
const look = (l: any): Look => [entier(l?.[0], 20), entier(l?.[1], 20), entier(l?.[2], 20)]

export function nouveauCode() {
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ'
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), x => L[x % L.length]).join('')
}

export type Annonce = { code: string; n: number; max: number; pack: string; phase: string; rapide: boolean; vu: number }
export function ecouterAnnonces(change: (l: Annonce[]) => void) {
  const m = new Map<string, Annonce>()
  const c = new Canal('annonces', a => {
    if (!/^[A-Z]{4}$/.test(a?.code)) return
    m.set(a.code, { code: a.code, n: entier(a.n, 20), max: entier(a.max, 20), pack: court(a.pack, 20), phase: court(a.phase, 10), rapide: !!a.rapide, vu: Date.now() })
    for (const [k, v] of m) if (Date.now() - v.vu > 12000) m.delete(k)
    change([...m.values()])
  })
  return () => c.fermer()
}

export class Salon {
  vue: Vue
  private canal: Canal
  private annonces?: Canal
  private bat: number
  private dernierEtat = Date.now()
  private dernierEnvoi = 0
  private reps: Record<string, Reps> = {}
  private plansBots: Record<string, Reps> = {}
  private paliers: number[] = []
  private cleManche = ''
  private fini = false
  private n = 0
  private mort = false
  private calcul = false

  constructor(readonly code: string, moi: string, private nom: string, private lk: Look, creer: null | { rapide: boolean }, private change: (v: Vue) => void) {
    this.vue = { etat: null, moi, ouvert: false, mesReps: [], chat: [], erreur: '', decalage: 0 }
    if (creer) {
      const r = { ...REGLAGES, public: creer.rapide, max: creer.rapide ? 10 : 20 }
      this.vue.etat = { code, hote: moi, terme: 1, phase: 'salon', joueurs: {}, exclus: [], reglages: r, rapide: creer.rapide, manche: -1, qids: [], fin: creer.rapide ? Date.now() + 8000 : 0, heure: Date.now(), bilan: null, partie: 0 }
      this.ajouter(moi, nom, lk)
      this.bots()
    }
    this.canal = new Canal('salon/' + code, m => this.recu(m), o => { this.maj({ ouvert: o }); if (o) this.ici() })
    this.bat = window.setInterval(() => this.battre(), 500)
    addEventListener('pagehide', this.partir)
  }
  get hote() { return this.vue.etat?.hote === this.vue.moi }
  get heure() { return Date.now() + this.vue.decalage }
  private maj(p: Partial<Vue>) { if (this.mort) return; this.vue = { ...this.vue, ...p }; this.change(this.vue) }
  private partir = () => this.canal.envoyer({ t: 'part', id: this.vue.moi })

  // ---- côté joueur
  private ici() {
    if (this.hote) return this.diffuser()
    this.canal.envoyer({ t: 'ici', id: this.vue.moi, nom: this.nom, look: this.lk, manche: this.cleManche, reps: this.vue.mesReps, fini: this.fini })
  }
  repondre(i: number): boolean {
    const e = this.vue.etat
    if (!e || e.phase !== 'manche' || this.heure > e.fin || this.vue.mesReps.some(r => r[0] === i) || this.vue.mesReps.length >= 60) return false
    const t = Math.round((e.reglages.duree - (e.fin - this.heure) / 1000) * 10) / 10
    this.maj({ mesReps: [...this.vue.mesReps, [i, t]] })
    if (this.hote) this.prendre(this.vue.moi, this.cleManche, this.vue.mesReps, false)
    this.ici()
    return true
  }
  terminer() { this.fini = true; if (this.hote) this.prendre(this.vue.moi, this.cleManche, this.vue.mesReps, true); this.ici() }
  dire(texte: string) {
    const m = { t: 'chat', id: this.vue.moi, texte: court(texte, 140) }
    if (!m.texte) return
    this.canal.envoyer(m)
    this.entendre(m)
  }
  private entendre(m: any) {
    const j = this.vue.etat?.joueurs[m.id]
    if (j) this.maj({ chat: [...this.vue.chat, { nom: j.nom, texte: court(m.texte, 140), n: this.n++ }].slice(-40) })
  }
  quitter() { this.partir(); this.mort = true; clearInterval(this.bat); removeEventListener('pagehide', this.partir); setTimeout(() => { this.canal.fermer(); this.annonces?.fermer() }, 300) }

  private recu(m: any) {
    if (!m || this.mort) return
    const moi = this.vue.moi
    if (m.t === 'etat') {
      const e = m.e as Etat, a = this.vue.etat
      if (e?.code !== this.code || typeof e.joueurs !== 'object' || !Array.isArray(e.qids)) return
      if (a && (e.terme < a.terme || (e.terme === a.terme && e.hote !== a.hote && e.hote > a.hote))) return
      if (e.hote === moi) return
      if (e.exclus?.includes(moi)) { this.maj({ erreur: "L'hôte t'a retiré de ce salon." }); return this.quitter() }
      this.dernierEtat = Date.now()
      this.adopter(e, e.heure - Date.now())
      if (!e.joueurs[moi]) this.ici()
    } else if (m.t === 'chat') this.entendre(m)
    else if (this.hote) {
      const e = this.vue.etat!, id = court(m.id, 20)
      if (!id || id === moi || e.joueurs[id]?.bot) return
      if (m.t === 'part') { if (e.joueurs[id]) { e.joueurs[id].vu = 0; this.diffuser() } }
      else if (m.t === 'ici') {
        if (e.exclus.includes(id)) return this.diffuser()
        if (!e.joueurs[id]) {
          if (Object.values(e.joueurs).filter(j => !j.bot).length >= e.reglages.max) return
          this.ajouter(id, m.nom, m.look); this.bots(); this.diffuser()
        }
        const j = e.joueurs[id], revient = !this.present(id)
        j.vu = Date.now(); j.nom = court(m.nom, 16) || 'Anonyme'; j.look = look(m.look)
        this.prendre(id, m.manche, m.reps, !!m.fini)
        if (revient) this.diffuser()
      }
    }
  }
  private adopter(e: Etat, decalage: number) {
    const c = e.phase === 'manche' || e.phase === 'pret' ? `${e.partie}.${e.manche}` : this.cleManche
    if (c !== this.cleManche) { this.cleManche = c; this.fini = false; this.maj({ mesReps: [] }) }
    this.maj({ etat: e, decalage: Math.abs(decalage - this.vue.decalage) > 250 || !this.vue.etat ? decalage : this.vue.decalage })
  }

  // ---- côté hôte
  private ajouter(id: string, nom: unknown, l: unknown, bot = false) {
    this.vue.etat!.joueurs[id] = { nom: court(nom, 16) || 'Anonyme', look: look(l), score: 0, vu: Date.now(), bot: bot || undefined, nb: 0, fini: false, sorts: [], chips: 0, caviars: 0 }
  }
  private bots() {
    const e = this.vue.etat!
    if (!e.rapide) return
    const b = Object.keys(e.joueurs).filter(k => e.joueurs[k].bot), humains = Object.keys(e.joueurs).length - b.length
    const veut = Math.max(0, 4 - humains)
    for (let k = b.length; k < veut; k++) { const n = NOMS_BOTS.find(x => !Object.values(e.joueurs).some(j => j.nom === x))!; this.ajouter('bot' + n, n, [k + 1, k + 2, 0], true) }
    if (e.phase === 'salon') b.slice(veut).forEach(k => delete e.joueurs[k])
  }
  present(id: string) { const j = this.vue.etat?.joueurs[id]; return !!j && (j.bot || id === this.vue.etat!.hote || j.vu > this.heure - ABSENT) }
  private diffuser() {
    const e = this.vue.etat!
    e.heure = Date.now()
    if (e.joueurs[this.vue.moi]) e.joueurs[this.vue.moi].vu = e.heure
    this.dernierEnvoi = e.heure
    this.canal?.envoyer({ t: 'etat', e })
    this.adopter(e, 0)
    if (e.reglages.public) {
      this.annonces ??= new Canal('annonces', () => {})
      this.annonces.envoyer({ code: e.code, n: Object.entries(e.joueurs).filter(([k, j]) => !j.bot && this.present(k)).length, max: e.reglages.max, pack: e.reglages.pack, phase: e.phase, rapide: e.rapide })
    } else if (this.annonces) { this.annonces.fermer(); this.annonces = undefined }
  }
  private prendre(id: string, manche: unknown, reps: unknown, fini: boolean) {
    const e = this.vue.etat!, j = e.joueurs[id]
    if (!j || e.phase !== 'manche' || manche !== this.cleManche || !Array.isArray(reps)) return
    const propres: Reps = [], vus = new Set<number>()
    for (const r of reps.slice(0, 60)) { const i = r?.[0]; if (Number.isInteger(i) && i >= 0 && i < this.paliers.length && !vus.has(i)) { vus.add(i); propres.push([i, Number(r[1]) || 0]) } }
    const avant = this.reps[id] ?? []
    if (propres.length < avant.length || (propres.length === avant.length && j.fini === fini)) return
    this.reps[id] = propres
    j.nb = propres.length
    j.fini = fini
    if (e.reglages.sorts !== 'non') for (const [i] of propres.slice(avant.length)) for (const [autre, l] of Object.entries(this.reps)) {
      if (autre === id || !l.some(x => x[0] === i)) continue
      for (const k of [id, autre]) {
        const p = e.joueurs[k]
        if (!p || p.bot || (e.reglages.sorts === 'oui' && p.sorts.length)) continue
        const reste = Object.keys(SORTS).filter(s => !p.sorts.includes(s))
        if (reste.length) p.sorts = [...p.sorts, reste[Math.floor(Math.random() * reste.length)]]
      }
    }
    this.diffuser()
  }
  private async preparer() {
    const e = this.vue.etat!, id = e.qids[e.manche], f = await charger(id)
    this.paliers = f.map(r => r[1])
    this.plansBots = {}
    const faciles = this.paliers.map((p, i) => [p, i]).filter(x => x[0] <= 3).map(x => x[1])
    for (const [k, j] of Object.entries(e.joueurs)) if (j.bot) {
      const r: Reps = []
      let t = 3 + Math.random() * 4
      while (t < e.reglages.duree - 1 && r.length < 6) { const i = faciles[Math.floor(Math.random() ** 1.6 * faciles.length)]; if (!r.some(x => x[0] === i)) r.push([i, Math.round(t * 10) / 10]); t += 3 + Math.random() * 7 }
      this.plansBots[k] = r
    }
  }
  private async lancerManche(n: number) {
    const e = this.vue.etat!
    this.bots()
    e.manche = n; e.phase = 'pret'; e.bilan = null; e.fin = Date.now() + PRET
    this.reps = {}
    for (const j of Object.values(e.joueurs)) { j.nb = 0; j.fini = false; j.sorts = [] }
    noterVue(e.qids[n])
    this.diffuser()
    try { await this.preparer() } catch { this.maj({ erreur: 'Question impossible à charger. Vérifie ta connexion.' }); e.phase = 'salon'; e.fin = 0; this.diffuser() }
  }
  async commencer() {
    const e = this.vue.etat
    if (!e || !this.hote) return
    const index = await lireIndex()
    e.qids = tirer(index, e.reglages.pack, e.reglages.manches, questionsVues())
    e.partie++
    for (const [k, j] of Object.entries(e.joueurs)) { if (!this.present(k)) delete e.joueurs[k]; else { j.score = 0; j.chips = 0; j.caviars = 0 } }
    await this.lancerManche(0)
  }
  suivante() {
    const e = this.vue.etat
    if (!e || !this.hote || e.phase !== 'bilan') return
    if (e.manche + 1 < e.qids.length) this.lancerManche(e.manche + 1)
    else { e.phase = 'fin'; e.fin = e.rapide ? Date.now() + 20000 : 0; this.diffuser() }
  }
  retourSalon() { const e = this.vue.etat; if (!e || !this.hote) return; e.phase = 'salon'; e.manche = -1; e.bilan = null; e.fin = 0; this.diffuser() }
  regler(r: Partial<Reglages>) { const e = this.vue.etat; if (!e || !this.hote) return; e.reglages = { ...e.reglages, ...r }; this.diffuser() }
  exclure(id: string) { const e = this.vue.etat; if (!e || !this.hote || id === e.hote) return; delete e.joueurs[id]; delete this.reps[id]; e.exclus.push(id); this.diffuser() }

  private async arbitrer() {
    const e = this.vue.etat!, t = Date.now()
    if (e.phase === 'salon' && e.rapide && e.fin && t > e.fin) { e.fin = 0; await this.commencer() }
    else if (e.phase === 'pret' && t > e.fin) {
      if (!this.paliers.length) await this.preparer()
      e.phase = 'manche'; e.fin = t + e.reglages.duree * 1000; this.diffuser()
    } else if (e.phase === 'manche') {
      for (const [k, plan] of Object.entries(this.plansBots)) { const ecoule = e.reglages.duree - (e.fin - t) / 1000; this.prendre(k, this.cleManche, plan.filter(r => r[1] <= ecoule), false) }
      const actifs = Object.entries(e.joueurs).filter(([k, j]) => !j.bot && this.present(k))
      if (t > e.fin && t < e.fin + GRACE) return
      if (t > e.fin || (actifs.length && actifs.every(([, j]) => j.fini) && !e.rapide)) {
        const b = compter(this.reps, i => this.paliers[i])
        for (const [k, g] of Object.entries(b.gains)) { const j = e.joueurs[k]; if (!j) continue; j.score += g; j.chips += b.lignes[k].filter(l => l.chips > 1).length; j.caviars += b.lignes[k].filter(l => this.paliers[l.i] === 5).length }
        this.paliers = []
        e.phase = 'bilan'; e.bilan = b; e.fin = t + (e.rapide ? 18000 : 60000); this.diffuser()
      }
    } else if (e.phase === 'bilan' && t > e.fin) this.suivante()
    else if (e.phase === 'fin' && e.rapide && t > e.fin) await this.commencer()
  }
  private async battre() {
    const e = this.vue.etat, t = Date.now()
    if (this.mort) return
    if (!e) { if (t - this.dernierEnvoi > 1500) { this.dernierEnvoi = t; this.ici() } if (t - this.dernierEtat > 9000) { this.maj({ erreur: `Aucun salon ouvert avec le code ${this.code}.` }); this.quitter() } return }
    if (this.hote) {
      if (!this.calcul) { this.calcul = true; try { await this.arbitrer() } catch { /* réessaie au prochain battement */ } finally { this.calcul = false } }
      if (t - this.dernierEnvoi > 2000) this.diffuser()
      return
    }
    if (t - this.dernierEnvoi > 2000) { this.dernierEnvoi = t; this.ici() }
    // Reprise : le premier joueur encore là devient hôte, les suivants attendent un peu plus.
    const file = Object.keys(e.joueurs).filter(k => k !== e.hote && !e.joueurs[k].bot && (k === this.vue.moi || e.joueurs[k].vu > e.heure - ABSENT)).sort()
    const rang = file.indexOf(this.vue.moi)
    const parti = e.joueurs[e.hote]?.vu === 0
    if (this.vue.ouvert && rang >= 0 && t - this.dernierEtat > (parti ? 1000 : 8000) + rang * 4000) await this.reprendre()
  }
  private async reprendre() {
    const e = this.vue.etat!
    const ecart = this.vue.decalage
    e.joueurs[e.hote] && (e.joueurs[e.hote].vu = 0)
    for (const j of Object.values(e.joueurs)) if (j.vu) j.vu = Date.now()
    e.joueurs[e.hote].vu = 0
    e.hote = this.vue.moi; e.terme++
    if (e.fin) e.fin = Math.max(e.fin - ecart, Date.now() + (e.phase === 'manche' ? 3000 : 0))
    this.vue.decalage = 0
    this.reps = {}
    if (e.phase === 'pret' || e.phase === 'manche') { try { await this.preparer() } catch { /* la manche se refera */ } for (const j of Object.values(e.joueurs)) j.nb = 0 }
    if (e.phase === 'manche') this.prendre(this.vue.moi, this.cleManche, this.vue.mesReps, this.fini)
    this.diffuser()
  }
}
