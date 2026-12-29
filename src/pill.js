// The pill. T3 Code passes its own React in, everything else it needs from T3 Code is in ./api.js.
import {load, wordsOf, matches, fold} from './github.js'
import {css} from './style.js'
import * as t3 from './api.js'

let React, h
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem('decision-pill.' + key)) ?? fallback } catch { return fallback } },
  set(key, value) { try { localStorage.setItem('decision-pill.' + key, JSON.stringify(value)) } catch { /* Full or blocked storage only costs a reread. */ } },
}
const drafts = new Map()
const BUSY = ['running', 'starting', 'preparing']
const POLL = 60_000

const icons = {
  working: 'M8 6 2 12l6 6M16 6l6 6-6 6M14 4l-4 16',
  testing: 'M8 3h8M10 3v6L4 20h16L14 9V3M8 14h8',
  pull: 'M6 8v12M4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M18 18V9q0-3-3-3h-3m3-3-3 3 3 3M16 20a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  issue: 'M4 6h16M4 12h11M4 18h6',
  decision: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  ask: 'M3 4h18v13H9l-6 4zM12 7v4m0 3h.01',
  search: 'M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
  clear: 'M6 6l12 12M18 6L6 18',
}
// How a state moves. States missing here stand still.
const motions = {working: 'spin', testing: 'swirl', ask: 'nudge', decision: 'twinkle'}
const spokes = () => Array.from({length: 8}, (_, i) =>
  h('path', {key: i, d: 'M12 2.5v5', strokeWidth: 2.4, opacity: .2 + .8 * i / 7, transform: `rotate(${45 * i} 12 12)`}))
