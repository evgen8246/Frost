// Run after refreshing origin's remote-tracking branches in the task clone.
import { execFileSync } from 'node:child_process'

const [branch, sha, file, ...extra] = process.argv.slice(2)

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
}

function verify() {
  if (!branch || branch === 'HEAD' || !/^[0-9a-f]{40}$/.test(sha ?? '') ||
      !/^docs\/handoffs\/[\p{L}\p{N}._-]+\.md$/u.test(file ?? '') ||
      file.toLowerCase() === 'docs/handoffs/readme.md' || extra.length) {
    throw new Error('Ожидаются имя ветки origin, полный SHA и путь к записи в docs/handoffs/.')
  }
  const ref = 'refs/remotes/origin/' + branch
  git('check-ref-format', ref)
  if (git('cat-file', '-t', sha) !== 'commit') throw new Error('SHA должен указывать на коммит.')
  const tip = git('show-ref', '--verify', '--hash', ref)
  try {
    git('merge-base', '--is-ancestor', sha, tip)
  } catch (error) {
    if (error.status === 1) throw new Error('Коммит не входит в историю указанной ветки.')
    throw error
  }
  const entry = git('ls-tree', sha, '--', file)
  if (!/^100(644|755) blob /.test(entry)) {
    throw new Error('В указанном коммите отсутствует обычный файл передачи.')
  }
}

try {
  verify()
  console.log('SHA входит в историю ветки, файл передачи существует.')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
