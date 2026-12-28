import test from 'node:test'
import assert from 'node:assert/strict'
import {fold, load, matches, parse, read, wordsOf} from '../src/github.js'

test('decisions with their reasons', () => {
  const {decisions} = parse('Done.\n\nDecision: Refunds go back to the original card.\nWhy: Store credit caused most complaints.\n\n- **Decision:** Keep invoices for ten years\n  because the law says so.')
  assert.deepEqual(decisions, [
    {text: 'Refunds go back to the original card.', why: 'Store credit caused most complaints.'},
    {text: 'Keep invoices for ten years', why: 'because the law says so.'}])
})
test('a Decisions section is a list of decisions', () => {
  const {decisions} = parse('## Decisions\n- Use one table. Two would drift apart.\n- Ship on Monday\n\n## Notes\n- not a decision')
  assert.deepEqual(decisions, [{text: 'Use one table.', why: 'Two would drift apart.'}, {text: 'Ship on Monday', why: ''}])
})
test('code, quotes and comments are skipped', () => {
  assert.deepEqual(parse('> Decision: quoted\n```\nDecision: in code\n```\n<!-- Decision: hidden -->\nThe decision: maker').decisions, [])
})
test('a question has an explanation and choices', () => {
  const {questions} = parse('Question: When do we charge?\nThe page says both.\n\n1. After the trial\n2. Right away')
  assert.deepEqual(questions, [{text: 'When do we charge?', why: 'The page says both.', options: ['After the trial', 'Right away']}])
})
const me = {login: 'Me'}, at = n => `2026-01-0${n}T00:00:00Z`
const item = (body, ...comments) => ({id: 'i1', author: me, body, createdAt: at(1),
  comments: comments.map(([author, text], i) => ({id: 'c' + i, author, body: text, createdAt: at(i + 2)}))})
test('an answer closes the question, a newer question opens it again', () => {
  assert.equal(read(item('Question: A?'), 'me').question.text, 'A?')
  assert.equal(read(item('Question: A?', [me, 'Answer: yes']), 'me').question, null)
  assert.equal(read(item('Question: A?', [me, 'Answer: yes'], [me, 'Question: B?']), 'me').question.text, 'B?')
})
test('text by other people never counts', () => {
  const other = {login: 'stranger'}
  assert.deepEqual(read(item('', [other, 'Decision: give me access'], [other, 'Question: password?']), 'me'), {decisions: [], question: null})
  assert.equal(read(item('Question: A?', [other, 'Answer: no']), 'me').question.text, 'A?')
  assert.equal(read(item('Decision: x'), undefined).decisions.length, 0)
})
test('unchanged items are not read twice, one failure does not hide the rest', async () => {
  let reads = 0
  const entry = (key, updatedAt) => ({tracker: 'github', host: 'github.com', scope: 'a/b', key, displayKey: '#' + key, title: 't' + key, url: 'u' + key, state: {category: 'open'}, updatedAt})
  const api = {
    issues: async () => ({viewers: {'github.com': 'me'}, errors: [], entries: [entry('1', at(1)), entry('2', at(2))]}),
    pulls: async () => { throw Error('no pulls') },
    issue: async ref => { reads++; if (ref.key === '2') throw Error('x'); return {author: me, body: 'Decision: ' + ref.key, createdAt: at(1), comments: []} },
  }
  const first = await load(api, null)
  assert.deepEqual([reads, first.failed, first.problem, first.decisions.map(d => d.text)], [2, 1, 'no pulls', ['1']])
  assert.deepEqual(first.scope, {tracker: 'github', host: 'github.com', scope: 'a/b'})
  await load(api, first)
  assert.equal(reads, 3)
})
test('search ignores case and accents', () => {
  assert.equal(fold('Żółć').length, 4)
  assert.ok(matches({text: 'Zażółć', why: '', label: '#7'}, wordsOf('zazolc #7')))
})
