import {spawnSync} from 'node:child_process'
const python=(...args)=>spawnSync('python',['-B',...args],{stdio:'inherit'})
const missing=python('-c','import importlib.util,sys; sys.exit(77 if importlib.util.find_spec("PIL") is None else 0)')
if(missing.error?.code==='ENOENT'||missing.status===77) {
  console.warn('WARNING: PROCESSOR TESTS SKIPPED. Python or Pillow is missing.')
} else {
  if(missing.status!==0) throw missing.error||Error('Python probe failed')
  const result=python('tools/test-process-sprite.py')
  if(result.status!==0) throw result.error||Error('Sprite processor tests failed')
}
