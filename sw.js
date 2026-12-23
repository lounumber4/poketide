// The generated manifest contains only local game resources.
importScripts('./offline.js')
const cacheName='manatide.0.1.'+self.contentVersion
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName)
    await cache.addAll(self.gameFiles)
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('manatide.0.1.') && key!==cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||url.origin!==location.origin) return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    // A query such as /?dev=1 must use the same shell as its cached scripts.
    // Keep exact cache keys for subresources, including versioned URLs.
    const shell=event.request.mode==='navigate' &&
      (url.pathname===new URL(self.registration.scope).pathname || url.pathname.endsWith('/index.html'))
    return await cache.match(event.request,{ignoreSearch:shell}) || fetch(event.request)
  })())
})
