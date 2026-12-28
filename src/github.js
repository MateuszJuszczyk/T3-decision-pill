// Reads decisions and questions out of issues and pull requests. No T3 Code or browser code in here.

const plain = text => text
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|`)/g, '').replace(/\s+/g, ' ').trim()
const MARK = /^\s*(?:[-*]\s+)?[*_]*(Decision|Why|Question|Answer)[*_]*\s*:[*_]*\s*(.*)$/i
const firstSentence = text => {
  const end = /[.!?](?=\s+\p{Lu})/u.exec(text)
  return end ? [text.slice(0, end.index + 1), text.slice(end.index + 1).trim()] : [text, '']
}

/** Every decision and question in one comment or description. Code blocks and quotes are skipped. */
export function parse(body) {
  const decisions = [], questions = []
  let answered = false, open = null, list = false
  const lines = (body || '').replace(/\r/g, '').replace(/^( *)(```|~~~)[\s\S]*?^\1\2.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '').split('\n')
  for (const line of lines) {
    if (/^\s*>/.test(line)) { open = null; continue }
    const heading = /^#{1,6}\s+(.*?)\s*#*$/.exec(line)
    if (heading) { list = /^decisions\b/i.test(plain(heading[1])); open = null; continue }
    const mark = MARK.exec(line)
    if (mark) {
      const kind = mark[1].toLowerCase(), text = plain(mark[2])
      if (kind === 'why') { if (open?.kind === 'decision') open.item.why = text; continue }
      open = null
      if (kind === 'answer') answered = true
      else if (text && kind === 'decision') decisions.push((open = {kind, item: {text, why: ''}}).item)
      else if (text) questions.push((open = {kind, item: {text, why: '', options: []}}).item)
      continue
    }
    const bullet = list && /^[-*]\s+(?:\[[ x]\]\s+)?(.+)/i.exec(line)
    if (bullet) {
      const [text, why] = firstSentence(plain(bullet[1]))
      decisions.push((open = {kind: 'decision', item: {text, why}}).item)
      continue
    }
    if (!line.trim()) { if (open?.kind === 'decision') open = null; continue }
    if (!open) continue
    const option = open.kind === 'question' && /^\s*(?:\d+[.)]|[-*])\s+(.+)/.exec(line)
    if (option) open.item.options.push(plain(option[1]))
    else open.item.why = (open.item.why + ' ' + plain(line)).trim()
  }
  for (const q of questions) q.options = q.options.slice(0, 4)
  return {decisions, questions, answered}
}

/** One issue or pull request. Only text written by `viewer`, the account T3 Code uses, counts. */
export function read(item, viewer) {
  const mine = actor => !!viewer && actor?.login?.toLowerCase() === viewer.toLowerCase()
  const parts = [{id: 'body', author: item.author, body: item.body, at: item.createdAt},
    ...item.comments.map(c => ({id: c.id, author: c.author, body: c.body, at: c.createdAt}))]
    .filter(part => mine(part.author)).sort((a, b) => a.at.localeCompare(b.at))
  const decisions = []
  let question = null
  for (const part of parts) {
    const found = parse(part.body)
    found.decisions.forEach((d, i) => decisions.push({...d, id: item.id + ':' + part.id + ':' + i, at: part.at}))
    if (found.answered) question = null
    if (found.questions.length) question = {...found.questions.at(-1), id: item.id + ':' + part.id}
  }
  return {decisions, question}
}

const RECENT = 25
const pooled = async (items, size, run) => {
  const queue = [...items]
  await Promise.all(Array.from({length: size}, async () => { while (queue.length) await run(queue.shift()) }))
}

/**
 * The project's open work plus decisions and questions from its most recently changed issues and pull
 * requests. `known` is the previous result: anything unchanged since then is not read again.
 */
export async function load(api, known) {
  const [issues, pulls] = await Promise.all([api.issues(), api.pulls()].map(p => p.then(value => ({value}), error => ({error}))))
  if (issues.error && pulls.error) throw issues.error
  const items = []
  for (const e of issues.value?.entries || [])
    items.push({id: 'i' + e.key, kind: 'issue', label: e.displayKey, title: e.title, url: e.url, open: e.state.category === 'open',
      updated: e.updatedAt, viewer: issues.value.viewers[e.host], ref: {tracker: e.tracker, host: e.host, scope: e.scope, key: e.key}})
  for (const e of pulls.value?.entries || [])
    items.push({id: 'p' + e.number, kind: 'pull', label: '#' + e.number, title: e.title, url: e.url, open: e.state === 'open',
      updated: e.updatedAt, viewer: e.viewer || pulls.value.viewers[e.host], ref: {host: e.host, repository: e.repository, number: e.number},
      draft: e.isDraft, checks: e.checksState, review: e.reviewDecision, conflict: e.mergeability === 'conflicting'})
  items.sort((a, b) => b.updated.localeCompare(a.updated))
  const read_ = {...known?.read}
  const listed = new Map(items.map(i => [i.id, i]))
  let failed = 0
  await pooled(items.slice(0, RECENT).filter(i => read_[i.id]?.updated !== i.updated), 3, async item => {
    try {
      const full = await (item.kind === 'issue' ? api.issue(item.ref) : api.pull(item.ref))
      read_[item.id] = {updated: item.updated, label: item.label, url: item.url, ...read({...full, id: item.id}, full.viewer || item.viewer)}
    } catch { failed++ }
  })
  // Keep what was found earlier even after an item leaves the recent list, within reason.
  const kept = Object.entries(read_)
    .sort((a, b) => b[1].updated.localeCompare(a[1].updated)).slice(0, 150)
  const decisions = [], questions = []
  for (const [id, r] of kept) {
    const item = listed.get(id)
    for (const d of r.decisions) decisions.push({...d, item: id, label: r.label, url: r.url})
    if (r.question && item?.open) questions.push({...r.question, item: id, label: r.label, url: r.url})
  }
  decisions.sort((a, b) => b.at.localeCompare(a.at))
  // Where a new issue would go.
  const place = issues.value?.scopes?.[0] || items.find(i => i.kind === 'issue')?.ref
  const scope = place ? {tracker: place.tracker, host: place.host, scope: place.scope} : null
  return {items, scope, decisions, questions, read: Object.fromEntries(kept), failed,
    problem: (issues.error || pulls.error)?.message || issues.value?.errors[0]?.message || pulls.value?.errors[0]?.message || ''}
}

/** Search ignores case and accents. One folded letter per letter keeps positions for highlighting. */
export const fold = text => text.split('').map(c => c === 'ł' || c === 'Ł' ? 'l' : c.normalize('NFD')[0].toLowerCase()).join('')
export const wordsOf = query => fold(query).split(/\s+/).filter(Boolean)
export const matches = (d, words) => { const text = fold(d.text + ' ' + d.why + ' ' + d.label); return words.every(w => text.includes(w)) }
