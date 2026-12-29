(()=>{'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const W=1344,H=768,R=8;let finish={x:930,y:405};
const names=['Gracz 1','Gracz 2','Gracz 3','Gracz 4'],colors=['#d94c3e','#d6a53c','#367fbd','#45966a'],dark=['#7d211e','#805c1e','#17446d','#205b3b'],labels=['BŁYSK','ORZEŁ','METEOR','ŻABA'];
const trackImg=new Image();trackImg.src='STAGE1_final.webp?v=1';let currentTrackId=1;const stageFiles={1:{background:'STAGE1_final.webp',geometry:'STAGE01_final.json',name:'BOISKO SZKOLNE'},2:{background:'campaign/tracks/02/STAGE02_final.webp',geometry:'campaign/tracks/02/NAJNOWSZY02.json',name:'STÓŁ BILARDOWY'},3:{background:'campaign/tracks/03/STAGE03_nowyfinal.webp',geometry:'campaign/tracks/03/STAGE03_final.json',name:'PLANSZA 3'},4:{background:'campaign/tracks/04/STAGE04_final.webp',geometry:'campaign/tracks/04/STAGE04_final.json',name:'ŁAWKA W KLASIE'},5:{background:'campaign/tracks/05/STAGE05_final.jpeg',geometry:'campaign/tracks/05/STAGE05_final.json',name:'PLAŻA'}};
// Geometria Stage 1 jest wczytywana z pliku przygotowanego w edytorze.
let route=[],routeBranches=[],obstacles=[],surfaceZones=[],tunnels=[],routeHalfWidth=49,stageLoaded=false;
async function loadStage(trackId=1){
 try{
  const stage=stageFiles[trackId]||stageFiles[1];currentTrackId=trackId;const trackSurface=document.querySelector('.track');if(trackSurface){trackSurface.style.backgroundImage='none';}
  await new Promise((resolve,reject)=>{trackImg.onload=resolve;trackImg.onerror=()=>reject(new Error('Nie udało się wczytać grafiki '+stage.background));trackImg.src=stage.background+'?v=20261227-hd'});
  const response=await fetch(stage.geometry,{cache:'no-store'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data.route)||data.route.length<2||!Array.isArray(data.obstacles))throw new Error('Nieprawidłowy plik trasy');
  route=data.route.map(p=>({x:Number(p.x),y:Number(p.y)}));
  routeHalfWidth=Math.max(1,Number(data.trackWidth)||49);
  routeBranches=(Array.isArray(data.routeBranches)?data.routeBranches:[]).map(b=>({startIndex:Number(b.startIndex),endIndex:Number(b.endIndex),width:Number(b.width)||22,points:(b.points||[]).map(p=>({x:Number(p.x),y:Number(p.y)}))}));
  obstacles=data.obstacles.map(o=>({...o,type:o.shape==='rect'?'rect':o.shape==='triangle'?'triangle':o.shape==='irregular'?'irregular':o.shape==='circle'?'circle':'circle',r:Number(o.r)||17}));
  surfaceZones=(Array.isArray(data.surfaceZones)?data.surfaceZones:[]).map(z=>({...z,rx:(Number(z.w)||60)/2,ry:(Number(z.h)||60)/2,drag:z.kind==='oil'?1.001:z.kind==='earth'?.925:z.kind==='sand'?.94:.987}));
  tunnels=(Array.isArray(data.tunnels)?data.tunnels:[]).filter(t=>Array.isArray(t.points)&&t.points.length>=2).map(t=>({points:t.points.map(p=>({x:Number(p.x),y:Number(p.y)})),width:Math.max(4,Number(t.width)||16)}));
  finish={...route[route.length-1]};
  stageLoaded=true;
  document.querySelector('.trackname').textContent=stage.name;
  draw();return true;
 }catch(error){
  console.error('Nie udało się wczytać planszy '+trackId+':',error);
  window.lastStageLoadError=error?.message||String(error);document.getElementById('hint').textContent='BŁĄD WCZYTYWANIA PLANSZY: '+window.lastStageLoadError;console.error('Szczegóły błędu planszy:',error);return false;
 }
}
// Powrót następuje dopiero, gdy cały okrąg kapsla minie granicę korytarza.
let viewMode='2d',cameraHeading=0;let caps=[],active=0,drag=null,pan=null,aimMode='joystick',joystickPointerId=null,joystickVector={x:0,y:0},cameraFree=false,moving=false,finished=false,raf=0,last=0,cam={x:110,y:620},playerCount=1,playerTypes=['human','human','human','human'],playerNames=[...names],playerColors=[...colors],playerSkins=['classic','classic','classic','classic'],playerDifficulties=[38,38,38,38],botTimer=0,raceClockStartedAt=0,raceClockInterval=0,raceClockElapsedMs=0;


const RACE_SAVE_PREFIX='kapsel-racing-save-slot-';
let saveOverlay=null;
function raceSaveElapsed(){return raceClockStartedAt?Math.max(0,performance.now()-raceClockStartedAt):raceClockElapsedMs}
function ensureSaveOverlay(){
 if(saveOverlay)return saveOverlay;
 saveOverlay=document.createElement('section');saveOverlay.id='raceSaveOverlay';saveOverlay.setAttribute('role','dialog');saveOverlay.setAttribute('aria-modal','true');saveOverlay.setAttribute('aria-label','Zapisy gry');
 saveOverlay.innerHTML='<div class="save-card"><h2>💾 ZAPIS GRY</h2><p class="save-subtitle">DWA MIEJSCA NA TWOJE WYŚCIGI</p><div id="raceSaveSlots"></div><button type="button" class="save-close" id="raceSaveClose">ZAMKNIJ</button></div>';
 document.body.appendChild(saveOverlay);saveOverlay.addEventListener('click',e=>{if(e.target===saveOverlay)closeSaveOverlay()});document.getElementById('raceSaveClose').onclick=closeSaveOverlay;return saveOverlay;
}
function closeSaveOverlay(){if(saveOverlay)saveOverlay.style.display='none'}
function getRaceSave(slot){try{return JSON.parse(localStorage.getItem(RACE_SAVE_PREFIX+slot)||'null')}catch(e){return null}}
function saveRaceToSlot(slot){
 if(!stageLoaded||!caps.length){document.getElementById('hint').textContent='NIE MA WYŚCIGU DO ZAPISANIA';return false}
 const campaign=!!window.isCampaignActive?.();
 const snapshot={version:1,savedAt:new Date().toISOString(),trackId:currentTrackId,playerCount,playerTypes:[...playerTypes],playerNames:[...playerNames],playerColors:[...playerColors],playerSkins:[...playerSkins],playerDifficulties:[...playerDifficulties],caps:caps.map(c=>({...c})),active,moving,finished,viewMode,cameraFree,cam:{...cam},raceElapsedMs:raceSaveElapsed(),raceClockStarted:!!raceClockStartedAt,hint:document.getElementById('hint').textContent,campaign,campaignConfig:campaign?(window.campaignCurrentConfig?.()||{stage:currentTrackId,skin:playerSkins[0],color:playerColors[0],difficulty:playerDifficulties[1]||38}):null,campaignElapsedMs:campaign?(window.campaignRuntimeElapsed?.()||0):0};
 try{localStorage.setItem(RACE_SAVE_PREFIX+slot,JSON.stringify(snapshot));document.getElementById('hint').textContent='GRA ZAPISANA · SLOT '+slot;renderSaveSlots();return true}catch(error){console.error('Nie udało się zapisać wyścigu:',error);document.getElementById('hint').textContent='BRAK MIEJSCA NA ZAPIS';return false}
}
function renderSaveSlots(){
 const host=document.getElementById('raceSaveSlots');if(!host)return;
 host.innerHTML=[1,2].map(slot=>{const data=getRaceSave(slot),date=data?.savedAt?new Date(data.savedAt).toLocaleString('pl-PL'):'',stage=data?.trackId?(stageFiles[data.trackId]?.name||('PLANSZA '+data.trackId)):'',players=data?.playerCount||0;return '<div class="save-slot"><div><strong>SLOT '+slot+' · '+(data?'ZAPISANY':'PUSTY')+'</strong><small>'+(data?stage+' · '+players+' gr. · '+date:'Brak zapisu')+'</small></div><div class="save-slot-actions"><button type="button" data-save="'+slot+'">ZAPISZ</button><button type="button" data-load="'+slot+'" '+(data?'':'disabled')+'>WCZYTAJ</button><button type="button" data-delete="'+slot+'" '+(data?'':'disabled')+'>USUŃ</button></div></div>'}).join('');
 host.querySelectorAll('[data-save]').forEach(b=>b.onclick=()=>{saveRaceToSlot(Number(b.dataset.save));renderSaveSlots()});
 host.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>restoreRaceFromSlot(Number(b.dataset.load)));
 host.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{localStorage.removeItem(RACE_SAVE_PREFIX+Number(b.dataset.delete));renderSaveSlots()});
}
function openSaveOverlay(){ensureSaveOverlay();renderSaveSlots();saveOverlay.style.display='flex'}
async function restoreRaceFromSlot(slot){
 const snapshot=getRaceSave(slot);if(!snapshot||snapshot.version!==1)return;
 const loadButton=document.querySelector('[data-load="'+slot+'"]');if(loadButton){loadButton.disabled=true;loadButton.textContent='WCZYTYWANIE…'}
 try{
  if(raf)cancelAnimationFrame(raf);raf=0;if(botTimer)clearTimeout(botTimer);botTimer=0;moving=false;stopShotSound();stopStageMusic();hideQuickRaceResult();
  playerCount=Math.max(1,Math.min(4,Number(snapshot.playerCount)||1));playerTypes=Array.isArray(snapshot.playerTypes)?snapshot.playerTypes:['human'];playerNames=Array.isArray(snapshot.playerNames)?snapshot.playerNames:[...names];playerColors=Array.isArray(snapshot.playerColors)?snapshot.playerColors:[...colors];playerSkins=Array.isArray(snapshot.playerSkins)?snapshot.playerSkins:['classic'];playerDifficulties=Array.isArray(snapshot.playerDifficulties)?snapshot.playerDifficulties:[38];
  await Promise.all(playerSkins.slice(0,playerCount).map(loadSkin));
  const ok=await loadStage(Number(snapshot.trackId)||1);if(!ok)throw new Error(window.lastStageLoadError||'Nie udało się wczytać planszy');
  document.getElementById('mainMenu').hidden=true;document.getElementById('setupScreen').hidden=true;document.getElementById('trackSelectScreen').hidden=true;document.querySelector('.app').classList.add('playing');
  setup();if(botTimer)clearTimeout(botTimer);botTimer=0;
  caps=Array.isArray(snapshot.caps)?snapshot.caps.map(c=>({...c})):[];if(!caps.length)throw new Error('Zapis nie zawiera kapsli');
  active=Math.max(0,Math.min(caps.length-1,Number(snapshot.active)||0));finished=!!snapshot.finished;moving=!!snapshot.moving&&!finished;viewMode=snapshot.viewMode==='3d'?'3d':'2d';cameraFree=!!snapshot.cameraFree;cam=snapshot.cam&&Number.isFinite(snapshot.cam.x)&&Number.isFinite(snapshot.cam.y)?{...snapshot.cam}:{x:caps[active].x,y:caps[active].y};
  drag=null;pan=null;resetJoystick();const elapsed=Math.max(0,Number(snapshot.raceElapsedMs)||0);raceClockElapsedMs=elapsed;raceClockStartedAt=snapshot.raceClockStarted?performance.now()-elapsed:0;if(raceClockStartedAt){if(raceClockInterval)clearInterval(raceClockInterval);raceClockInterval=setInterval(updateRaceClock,100)}else if(raceClockInterval){clearInterval(raceClockInterval);raceClockInterval=0}updateRaceClock();
  const v=document.getElementById('view3DToggle');if(v)v.setAttribute('aria-pressed',String(viewMode==='3d'));
  document.getElementById('hint').textContent=snapshot.hint||'WCZYTANO ZAPIS GRY';update();draw();closeSaveOverlay();
  if(snapshot.campaign&&window.restoreCampaignRuntime)window.restoreCampaignRuntime(snapshot.campaignConfig,Number(snapshot.campaignElapsedMs)||0);
  if(moving){last=0;raf=requestAnimationFrame(tick)}else if(!finished&&caps[active]?.type==='bot')startBotTurn();
 }catch(error){console.error('Nie udało się wczytać zapisu:',error);document.getElementById('hint').textContent='BŁĄD WCZYTYWANIA ZAPISU';if(loadButton){loadButton.disabled=false;loadButton.textContent='WCZYTAJ'}}
}
document.getElementById('saveGameButton')?.addEventListener('click',openSaveOverlay);

