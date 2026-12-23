import { readFileSync, readdirSync, existsSync } from 'node:fs'
const read = path => readFileSync(path, 'utf8')
const allow = JSON.parse(read('tools/originality-allowlist.json'))
const [proper,titles]=read('tools/denylist-mtg.txt').trim().split(/^# Exact names\r?$/m)
const lines=s=>s.trim().split(/\r?\n/)
const names = readdirSync('tools').filter(f=>/^denylist-.*\.txt$/.test(f)&&f!=='denylist-mtg.txt')
  .flatMap(f=>lines(read('tools/'+f))).concat(lines(proper))
// Only full display names collide with ordinary dictionary words in card titles.
// Coined words and species are forbidden even inside a longer name or in prose.
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const exact=new Set(lines(titles).map(fold))
const escape = s => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')
const match = new RegExp('(?<![\\p{L}\\p{N}])(?:' + names.map(escape).join('|') + ')(?![\\p{L}\\p{N}])', 'iu')
let issues = 0
function check(path, s, display=false) {
  const hit = match.exec(s.normalize('NFC'))
  if (hit || display && exact.has(fold(s))) {
    console.error(path + ' contains ' + (hit?.[0] ?? s))
    issues++
  }
}
function visit(path, x) {
  // Match the entire approved value at its exact JSON path, as for source lines.
  if (allow.exceptions[path]?.includes(x)) return
  if (typeof x === 'string') check(path, x, /\.(name|title)$/.test(path))
  else if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) visit(path + '.' + k, v)
  }
}
if (existsSync('content')) {
  for (const f of readdirSync('content').filter(f => f.endsWith('.json'))) {
    visit(f, JSON.parse(read('content/' + f)))
  }
}
const wide = process.argv.includes('--strings')
const legacy = new RegExp(allow.rule,'iu')
function scan(dir='') {
  for (const entry of readdirSync(dir||'.',{withFileTypes:true})) {
    const path=dir+entry.name
    if (entry.isSymbolicLink() || ['.git','artifacts','node_modules','.tmp','.npm'].includes(entry.name) ||
      allow.ignore.includes(path) || allow.ignore.includes(path+'/')) continue
    if (entry.isDirectory()) { scan(path+'/'); continue }
    if (!/\.(?:js|mjs|py|html|json|md|webmanifest|css|txt|svg)$/i.test(path)) continue
    const app=/^(?:js\/|css\/|index\.html|manifest\.webmanifest)/.test(path)
    const prompt=path.startsWith('art-raw/')&&path.endsWith('.prompt.txt')
    if (!app && !prompt && !wide) continue
    read(path).split(/\r?\n/).forEach((line,i)=>{
      if(allow.exceptions[path]?.includes(line)) return
      const where=path+':'+(i+1)
      const sanitized=allow.neutralWords.reduce((s,word)=>s.replaceAll(word,''),line)
      if(wide && legacy.test(sanitized)) {
        console.error(where+' contains '+line.match(legacy)[0])
        issues++
      }
      if(app||prompt) check(where,line)
    })
  }
}
scan()
if (issues) process.exitCode = 1
else console.log('Originality OK (' + (names.length+exact.size) + ' terms'+(wide?', repository strings':'')+')')
