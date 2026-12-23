/* 旅行電子手帳：離線快取。有網路一定拿最新版網頁，沒網路才用上次存下來的 */
const NAME='tj-journal-v4';
const SHELL=['./','./manifest.webmanifest','./icon-192.png','./icon-180.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(NAME);
  await Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  // 只清掉本程式舊版的快取，不動同網域其他網頁的資料
  const scope=self.registration.scope;
  for(const n of await caches.keys()){
    if(n===NAME)continue;
    const c=await caches.open(n),ks=await c.keys(),mine=ks.filter(r=>r.url.startsWith(scope));
    if(n.startsWith('tj-journal-')||(ks.length&&mine.length===ks.length))await caches.delete(n);
    else await Promise.all(mine.map(r=>c.delete(r)));
  }
  await self.clients.claim();
})()));
/* 一邊顯示、一邊在背景存檔，不拖慢開啟速度 */
const put=(e,req,res)=>{if(res&&(res.ok||res.type==='opaque')){const c=res.clone(),w=caches.open(NAME).then(x=>x.put(req,c)).catch(()=>{});try{e.waitUntil(w)}catch(x){}}return res};
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(r.mode==='navigate'&&u.href.startsWith(self.registration.scope)){
    // 首頁網址統一存成 './'，網路 6 秒沒回應就先用快取
    const net=fetch(r,{cache:'no-cache'}).then(res=>put(e,'./',res));
    e.waitUntil(net.catch(()=>{}));
    e.respondWith((async()=>{
      const old=await caches.match('./',{cacheName:NAME});
      if(!old)return net;
      return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),6000))]);
    })());return;
  }
  const font=/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname),own=u.href.startsWith(self.registration.scope);
  if(font||own)e.respondWith((async()=>{
    const old=await caches.match(r,{cacheName:NAME}),net=fetch(r).then(res=>put(e,r,res));
    if(old){e.waitUntil(net.catch(()=>{}));return old}
    return net;
  })());
});