function updateRaceClock(){const el=document.getElementById('raceTimer');if(!el)return;const ms=raceClockStartedAt?(raceClockInterval?Math.max(0,performance.now()-raceClockStartedAt):raceClockElapsedMs):0,m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,t=Math.floor(ms/100)%10;el.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+t}
function startRaceClock(){if(raceClockStartedAt)return;raceClockElapsedMs=0;raceClockStartedAt=performance.now();updateRaceClock();if(raceClockInterval)clearInterval(raceClockInterval);raceClockInterval=setInterval(updateRaceClock,100)}
function stopRaceClock(){if(raceClockStartedAt&&raceClockInterval)raceClockElapsedMs=Math.max(0,performance.now()-raceClockStartedAt);if(raceClockInterval){clearInterval(raceClockInterval);raceClockInterval=0}updateRaceClock()}
function hideQuickRaceResult(){const el=document.getElementById('quickRaceResult');if(el)el.remove()}
function showQuickRaceResult(racers){const winner=[...racers].filter(c=>Number.isFinite(c.finishAt)).sort((a,b)=>a.finishAt-b.finishAt)[0];const elapsed=raceClockElapsedMs||Math.max(0,performance.now()-(raceClockStartedAt||performance.now()));const ms=Math.max(0,elapsed),m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,t=Math.floor(ms/100)%10,time=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+t;hideQuickRaceResult();const overlay=document.createElement('section');overlay.id='quickRaceResult';overlay.innerHTML='<div class="quick-race-result-card"><div class="quick-race-kicker">KAPSEL RACING · OSIEDLOWA LIGA</div><h2>WYŚCIG ZAKOŃCZONY!</h2><div class="quick-race-celebration">'+Array.from({length:28},(_,i)=>'<i class="quick-race-confetti" style="--x:'+((i*37)%100)+'%;--delay:'+((i%7)*-.19)+'s;--duration:'+(2.1+(i%5)*.24)+'s;--hue:'+((i*47)%360)+'deg"></i>').join('')+'<div class="quick-race-cap"></div></div><h3>Zwycięzca: '+(winner?.name||'—')+'</h3><p>Czas wyścigu: <strong>'+time+'</strong></p><div class="quick-race-result-actions"><button type="button" id="quickRaceAgain">↻ PONÓW WYŚCIG</button><button type="button" id="quickRaceMenu">⌂ MENU GŁÓWNE</button></div></div>';document.body.appendChild(overlay);document.getElementById('quickRaceAgain').onclick=()=>{hideQuickRaceResult();setup()};document.getElementById('quickRaceMenu').onclick=()=>{hideQuickRaceResult();document.getElementById('mainMenuButton').click()}}

