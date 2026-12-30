import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'

const read = path => readFileSync(path, 'utf8')
const program = ts.createProgram(['src/ipc.ts', 'src/events.ts'], {
  strict: true, target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
})
const checker = program.getTypeChecker()
const source = program.getSourceFile('src/ipc.ts')
const contract = source.statements.find(node => ts.isTypeAliasDeclaration(node) && node.name.text === 'Commands')
const commands = new Map(contract.type.members.map(member => [member.name.text, member.type.elements]))

// The IPC tables use one cell for one or several command names, or an event URI.
const api = read('docs/API_CONTRACT.md')
const documented = new Set()
const targets = new Map()
for (const [, names, target] of api.matchAll(/^\| ([a-z][^|]+?) \| ([^|]+?) \|/gm)) {
  for (const name of names.split(', ')) {
    if (documented.has(name)) throw new Error('Duplicate IPC documentation: ' + name)
    documented.add(name)
    if (name.startsWith('frost://')) targets.set(name, target)
  }
}

function checkDocumented(name) {
  if (!documented.delete(name)) throw new Error('Missing IPC documentation: ' + name)
}

// Translate the wire types used by Frost. Stop on an unfamiliar Rust signature.
function wireType(type) {
  const wrapper = /^(Option|Vec)<(.+)>$/.exec(type)
  if (wrapper) return wireType(wrapper[2]) + (wrapper[1] === 'Vec' ? '[]' : '?')
  const types = {
    String: 'string', "&'static str": 'string', PathBuf: 'string', QueueDirection: 'string', bool: 'boolean',
    usize: 'number', u32: 'number', u64: 'number', f64: 'number', '()': 'void', 'Channel<u32>': 'Channel<number>',
    'stats::Snapshot': 'TransferSnapshot', Stats: 'SessionStats',
    Settings: 'Settings', Torrent: 'Torrent', Preview: 'Preview', Details: 'Details', TorrentFile: 'TorrentFile',
  }
  if (!types[type]) throw new Error('Unknown Rust IPC type ' + type)
  return types[type]
}

function clientType(type) {
  if (type.isUnion()) {
    const value = checker.getNonNullableType(type)
    if (value !== type) return clientType(value) + '?'
  }
  if (type.isStringLiteral() || type.isUnion() && type.types.every(t => t.isStringLiteral())) return 'string'
  if (checker.isArrayType(type)) return clientType(checker.getTypeArguments(type)[0]) + '[]'
  if (type.symbol?.name === 'Channel') return checker.typeToString(type)
  return type.aliasSymbol?.name ?? type.symbol?.name ?? checker.typeToString(type)
}

function check(label, actual, expected) {
  if (actual !== expected) throw new Error(label + ' — TypeScript: ' + actual + ', Rust: ' + expected)
}

const handlers = /generate_handler!\s*\[([^\]]+)\]/.exec(read('src-tauri/src/main.rs'))[1]
for (const handler of handlers.split(',').map(entry => entry.trim()).filter(Boolean)) {
  const path = handler.split('::')
  const name = path.pop()
  if (name.startsWith('qa_')) continue
  if (!commands.has(name)) throw new Error('Missing IPC contract for ' + name)
  const [args, output] = commands.get(name)
  checkDocumented(name)
  commands.delete(name)
  const rust = read('src-tauri/src/' + path.join('/') + '.rs')
  const signature = new RegExp('\\bfn\\s+' + name + '\\s*\\(([^)]*)\\)\\s*(?:->\\s*([^{]+))?\\{').exec(rust)
  if (!signature) throw new Error('Cannot read signature of ' + handler)
  const params = signature[1].replace(/\b\w+:\s*(?:tauri::)?(?:State<[^>]+>|AppHandle)\s*,?/g, '')
  const fields = new Map(checker.getTypeAtLocation(args).getProperties().map(field =>
    [field.name, clientType(checker.getTypeOfSymbolAtLocation(field, args))]))
  for (const param of params.split(',').map(entry => entry.trim()).filter(Boolean)) {
    const [key, type] = param.split(/:\s+/)
    const camel = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
    const expected = wireType(type)
    const actual = fields.get(camel)
    // A client may always supply an optional Rust parameter.
    if (expected !== actual + '?') check(name + '.' + camel, actual, expected)
    fields.delete(camel)
  }
  if (fields.size) throw new Error(name + ' unexpected arguments: ' + [...fields.keys()].join(', '))
  const result = (signature[2]?.trim() ?? '()').replace(/^Result<(.+),\s*String>$/, '$1')
  check(name + ' result', clientType(checker.getTypeAtLocation(output)), wireType(result))
}
if (commands.size) throw new Error('Unregistered IPC commands: ' + [...commands.keys()].join(', '))

function checkPayload(file, rustName, clientFile, clientName, optional = [], unused = []) {
  const client = program.getSourceFile('src/' + clientFile + '.ts')
  const declaration = client.statements.find(node => node.name?.text === clientName)
  const fields = new Map(checker.getTypeAtLocation(declaration).getProperties().map(field =>
    [field.name, clientType(checker.getTypeOfSymbolAtLocation(field, declaration))]))
  const body = new RegExp('struct ' + rustName + '\\s*\\{([^}]+)\\}').exec(read('src-tauri/src/' + file + '.rs'))[1]
  for (const [, key, type] of body.matchAll(/^ *(?:pub )?(\w+): ([^,]+),/gm)) {
    if (unused.includes(key)) continue
    const camel = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
    const expected = wireType(type) + (optional.includes(key) ? '?' : '')
    check(clientName + '.' + camel, fields.get(camel), expected)
    fields.delete(camel)
  }
  if (fields.size) throw new Error(clientName + ' unexpected fields: ' + [...fields.keys()].join(', '))
}

checkPayload('transfer/queue/settings', 'Settings', 'queueSettings', 'Settings', ['theme'])
checkPayload('transfer/stats', 'Snapshot', 'transferSnapshot', 'TransferSnapshot')
checkPayload('transfer/stats', 'Stats', 'transferSnapshot', 'SessionStats')
checkPayload('transfer', 'Torrent', 'transfers', 'Torrent', [], ['sort_key', 'uploaded_bytes'])
checkPayload('transfer', 'TorrentFile', 'torrentPreview', 'TorrentFile', ['downloaded_bytes'])
checkPayload('transfer', 'Preview', 'torrentPreview', 'Preview')
checkPayload('transfer', 'Details', 'torrentPreview', 'Details')
checkPayload('desktop/tray', 'TraySyncPayload', 'events', 'TraySyncPayload')

// Production events use string literals in emit_to. The notification probe is QA-only.
const events = program.getSourceFile('src/events.ts').statements.find(node => node.name?.text === 'FrostEvents')
const declared = new Set(events.members.map(member => member.name.text))
for (const name of declared) checkDocumented(name)
if (documented.size) throw new Error('Unknown documented IPC entries: ' + [...documented].join(', '))
const emitted = new Set()
for (const file of readdirSync('src-tauri/src', { recursive: true })) {
  if (!file.endsWith('.rs')) continue
  const rust = read('src-tauri/src/' + file)
  for (const [, target, name] of rust.matchAll(/\.emit_to\(\s*"([^"]+)",\s*"(frost:\/\/[^"]+)"/g)) {
    if (name === 'frost://completion-notified') continue
    if (!declared.has(name)) throw new Error('Missing IPC event: ' + name)
    if (targets.get(name) !== target) throw new Error(file + ': unexpected target for ' + name + ': ' + target)
    emitted.add(name)
  }
}
for (const name of declared) if (!emitted.has(name)) throw new Error('No Rust emitter for ' + name)
