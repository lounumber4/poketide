// Only local static resources requested by the game enter this cache.
const cacheName='manatide.0.1'
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||url.origin!==location.origin) return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    try {
      const response=await fetch(event.request)
      if(response.ok) await cache.put(event.request,response.clone())
      return response
    } catch(error) {
      const local=await cache.match(event.request)
      if(local) return local
      throw error
    }
  })())
})
