#!/usr/bin/env node
// Copies the frontend out of your T3 Code, adds the pill to the copy. The installed app is only read.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {extract} from './src/asar.js'
import {patch} from './src/patch.js'

const HELP = `node setup.mjs [options]

  --from <folder>   Add the pill to another custom frontend instead of the stock one
  --app <file>      Path to T3 Code's app.asar, when it is not found by itself
  --out <folder>    Where the patched copy goes (default: ~/.decision-pill/frontend)`
const MARK = 'decision-pill.json'
const here = dirname(fileURLToPath(import.meta.url))

function installed() {
  const env = process.env, places = {
    darwin: ['/Applications', join(homedir(), 'Applications')].map(p => [p, 'Contents/Resources/app.asar']),
    win32: [env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs'), env.ProgramFiles].filter(Boolean).map(p => [p, 'resources/app.asar']),
    linux: ['/opt', '/usr/lib'].map(p => [p, 'resources/app.asar']),
  }[process.platform] || []
  const found = places.flatMap(([place, inside]) => !existsSync(place) ? [] : readdirSync(place)
    .filter(name => /^t3[ -]?code/i.test(name)).map(name => join(place, name, inside))).filter(existsSync)
  // With both the stable and the nightly app installed, the most recently updated one wins.
  return found.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
}

function main() {
  const {values: given} = parseArgs({options: {from: {type: 'string'}, app: {type: 'string'}, out: {type: 'string'}, help: {type: 'boolean', short: 'h'}}})
  if (given.help) return console.log(HELP)
  const out = resolve(given.out || join(homedir(), '.decision-pill', 'frontend'))
  if (existsSync(out) && readdirSync(out).length && !existsSync(join(out, MARK)))
    throw Error(`${out} has other files in it. Choose an empty folder with --out.`)
  const from = given.from && resolve(given.from)
  if (from && !existsSync(join(from, 'index.html'))) throw Error(`${from} has no index.html.`)
  const app = from ? null : given.app ? resolve(given.app) : installed()
  if (!from && !(app && existsSync(app))) throw Error('T3 Code was not found. Pass the path to its app.asar with --app.')

  mkdirSync(dirname(out), {recursive: true})
  const work = mkdtempSync(out + '-')
  try {
    console.log('Copying the frontend from ' + (from || app))
    const page = () => readFileSync(join(work, 'index.html'), 'utf8')
    let old
    if (from) {
      // Other custom frontends may keep older asset folders around. Only the current one is needed.
      old = /["']\/(assets[\w.-]*)\//.exec(readFileSync(join(from, 'index.html'), 'utf8'))?.[1]
      cpSync(from, work, {recursive: true, dereference: true,
        filter: path => dirname(path) !== from || !/[\\/]assets[^\\/]*$/.test(path) || path === join(from, old || 'assets')})
    } else {
      extract(app, 'apps/server/dist/client', work)
      old = /["']\/(assets[\w.-]*)\//.exec(page())?.[1]
    }
    if (!old || !existsSync(join(work, old))) throw Error('This frontend has no assets folder.')
    const dir = join(work, old)

    console.log('Adding the pill')
    const files = new Map(readdirSync(dir).filter(name => name.endsWith('.js')).map(name => [name, readFileSync(join(dir, name), 'utf8')]))
    const before = new Map(files)
    const imports = patch(files)
    const rename = {'github.js': 'decision-pill-github.js', 'style.js': 'decision-pill-style.js', 'api.js': 'decision-pill-api.js', 'pill.js': 'decision-pill.js'}
    for (const [name, as] of Object.entries(rename)) {
      const source = readFileSync(join(here, 'src', name), 'utf8').replace(/from '\.\/([\w-]+\.js)'/g, (_, other) => `from './${rename[other]}'`)
      files.set(as, name === 'api.js' ? imports + source : source)
    }
    const changed = [...files].filter(([name, text]) => before.get(name) !== text)
    // A broken file would leave T3 Code on a blank page, so each one is checked first.
    for (const [name, text] of changed) {
      const check = spawnSync(process.execPath, ['--input-type=module', '--check'], {input: text, encoding: 'utf8'})
      if (check.status !== 0) throw Error(`${name} did not survive the change. Nothing was installed.\n${check.stderr.slice(0, 400)}`)
      writeFileSync(join(dir, name), text)
    }

    // T3 Code remembers assets by name, so new content needs a new folder name.
    const hash = createHash('sha256')
    for (const [name, text] of [...files].sort(([a], [b]) => a < b ? -1 : 1)) hash.update(name).update(text)
    const next = 'assets-' + hash.digest('hex').slice(0, 10)
    const named = new RegExp(`(?<=["'\`(]/?)${old.replaceAll('.', '\\.')}(?=/)`, 'g')
    for (const folder of [dir, work]) for (const name of readdirSync(folder)) {
      if (!/\.(js|css|html)$/.test(name)) continue
      const text = readFileSync(join(folder, name), 'utf8'), renamed = text.replace(named, next)
      if (renamed !== text) writeFileSync(join(folder, name), renamed)
    }
    renameSync(dir, join(work, next))
    writeFileSync(join(work, MARK), JSON.stringify({from: from || app}, null, 2) + '\n')
    rmSync(out, {recursive: true, force: true})
    renameSync(work, out)
  } finally { rmSync(work, {recursive: true, force: true}) }

  console.log(`\nDone: ${out}

First time: in T3 Code open View → Use Custom Frontend… and choose that folder.
After that: View → Reload.
To go back: View → Restore Bundled Frontend.`)
}

try { main() } catch (error) { console.error('\n' + error.message); process.exitCode = 1 }