function setup(){stopRaceClock();raceClockStartedAt=0;raceClockElapsedMs=0;const clock=document.getElementById('raceTimer');if(clock)clock.textContent='00:00.0';hideQuickRaceResult();if(!stageLoaded){document.getElementById('hint').textContent='WCZYTYWANIE PLANSZY…';return}if(raf)cancelAnimationFrame(raf);if(botTimer)clearTimeout(botTimer);const startA=route[0],startB=route[1],startLen=Math.hypot(startB.x-startA.x,startB.y-startA.y)||1,startTX=(startB.x-startA.x)/startLen,startTY=(startB.y-startA.y)/startLen,startNX=-startTY,startNY=startTX;caps=Array.from({length:playerCount},(_,i)=>{const lane=(i-(playerCount-1)/2)*18,startX=startA.x+startNX*lane,startY=startA.y+startNY*lane;return{slot:i,name:playerNames[i]||('Gracz '+(i+1)),color:playerColors[i]||colors[i],dark:dark[i],skinIndex:[0,1,6,3][i],skinId:playerSkins[i]||'classic',type:playerTypes[i],difficulty:playerDifficulties[i]??38,startX,startY,x:startX,y:startY,vx:0,vy:0,angle:0,spin:0,done:false,eliminated:false,lastHitBy:null}});active=0;moving=finished=false;drag=null;pan=null;cameraFree=false;cam={x:startA.x,y:startA.y};document.querySelector('.app').classList.add('playing');document.getElementById('setupScreen').hidden=true;document.getElementById('hint').textContent=aimMode==='joystick'?'UŻYJ UCHWYTU, ABY USTAWIĆ KIERUNEK I SIŁĘ':'DOTKNIJ KAPSEL, PRZECIĄGNIJ DO TYŁU I PUŚĆ';aimJoystick.hidden=aimMode!=='joystick';update();draw();if(caps[active]?.type==='bot')startBotTurn()}
function update(){document.getElementById('activeName').textContent=finished?'Wyścig zakończony':(caps[active]?.name||'—');document.getElementById('progress').textContent=caps.filter(c=>c.done).length+' / '+caps.length;document.getElementById('racers').innerHTML=caps.map((c,i)=>'<div class="racer '+(i===active&&!finished?'active':'')+'"><b style="color:'+c.color+'">● '+c.name+'</b><small>'+(c.type==='bot'?'BOT · ':'CZŁOWIEK · ')+(c.eliminated?'WYELIMINOWANY':c.done?'META':Math.max(0,Math.round((routeProgress(c)/ (route.length-1))*100))+'% TRASY')+'</small></div>').join('')}
function tunnelClearance(x,y){let active=false,best=Infinity;for(const tunnel of tunnels){for(let i=1;i<tunnel.points.length;i++){const a=tunnel.points[i-1],b=tunnel.points[i],dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy||1,raw=((x-a.x)*dx+(y-a.y)*dy)/len2;if(raw<0||raw>1)continue;active=true;const dist=Math.hypot(x-(a.x+raw*dx),y-(a.y+raw*dy));best=Math.min(best,dist-tunnel.width)}}return active?best:null}
function isInsideTunnel(x,y){const clearance=tunnelClearance(x,y);return clearance!==null&&clearance<=R}
function routeDistance(x,y){const tunnel=tunnelClearance(x,y);if(tunnel!==null)return tunnel;let clearance=Infinity;const paths=[{points:route,width:routeHalfWidth},...routeBranches.map(b=>({points:[route[b.startIndex],...(b.points||[]),route[b.endIndex]].filter(Boolean),width:Math.max(1,Number(b.width)||22)}))];for(const path of paths)for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));clearance=Math.min(clearance,Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy))-path.width)}return clearance}
function routeProgress(c){
 let best=1e9,index=0;
 const paths=[{points:route,start:0,end:route.length-1},...routeBranches.map(b=>({points:[route[b.startIndex],...(b.points||[]),route[b.endIndex]].filter(Boolean),start:b.startIndex,end:b.endIndex}))];
 for(const path of paths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(c.x-(a.x+t*dx),c.y-(a.y+t*dy));
  if(d<best){best=d;index=path.start+(i-1+t)/(path.points.length-1)*(path.end-path.start)}
 }
 return index
}
function headingFor(c){if(Math.hypot(c.vx||0,c.vy||0)>.35)return Math.atan2(c.vy,c.vx);const p=routeProgress(c),i=Math.max(0,Math.min(route.length-2,Math.floor(p))),a=route[i],b=route[i+1];return Math.atan2((b?.y??a.y)-a.y,(b?.x??a.x)-a.x)}
function camera3D(c){const a=headingFor(c),fx=Math.cos(a),fy=Math.sin(a);return{a,fx,fy,rx:-fy,ry:fx,x:c.x-fx*200,y:c.y-fy*200}}
function project3D(x,y,camera){const dx=x-camera.x,dy=y-camera.y,forward=dx*camera.fx+dy*camera.fy,lateral=dx*camera.rx+dy*camera.ry,den=forward+200;if(den<18)return null;const scale=700/den;return{x:W/2+lateral*scale,y:130+84000/den,scale,forward}}
function unproject3D(sx,sy,camera){const dy=Math.max(8,sy-130),den=84000/dy,forward=den-200,lateral=(sx-W/2)*den/700;return{x:camera.x+camera.fx*forward+camera.rx*lateral,y:camera.y+camera.fy*forward+camera.ry*lateral}}
function screenPoint(e){const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)/r.width*W,sy=(e.clientY-r.top)/r.height*H;if(viewMode==='3d'){const c=caps[active]||{x:cam.x,y:cam.y},camera=camera3D(c);return unproject3D(sx,sy,camera)}const zoom=3.0;return{x:(sx-W/2)/zoom+cam.x,y:(sy-H/2)/zoom+cam.y}}
function drawTriangle(image,s0,s1,s2,p0,p1,p2){const den=s0.x*(s1.y-s2.y)+s1.x*(s2.y-s0.y)+s2.x*(s0.y-s1.y);if(Math.abs(den)<.001)return;const a=(p0.x*(s1.y-s2.y)+p1.x*(s2.y-s0.y)+p2.x*(s0.y-s1.y))/den,b=(p0.y*(s1.y-s2.y)+p1.y*(s2.y-s0.y)+p2.y*(s0.y-s1.y))/den,c=(p0.x*(s2.x-s1.x)+p1.x*(s0.x-s2.x)+p2.x*(s1.x-s0.x))/den,d=(p0.y*(s2.x-s1.x)+p1.y*(s0.x-s2.x)+p2.y*(s1.x-s0.x))/den,e=(p0.x*(s1.x*s2.y-s2.x*s1.y)+p1.x*(s2.x*s0.y-s0.x*s2.y)+p2.x*(s0.x*s1.y-s1.x*s0.y))/den,f=(p0.y*(s1.x*s2.y-s2.x*s1.y)+p1.y*(s2.x*s0.y-s0.x*s2.y)+p2.y*(s0.x*s1.y-s1.x*s0.y))/den;ctx.save();ctx.beginPath();ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x,p1.y);ctx.lineTo(p2.x,p2.y);ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(image,0,0,W,H);ctx.restore()}
function drawCap3D(c,camera){const p=project3D(c.x,c.y,camera);if(!p||p.y>H+80||p.y<100)return;const size=22.7*p.scale;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(c.angle-camera.a);ctx.scale(1,.48);ctx.fillStyle='#06101988';ctx.beginPath();ctx.ellipse(2,5,size*.57,size*.57,0,0,Math.PI*2);ctx.fill();const skin=skinImages[c.skinId];if(c.skinId&&c.skinId!=='classic'&&skin?.complete&&skin.naturalWidth)ctx.drawImage(skin,-size/2,-size/2,size,size);else if(capImg.complete&&capImg.naturalWidth){ctx.drawImage(capImg,-size/2,-size/2,size,size);ctx.save();ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=.76;ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(0,0,size*.32,0,Math.PI*2);ctx.fill();ctx.restore()}else{const g=ctx.createRadialGradient(-size*.2,-size*.2,1,0,0,size*.5);g.addColorStop(0,'#fff');g.addColorStop(.4,c.color);g.addColorStop(1,c.dark);ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,size*.48,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e8dfc7';ctx.lineWidth=Math.max(1,size*.08);ctx.stroke()}ctx.restore()}
function draw3D(c){const camera=camera3D(c);cameraHeading=camera.a;const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#91b6c8');sky.addColorStop(.32,'#d0d0b1');sky.addColorStop(.33,'#68785e');sky.addColorStop(1,'#243b2c');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);if(trackImg.complete&&trackImg.naturalWidth){const cols=18,rows=12;for(let iy=0;iy<rows;iy++)for(let ix=0;ix<cols;ix++){const x0=ix*W/cols,x1=(ix+1)*W/cols,y0=iy*H/rows,y1=(iy+1)*H/rows,s00={x:x0,y:y0},s10={x:x1,y:y0},s01={x:x0,y:y1},s11={x:x1,y:y1},p00=project3D(x0,y0,camera),p10=project3D(x1,y0,camera),p01=project3D(x0,y1,camera),p11=project3D(x1,y1,camera);if(p00&&p10&&p11)drawTriangle(trackImg,s00,s10,s11,p00,p10,p11);if(p00&&p11&&p01)drawTriangle(trackImg,s00,s11,s01,p00,p11,p01)}}const ordered=[...caps].sort((a,b)=>{const pa=project3D(a.x,a.y,camera),pb=project3D(b.x,b.y,camera);return(pb?.forward??-1e9)-(pa?.forward??-1e9)});ordered.forEach(q=>{if(!isInsideTunnel(q.x,q.y))drawCap3D(q,camera)});const player=caps[active]||c;if(drag&&aimMode==='classic'){const p=project3D(player.x,player.y,camera),q=project3D(drag.x,drag.y,camera);if(p&&q){ctx.strokeStyle='#ffe08a';ctx.lineWidth=4;ctx.setLineDash([10,8]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([])}}if(aimMode==='joystick'&&joystickPointerId!==null){const p=project3D(player.x,player.y,camera),q=project3D(player.x-joystickVector.x*145,player.y-joystickVector.y*145,camera);if(p&&q){ctx.strokeStyle='#ffe08a';ctx.lineWidth=3;ctx.setLineDash([8,7]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([])}}ctx.fillStyle='#fff';ctx.font='700 11px DM Mono';ctx.textAlign='center';ctx.fillText('WIDOK ZZA KAPSELA · 3D',W/2,24)}

const capImg=new Image();
const skinFiles={bosman:'skins/BOSMAN-skin.webp',cocacola:'skins/COCACOLA-skin.webp',pepsi:'skins/PEPSI-skin.webp',fanta:'skins/FANTA-skin.webp',tyskie:'skins/TYSKIE.png',zubr:'skins/ZUBR-skin.webp',heineken:'skins/HEINEKEN.webp',harnas:'skins/HARNAS.webp',lomza:'skins/LOMZA.webp',sprite:'skins/SPRITE.webp',lech:'skins/LECH.webp',tymbark:'skins/TYMBARK.webp',barcelona:'skins/BARCELONA.png',bayern:'skins/BAYERN.png',carlsberg:'skins/CARLSBERG.png',debowe:'skins/DEBOWE.png',kozel:'skins/KOZEL.png',mu:'skins/MU.png',okocim:'skins/OKOCIM.png',pogon:'skins/POGON.png',real:'skins/REAL.png',tatra:'skins/TATRA.png',zywiec:'skins/ZYWIEC.png'};
const skinImages={};
const skinLoads={};
function loadSkin(id){
 if(!id||id==='classic'||!skinFiles[id])return Promise.resolve(null);
 if(skinImages[id]?.complete&&skinImages[id].naturalWidth)return Promise.resolve(skinImages[id]);
 if(skinLoads[id])return skinLoads[id];
 const img=new Image();
 skinLoads[id]=new Promise(resolve=>{
  img.onload=()=>{skinImages[id]=img;delete skinLoads[id];drawSetupPreviews();resolve(img)};
  img.onerror=()=>{delete skinLoads[id];console.warn('Nie udało się załadować skina:',id);resolve(null)};
  img.src=skinFiles[id];
 });
 return skinLoads[id];
}
function drawSetupPreviews(){
 document.querySelectorAll('.player-slot').forEach(row=>{
  const preview=row.querySelector('.cap-preview'),picker=row.querySelector('.player-color'),skinPicker=row.querySelector('.player-skin');
  if(!preview||!picker)return;
  const pctx=preview.getContext('2d'),color=picker.value,skinId=skinPicker?.value||'classic',skin=skinImages[skinId];
  pctx.clearRect(0,0,72,72);
  if(skinId!=='classic'&&skin?.complete&&skin.naturalWidth){pctx.drawImage(skin,2,2,68,68)}
  else if(capImg.complete&&capImg.naturalWidth){
   pctx.drawImage(capImg,2,2,68,68);
   pctx.save();pctx.globalCompositeOperation='source-atop';pctx.globalAlpha=.76;pctx.fillStyle=color;pctx.beginPath();pctx.arc(36,36,22,0,Math.PI*2);pctx.fill();pctx.restore();
  }else{
   const g=pctx.createRadialGradient(25,23,2,36,36,31);g.addColorStop(0,'#fff');g.addColorStop(.35,color);g.addColorStop(1,'#343b34');
   pctx.fillStyle=g;pctx.beginPath();pctx.arc(36,36,29,0,Math.PI*2);pctx.fill();
   pctx.strokeStyle='#e8dfc7';pctx.lineWidth=3;pctx.stroke();
  }
 });
}
capImg.onload=()=>{draw();drawSetupPreviews()};
capImg.onerror=()=>console.error('Nie udało się załadować KAPSEL-final.webp');
capImg.src='KAPSEL-final.webp?v=2';
function drawCap(c,i){
 ctx.save();ctx.translate(c.x,c.y);ctx.scale(1/3,1/3);ctx.rotate(c.angle);
 ctx.fillStyle='#10191588';ctx.beginPath();ctx.ellipse(5,9,29,21,0,0,Math.PI*2);ctx.fill();
 const skin=skinImages[c.skinId];
 if(c.skinId&&c.skinId!=='classic'&&skin?.complete&&skin.naturalWidth){
  ctx.drawImage(skin,-34,-34,68,68);
 }else if(capImg.complete&&capImg.naturalWidth){
  ctx.drawImage(capImg,-34,-34,68,68);
  ctx.save();ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=.76;ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(0,0,22,0,Math.PI*2);ctx.fill();ctx.restore();
 }else{
  let metal=ctx.createRadialGradient(-10,-12,2,0,0,31);metal.addColorStop(0,'#fff');metal.addColorStop(.3,'#bfc4bc');metal.addColorStop(.65,'#737d78');metal.addColorStop(.85,'#e1e2d6');metal.addColorStop(1,'#434d49');ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();
  for(let k=0;k<28;k++){let a=k*Math.PI*2/28;ctx.strokeStyle=k%2?'#59635f':'#f3f1e8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(Math.cos(a)*23,Math.sin(a)*23);ctx.lineTo(Math.cos(a)*27,Math.sin(a)*27);ctx.stroke()}
  let face=ctx.createRadialGradient(-9,-10,1,0,0,23);face.addColorStop(0,'#fff');face.addColorStop(.2,c.color);face.addColorStop(1,c.dark);ctx.fillStyle=face;ctx.beginPath();ctx.arc(0,0,21,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff4d8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 9px sans-serif';ctx.fillText(labels[c.slot],0,1);
 }
 ctx.restore()
}
function drawMini(){const mw=245,mh=140,x=W-mw-22,y=22;ctx.save();ctx.fillStyle='#111b18dd';ctx.fillRect(x-5,y-5,mw+10,mh+10);ctx.drawImage(trackImg,x,y,mw,mh);caps.forEach(c=>{ctx.fillStyle=c.color;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+c.x/W*mw,y+c.y/H*mh,5,0,Math.PI*2);ctx.fill();ctx.stroke()});ctx.strokeStyle='#c8ed8c';ctx.lineWidth=2;ctx.strokeRect(x-5,y-5,mw+10,mh+10);ctx.restore()}
function cameraTarget(c){let a;if(Math.hypot(c.vx||0,c.vy||0)>.35)a=Math.atan2(c.vy,c.vx);else{const p=routeProgress(c),i=Math.max(0,Math.min(route.length-2,Math.floor(p))),from=route[i],to=route[i+1]||from;a=Math.atan2(to.y-from.y,to.x-from.x)}return{x:c.x+Math.cos(a)*42,y:c.y+Math.sin(a)*42}}
function draw(){ctx.clearRect(0,0,W,H);const c=caps[active]||{x:cam.x,y:cam.y};if(viewMode==='3d'){draw3D(c);return}if(!cameraFree){cam.x+=(c.x-cam.x)*.18;cam.y+=(c.y-cam.y)*.18}const zoom=3.0;ctx.save();ctx.translate(W/2-cam.x*zoom,H/2-cam.y*zoom);ctx.scale(zoom,zoom);if(trackImg.complete&&trackImg.naturalWidth)ctx.drawImage(trackImg,0,0,W,H);else{ctx.fillStyle='#6c7565';ctx.fillRect(0,0,W,H)}caps.forEach(c=>{if(!isInsideTunnel(c.x,c.y))drawCap(c)});if(drag&&aimMode==='classic'){ctx.strokeStyle='#c8ed8c';ctx.lineWidth=4;ctx.setLineDash([9,7]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(drag.x,drag.y);ctx.stroke();ctx.setLineDash([])}if(aimMode==='joystick'&&joystickPointerId!==null){const mag=Math.hypot(joystickVector.x,joystickVector.y),tx=c.x-joystickVector.x*mag*145,ty=c.y-joystickVector.y*mag*145,angle=Math.atan2(ty-c.y,tx-c.x),head=7;ctx.strokeStyle='#ffe08a';ctx.lineWidth=1.6;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#ffe08a';ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx-head*Math.cos(angle-.48),ty-head*Math.sin(angle-.48));ctx.lineTo(tx-head*Math.cos(angle+.48),ty-head*Math.sin(angle+.48));ctx.closePath();ctx.fill()}ctx.restore()}
function focusActive(){const start=performance.now();function step(now){draw();if(now-start<520)requestAnimationFrame(step)}requestAnimationFrame(step)}
function pos(e){return screenPoint(e)}
canvas.addEventListener('pointerdown',e=>{if(finished||moving||caps[active]?.type==='bot')return;const p=pos(e),c=caps[active];canvas.setPointerCapture(e.pointerId);if(aimMode==='classic'&&Math.hypot(p.x-c.x,p.y-c.y)<19){drag=p;pan=null;draw()}else{pan={x:e.clientX,y:e.clientY};drag=null;cameraFree=true;document.getElementById('hint').textContent='PRZESUŃ PLANSZĘ · CELOWANIE USTAWIASZ UCHWYTEM';draw()}});
canvas.addEventListener('pointermove',e=>{if(pan){const r=canvas.getBoundingClientRect(),zoom=3.0,dx=(e.clientX-pan.x)/r.width*W,dy=(e.clientY-pan.y)/r.height*H;cam.x=Math.max(0,Math.min(W,cam.x-dx/zoom));cam.y=Math.max(0,Math.min(H,cam.y-dy/zoom));pan={x:e.clientX,y:e.clientY};draw();return}if(!drag||aimMode!=='classic')return;drag=pos(e);const c=caps[active],power=Math.min(100,Math.hypot(drag.x-c.x,drag.y-c.y)/1.5);document.getElementById('power').textContent=Math.round(power)+'%';document.getElementById('meter').style.width=power+'%';draw()});
canvas.addEventListener('pointerup',()=>{if(pan){pan=null;return}if(!drag||aimMode!=='classic')return;const c=caps[active],dx=c.x-drag.x,dy=c.y-drag.y,len=Math.hypot(dx,dy);drag=null;if(len>8){startRaceClock();cameraFree=false;c.vx=dx/len*Math.min(17,len*.105);c.vy=dy/len*Math.min(17,len*.105);const shotSpeed=Math.hypot(c.vx,c.vy);c.spin=(dx-dy>=0?1:-1)*Math.min(.065,shotSpeed*.0038);moving=true;last=0;playShotSound();document.getElementById('hint').textContent='KAPSEL W RUCHU!';raf=requestAnimationFrame(tick)}else draw();document.getElementById('power').textContent='—';document.getElementById('meter').style.width='0%'});
canvas.addEventListener('pointercancel',()=>{drag=null;pan=null;draw()});
const aimJoystick=document.getElementById('aimJoystick'),aimModeToggle=document.getElementById('aimModeToggle');
const view3DToggle=document.getElementById('view3DToggle');if(view3DToggle)view3DToggle.addEventListener('click',()=>{viewMode=viewMode==='2d'?'3d':'2d';drag=null;pan=null;cameraFree=false;view3DToggle.textContent='3D';view3DToggle.setAttribute('aria-pressed',String(viewMode==='3d'));document.getElementById('hint').textContent=viewMode==='3d'?'WIDOK ZZA KAPSELA · STRZELAJ JAK ZWYKLE':(aimMode==='joystick'?'UŻYJ UCHWYTU, ABY USTAWIĆ KIERUNEK I SIŁĘ':'DOTKNIJ KAPSEL, PRZECIĄGNIJ DO TYŁU I PUŚĆ');draw()});
function resetJoystick(){joystickPointerId=null;joystickVector={x:0,y:0};const knob=aimJoystick?.querySelector('.aim-joystick-knob');if(knob)knob.style.transform='translate(0px,0px)';aimJoystick?.classList.remove('active');document.getElementById('power').textContent='—';document.getElementById('meter').style.width='0%';draw()}
function updateJoystick(e){const r=aimJoystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,maxR=r.width*.37;let dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy);if(len>maxR){dx=dx/len*maxR;dy=dy/len*maxR;len=maxR}const raw=Math.min(1,len/maxR),deadZone=.12,amount=raw<=deadZone?0:(raw-deadZone)/(1-deadZone),sensitivity=Math.max(50,Math.min(150,Number(audioSettings.joystickSensitivity)||100))/100,effectiveAmount=Math.pow(amount,1/sensitivity),target={x:len?dx/len*effectiveAmount:0,y:len?dy/len*effectiveAmount:0},smooth=.42;joystickVector={x:joystickVector.x+(target.x-joystickVector.x)*smooth,y:joystickVector.y+(target.y-joystickVector.y)*smooth};const knob=aimJoystick.querySelector('.aim-joystick-knob');knob.style.transform='translate('+dx+'px,'+dy+'px)';const power=Math.round(Math.pow(effectiveAmount,2.0)*100);document.getElementById('power').textContent=power+'%';document.getElementById('meter').style.width=power+'%';draw()}
function fireJoystick(){const c=caps[active],mag=Math.hypot(joystickVector.x,joystickVector.y);if(mag>.045&&!finished&&!moving&&c?.type!=='bot'){startRaceClock();const dx=-joystickVector.x,dy=-joystickVector.y,len=Math.hypot(dx,dy),strength=Math.pow(Math.min(1,mag),2.0),shotSpeed=1.5+strength*12.5;c.vx=dx/len*shotSpeed;c.vy=dy/len*shotSpeed;const actualSpeed=Math.hypot(c.vx,c.vy);c.spin=(c.vx-c.vy>=0?1:-1)*Math.min(.065,actualSpeed*.0038);cameraFree=false;moving=true;last=0;playShotSound();document.getElementById('hint').textContent='KAPSEL W RUCHU!';raf=requestAnimationFrame(tick)}resetJoystick()}
aimJoystick.addEventListener('pointerdown',e=>{if(finished||moving||caps[active]?.type==='bot')return;e.preventDefault();e.stopPropagation();joystickPointerId=e.pointerId;aimJoystick.setPointerCapture(e.pointerId);aimJoystick.classList.add('active');updateJoystick(e)});
aimJoystick.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointerId){e.preventDefault();updateJoystick(e)}});
aimJoystick.addEventListener('pointerup',e=>{if(e.pointerId===joystickPointerId){e.preventDefault();fireJoystick()}});
aimJoystick.addEventListener('pointercancel',resetJoystick);
aimModeToggle.addEventListener('click',()=>{aimMode=aimMode==='classic'?'joystick':'classic';drag=null;pan=null;resetJoystick();aimJoystick.hidden=aimMode!=='joystick';aimModeToggle.textContent=aimMode==='joystick'?'STEROWANIE: UCHWYT':'STEROWANIE: KLASYCZNE';document.getElementById('hint').textContent=aimMode==='joystick'?'UŻYJ UCHWYTU, ABY USTAWIĆ KIERUNEK I SIŁĘ':'DOTKNIJ KAPSEL, PRZECIĄGNIJ DO TYŁU I PUŚĆ'});
aimJoystick.hidden=aimMode!=='joystick';aimModeToggle.textContent='STEROWANIE: UCHWYT';
function botDifficultyProfile(score){
 const value=Math.max(0,Math.min(99,Number(score)||38));
 if(value<=15)return{name:'DZIECIĘCY',lookahead:92,angles:[-.9,-.6,-.3,0,.3,.6,.9],powers:[2.4,3.2,4.1,5,6.2,7.6],choicePool:5,noise:1.9};
 if(value<=30)return{name:'SŁABY',lookahead:108,angles:[-.95,-.7,-.45,-.2,0,.2,.45,.7,.95],powers:[2.3,3.1,4,4.9,5.9,7.1,8.5],choicePool:4,noise:1.15};
 if(value<=45)return{name:'NORMALNY',lookahead:122,angles:[-1,-.8,-.6,-.4,-.2,0,.2,.4,.6,.8,1],powers:[2.3,3,3.8,4.6,5.5,6.5,7.6,8.9],choicePool:3,noise:.65};
 if(value<=65)return{name:'DOBRY',lookahead:138,angles:[-1.05,-.85,-.65,-.45,-.25,-.1,0,.1,.25,.45,.65,.85,1.05],powers:[2.2,2.9,3.6,4.4,5.2,6.1,7.1,8.2,9.5],choicePool:2,noise:.3};
 if(value<=87)return{name:'BARDZO DOBRY',lookahead:152,angles:[-1.1,-.9,-.7,-.5,-.3,-.15,0,.15,.3,.5,.7,.9,1.1],powers:[2.2,2.8,3.5,4.2,5,5.9,6.9,8,9.2,10.5],choicePool:2,noise:.12};
 return{name:'MISTRZOWSKI',lookahead:168,angles:[-1.15,-.98,-.81,-.64,-.47,-.3,-.15,0,.15,.3,.47,.64,.81,.98,1.15],powers:[2.1,2.7,3.3,4,4.8,5.6,6.5,7.5,8.6,9.8,11],choicePool:1,noise:.025};
}
// Cel jest wyznaczany po długości rzeczywistego odcinka, a nie po liczbie punktów.
// Dzięki temu bot nie przeskakuje ciasnych zakrętów na rzadziej rozstawionych waypointach.
function botRouteTarget(progress,distance){
 let index=Math.max(0,Math.min(route.length-2,Math.floor(progress)));
 let fraction=Math.max(0,Math.min(1,progress-index));
 let a=route[index],b=route[index+1];
 let x=a.x+(b.x-a.x)*fraction,y=a.y+(b.y-a.y)*fraction;
 let remaining=Math.max(0,distance);
 for(let i=index;i<route.length-1;i++){
  const p= i===index ? {x,y} : route[i],q=route[i+1],dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy);
  if(len>=remaining&&len>0){const t=remaining/len;return{x:p.x+dx*t,y:p.y+dy*t}}
  remaining-=len;x=q.x;y=q.y;
 }
 return {...route[route.length-1]};
}
function botObstacleRisk(x,y){
 let risk=0;
 for(const o of obstacles){
  const angle=-(Number(o.rotation)||0)*Math.PI/180;
  const p=rotatePoint(x-o.x,y-o.y,angle);
  let distance;
  if(o.shape==='rect'||o.type==='rect'){
   const dx=Math.max(0,Math.abs(p.x)-(Number(o.w)||40)/2);
   const dy=Math.max(0,Math.abs(p.y)-(Number(o.h)||30)/2);
   distance=Math.hypot(dx,dy);
  }else{
   distance=Math.hypot(p.x,p.y)-(Number(o.r)||Math.max(Number(o.w)||0,Number(o.h)||0)/2||17);
  }
  const margin=R+8-distance;
  if(margin>0)risk+=margin*margin*.055;
 }
 return risk;
}
function botSimulateShot(c,angle,power,opponents){
 const sim={x:c.x,y:c.y,vx:Math.cos(angle)*power,vy:Math.sin(angle)*power,startX:c.startX,startY:c.startY};
 let risk=0,minOpponent=Infinity,minClearance=Infinity,maxProgress=routeProgress(c),valid=true,steps=0;
 for(;steps<430;steps++){
  if(Math.hypot(sim.vx,sim.vy)<=.085)break;
  sim.x+=sim.vx;sim.y+=sim.vy;
  const clearance=routeDistance(sim.x,sim.y);
  if(clearance>R+.5){valid=false;break}
  minClearance=Math.min(minClearance,clearance);
  if(clearance>-18)risk+=(clearance+18)*(clearance+18)*.012;
  risk+=botObstacleRisk(sim.x,sim.y);
  const p=routeProgress(sim);
  if(p>maxProgress)maxProgress=p;
  for(const rival of opponents){
   const d=Math.hypot(sim.x-rival.x,sim.y-rival.y);
   if(d<minOpponent)minOpponent=d;
  }
  const friction=surfaceDrag(sim);
  sim.vx*=friction;sim.vy*=friction;
 }
 if(steps>=430&&Math.hypot(sim.vx,sim.vy)>.085)risk+=12;
 if(!valid)return null;
 const startProgress=routeProgress(c),endProgress=routeProgress(sim);
 const gain=endProgress-startProgress,maxGain=maxProgress-startProgress;
 const endClearance=routeDistance(sim.x,sim.y);
 const nextTarget=botRouteTarget(endProgress,90);
 const targetDistance=Math.hypot(nextTarget.x-sim.x,nextTarget.y-sim.y);
 // Prefer a solid gain, but also reward a safe stopping point with room for the next shot.
 let score=gain*58+maxGain*9-risk-targetDistance*.018;
 score-=Math.max(0,endClearance+13)*.75;
 score-=Math.max(0,-42-endClearance)*.035;
 if(gain<-.08)score-=14;
 if(minOpponent<34)score-=(34-minOpponent)*.08;
 return{score,x:sim.x,y:sim.y,vx:Math.cos(angle)*power,vy:Math.sin(angle)*power,power,gain};
}
function startBotTurn(){
 if(finished||moving||caps[active]?.type!=='bot')return;
 const c=caps[active],profile=botDifficultyProfile(c.difficulty);
 document.getElementById('hint').textContent='BOT PLANUJE RUCH…';
 botTimer=setTimeout(()=>{
  if(finished||moving||caps[active]?.type!=='bot')return;
  const progress=routeProgress(c);
  const target=botRouteTarget(progress,profile.lookahead);
  const baseAngle=Math.atan2(target.y-c.y,target.x-c.x);
  const opponents=caps.filter(o=>o!==c&&!o.done);
  const candidates=[];
  for(const offset of profile.angles){
   for(const power of profile.powers){
    const candidate=botSimulateShot(c,baseAngle+offset,power,opponents);
    if(!candidate)continue;
    candidate.score+=(Math.random()-.5)*profile.noise;
    candidates.push(candidate);
   }
  }
  candidates.sort((a,b)=>b.score-a.score);
  let chosen=candidates.length?candidates[Math.floor(Math.random()*Math.min(profile.choicePool,candidates.length))]:null;
  // Awaryjny, krótki ruch w stronę najbliższego celu zamiast powtarzania nieudanego mocnego strzału.
  if(!chosen){
   const safeTarget=botRouteTarget(progress,42);
   const angle=Math.atan2(safeTarget.y-c.y,safeTarget.x-c.x),power=2.2;
   chosen={vx:Math.cos(angle)*power,vy:Math.sin(angle)*power};
  }
  startRaceClock();c.vx=chosen.vx;c.vy=chosen.vy;const shotSpeed=Math.hypot(chosen.vx,chosen.vy);c.spin=(chosen.vx-chosen.vy>=0?1:-1)*Math.min(.065,shotSpeed*.0038);
  moving=true;last=0;playShotSound();
  document.getElementById('hint').textContent='BOT: '+c.name.toUpperCase()+' · '+profile.name;
  raf=requestAnimationFrame(tick);
 },700)
}
function collideCaps(){for(let i=0;i<caps.length;i++)for(let j=i+1;j<caps.length;j++){const a=caps[i],b=caps[j];if(a.done||b.done)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=R*2;if(!d||d>=min)continue;const nx=dx/d,ny=dy/d,over=min-d;a.x-=nx*over*.5;a.y-=ny*over*.5;b.x+=nx*over*.5;b.y+=ny*over*.5;const av=a.vx*nx+a.vy*ny,bv=b.vx*nx+b.vy*ny,rv=bv-av;if(rv<0){const impulse=-1.55*rv*.5;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;a.spin-=impulse*.002;b.spin+=impulse*.002;if(impulse>1.8){const now=performance.now();b.lastHitBy=a;b.lastHitAt=now}}}}
function rotatePoint(x,y,a){const c=Math.cos(a),s=Math.sin(a);return{x:x*c-y*s,y:x*s+y*c}}
function pointInPolygon(x,y,pts){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]))inside=!inside}return inside}
function resolveObstacles(c){
 for(const o of obstacles){
  const ang=-(Number(o.rotation)||0)*Math.PI/180,local=rotatePoint(c.x-o.x,c.y-o.y,ang);
  if(o.effect==='returnToStart'){
   const holeRadius=Number(o.r)||Math.min(Number(o.w)||48,Number(o.h)||48)/2;
   if(Math.hypot(local.x,local.y)<R+holeRadius){sendToStart(c);return}
   continue;
  }
  let pts=null;
  if(o.type==='triangle')pts=[[-.5,-.5],[.5,.5],[-.5,.5]].map(p=>[p[0]*(o.w||30),p[1]*(o.h||30)]);
  else if(o.type==='irregular'&&Array.isArray(o.points))pts=o.points.map(p=>[p[0]*(o.w||40),p[1]*(o.h||40)]);
  else if(o.type==='rect')pts=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(p=>[p[0]*(o.w||40),p[1]*(o.h||30)]);
  if(!pts){const d=Math.hypot(local.x,local.y),min=R+(o.r||17);if(d<min){const n=d?{x:local.x/d,y:local.y/d}:{x:1,y:0},world=rotatePoint(n.x,n.y,-ang),push=min-d;c.x+=world.x*(push+.15);c.y+=world.y*(push+.15);const dot=c.vx*world.x+c.vy*world.y;if(dot<0){const impulse=1.22*dot;c.vx-=impulse*world.x;c.vy-=impulse*world.y;c.spin+=dot*.0025}}continue}
  let best=null,bestD=Infinity,inside=pointInPolygon(local.x,local.y,pts);
  for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((local.x-a[0])*dx+(local.y-a[1])*dy)/(dx*dx+dy*dy||1))),qx=a[0]+t*dx,qy=a[1]+t*dy,ex=local.x-qx,ey=local.y-qy,d=Math.hypot(ex,ey);if(d<bestD){bestD=d;best={x:ex,y:ey}}}
  if(inside||bestD<R){let nx,ny,push;if(bestD>0){nx=best.x/bestD;ny=best.y/bestD;push=inside?R+bestD:R-bestD}else{nx=0;ny=-1;push=R}
   const world=rotatePoint(nx,ny,-ang);c.x+=world.x*(push+.15);c.y+=world.y*(push+.15);const dot=c.vx*world.x+c.vy*world.y;if(dot<0){const impulse=1.22*dot;c.vx-=impulse*world.x;c.vy-=impulse*world.y;c.spin+=dot*.0025}
  }
 }
}
function surfaceDrag(c){let drag=.987;for(const z of surfaceZones){const a=-(Number(z.rotation)||0)*Math.PI/180,p=rotatePoint(c.x-z.x,c.y-z.y,a);let inside=false;if(z.shape==='irregular'&&Array.isArray(z.points)){inside=pointInPolygon(p.x,p.y,z.points.map(v=>[v[0]*(z.w||60),v[1]*(z.h||60)]))}else if(z.shape==='rect'){inside=Math.abs(p.x)<(z.w||60)/2&&Math.abs(p.y)<(z.h||40)/2}else{inside=(p.x/(z.rx||30))**2+(p.y/(z.ry||30))**2<1}if(inside){const multiplier=Math.max(.2,Math.min(2,Number(z.speedMultiplier)||1));const zoneDrag=Number.isFinite(Number(z.drag))?Number(z.drag):Math.pow(.987,1/multiplier);drag=Math.min(drag,zoneDrag)}}return drag}
function sendToStart(c){c.x=Number.isFinite(c.startX)?c.startX:route[0].x;c.y=Number.isFinite(c.startY)?c.startY:route[0].y;c.vx=c.vy=c.spin=0;c.angle=0;c.lastHitBy=null;c.lastHitAt=0;document.getElementById('hint').textContent='POZA TOREM! POWRÓT NA START';}
const audioSettings=(()=>{const defaults={musicEnabled:true,effectsEnabled:true,musicVolume:.42,effectsVolume:.4,joystickSensitivity:100};try{const saved=JSON.parse(localStorage.getItem('kwAudioSettings')||'{}');return{musicEnabled:saved.musicEnabled!==false,effectsEnabled:saved.effectsEnabled!==false,musicVolume:Number.isFinite(Number(saved.musicVolume))?Math.max(0,Math.min(1,Number(saved.musicVolume))):defaults.musicVolume,effectsVolume:Number.isFinite(Number(saved.effectsVolume))?Math.max(0,Math.min(1,Number(saved.effectsVolume))):defaults.effectsVolume,joystickSensitivity:Number.isFinite(Number(saved.joystickSensitivity))?Math.max(50,Math.min(150,Number(saved.joystickSensitivity))):defaults.joystickSensitivity}}catch(e){return defaults}})();
function saveAudioSettings(){try{localStorage.setItem('kwAudioSettings',JSON.stringify(audioSettings))}catch(e){}}
const menuMusic=new Audio('music/menu-music.mp3');
menuMusic.loop=true;menuMusic.preload='auto';menuMusic.volume=audioSettings.musicVolume;
function startMenuMusic(){
 if(!audioSettings.musicEnabled)return;
 try{if(!menuMusic.paused)return;const playback=menuMusic.play();if(playback&&playback.catch)playback.catch(error=>console.warn('Nie udało się uruchomić muzyki menu:',error))}
 catch(error){console.warn('Błąd muzyki menu:',error)}
}
function stopMenuMusic(){menuMusic.pause();menuMusic.currentTime=0}
const stageMusic={
 1:new Audio('music/STAGE01_music.mp3'),
 2:new Audio('music/STAGE02-music.mp3'),
 3:new Audio('campaign/tracks/03/STAGE03_music.mp3'),
 4:new Audio('campaign/tracks/04/STAGE04_music.mp3'),
 5:new Audio('music/STAGE05_music.mp3')
};
Object.values(stageMusic).forEach(music=>{music.loop=true;music.preload='auto';music.volume=audioSettings.musicVolume});
let activeStageMusic=null;
function startStageMusic(trackNumber=1){
 stopMenuMusic();
 stopStageMusic();
 const music=stageMusic[Number(trackNumber)]||stageMusic[1];
 activeStageMusic=music;
 if(!audioSettings.musicEnabled)return;
 try{music.currentTime=0;const playback=music.play();if(playback&&playback.catch)playback.catch(error=>console.warn('Nie udało się uruchomić muzyki planszy:',error))}
 catch(error){console.warn('Błąd muzyki planszy:',error)}
}
function stopStageMusic(){Object.values(stageMusic).forEach(music=>{music.pause();music.currentTime=0});activeStageMusic=null}
const eliminationSound=new Audio('music/wnogenoge.mp3');eliminationSound.preload='auto';eliminationSound.volume=audioSettings.effectsVolume;
const shotSound=new Audio('music/shot.mp3');shotSound.preload='auto';shotSound.loop=false;shotSound.volume=audioSettings.effectsVolume;
function playShotSound(){if(!audioSettings.effectsEnabled)return;try{shotSound.pause();shotSound.currentTime=0;const playback=shotSound.play();if(playback&&playback.catch)playback.catch(error=>console.warn('Nie udało się odtworzyć dźwięku pstryknięcia:',error))}catch(error){console.warn('Błąd dźwięku pstryknięcia:',error)}}
function stopShotSound(){shotSound.pause();shotSound.currentTime=0}
function unlockEliminationSound(){if(!audioSettings.effectsEnabled)return;try{eliminationSound.muted=true;const p=eliminationSound.play();if(p&&p.then)p.then(()=>{eliminationSound.pause();eliminationSound.currentTime=0;eliminationSound.muted=false}).catch(()=>{eliminationSound.muted=false});}catch(e){eliminationSound.muted=false}}
function playKnockbackAndReturn(c){c.eliminated=false;c.done=false;if(audioSettings.effectsEnabled){try{eliminationSound.pause();eliminationSound.currentTime=0;eliminationSound.muted=false;const playback=eliminationSound.play();if(playback&&playback.catch)playback.catch(error=>console.warn('Nie udało się odtworzyć dźwięku zepchnięcia:',error))}catch(e){console.warn('Błąd dźwięku zepchnięcia:',e)}}sendToStart(c)}

