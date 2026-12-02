import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compter, tirer, type Fiche } from '../src/jeu.ts'
import { cle, chercher, indexer, type Reponse } from '../src/texte.ts'
test('une réponse commune partage ses points, la meilleure seule gagne 500', () => {
  const b = compter({ a: [[0, 1], [2, 3]], b: [[0, 2]], c: [[0, 2], [1, 4]] }, i => [2, 3, 5][i])
  assert.equal(b.lignes.a.find(l => l.i === 0)!.pts, 667)
  assert.deepEqual(b.top, { j: 'a', i: 2 })
  assert.equal(b.gains.a, 8000 + 667 + 500)
  assert.equal(b.gains.b, 667)
})
test('un doublon du même joueur ne compte ni deux fois ni comme chips', () => {
  assert.deepEqual(compter({ a: [[0, 1], [0, 2]] }, () => 1).lignes.a, [{ i: 0, pts: 1000, chips: 1 }])
})
const R: Reponse[] = [['Neurologue', 2], ['Zinédine Zidane', 1, 'Zidane', 'Zizou'], ['coquille Saint-Jacques', 3], ['ping-pong', 1], ['Aubergine', 2], ['les Misérables', 1], ['Chat', 1], ['Rat', 1]]
const ix = indexer(R), mots = new Set(['nefrologue', 'berger'].map(cle))
test('accents, article, pluriel, tiret, autres noms', () => {
  for (const [t, n] of [['des aubergines', 4], ['ZIDANE', 1], ['ping pong', 3], ['miserables', 5], ['Coquille St Jacques', 2], ['zinedine  zidane', 1]] as const) assert.equal(chercher(t, ix, false, mots), n, t)
})
test('petites fautes pardonnées, vrais mots jamais corrigés, mots courts exacts', () => {
  assert.equal(chercher('auberjine', ix, false, mots), 4)
  assert.equal(chercher('zidanne', ix, false, mots), 1)
  assert.equal(chercher('néfrologue', ix, false, mots), -1)
  assert.equal(chercher('rar', ix, false, mots), -1)
  assert.equal(chercher('banane', ix, false, mots), -1)
  assert.equal(chercher('auberjine', ix, true, mots), -1)
})
test('tirage sans doublon et sans question déjà vue', () => {
  const idx: Fiche[] = Array.from({ length: 10 }, (_, i) => ['q' + i, 'geo', 'x', 9, 0])
  const t = tirer(idx, 'geo', 4, ['q0', 'q1'])
  assert.equal(new Set(t).size, 4)
  assert.ok(!t.includes('q0') && !t.includes('q1'))
})
