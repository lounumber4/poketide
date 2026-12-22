import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const mimes={'.js':'text/javascript','.html':'text/html','.css':'text/css','.webmanifest':'application/manifest+json','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.ttf':'font/ttf'}
export function serve(port=0,api) {
  const server=http.createServer(async(req,res)=>{
    try {
      if(api && req.url.startsWith('/api/')) return await api.handle(req,res)
      const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html'
      if(!/^(?:(?:js|css|assets)\/|index\.html$|sw\.js$|offline\.js$|favicon\.ico$|manifest\.webmanifest$|version\.json$)/.test(path)||/[\\:]|\.\./.test(path)) throw Error()
      const data=await readFile(path)
      res.writeHead(200,{'Content-Type':mimes[extname(path)]||'application/octet-stream','Cache-Control':'no-cache'})
      res.end(data)
    }catch{res.writeHead(404).end()}
  })
  return new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',()=>resolve(server)))
}
if(import.meta.main){
  const server=await serve(Number(process.argv[2]||8000))
  console.log('http://127.0.0.1:'+server.address().port+'/')
}
