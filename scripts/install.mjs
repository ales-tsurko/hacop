import { createHash, randomUUID } from 'node:crypto'
import { chmod, lstat, mkdir, open, readFile, realpath, rename, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'

const prefix = '<!-- hacop:begin'
const end = '<!-- hacop:end -->'
const beginPattern = /^<!-- hacop:begin sha256=([a-f0-9]{64}) -->$/u
const canonical = new URL('../INSTRUCTIONS.md', import.meta.url)
const hash = (data) => createHash('sha256').update(data, 'latin1').digest('hex')

function manageBlock(original, instructions, command) {
  // Latin-1 keeps byte offsets reversible, including BOM and mixed newline conventions.
  const text = original.toString('latin1')
  const bom = text.startsWith('\xef\xbb\xbf') ? text.slice(0, 3) : ''
  const body = text.slice(bom.length)
  const markers = Array.from(body.matchAll(/^<!-- hacop:(?:begin|end)[^\r\n]*/gmu))
  const eol = body.match(/\r?\n/u)?.[0] ?? '\n'
  const makeBlock = (newline) => {
    const payload = instructions.toString('latin1').replaceAll('\n', newline)
    return `${prefix} sha256=${hash(payload)} -->${newline}${payload}${end}${newline}${newline}`
  }

  if (markers.length === 0) {
    if (command === 'uninstall') return original
    const legacy = /^# Communication protocol[ \t]*\r?$/imu.test(body) && /compact semantic tree format/iu.test(body)
    const canonicalCopy = body.replaceAll('\r\n', '\n').includes(instructions.toString('latin1').trimEnd())
    if (legacy || canonicalCopy || /^# hacop v\d+\b/imu.test(body)) {
      throw new Error('Unmanaged hacop instructions already present. Remove or migrate them manually.')
    }
    return Buffer.from(bom + makeBlock(eol) + body, 'latin1')
  }

  const [opening, closing] = markers
  const match = beginPattern.exec(opening[0])
  if (markers.length !== 2 || !match || closing[0] !== end) {
    throw new Error('Malformed or duplicate hacop markers. File left untouched.')
  }
  const start = opening.index
  const blockEOL = body.slice(start + opening[0].length).match(/^\r?\n/u)?.[0]
  if (!blockEOL) throw new Error('Malformed hacop opening marker. File left untouched.')
  const payloadStart = start + opening[0].length + blockEOL.length
  const suffixStart = closing.index + end.length + blockEOL.length * 2
  if (!body.slice(closing.index + end.length).startsWith(blockEOL.repeat(2))
    || hash(body.slice(payloadStart, closing.index)) !== match[1]) {
    throw new Error('Managed hacop block was edited. File left untouched.')
  }
  const replacement = command === 'uninstall' ? '' : makeBlock(blockEOL)
  return Buffer.from(bom + body.slice(0, start) + replacement + body.slice(suffixStart), 'latin1')
}

async function snapshot(path) {
  const stat = await lstat(path, { bigint: true }).catch((error) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
  if (!stat) return { bytes: Buffer.alloc(0) }
  if (!stat.isFile() || stat.nlink !== 1n) throw new Error('Target must be a regular file with one hard link.')
  return { bytes: await readFile(path), stat }
}

function sameFile(previous, current) {
  return previous.stat?.ino === current.stat?.ino
    && previous.stat?.dev === current.stat?.dev
    && previous.stat?.ctimeNs === current.stat?.ctimeNs
    && previous.bytes.equals(current.bytes)
}

async function main() {
  const [command, flag, value, ...extra] = process.argv.slice(2)
  if (!['install', 'uninstall'].includes(command) || (flag && (flag !== '--file' || !value || extra.length))) {
    throw new Error('Usage: node scripts/install.mjs install|uninstall [--file /path/to/AGENTS.md]')
  }
  const input = resolve(value ?? join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'AGENTS.md'))
  if (command === 'install') await mkdir(dirname(input), { recursive: true })
  const directory = await realpath(dirname(input)).catch((error) => {
    if (error.code === 'ENOENT' && command === 'uninstall') return undefined
    throw error
  })
  if (!directory) return

  const target = join(directory, basename(input))
  const lockPath = `${target}.hacop.lock`
  const lock = await open(lockPath, 'wx', 0o600)
  const temporary = join(directory, `.hacop-${randomUUID()}.tmp`)
  let temporaryExists = false
  try {
    const original = await snapshot(target)
    const updated = manageBlock(original.bytes, await readFile(canonical), command)
    if (original.bytes.equals(updated)) {
      console.log(`No changes to ${target}`)
      return
    }

    const output = await open(temporary, 'wx', 0o600)
    temporaryExists = true
    try {
      await output.writeFile(updated)
      if (original.stat) await chmod(temporary, Number(original.stat.mode & 0o777n))
      await output.sync()
    } finally {
      await output.close()
    }
    if (!sameFile(original, await snapshot(target))) throw new Error('Target changed during installation. Retry.')
    await rename(temporary, target)
    temporaryExists = false
    console.log(`Updated ${target}`)
  } finally {
    try {
      if (temporaryExists) await unlink(temporary)
    } finally {
      await lock.close()
      await unlink(lockPath)
    }
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
