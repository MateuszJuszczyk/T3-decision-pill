// Just enough of Electron's asar format to copy one folder out of an installed app.
import {closeSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'

export function extract(archive, folder, to) {
  const fd = openSync(archive, 'r')
  try {
    const sizes = Buffer.alloc(16)
    readSync(fd, sizes, 0, 16, 0)
    const header = Buffer.alloc(sizes.readUInt32LE(12))
    readSync(fd, header, 0, header.length, 16)
    const start = 8 + sizes.readUInt32LE(4)
    let node = JSON.parse(header.toString('utf8'))
    for (const part of folder.split('/')) {
      node = node.files?.[part]
      if (!node) throw Error('This T3 Code has no ' + folder + ' inside.')
    }
    const copy = (entry, path, target) => {
      for (const [name, child] of Object.entries(entry.files)) {
        if (!name || name === '.' || name === '..' || /[\\/]/.test(name)) throw Error('Unexpected file name in ' + archive)
        const from = path + '/' + name, out = join(target, name)
        if (child.files) { mkdirSync(out, {recursive: true}); copy(child, from, out); continue }
        if (child.link) continue
        mkdirSync(dirname(out), {recursive: true})
        if (child.unpacked) { writeFileSync(out, readFileSync(join(archive + '.unpacked', from))); continue }
        const data = Buffer.alloc(child.size)
        if (child.size) readSync(fd, data, 0, child.size, start + Number(child.offset))
        writeFileSync(out, data)
      }
    }
    mkdirSync(to, {recursive: true})
    copy(node, folder, to)
  } finally { closeSync(fd) }
}
