/* روابطي — offline shell. Network first for the page, cache as the fallback. */
var CACHE='links-v25';
var SHELL=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-512-maskable.png'];

self.addEventListener('install',function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(SHELL.map(function(u){
      return c.add(new Request(u,{cache:'reload'})).catch(function(){});
    }));
  }));
});

self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});

self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET')return;
  var u;
  try{u=new URL(r.url);}catch(_){return;}
  if(u.origin!==self.location.origin)return;
  if(r.mode==='navigate'){
    e.respondWith(
      fetch(r).then(function(res){
        var cp=res.clone();
        caches.open(CACHE).then(function(c){c.put('./',cp);}).catch(function(){});
        return res;
      }).catch(function(){
        return caches.match('./').then(function(hit){return hit||caches.match(r);});
      })
    );
    return;
  }
  e.respondWith(
    caches.match(r).then(function(hit){
      if(hit)return hit;
      return fetch(r).then(function(res){
        if(res&&res.status===200&&res.type==='basic'){
          var cp=res.clone();
          caches.open(CACHE).then(function(c){c.put(r,cp);}).catch(function(){});
        }
        return res;
      });
    })
  );
});
