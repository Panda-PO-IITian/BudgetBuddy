// Package only explicitly public assets. Use a new cache for each build.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/manifest.webmanifest",
  ...readdirSync("dist/assets")
    .filter(
      (n) => /\.(js|css|ttf|png|svg)$/.test(n) || n === "sample-statement.csv",
    )
    .map((n) => "/assets/" + n),
];
const hash = createHash("sha256");
for (const file of files)
  hash
    .update(file)
    .update(readFileSync("dist" + (file === "/" ? "/index.html" : file)));
const version = hash.digest("hex").slice(0, 16);
writeFileSync(
  "dist/sw.js",
  [
    "const nameKey='budgetbuddy-shell-" + version + "';",
    "const publicFiles=" + JSON.stringify(files) + ";",
    String.raw`
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(nameKey);
 await cache.addAll(publicFiles.map(url=>new Request(url,{credentials:'omit',cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('budgetbuddy-shell-')&&key!==nameKey)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{
 if(event.data==='bb-version')event.source?.postMessage({type:'bb-version',files:publicFiles});
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||!publicFiles.includes(url.pathname))return;
 if(request.mode==='navigate'&&url.pathname==='/'){
   event.respondWith((async()=>{
    const backup=await caches.open(nameKey).then(c=>c.match('/'));
    const online=fetch(request,{cache:'no-store'}).then(r=>r.ok||!backup?r:backup).catch(()=>backup||Response.error());
    return backup?Promise.race([online,new Promise(resolve=>setTimeout(()=>resolve(backup),4000))]):online;
   })());
   return;
 }
 if(url.search)return;
 event.respondWith(caches.open(nameKey).then(cache=>cache.match(url.pathname)).then(hit=>hit||fetch(request)));
});
`,
  ].join("\n"),
);
