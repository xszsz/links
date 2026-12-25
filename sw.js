/* روابطي — offline shell + share target. Network first for the page, cache as the fallback. */
var CACHE='links-v26';
var SHARE_CACHE='links-share';
var SHARE_KEY='./share-inbox.json';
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
    return Promise.all(ks.filter(function(k){return k!==CACHE&&k!==SHARE_CACHE;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});

/* a link shared into the app from Android: keep it, then open the page */
function isShare(u){
  return /\/share-target\/?$/.test(u.pathname);
}
self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method==='POST'){
    var pu;
    try{pu=new URL(r.url);}catch(_){return;}
    if(!isShare(pu))return;
    e.respondWith((async function(){
      try{
        var d={title:'',text:'',url:'',ts:Date.now()};
        var ct=(r.headers.get('content-type')||'');
        if(ct.indexOf('multipart/form-data')>=0||ct.indexOf('application/x-www-form-urlencoded')>=0){
          var fd=await r.formData();
          d.title=String(fd.get('title')||'');
          d.text=String(fd.get('text')||'');
          d.url=String(fd.get('url')||'');
        }else{
          d.text=String(await r.text()||'').slice(0,4000);
        }
        var c=await caches.open(SHARE_CACHE);
        await c.put(SHARE_KEY,new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json'}}));
      }catch(_){}
      return Response.redirect(new URL('./?share=1',self.registration.scope).href,303);
    })());
    return;
  }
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