function tick(t){if(finished)return;const dt=Math.min((t-(last||t))/16.67,2);last=t;let still=false;for(const c of caps){if(c.done)continue;const speed=Math.hypot(c.vx,c.vy);if(speed>.085){still=true;c.x+=c.vx*dt;c.y+=c.vy*dt;resolveObstacles(c);if(c.lastHitAt&&performance.now()-c.lastHitAt>5000){c.lastHitBy=null;c.lastHitAt=0;}c.angle+=c.spin*dt;c.spin*=Math.pow(.991,dt);const fr=surfaceDrag(c);c.vx*=Math.pow(fr,dt);c.vy*=Math.pow(fr,dt);if(routeProgress(c)>route.length-3&&Math.hypot(c.x-finish.x,c.y-finish.y)<34){c.done=true;c.finishAt=performance.now();c.vx=c.vy=0}}else{c.vx=c.vy=0;c.spin*=.88}}if(window.isCampaignActive?.()&&caps.some(c=>c.done&&Number.isFinite(c.finishAt))){stopRaceClock();finished=true;moving=false;for(const c of caps){c.vx=0;c.vy=0}stopShotSound();const winner=caps.filter(c=>Number.isFinite(c.finishAt)).sort((a,b)=>a.finishAt-b.finishAt)[0];document.getElementById('hint').textContent=winner?.slot===0?'WYGRANA!':'KONIEC WYŚCIGU — PRZEGRANA';draw();update();if(window.campaignRaceFinished)window.campaignRaceFinished(caps);return}collideCaps();for(const c of caps){if(c.done)continue;if(routeDistance(c.x,c.y)>R+0.5){if(c.lastHitBy&&c.lastHitAt&&performance.now()-c.lastHitAt<=5000)playKnockbackAndReturn(c);else sendToStart(c)}}draw();update();if(still||caps.some(c=>Math.hypot(c.vx,c.vy)>.12)){raf=requestAnimationFrame(tick);return}moving=false;stopShotSound();if(caps.every(c=>c.done)){stopRaceClock();finished=true;document.getElementById('hint').textContent='KONIEC WYŚCIGU!';update();if(window.campaignRaceFinished)window.campaignRaceFinished(caps);else showQuickRaceResult(caps);return}do{active=(active+1)%caps.length}while(caps[active].done);update();if(!document.getElementById('hint').textContent.includes('POWRÓT NA START'))document.getElementById('hint').textContent='RUCH: '+caps[active].name.toUpperCase()+' — PSTRYKNIJ KAPSEL';focusActive();if(caps[active]?.type==='bot')startBotTurn()}
function showSetup(){stopShotSound();stopStageMusic();startMenuMusic();if(raf)cancelAnimationFrame(raf);if(botTimer)clearTimeout(botTimer);moving=false;drag=null;document.querySelector('.app').classList.remove('playing');document.getElementById('setupScreen').hidden=false;document.getElementById('hint').textContent='WYBIERZ GRACZY, A POTEM PLANSZĘ';document.getElementById('trackSelectScreen').hidden=true;mainMenu.hidden=true;draw()}
function chooseCount(n){playerCount=Math.max(1,Math.min(4,Number(n)||1));const slots=document.getElementById('playerSlots');slots.style.setProperty('--player-count',playerCount);document.querySelectorAll('.count-option').forEach(b=>b.classList.toggle('selected',Number(b.dataset.count)===playerCount));document.querySelectorAll('.player-slot').forEach((row,i)=>row.hidden=i>=playerCount)}
document.querySelectorAll('.count-option').forEach(b=>b.addEventListener('click',()=>chooseCount(Number(b.dataset.count))));document.querySelectorAll('.player-color').forEach(p=>p.addEventListener('change',drawSetupPreviews));
const skinDefaultNames={classic:null,bosman:'Bosman',cocacola:'Coca-Cola',pepsi:'Pepsi',fanta:'Fanta',tyskie:'Tyskie',zubr:'Żubr',heineken:'Heineken',harnas:'Harnaś',lomza:'Łomża',sprite:'Sprite',lech:'Lech',tymbark:'Tymbark',barcelona:'Barcelona',bayern:'Bayern',carlsberg:'Carlsberg',debowe:'Dębowe',kozel:'Kozel',mu:'Manchester United',okocim:'Okocim',pogon:'Pogoń',real:'Real',tatra:'Tatra',zywiec:'Żywiec'};
function syncDefaultPlayerName(row){const input=row.querySelector('.player-name'),skin=row.querySelector('.player-skin'),slot=Number(row.dataset.slot)||0;if(!input||input.dataset.manualName==='true')return;input.value=skinDefaultNames[skin?.value||'classic']||('Gracz '+(slot+1))}
document.querySelectorAll('.player-slot').forEach(row=>{const input=row.querySelector('.player-name');if(input){input.dataset.manualName='false';input.addEventListener('input',()=>{input.dataset.manualName='true'})}});
document.querySelectorAll('.player-skin').forEach(p=>p.addEventListener('change',()=>{const row=p.closest('.player-slot');syncDefaultPlayerName(row);loadSkin(p.value).then(()=>drawSetupPreviews());}));function syncBotDifficulty(row){const type=row.querySelector('.player-type'),level=row.querySelector('.bot-difficulty'),field=row.querySelector('.bot-difficulty-field');if(level)level.hidden=type.value!=='bot';if(field)field.hidden=type.value!=='bot'}document.querySelectorAll('.player-slot').forEach(row=>{syncBotDifficulty(row);row.querySelector('.player-type')?.addEventListener('change',()=>syncBotDifficulty(row))});document.getElementById('startRace').addEventListener('click',()=>{const rows=[...document.querySelectorAll('.player-slot')].slice(0,playerCount);playerTypes=rows.map(row=>row.querySelector('.player-type').value);playerDifficulties=rows.map(row=>Number(row.querySelector('.bot-difficulty')?.value)||38);playerNames=rows.map((row,i)=>row.querySelector('.player-name').value.trim()||('Gracz '+(i+1)));playerColors=rows.map((row,i)=>row.querySelector('.player-color').value||colors[i]);playerSkins=rows.map(row=>row.querySelector('.player-skin')?.value||'classic');showTrackSelect()});document.getElementById('reset').addEventListener('click',()=>{if(raf)cancelAnimationFrame(raf);raf=0;if(botTimer)clearTimeout(botTimer);botTimer=0;moving=false;finished=false;stopRaceClock();raceClockStartedAt=0;raceClockElapsedMs=0;stopShotSound();drag=null;pan=null;resetJoystick();if(window.isCampaignActive?.()){Promise.resolve(window.campaignRetry?.()).catch(error=>{console.error('Nie udało się ponowić planszy kampanii:',error);window.campaignShowLoadError?.(error?.message||String(error))})}else setup()});
document.getElementById('mainMenuButton').addEventListener('click',()=>{if(raf)cancelAnimationFrame(raf);raf=0;if(botTimer)clearTimeout(botTimer);moving=false;finished=false;drag=null;pan=null;resetJoystick();stopRaceClock();raceClockStartedAt=0;hideQuickRaceResult();stopShotSound();stopStageMusic();if(window.exitCampaignToMainMenu)window.exitCampaignToMainMenu();document.querySelector('.app').classList.remove('playing');document.getElementById('setupScreen').hidden=true;document.getElementById('trackSelectScreen').hidden=true;document.getElementById('settingsScreen').hidden=true;mainMenu.hidden=false;startMenuMusic();});
const mainMenu=document.getElementById('mainMenu'),menuNotice=document.getElementById('menuNotice');
let menuNoticeTimer=0;
function showMenuNotice(message){menuNotice.textContent=message;menuNotice.classList.add('visible');clearTimeout(menuNoticeTimer);menuNoticeTimer=setTimeout(()=>menuNotice.classList.remove('visible'),2400)}
function showPlayerSetup(){startMenuMusic();mainMenu.hidden=true;document.getElementById('trackSelectScreen').hidden=true;document.getElementById('setupScreen').hidden=false;requestLandscape()}
function showTrackSelect(){document.getElementById('setupScreen').hidden=true;document.getElementById('trackSelectScreen').hidden=false;requestLandscape()}
document.getElementById('menuPlay').addEventListener('click',showPlayerSetup);
document.getElementById('menuTracks').addEventListener('click',()=>window.openCampaign?.());document.getElementById('menuCollection').addEventListener('click',()=>window.openCampaignGallery?.());document.getElementById('menuAbout').addEventListener('click',()=>showMenuNotice('KAPSEL RACING — MAŁE KAPSY. WIELKIE WYŚCIGI.'));
let selectedTrack=1;
document.querySelectorAll('.track-option').forEach(option=>option.addEventListener('click',()=>{selectedTrack=Number(option.dataset.track);document.querySelectorAll('.track-option').forEach(item=>item.classList.toggle('selected',item===option))}));
document.getElementById('trackContinue').addEventListener('click',async()=>{const button=document.getElementById('trackContinue');button.disabled=true;button.textContent='WCZYTYWANIE…';const rows=[...document.querySelectorAll('.player-slot')].slice(0,playerCount);await Promise.all(rows.map(row=>loadSkin(row.querySelector('.player-skin')?.value)));const ok=await loadStage(selectedTrack);button.disabled=false;button.textContent='ROZPOCZNIJ WYŚCIG　▶';if(!ok){showMenuNotice('NIE UDAŁO SIĘ WCZYTAĆ PLANSZY');return}document.getElementById('trackSelectScreen').hidden=true;unlockEliminationSound();startStageMusic(selectedTrack);setup()});
document.getElementById('trackBack').addEventListener('click',()=>{document.getElementById('trackSelectScreen').hidden=true;document.getElementById('setupScreen').hidden=false});
document.getElementById('setupBack').addEventListener('click',()=>{document.getElementById('setupScreen').hidden=true;mainMenu.hidden=false;startMenuMusic()});

