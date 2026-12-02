import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { cle, type Reponse } from '../src/texte.ts'
import { PACKS, tirer, type Fiche } from '../src/jeu.ts'
const D = new URL('../public/data/', import.meta.url), lire = (f: string) => JSON.parse(fs.readFileSync(new URL(f, D), 'utf8'))
const index: Fiche[] = lire('index.json')
test('chaque question a ses réponses, sans doublon, avec des faciles', () => {
  assert.equal(new Set(index.map(f => f[0])).size, index.length)
  for (const [id, pack, q, n] of index) {
    const r: Reponse[] = lire(`q/${id}.json`)
    assert.ok(PACKS[pack], id + ' : pack ' + pack)
    assert.equal(r.length, n, id)
    assert.ok(q.length > 8 && q.length < 75, q)
    assert.ok(r.every(x => x[0] && x[1] >= 1 && x[1] <= 5), id)
    assert.ok(r.some(x => x[1] === 1), id + ' sans réponse facile')
    assert.equal(new Set(r.map(x => cle(x[0]))).size, n, id + ' doublon')
  }
})
test('chaque pack suffit à une partie de 15 manches', () => {
  for (const p of Object.keys(PACKS)) if (p !== 'actu' && p !== 'societe') assert.equal(new Set(tirer(index, p, 15, [])).size, 15, p)
})
