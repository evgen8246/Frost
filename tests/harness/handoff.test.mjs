import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const checker = fileURLToPath(new URL('../../tools/check-handoff.mjs', import.meta.url))

test('handoff points to a published task commit containing the record', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'frost-handoff-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  const branch = 'agent/task'
  const record = 'docs/handoffs/issue-42.md'
  const check = (sha, file = record, name = branch) => {
    const result = spawnSync(process.execPath, [checker, name, sha, file], { cwd })
    if (result.error) throw result.error
    return result.status
  }

  git('init', '--quiet')
  git('config', 'user.name', 'Frost QA')
  git('config', 'user.email', 'qa@example.invalid')
  git('config', 'commit.gpgsign', 'false')
  mkdirSync(join(cwd, 'docs/handoffs'), { recursive: true })
  writeFileSync(join(cwd, record), '# Handoff\n')
  git('add', '--', record)
  git('commit', '-qm', 'task record')
  const published = git('rev-parse', 'HEAD')
  const remoteRef = 'refs/remotes/origin/' + branch
  git('update-ref', remoteRef, published)
  git('commit', '--allow-empty', '-qm', 'local work')
  const local = git('rev-parse', 'HEAD')

  // Baseline: looking up a blob locally succeeds even for the unpublished commit.
  assert.equal(git('cat-file', '-t', local + ':' + record), 'blob')
  assert.equal(check(local), 1)
  assert.equal(check(published), 0)
  assert.equal(check(published, 'docs/handoffs/missing.md'), 1)
  assert.equal(check(published, record, 'agent/unknown'), 1)
  assert.equal(check(published.slice(0, 7)), 1)
  git('tag', '--no-sign', '-a', 'release-test', published, '-m', 'tag object')
  assert.equal(check(git('rev-parse', 'refs/tags/release-test')), 1)
  git('update-ref', remoteRef, local)
  assert.equal(check(published), 0) // Earlier published handoffs remain usable.
})
