/* استوديو المدونة - عامل الخدمة
   يخزّن هيكل التطبيق فقط (الصفحة والأيقونات) ليعمل بلا إنترنت عند الفتح.
   لا يخزّن أي طلب إلى Gemini أو OpenAI أو Apps Script أو بلوجر. */

var VERSION = 'studio-v1';
var CACHE = VERSION;
var ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){ return c.addAll(ASSETS); }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      /* نحذف مخابئ هذا التطبيق فقط. مخابئ أي تطبيق آخر على نفس النطاق تبقى كما هي. */
      return Promise.all(keys.filter(function(k){
        return k.indexOf('studio-') === 0 && k !== CACHE;
      }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET'){ return; }

  var url;
  try { url = new URL(req.url); } catch(err){ return; }

  /* لا نلمس أي طلب خارج موقع التطبيق: مفاتيح الذكاء الاصطناعي والسكربت تمر مباشرة */
  if(url.origin !== self.location.origin){ return; }

  if(req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put('./index.html', copy); });
        return res;
      }).catch(function(){ return caches.match('./index.html'); })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function(hit){
      if(hit){ return hit; }
      return fetch(req).then(function(res){
        if(res && res.ok && res.type === 'basic'){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
