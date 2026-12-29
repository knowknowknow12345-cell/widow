// 정보상: every clip as a strip of 8 frames, and a check for holes around the joints on every frame (dev server, not the build):
//   node scripts/informant-shots.mjs [out.png]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire(import.meta.url)('playwright')); }
const OUT = process.argv[2] || 'screenshots/informant.png';
mkdirSync(dirname(OUT), { recursive: true });
const server = await createServer({ server: { port: 4871, strictPort: true }, logLevel: 'error' });
await server.listen();
const b=await chromium.launch(); const p=await b.newPage(); p.on('pageerror',e=>console.log(e.message)); p.on('console',m=>m.type()==='error'&&console.log(m.text()));
await p.goto('http://localhost:4871/scripts/han-soyul.html');
const r=await p.evaluate(async()=>{
 const {InformantRenderer,preloadInformant}=await import('/src/rendering/interlude/InformantRenderer.ts'); await preloadInformant();
 const {INFORMANT_CLIPS,Informant}=await import('/src/animation/Informant.ts');
 const S=130; const out=document.createElement('canvas'); 
 const list=[['idle',null],['talk',null],['walk',null],['turn',null],['startle',null],...['sit','sitTalk','laugh','setGlass','drink','handEnvelope','fingerPrice','leaf','gaze'].map(c=>[c,{on:'bench',height:20}]),...['sitTalk','laugh','gaze'].map(c=>[c,{on:'chair',height:32}])];
 out.width=S*8; out.height=S*list.length; const g=out.getContext('2d'); g.fillStyle='#8fa9b0'; g.fillRect(0,0,out.width,out.height);
 const t=document.createElement('canvas'); t.width=t.height=S; const c=t.getContext('2d',{willReadFrequently:true}); const gaps={};
 list.forEach(([clip,seat],row)=>{ const r=new InformantRenderer(); const sp=clip==='walk'?62:0; const n=clip==='turn'?32:Math.round(INFORMANT_CLIPS[clip].duration*60);
  r.paint(c,60,118);
  for(let i=0;i<n;i++){ const f=clip==='turn'&&i>=4?-1:1; r.actor.update(1/60,{clip:clip==='turn'?'idle':clip,x:i*sp/60,y:118,facing:f,speed:sp,seat}); c.clearRect(0,0,S,S); r.paint(c,60,118);
   const px=c.getImageData(0,0,S,S).data, A=(u,v)=>px[4*(S*v+u)+3];
   for(const nme of ['UpperArmNear','ForearmNear','HandNear','ThighNear','ThighFar','ShinNear','ShinFar','FootNear','FootFar','Head','Neck','Spine','Strap','Hat']){const q=r.actor.rig.bone(nme),u=Math.floor(60+r.actor.facing*q.worldX),v=Math.floor(118+q.worldY); if(!A(u,v)&&!A(u+1,v)&&!A(u-1,v)&&!A(u,v+1)&&!A(u,v-1))(gaps[clip+(seat?.on??'')+'/'+nme]??=[]).push(i);}
   const m=Array.from({length:8},(_,k)=>Math.floor((n-1)*k/7)); m.forEach((q,k)=>{if(q===i){g.drawImage(t,k*S,row*S)}});
  } g.fillStyle='#000'; g.fillText(clip+' '+(seat?.on??''),4,row*S+10); g.fillStyle='rgba(200,0,0,.5)'; g.fillRect(0,row*S+118,S*8,1); if(seat?.on==='bench'){g.fillRect(0,row*S+92,S*8,1)}});
 return {u:out.toDataURL().split(',')[1],gaps};
});
writeFileSync(OUT,Buffer.from(r.u,'base64')); console.log(JSON.stringify(r.gaps)); await b.close(); await server.close();