window.startCampaignRace=async function(stage,skin,color,difficulty){
 const app=document.querySelector('.app');if(app)app.classList.add('playing');
 document.getElementById('mainMenu').hidden=true;document.getElementById('setupScreen').hidden=true;document.getElementById('trackSelectScreen').hidden=true;
 playerCount=4;
 const available=Object.keys(skinFiles);
 const botSkins=[];
 while(botSkins.length<3){const id=available[Math.floor(Math.random()*available.length)];if(!botSkins.includes(id))botSkins.push(id)}
 const locked=window.campaignLockedSkinIds?.()||[];
 if(locked.length&&!botSkins.some(id=>locked.includes(id)))botSkins[Math.floor(Math.random()*botSkins.length)]=locked[Math.floor(Math.random()*locked.length)];
 playerTypes=['human','bot','bot','bot'];
 playerNames=[skin==='classic'?'Gracz':(skinDefaultNames[skin]||'Gracz'),...botSkins.map(id=>skinDefaultNames[id]||id.toUpperCase())];
 playerColors=[color||'#d94c3e','#d6a53c','#367fbd','#45966a'];
 playerSkins=[skin||'classic',...botSkins];
 playerDifficulties=[38,Number(difficulty)||38,Number(difficulty)||38,Number(difficulty)||38];
 await Promise.all(playerSkins.map(loadSkin));
 const ok=await loadStage(Number(stage)||1);
 if(!ok)throw new Error(window.lastStageLoadError||'Nie udało się wczytać planszy '+stage+'.');
 startStageMusic(Number(stage)||1);
 setup();
};
const settingsScreen=document.getElementById('settingsScreen');
const musicEnabledControl=document.getElementById('musicEnabled'),effectsEnabledControl=document.getElementById('effectsEnabled');
const musicVolumeControl=document.getElementById('musicVolume'),effectsVolumeControl=document.getElementById('effectsVolume'),joystickSensitivityControl=document.getElementById('joystickSensitivity');
function refreshAudioSettingsUI(){
 musicEnabledControl.checked=audioSettings.musicEnabled;effectsEnabledControl.checked=audioSettings.effectsEnabled;
 musicVolumeControl.value=Math.round(audioSettings.musicVolume*100);effectsVolumeControl.value=Math.round(audioSettings.effectsVolume*100);joystickSensitivityControl.value=audioSettings.joystickSensitivity;document.getElementById('joystickSensitivityValue').textContent=joystickSensitivityControl.value+'%';
 document.getElementById('musicVolumeValue').textContent=musicVolumeControl.value+'%';
 document.getElementById('effectsVolumeValue').textContent=effectsVolumeControl.value+'%';
}
function setMusicEnabled(enabled){
 audioSettings.musicEnabled=enabled;saveAudioSettings();
 if(!enabled){menuMusic.pause();Object.values(stageMusic).forEach(music=>music.pause());return}
 if(activeStageMusic){try{const playback=activeStageMusic.play();if(playback&&playback.catch)playback.catch(()=>{})}catch(e){}}
 else startMenuMusic();
}
function setEffectsEnabled(enabled){audioSettings.effectsEnabled=enabled;saveAudioSettings()}
musicEnabledControl.addEventListener('change',()=>setMusicEnabled(musicEnabledControl.checked));
effectsEnabledControl.addEventListener('change',()=>setEffectsEnabled(effectsEnabledControl.checked));
musicVolumeControl.addEventListener('input',()=>{audioSettings.musicVolume=Number(musicVolumeControl.value)/100;menuMusic.volume=audioSettings.musicVolume;Object.values(stageMusic).forEach(music=>music.volume=audioSettings.musicVolume);document.getElementById('musicVolumeValue').textContent=musicVolumeControl.value+'%';saveAudioSettings()});
effectsVolumeControl.addEventListener('input',()=>{audioSettings.effectsVolume=Number(effectsVolumeControl.value)/100;shotSound.volume=audioSettings.effectsVolume;eliminationSound.volume=audioSettings.effectsVolume;document.getElementById('effectsVolumeValue').textContent=effectsVolumeControl.value+'%';saveAudioSettings()});
 joystickSensitivityControl.addEventListener('input',()=>{audioSettings.joystickSensitivity=Number(joystickSensitivityControl.value);document.getElementById('joystickSensitivityValue').textContent=joystickSensitivityControl.value+'%';saveAudioSettings()});
document.getElementById('menuSettings').addEventListener('click',()=>{refreshAudioSettingsUI();mainMenu.hidden=true;settingsScreen.hidden=false;startMenuMusic()});
document.getElementById('settingsBack').addEventListener('click',()=>{settingsScreen.hidden=true;mainMenu.hidden=false;startMenuMusic()});
refreshAudioSettingsUI();
chooseCount(1);drawSetupPreviews();
document.addEventListener('pointerdown',startMenuMusic,{once:true});
document.addEventListener('keydown',startMenuMusic,{once:true});
startMenuMusic();
async function requestLandscape(){try{if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch(e){}}
document.addEventListener('click',e=>{if(e.target.closest('#game,#reset'))requestLandscape()},{passive:true});
function resize(){const dpr=Math.min(window.devicePixelRatio||1,2),r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw()}
window.addEventListener('resize',resize);window.addEventListener('orientationchange',()=>setTimeout(resize,180));trackImg.onload=()=>draw();resize();loadStage();requestLandscape();
})();