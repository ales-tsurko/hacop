import assert from 'node:assert/strict'
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const installer = fileURLToPath(new URL('../scripts/install.mjs', import.meta.url))
const canonical = new URL('../INSTRUCTIONS.md', import.meta.url)
const run = (script, command, file) => spawnSync(process.execPath, [script, command, '--file', file], { encoding: 'utf8' })

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'hacop-test-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  return { directory, target: join(directory, 'AGENTS.md') }
}

test('reinstall and uninstall preserve BOM, mixed line endings, permissions and external edits', async (t) => {
  const { target } = await fixture(t)
  const original = '\ufeff# Existing\r\nKeep this.\nNo final newline'
  await writeFile(target, original, { mode: 0o640 })
  await chmod(target, 0o640)
  assert.equal(run(installer, 'install', target).status, 0)
  const first = await readFile(target, 'utf8')
  assert.ok(first.startsWith('\ufeff<!-- hacop:begin'))
  assert.ok(first.endsWith(original.slice(1)))
  assert.equal((await stat(target)).mode & 0o777, 0o640)
  assert.equal(run(installer, 'install', target).status, 0)
  assert.equal(await readFile(target, 'utf8'), first)
  await writeFile(target, first + '\nNew external instruction')
  assert.equal(run(installer, 'uninstall', target).status, 0)
  assert.equal(await readFile(target, 'utf8'), original + '\nNew external instruction')
  assert.equal(run(installer, 'uninstall', target).status, 0)
})

test('install upgrades the managed block in place without duplicating it', async (t) => {
  const { directory, target } = await fixture(t)
  const scripts = join(directory, 'scripts')
  const script = join(scripts, 'install.mjs')
  const rules = join(directory, 'INSTRUCTIONS.md')
  await mkdir(scripts)
  await copyFile(installer, script)
  await writeFile(target, '# Existing\n')
  await writeFile(rules, '# hacop v1\nOriginal instructions\n')
  assert.equal(run(script, 'install', target).status, 0)
  await writeFile(rules, '# hacop v1\nUpdated instructions\n')
  assert.equal(run(script, 'install', target).status, 0)
  const updated = await readFile(target, 'utf8')
  assert.equal(updated.match(/<!-- hacop:begin/g).length, 1)
  assert.ok(updated.includes('Updated instructions'))
  assert.ok(updated.endsWith('# Existing\n'))
  assert.equal(run(script, 'uninstall', target).status, 0)
  assert.equal(await readFile(target, 'utf8'), '# Existing\n')
})

test('refuses edited, malformed, duplicated or unmanaged installations', async (t) => {
  const { target } = await fixture(t)
  assert.equal(run(installer, 'install', target).status, 0)
  const first = await readFile(target, 'utf8')
  for (const source of [
    first.replace('Use hacop', 'Edited hacop'),
    first.replace('hacop:end', 'hacop:bad'),
    first + first,
    '# Communication protocol\n\nUse a compact semantic tree format.\n',
    await readFile(canonical, 'utf8'),
  ]) {
    await writeFile(target, source)
    assert.equal(run(installer, 'install', target).status, 1)
    assert.equal(await readFile(target, 'utf8'), source)
  }
})

test('a symlink target is left untouched', async (t) => {
  const { directory, target } = await fixture(t)
  const actual = join(directory, 'actual.md')
  await writeFile(actual, 'Other content')
  await symlink(actual, target)
  assert.equal(run(installer, 'install', target).status, 1)
  assert.equal(await readFile(actual, 'utf8'), 'Other content')
})
