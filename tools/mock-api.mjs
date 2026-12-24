import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from '../worker/src/index.js'

// Run the checked-in Worker under Node. Only D1 and the HTTP transport are mocked.
export function mockApi() {
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync('worker/schema.sql','utf8'))
  const DB={
    prepare(sql) {
      const stmt=db.prepare(sql)
      return {bind:(...params)=>({
        first:()=>stmt.get(...params),run:()=>stmt.run(...params),all:()=>({results:stmt.all(...params)})
      })}
    }
  }
  const calls=[]
  async function handle(req,res) {
    const chunks=[]
    for await(const chunk of req) chunks.push(chunk)
    const body=chunks.length?Buffer.concat(chunks):undefined
    const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body})
    const response=await worker.fetch(request,{DB})
    calls.push({method:req.method,path:req.url,status:response.status})
    res.writeHead(response.status,Object.fromEntries(response.headers))
    res.end(await response.text())
  }
  function save(email) {
    return JSON.parse(db.prepare('SELECT save_json FROM users WHERE email=?').get(email).save_json)
  }
  return {handle,calls,save,fetch:request=>worker.fetch(request,{DB}),close:()=>db.close()}
}
