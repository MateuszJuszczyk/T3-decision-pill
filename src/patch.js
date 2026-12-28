// Finds the few places the pill needs in T3 Code's built files. Names there change with every
// release, so each place is found by its shape. Anything unexpected stops the setup.
const N = String.raw`([\w$]+)`
const different = what => Error(`This version of T3 Code looks different (${what}). Nothing was changed. Please open an issue with your T3 Code version.`)

/** The first match in the files, smaller screens before the big entry file. */
function find(files, pattern, what, last = /^main-/) {
  const names = [...files.keys()].sort((a, b) => last.test(a) - last.test(b))
  for (const file of names) {
    const match = files.get(file).match(pattern)
    if (match) return {file, names: match.slice(1)}
  }
  throw different(what)
}

/** Makes a name used inside `file` importable, and returns the import line for it. */
function bring(files, file, local, as) {
  const text = files.get(file)
  for (const [, list, from] of text.matchAll(/import\{([^}]*)\}from"\.\/([^"]+)"/g))
    for (const part of list.split(',')) {
      const [exported, name = exported] = part.split(' as ')
      if (name === local) return `import {${exported} as ${as}} from './${from}'`
    }
  const alias = '__pill_' + as
  files.set(file, `${text}\nexport{${local} as ${alias}};\n`)
  return `import {${alias} as ${as}} from './${file}'`
}

/** Takes a Map of file name → text, changes it in place, and returns the text of api.js's imports. */
export function patch(files) {
  if (files.has('decision-pill.js')) throw Error('The pill is already in this frontend. Start from a clean one.')
  const chat = find(files, /"data-chat-header":!0/, 'conversation').file
  let text = files.get(chat)

  // The conversation's header, and right after it the row with the messages. The pill goes in between.
  const at = text.indexOf('"data-chat-header":!0')
  const row = new RegExp(String.raw`\),(?=\(0,${N}\.jsx\)\(\`div\`,\{className:\`relative flex min-h-0 min-w-0 flex-1\`)`).exec(text.slice(at, at + 6000))
  const header = new RegExp(String.raw`activeThreadEnvironmentId:${N}\.environmentId,.{0,400}?activeProject:${N}\?\?null`, 's').exec(text.slice(at, at + 4000))
  const maximized = new RegExp(String.raw`${N}\?null:\(0,[\w$]+\.jsxs\)\(\`header\`,\{[^{}]{0,60}$`).exec(text.slice(at - 200, at))
  const react = /\(0,([\w$]+)\.useSyncExternalStore\)/.exec(text) || /\(0,([\w$]+)\.useState\)/.exec(text)
  if (!row || !header || !maximized || !react) throw different('conversation header')
  const cut = at + row.index + row[0].length, [, thread, project] = header
  text = text.slice(0, cut)
    + `${maximized[1]}?null:(0,${row[1]}.jsx)(__DecisionPill,{React:${react[1]},environmentId:${thread}.environmentId,project:${project}??null,threadId:${thread}.id}),`
    + text.slice(cut)
  files.set(chat, `import{DecisionPill as __DecisionPill}from"./decision-pill.js";${text}`)

  // T3 Code scrolls a sent message to 24px below the top. The pill floats there, so messages stop below it.
  for (const [file, code] of files) if (code.includes('anchorOffset:24}') && code.includes('viewOffset:24}'))
    files.set(file, code.replaceAll('anchorOffset:24}', 'anchorOffset:60}').replaceAll('viewOffset:24}', 'viewOffset:60}')
      .replace(/(scroll:[\w$]+)\+25,(scrollLength:[\w$]+\.scrollLength)-25\}/, '$1+61,$2-61}'))

  const lines = []
  const use = (pattern, what, ...as) => {
    const {file, names} = find(files, pattern, what)
    as.forEach((name, i) => lines.push(bring(files, file, names[i], name)))
  }
  use(new RegExp(String.raw`await ${N}\(${N},[\w$]+\.readFile\(.{0,160}label:\`Read file to copy\``, 's'), 'reading data', 'runQuery', 'registry')
  use(new RegExp(String.raw`[^\w$.]${N}\([\w$]+,[\w$]+\.writeFile,.{0,260}label:\`Copy file to machine\``, 's'), 'sending data', 'runCommand')
  use(new RegExp(String.raw`[^\w$.]${N}\.oweDetailRefresh\(`), 'issues', 'issues')
  use(new RegExp(String.raw`[^\w$.]${N}\.reviewGuide\(\{environmentId`), 'pull requests', 'pulls')
  use(new RegExp(String.raw`[^\w$.]${N}\.visibleThreadShellsAtom`), 'threads', 'shells')
  use(new RegExp(String.raw`function ${N}\([\w$]+\)\{let ([\w$]+)=[\w$]+\(\);return [\w$]+\.useCallback\([\w$]+=>\2\.navigate\(\{\.\.\.`), 'navigation', 'useNavigate')
  return lines.join('\n') + '\n'
}
