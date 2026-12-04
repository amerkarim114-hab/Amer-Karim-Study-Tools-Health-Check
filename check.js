const col=require('./amer-karim-study-tools-health.postman_collection.json');
(async()=>{let bad=0;for(const it of col.item){const t=Date.now();const r=await fetch(it.request.url,{redirect:'follow'});const b=await r.text();const ms=Date.now()-t;
const ok=r.status===200&&ms<3000&&b.includes('Amer Karim');if(!ok)bad++;console.log(ok?'PASS':'FAIL',it.name,r.status,ms+'ms')}
console.log(bad?bad+' failing':'all passing');process.exit(bad?1:0)})()
