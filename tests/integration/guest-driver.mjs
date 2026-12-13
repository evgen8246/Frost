// PowerShell owns this process tree and waits for /status before running a case.
import { startEdge } from './edge-process.mjs'
const [edge, profile] = process.argv.slice(2)
if (!edge || !profile) throw new Error('Guest driver requires EdgeDriver and an isolated profile')
const driver = startEdge(edge, 4444, profile)
driver.once('error', error => {
  console.error(error.message)
  process.exitCode = 1
})
driver.once('exit', code => { process.exitCode = code ?? 1 })
