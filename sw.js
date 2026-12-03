/* GemiTakip v2: internetsiz açılış için uygulama dosyalarını saklar.
   Aynı adreste başka uygulamalar da var: yalnızca "tersanetakip-" ile başlayan önbelleklere dokunulur. */
var PREFIX="tersanetakip-",CACHE=PREFIX+"1";
var FILES=["./","./index.html","./manifest.json","./icon-192.png","./icon-512.png"];
self.addEventListener("install",function(e){
  // dosyalar tek tek saklanır: biri eksik olsa bile diğerleri saklanır
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(FILES.map(function(f){return fetch(f,{cache:"no-store"}).then(function(r){if(r&&r.ok)return c.put(f,r);}).catch(function(){});}));
  }).then(function(){return self.skipWaiting();}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf(PREFIX)===0&&k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
function fromCache(req,isPage){
  return caches.open(CACHE).then(function(c){
    return c.match(req,{ignoreSearch:true}).then(function(m){
      if(m||!isPage)return m;
      return c.match("./index.html").then(function(i){return i||c.match("./");});
    });
  });
}
self.addEventListener("fetch",function(e){
  var req=e.request,u=new URL(req.url);
  if(req.method!=="GET"||u.origin!==self.location.origin)return;   // Google ve Drive istekleri dokunulmadan geçer
  var isPage=req.mode==="navigate";
  // simgeler ve manifest önbellekten: boşuna kota harcanmasın
  if(!isPage){e.respondWith(fromCache(req,false).then(function(m){return m||fetch(req);}));return;}
  e.respondWith(new Promise(function(resolve){
    var done=false;
    function give(r){if(!done&&r){done=true;resolve(r);}}
    // sayfa açılışında ağ 4 saniyede cevap vermezse saklanan kopya açılır
    var timer=setTimeout(function(){fromCache(req,true).then(give);},4000);
    var net=fetch(u.href,{cache:"no-cache",credentials:"same-origin"}).then(function(r){
      clearTimeout(timer);
      if(r&&r.ok){var a=r.clone(),b=r.clone();return caches.open(CACHE).then(function(c){return Promise.all([c.put("./index.html",a),c.put("./",b)]);}).then(function(){give(r);},function(){give(r);});}
      return fromCache(req,true).then(function(m){give(m||r);});
    },function(){
      clearTimeout(timer);
      return fromCache(req,true).then(function(m){give(m||Response.error());});
    });
    e.waitUntil(net);
  }));
});
