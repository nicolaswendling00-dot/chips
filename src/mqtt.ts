// Client MQTT 3.1.1 minimal (QoS 0) sur deux relais publics à la fois : si l'un tombe, l'autre suffit.
const RELAIS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']
const enc = new TextEncoder(), dec = new TextDecoder()

function paquet(type: number, ...morceaux: Uint8Array[]) {
  const n = morceaux.reduce((s, m) => s + m.length, 0), tete = [type]
  let r = n
  do { let o = r % 128; r = Math.floor(r / 128); if (r) o |= 128; tete.push(o) } while (r)
  const p = new Uint8Array(tete.length + n)
  p.set(tete)
  let i = tete.length
  for (const m of morceaux) { p.set(m, i); i += m.length }
  return p
}
const texte = (s: string) => { const b = enc.encode(s), p = new Uint8Array(b.length + 2); p[0] = b.length >> 8; p[1] = b.length & 255; p.set(b, 2); return p }

class Relais {
  ws?: WebSocket
  ouvert = false
  fini = false
  essais = 0
  minuteur?: number
  constructor(private url: string, private sujet: string, private recu: (s: string) => void, private change: () => void) { this.connecter() }
  connecter() {
    if (this.fini) return
    const ws = new WebSocket(this.url, 'mqtt')
    this.ws = ws
    ws.binaryType = 'arraybuffer'
    let tampon = new Uint8Array(0)
    const garde = setTimeout(() => ws.close(), 8000)
    ws.onopen = () => ws.send(paquet(0x10, texte('MQTT'), new Uint8Array([4, 2, 0, 40]), texte('chips' + Math.random().toString(36).slice(2, 14))))
    ws.onmessage = e => {
      const a = new Uint8Array(e.data as ArrayBuffer), j = new Uint8Array(tampon.length + a.length)
      j.set(tampon); j.set(a, tampon.length); tampon = j
      for (;;) {
        let n = 0, m = 1, i = 1
        for (;;) { if (i >= tampon.length) return; const o = tampon[i++]; n += (o & 127) * m; m *= 128; if (!(o & 128)) break; if (i > 4) { ws.close(); return } }
        if (tampon.length < i + n) return
        const type = tampon[0] >> 4, corps = tampon.slice(i, i + n)
        tampon = tampon.slice(i + n)
        if (type === 2) {
          if (corps[1] !== 0) { ws.close(); return }
          ws.send(paquet(0x82, new Uint8Array([0, 1]), texte(this.sujet), new Uint8Array([0])))
        } else if (type === 9) { clearTimeout(garde); this.ouvert = true; this.essais = 0; this.minuteur = window.setInterval(() => ws.send(new Uint8Array([0xc0, 0])), 25000); this.change() }
        else if (type === 3) { const l = (corps[0] << 8) + corps[1]; this.recu(dec.decode(corps.slice(2 + l))) }
      }
    }
    ws.onclose = () => { clearTimeout(garde); clearInterval(this.minuteur); this.ouvert = false; this.change(); if (!this.fini) setTimeout(() => this.connecter(), Math.min(10000, 800 * 2 ** this.essais++)) }
  }
  envoyer(s: string) { if (this.ouvert && this.ws?.readyState === 1) this.ws.send(paquet(0x30, texte(this.sujet), enc.encode(s))) }
  fermer() { this.fini = true; clearInterval(this.minuteur); this.ws?.close() }
}

export class Canal {
  private vus = new Set<string>()
  private relais: Relais[]
  private moi = Math.random().toString(36).slice(2, 8)
  private n = 0
  constructor(sujet: string, recu: (m: any) => void, change: (ouvert: boolean) => void = () => {}) {
    const lire = (s: string) => {
      if (s.length > 200000) return
      try {
        const [id, m] = JSON.parse(s)
        if (typeof id !== 'string' || this.vus.has(id) || id.startsWith(this.moi + '.')) return
        this.vus.add(id)
        if (this.vus.size > 3000) this.vus = new Set([...this.vus].slice(1500))
        recu(m)
      } catch { /* message illisible : ignoré */ }
    }
    this.relais = RELAIS.map(u => new Relais(u, 'chips-fr/v1/' + sujet, lire, () => change(this.ouvert)))
  }
  get ouvert() { return this.relais?.some(r => r.ouvert) ?? false }
  envoyer(m: unknown) { const s = JSON.stringify([`${this.moi}.${this.n++}`, m]); this.relais.forEach(r => r.envoyer(s)) }
  fermer() { this.relais.forEach(r => r.fermer()) }
}
