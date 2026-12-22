import { readFileSync, readdirSync, existsSync } from 'node:fs'
const read = path => readFileSync(path, 'utf8')
const names = ['pokemon', 'mtg'].flatMap(id =>
  read('tools/denylist-' + id + '.txt').trim().split(/\r?\n/))
const escape = s => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')
const match = new RegExp('(?<![\\p{L}\\p{N}])(?:' + names.map(escape).join('|') + ')(?![\\p{L}\\p{N}])', 'iu')
let issues = 0
function check(path, s) {
  const hit = match.exec(s.normalize('NFC'))
  if (hit) {
    console.error(path + ' contains ' + hit[0])
    issues++
  }
}
function visit(path, x) {
  if (typeof x === 'string') check(path, x)
  else if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) visit(path + '.' + k, v)
  }
}
if (existsSync('content')) {
  for (const f of readdirSync('content').filter(f => f.endsWith('.json'))) {
    visit(f, JSON.parse(read('content/' + f)))
  }
} else {
  for (const path of ['js/data/lang-en.js', 'js/data/lang-en-1.1.js']) {
    read(path).split('\n').forEach((s, i) => check(path + ':' + (i + 1), s))
  }
}
if (issues) process.exitCode = 1
else console.log('Originality OK (' + names.length + ' terms)')