const icon = (name, still) => h('svg', {width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, className: motions[name] && !still ? 'go-' + motions[name] : undefined},
name === 'working' && !still ? spokes() : h('path', {d: icons[name]}))
const chevron = () => h('svg', {className: 'chevron dim', 'aria-hidden': true, width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none'},
  h('path', {d: 'M4 6l4 4 4-4', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round'}))

function followPrompt(bar){
  const column=bar.closest('[data-chat-column]')||bar.parentElement
  let form, card
  const place=()=>{
    const box=column.getBoundingClientRect()
    if(!box.width)return
    const prompt=form?.getBoundingClientRect(), side=card?.getBoundingClientRect()
    const right=(side?.width?side.left-box.left:box.width)-12
    const middle=prompt?.width?prompt.left+prompt.width/2-box.left:box.width/2
    const wide=Math.min(prompt?.width||736,right-12)
    const set=(name,value)=>bar.style.setProperty(name,Math.round(value)+'px')
    // Closed, the pill stays exactly in the middle. Open, it may move left to keep its full width.
    set('--x',middle);set('--pill',Math.max(0,Math.min(wide,2*Math.min(middle-12,right-middle))))
    set('--sheet',wide);set('--open-x',Math.max(12+wide/2,Math.min(middle,right-wide/2)))
  }
  const sizes=new ResizeObserver(place)
  const find=()=>{
    const nextForm=column.querySelector('[data-chat-composer-form]'), nextCard=column.querySelector('[data-thread-details-panel=inline]')
    if(nextForm===form&&nextCard===card)return
    form=nextForm;card=nextCard
    sizes.disconnect()
    for(const el of [column,form,card])if(el)sizes.observe(el)
    place()
  }
  const changes=new MutationObserver(find)
  sizes.observe(column);find();place()
  changes.observe(column,{childList:true,subtree:true})
  return ()=>{sizes.disconnect();changes.disconnect()}
}

function highlight(text, words) {
  if (!words.length) return text
  const folded = fold(text), hit = new Uint8Array(text.length), parts = []
  for (const w of words) for (let i = folded.indexOf(w); i >= 0; i = folded.indexOf(w, i + w.length)) hit.fill(1, i, i + w.length)
  for (let i = 0, j; i < text.length; i = j) {
    for (j = i + 1; j < text.length && hit[j] === hit[i]; j++);
    parts.push(hit[i] ? h('mark', {key: i}, text.slice(i, j)) : text.slice(i, j))
  }
  return parts
}

function Reply({id, placeholder, onSend, autoFocus}) {
  const [text, setText] = React.useState(drafts.get(id) || '')
  return h('form', {className: 'dp-reply', onSubmit: e => { e.preventDefault(); if (text.trim()) onSend(text.trim()) }},
    h('input', {value: text, placeholder, autoFocus, 'aria-label': placeholder, maxLength: 4000,
      onChange: e => { drafts.set(id, e.target.value); setText(e.target.value) }}),
    h('button', {type: 'submit', className: 'dp-button', disabled: !text.trim()}, 'Send'))
}

function Rows({items, render, limit = 5}) {
  const [all, setAll] = React.useState(false)
  return h(React.Fragment, null, items.slice(0, limit).map(render),
    all && h('div', {className: 'dp-rest'}, items.slice(limit).map(render)),
    items.length > limit && h('button', {type: 'button', className: 'dp-more', 'aria-expanded': all, onClick: () => setAll(!all)},
      all ? 'Show less' : 'Show all ' + items.length))
}

// Threads of this project, live from T3 Code: running ones, and others that stopped on a question.
function useThreads(environmentId, projectId, threadId) {
  const pick = React.useCallback(() => JSON.stringify(t3.threads()
    .filter(t => t.environmentId === environmentId && t.projectId === projectId && !t.archivedAt && !t.lineage?.parentThreadId)
    .map(t => ({id: t.id, title: t.title, environmentId: t.environmentId,
      asks: !t.settledAt && t.id !== threadId && !!(t.hasPendingUserInput || t.hasPendingApprovals),
      busy: BUSY.includes(t.runtime?.status || t.latestRun?.status)}))
    .filter(t => t.asks || t.busy)), [environmentId, projectId, threadId])
  return JSON.parse(React.useSyncExternalStore(t3.onThreads, pick))
}

// The project's repository, through T3 Code's own connection. Shows the last result while it reads.
function useRepository(environmentId, projectId, enabled) {
  const key = 'repo.' + environmentId + '.' + projectId
  const [state, setState] = React.useState(() => ({data: store.get(key, null), error: '', busy: false}))
  const again = React.useRef(() => {})
  React.useEffect(() => {
    if (!enabled) return
    let gone = false, running = false, timer
    const api = t3.connect(environmentId, projectId)
    async function refresh() {
      if (running || document.hidden) return
      running = true
      clearTimeout(timer)
      setState(s => ({...s, busy: true}))
      try {
        const data = await load(api, store.get(key, null))
        store.set(key, data)
        if (!gone) setState({data, error: data.problem, busy: false})
      } catch (e) { if (!gone) setState(s => ({...s, error: e.message, busy: false})) }
      running = false
      if (!gone) timer = setTimeout(refresh, POLL)
    }
    again.current = refresh
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => { gone = true; clearTimeout(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [environmentId, projectId, enabled])
  return {...state, refresh: () => again.current()}
}

function pullState(p) {
  if (p.draft) return 'Draft'
  if (p.conflict) return 'Conflicts'
  if (p.checks === 'failing') return 'Checks failed'
  if (p.review === 'changes-requested' || p.review === 'changes_requested') return 'Changes requested'
  return p.review === 'approved' ? 'Approved' : ''
}

export function DecisionPill(props) {
  if (!React) {
    React = props.React
    h = React.createElement
    document.head.append(Object.assign(document.createElement('style'), {textContent: css}))
  }
  return h(Pill, {...props, key: props.environmentId + props.project?.id})
}

function Pill({environmentId, project, threadId}) {
  const connected = !!project?.repositoryIdentity
  const openThread = t3.useOpenThread()
  const threads = useThreads(environmentId, project?.id, threadId)
  const {data, error, busy, refresh} = useRepository(environmentId, project?.id, connected)
  const [open, setOpen] = React.useState(false)
  const [closing, setClosing] = React.useState(false)
  const [editing, setEditing] = React.useState(null)
  const [why, setWhy] = React.useState(null)
  const [query, setQuery] = React.useState('')
  const [tall, setTall] = React.useState(0)
  const [failed, setFailed] = React.useState(null)
  const [sent, setSent] = React.useState(() => store.get('sent', {}))
  const seenKey = 'seen.' + environmentId + '.' + project?.id
  const [seen, setSeen] = React.useState(() => store.get(seenKey, []))
  const [, step] = React.useState(0)
  const root = React.useRef(null)

  const decisions = data?.decisions || []
  const fresh = decisions.filter(d => !seen.includes(d.id))
  function toggle(next) {
    if (!next) {
      const ids = decisions.map(d => d.id)
      store.set(seenKey, ids); setSeen(ids); setEditing(null); setQuery(''); setTall(0)
    }
    setClosing(!next && open)
    setOpen(next)
  }
  // The content stays until the pill has folded back.
  React.useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => setClosing(false), 280)
    return () => clearTimeout(timer)
  }, [closing])
  React.useEffect(() => {
    if (!open) return
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (query) setQuery(''); else toggle(false) } }
    const click = e => { if (!root.current?.querySelector('.dp-panel').contains(e.target)) toggle(false) }
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', click, true)
    return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', click, true) }
  })

  async function send(key, text, post) {
    setFailed(null)
    drafts.set(key, text)
    setSent(s => ({...s, [key]: 0}))
    try {
      await post()
      drafts.delete(key)
      const next = Object.fromEntries(Object.entries({...store.get('sent', {}), [key]: Date.now()}).slice(-300))
      store.set('sent', next); setSent(next); setEditing(null); refresh()
    } catch {
      setSent(({[key]: _, ...rest}) => rest); setFailed(key); setOpen(true)
    }
  }
  const items = data?.items || [], byId = new Map(items.map(i => [i.id, i]))
  const answer = (q, text) => send(q.id, text, () => t3.connect(environmentId, project.id).comment(byId.get(q.item), 'Answer: ' + text))
  const change = (d, text) => send('change:' + d.id, text, () => t3.connect(environmentId, project.id).change(byId.get(d.item), data.scope, d, text))

  // An answered question confirms and leaves.
  const age = q => Date.now() - sent[q.id], done = q => sent[q.id] > 0
  const asks = (data?.questions || []).filter(q => !done(q) || age(q) < 2300)
  const pending = asks.filter(q => sent[q.id] === undefined)
  const leaving = asks.filter(done).map(q => q.id).join()
  React.useEffect(() => {
    if (!leaving) return
    const timers = [2000, 2350].map(ms => setTimeout(() => step(n => n + 1), ms))
    return () => timers.forEach(clearTimeout)
  }, [leaving])

  const waiting = threads.filter(t => t.asks), working = threads.filter(t => t.busy && !t.asks)
  const pulls = items.filter(i => i.kind === 'pull' && i.open), issues = items.filter(i => i.kind === 'issue' && i.open)
  const testing = pulls.filter(p => p.checks === 'pending'), idle = pulls.filter(p => p.checks !== 'pending')
  const shown = connected || threads.length > 0
  React.useLayoutEffect(() => shown ? followPrompt(root.current) : undefined, [shown])
  if (!shown) return null

  const go = t => { toggle(false); openThread(t.environmentId, t.id) }
  const link = (url, label, className) => h('a', {href: url, target: '_blank', rel: 'noopener noreferrer', className}, label)
  const heading = (name, title) => h('h3', null, icon(name, name !== 'testing'), title)
  const item = i => h('div', {key: i.id, className: 'dp-row', 'data-item': i.id}, h('div', {className: 'top'},
    link(i.url, i.title, 'main cut'), i.kind === 'pull' && pullState(i) && h('span', {className: 'state'}, pullState(i)), link(i.url, i.label, 'quiet')))
  const thread = t => h('div', {key: t.id, className: 'dp-row'}, h('div', {className: 'top'},
    h('button', {type: 'button', className: 'main cut link', onClick: () => go(t)}, t.title)))
  const group = (name, title, list, render, limit) => list.length > 0 &&
    h('section', {key: title, 'aria-label': title}, heading(name, title), h(Rows, {items: list, render, limit}))

  const ask = q => h('div', {key: q.id, className: done(q) && age(q) >= 1950 ? 'dp-ask gone' : 'dp-ask'},
    h('div', {className: 'label'}, icon('ask'), 'Needs you', link(q.url, q.label)),
    h('div', {className: 'text'}, q.text),
    // A question is one line and a short reason. Anything longer waits behind a click.
    q.why && h('div', {className: why === q.id ? 'why folds' : 'why folds folded', onClick: () => setWhy(why === q.id ? null : q.id)}, q.why),
    sent[q.id] !== undefined ? h('div', {className: 'why', role: 'status'}, done(q) ? 'Answer sent' : 'Sending…')
      : h(React.Fragment, null,
        q.options.length > 0 && h('div', {className: 'dp-reply'}, q.options.map((o, i) =>
          h('button', {key: o, type: 'button', className: i ? 'dp-button' : 'dp-button first', onClick: () => answer(q, o)}, o))),
        h(Reply, {id: q.id, placeholder: q.options.length ? 'Or write your own answer' : 'Write your answer', onSend: text => answer(q, text)})),
    failed === q.id && h('div', {className: 'why', role: 'alert'}, 'Could not send the answer. Try again.'))

  const words = wordsOf(query), found = words.length ? decisions.filter(d => matches(d, words)) : decisions
  const decision = d => {
    const key = 'change:' + d.id, flip = () => setWhy(why === d.id ? null : d.id)
    return h('div', {key: d.id, className: 'dp-row decided', 'data-decision': d.id},
      h('div', {className: 'top'},
        d.why ? h('button', {type: 'button', className: 'main', 'aria-expanded': why === d.id, onClick: flip}, highlight(d.text, words))
          : h('span', {className: 'main'}, highlight(d.text, words)),
        sent[key] !== undefined ? h('span', {className: 'quiet', role: 'status'}, sent[key] ? 'Change sent' : 'Sending…')
          : h('span', {className: 'actions'}, link(d.url, d.label, 'quiet'),
            h('button', {type: 'button', className: 'quiet', onClick: () => setEditing(editing === d.id ? null : d.id)}, 'Change'))),
      d.why && h('div', {className: why === d.id || words.length ? 'why folds' : 'why folds folded', onClick: flip}, highlight(d.why, words)),
      editing === d.id && sent[key] === undefined &&
        h(Reply, {id: key, placeholder: 'What should it be instead?', autoFocus: true, onSend: text => change(d, text)}),
      failed === key && h('div', {className: 'why', role: 'alert'}, 'Could not send the change. Try again.'))
  }
  const find = h('div', {className: 'dp-find'}, icon('search'),
    h('input', {value: query, placeholder: 'Search ' + decisions.length + ' decisions', 'aria-label': 'Search decisions', spellCheck: false,
      // The panel keeps its height while results change, so nothing jumps under the pointer.
      onFocus: e => setTall(e.target.closest('.dp-sheet').offsetHeight), onChange: e => setQuery(e.target.value)}),
    query && h('button', {type: 'button', 'aria-label': 'Clear search',
      onClick: e => { setQuery(''); e.currentTarget.parentElement.querySelector('input').focus() }}, icon('clear')))

  // Once open, the question is right below, so the line goes back to the summary.
  const first = open ? null : pending[0], other = open ? null : waiting[0]
  const short = first?.options.length > 0 && first.options.length < 4 && first.options.every(o => o.length <= 28)
  const needs = pending.length + waiting.length
  const count = (kind, n, name, word, long) => n > 0 && h('span', {key: kind, className: 'dp-count ' + kind}, icon(name),
    h('span', null, h('b', null, n), ' ' + word, long && h('span', {className: 'long'}, ' ' + long)))
  const counts = [count('work', working.length, 'working', 'working'), count('tests', testing.length, 'testing', 'testing'),
    count('prs', idle.length, 'pull', idle.length === 1 ? 'open PR' : 'open PRs'), count('queue', issues.length, 'issue', issues.length === 1 ? 'issue' : 'issues'),
    !open && count('new', fresh.length, 'decision', 'new', fresh.length === 1 ? 'decision' : 'decisions')].filter(Boolean)
  const quiet = !connected ? '' : data ? 'No open work' : error ? 'Could not read the repository' : 'Reading the repository…'
  const empty = data && !decisions.length && !pulls.length && !issues.length && !threads.length

  return h('section', {ref: root, className: 'dp-bar', 'aria-label': 'Decision pill'},
    h('div', {className: 'dp-slot' + (open ? ' open' : closing ? ' closing' : '')}, h('div', {className: open ? 'dp-panel open' : 'dp-panel'},
      h('div', {className: 'dp-line'},
        h('button', {type: 'button', className: 'dp-open', 'aria-expanded': open, onClick: () => toggle(!open)},
          first || other ? h('span', {key: 'ask', className: 'dp-first'}, h('span', {className: 'ask'}, icon('ask')), h('span', {className: 'cut'}, first ? first.text : other.title))
            : counts.length ? h('span', {key: 'counts', className: 'dp-counts'}, counts) : h('span', {key: 'quiet', className: 'cut dim'}, quiet),
          open && h('span', {style: {flex: 1}}),
          open && busy && h('span', {className: 'fresh', role: 'status'}, 'Updating…'),
          needs > 1 && !open && h('span', {className: 'fresh'}, '1 of ' + needs),
          open && chevron()),
        first && short && h('span', {className: 'options'}, first.options.map((o, i) =>
          h('button', {key: o, type: 'button', className: i ? 'dp-button' : 'dp-button first', onClick: () => answer(first, o)}, o))),
        !first && other && h('button', {type: 'button', className: 'dp-button', onClick: () => go(other)}, 'Open thread')),
      (open || closing) && h('div', {className: 'dp-sheet-clip', inert: !open, 'aria-hidden': !open || undefined},
        h('div', {className: 'dp-sheet', style: tall ? {minHeight: 'min(72vh,' + tall + 'px)'} : undefined},
          asks.length + waiting.length > 0 && h('section', {'aria-label': 'Needs you'}, asks.map(ask),
            waiting.map(t => h('div', {key: t.id, className: 'dp-ask'}, h('div', {className: 'label'}, icon('ask'), 'Asks in its thread'),
              h('button', {type: 'button', className: 'text link', onClick: () => go(t)}, t.title)))),
          decisions.length > 0 && h('section', {'aria-label': 'Decisions'},
            h('div', {className: 'dp-head'}, heading('decision', 'Decisions'), decisions.length > 4 && find),
            h(Rows, {items: found, render: decision, limit: words.length ? Infinity : 4}),
            !found.length && h('p', {className: 'dp-none dim', role: 'status'}, 'No decision matches “' + query.trim() + '”.')),
          group('working', 'Working', working, thread, 8), group('testing', 'Testing', testing, item, 8),
          group('pull', 'Open pull requests', idle, item, 5), group('issue', 'Issues', issues, item, 5),
          empty && h('p', {className: 'dp-none dim'}, 'No open issues, pull requests or decisions in this repository.'),
          error && h('p', {className: 'dp-none dim', role: 'alert'}, error))))))
}
