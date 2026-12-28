// Everything the pill takes from T3 Code. Setup writes the imports above this line.
/* global runQuery, runCommand, registry, issues, pulls, shells, useNavigate */

export const threads = () => registry.get(shells.visibleThreadShellsAtom)
export const onThreads = callback => registry.subscribe(shells.visibleThreadShellsAtom, callback)
export function useOpenThread() {
  const navigate = useNavigate()
  return (environmentId, threadId) => navigate({to: '/$environmentId/$threadId', params: {environmentId, threadId}})
}

function value(result, what) {
  if (result._tag === 'Success') return result.value
  throw Error(what)
}

const short = (text, max) => text.length > max ? text.slice(0, max - 1) + '…' : text

/** The project's issues and pull requests, read and written through T3 Code's own connection. */
export function connect(environmentId, projectId) {
  const ask = async (atom, input, what) => value(await runQuery(registry, atom({environmentId, input}),
    {label: 'Decision pill: read', reportFailure: false, refresh: true}), what)
  const tell = async (command, input) => value(await runCommand(registry, command, {environmentId, input},
    {label: 'Decision pill: send', reportFailure: false}), 'Could not send.')
  const comment = (item, body) => tell((item.kind === 'issue' ? issues : pulls).comment, {projectId, ...item.ref, body})
  return {
    issues: () => ask(issues.list, {state: 'all', projectId, limit: 100, sort: 'updated'}, 'Could not read the issues.'),
    pulls: () => ask(pulls.list, {state: 'all', projectId, limit: 100}, 'Could not read the pull requests.'),
    issue: ref => ask(issues.detail, {projectId, ...ref}, 'Could not read an issue.'),
    async pull(ref) {
      const input = {projectId, ...ref}
      const [detail, activity] = await Promise.all([ask(pulls.detail, input, 'Could not read a pull request.'),
        ask(pulls.activity, input, 'Could not read a pull request.')])
      return {...detail, comments: activity.comments}
    },
    comment,
    /** A new decision in place of an old one: on the same item while it is open, else as a new issue. */
    change(item, scope, decision, text) {
      const body = `Decision: ${text.replace(/\s+/g, ' ')}\nWhy: Changed by hand. It replaces “${decision.text}” ([${decision.label}](${decision.url})).`
      if (item?.open) return comment(item, body)
      if (!scope) throw Error('No place for a new issue.')
      return tell(issues.create, {projectId, ...scope, title: short('Change a decision: ' + text.replace(/\s+/g, ' '), 120), body, labels: [], assignees: []})
    },
  }
}
