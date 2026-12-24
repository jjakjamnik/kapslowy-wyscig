(()=>{'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const W=1344,H=768,R=8;let finish={x:930,y:405};
const names=['Czerwona Błyskawica','Złoty Orzeł','Niebieski Meteor','Zielona Żaba'],colors=['#d94c3e','#d6a53c','#367fbd','#45966a'],dark=['#7d211e','#805c1e','#17446d','#205b3b'],labels=['BŁYSK','ORZEŁ','METEOR','ŻABA'];
const trackImg=new Image();trackImg.src='assets/plansza/Gemini_Generated_Image_74e5f39e5bd7ee93.jpeg';
const capSkinSheet=new Image(),capSkinSprites=[];
capSkinSheet.src='kapsle_skin.png';
capSkinSheet.onload=()=>{
 const centersX=[155,435,715,995],centersY=[205,585],crop=260;
 centersY.forEach(cy=>centersX.forEach(cx=>{
  const sprite=document.createElement('canvas');sprite.width=sprite.height=260;
  const sc=sprite.getContext('2d');sc.save();sc.beginPath();sc.arc(130,130,126,0,Math.PI*2);sc.clip();
  sc.drawImage(capSkinSheet,cx-130,cy-130,crop,crop,0,0,crop,crop);sc.restore();
  capSkinSprites.push(sprite);
 }));
 draw();
};
// Geometria Stage 1 jest wczytywana z pliku przygotowanego w edytorze.
let route=[],routeBranches=[],obstacles=[],surfaceZones=[],stageLoaded=false;
async function loadStage(){
 try{
  const response=await fetch('assets/edytor/stage1_preview.json',{cache:'no-store'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data.route)||data.route.length<2||!Array.isArray(data.obstacles))throw new Error('Nieprawidłowy plik trasy');
  route=data.route.map(p=>({x:Number(p.x),y:Number(p.y)}));
  routeBranches=(Array.isArray(data.routeBranches)?data.routeBranches:[]).map(b=>({startIndex:Number(b.startIndex),endIndex:Number(b.endIndex),width:Number(b.width)||22,points:(b.points||[]).map(p=>({x:Number(p.x),y:Number(p.y)}))}));
  obstacles=data.obstacles.map(o=>({...o,type:o.shape==='rect'?'rect':o.shape==='triangle'?'triangle':o.shape==='irregular'?'irregular':o.shape==='circle'?'circle':'circle',r:Number(o.r)||17}));
  surfaceZones=(Array.isArray(data.surfaceZones)?data.surfaceZones:[]).map(z=>({...z,rx:(Number(z.w)||60)/2,ry:(Number(z.h)||60)/2,drag:z.kind==='oil'?1.001:z.kind==='sand'?.94:.987}));
  finish={...route[route.length-1]};
  stageLoaded=true;
  draw();
 }catch(error){
  console.error('Nie udało się wczytać Stage 1:',error);
  document.getElementById('hint').textContent='BŁĄD WCZYTYWANIA PLANSZY — ODŚWIEŻ STRONĘ';
 }
}
const TRACK_WIDTH=49; // szerokość głównego toru w pikselach
let caps=[],active=0,drag=null,moving=false,finished=false,raf=0,last=0,cam={x:110,y:620},playerCount=1,playerTypes=['human','human','human','human'],playerNames=[...names],playerColors=[...colors],botTimer=0;
function setup(){if(!stageLoaded){document.getElementById('hint').textContent='WCZYTYWANIE PLANSZY…';return}if(raf)cancelAnimationFrame(raf);if(botTimer)clearTimeout(botTimer);const startA=route[0],startB=route[1],startLen=Math.hypot(startB.x-startA.x,startB.y-startA.y)||1,startTX=(startB.x-startA.x)/startLen,startTY=(startB.y-startA.y)/startLen,startNX=-startTY,startNY=startTX,laneOffsets=[-9,9],rowOffsets=[0,18];caps=Array.from({length:playerCount},(_,i)=>{const lane=laneOffsets[i%2],row=rowOffsets[Math.floor(i/2)],startX=startA.x+startNX*lane-startTX*row,startY=startA.y+startNY*lane-startTY*row;return{slot:i,name:playerNames[i]||('Gracz '+(i+1)),color:playerColors[i]||colors[i],dark:dark[i],skinIndex:[0,1,6,3][i],type:playerTypes[i],startX,startY,x:startX,y:startY,vx:0,vy:0,angle:0,spin:0,done:false,eliminated:false,lastHitBy:null}});active=0;moving=finished=false;drag=null;cam={x:112,y:620};document.querySelector('.app').classList.add('playing');document.getElementById('setupScreen').hidden=true;document.getElementById('hint').textContent='DOTKNIJ KAPSEL, PRZECIĄGNIJ DO TYŁU I PUŚĆ';update();draw();if(caps[active]?.type==='bot')startBotTurn()}
function update(){document.getElementById('activeName').textContent=finished?'Wyścig zakończony':(caps[active]?.name||'—');document.getElementById('progress').textContent=caps.filter(c=>c.done).length+' / '+caps.length;document.getElementById('racers').innerHTML=caps.map((c,i)=>'<div class="racer '+(i===active&&!finished?'active':'')+'"><b style="color:'+c.color+'">● '+c.name+'</b><small>'+(c.type==='bot'?'BOT · ':'CZŁOWIEK · ')+(c.eliminated?'WYELIMINOWANY':c.done?'META':Math.max(0,Math.round((routeProgress(c)/ (route.length-1))*100))+'% TRASY')+'</small></div>').join('')}
function routeDistance(x,y){let best=1e9;const paths=[route,...routeBranches.map(b=>[route[b.startIndex],...(b.points||[]),route[b.endIndex]].filter(Boolean))];for(const path of paths)for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy)))}return best}
function pointIsOnTrack(x,y){const paths=[{points:route,width:TRACK_WIDTH},...routeBranches.map(b=>({points:[route[b.startIndex],...(b.points||[]),route[b.endIndex]].filter(Boolean),width:Number(b.width)||22}))];for(const path of paths){const pts=path.points;if(pts.length<2)continue;const halfWidth=path.width/2,first=pts[0],second=pts[1],last=pts[pts.length-1],before=pts[pts.length-2],fdx=second.x-first.x,fdy=second.y-first.y,flen=Math.hypot(fdx,fdy)||1,ldx=last.x-before.x,ldy=last.y-before.y,llen=Math.hypot(ldx,ldy)||1,extended=[{x:first.x-fdx/flen*40,y:first.y-fdy/flen*40},...pts,{x:last.x+ldx/llen*40,y:last.y+ldy/llen*40}];for(let i=1;i<extended.length;i++){const a=extended[i-1],b=extended[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy))<=halfWidth)return true}}return false}
function capEntirelyOnTrack(c){const paths=[{points:route,width:TRACK_WIDTH},...routeBranches.map(b=>({points:[route[b.startIndex],...(b.points||[]),route[b.endIndex]].filter(Boolean),width:Number(b.width)||22}))];for(const path of paths){const pts=path.points;if(pts.length<2)continue;let best=Infinity;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(c.x-(a.x+t*dx),c.y-(a.y+t*dy)))}const fullExitDistance=path.width/2+R;if(best<=fullExitDistance)return true}return false}
function routeProgress(c){
 let best=1e9,index=0;
 const paths=[{points:route,start:0,end:route.length-1},...routeBranches.map(b=>({points:[route[b.startIndex],...(b.points||[]),route[b.endIndex]].filter(Boolean),start:b.startIndex,end:b.endIndex}))];
 for(const path of paths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(c.x-(a.x+t*dx),c.y-(a.y+t*dy));
  if(d<best){best=d;index=path.start+(i-1+t)/(path.points.length-1)*(path.end-path.start)}
 }
 return index
}
function screenPoint(e){const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)/r.width*W,sy=(e.clientY-r.top)/r.height*H,zoom=3.0;return{x:(sx-W/2)/zoom+cam.x,y:(sy-H/2)/zoom+cam.y}}
function drawCap(c,i){ctx.save();ctx.translate(c.x,c.y);ctx.scale(1/3,1/3);ctx.rotate(c.angle);ctx.fillStyle='#10191588';ctx.beginPath();ctx.ellipse(5,9,29,21,0,0,Math.PI*2);ctx.fill();const skinIndex=Number.isInteger(c.skinIndex)?c.skinIndex:([0,1,6,3][c.slot]??0),skin=capSkinSprites[skinIndex];if(skin){ctx.drawImage(skin,-28,-28,56,56)}else{let metal=ctx.createRadialGradient(-10,-12,2,0,0,31);metal.addColorStop(0,'#fff');metal.addColorStop(.3,'#bfc4bc');metal.addColorStop(.65,'#737d78');metal.addColorStop(.85,'#e1e2d6');metal.addColorStop(1,'#434d49');ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();for(let k=0;k<28;k++){let a=k*Math.PI*2/28;ctx.strokeStyle=k%2?'#59635f':'#f3f1e8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(Math.cos(a)*23,Math.sin(a)*23);ctx.lineTo(Math.cos(a)*27,Math.sin(a)*27);ctx.stroke()}}ctx.save();ctx.beginPath();ctx.arc(0,0,27,0,Math.PI*2);ctx.clip();ctx.globalCompositeOperation='color';ctx.globalAlpha=.78;ctx.fillStyle=c.color||'#d94c3e';ctx.fillRect(-28,-28,56,56);ctx.globalCompositeOperation='screen';ctx.globalAlpha=.2;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(-8,-12,12,5,-.55,0,Math.PI*2);ctx.fill();ctx.restore();ctx.restore()}
function drawMini(){const mw=245,mh=140,x=W-mw-22,y=22;ctx.save();ctx.fillStyle='#111b18dd';ctx.fillRect(x-5,y-5,mw+10,mh+10);ctx.drawImage(trackImg,x,y,mw,mh);caps.forEach(c=>{ctx.fillStyle=c.color;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+c.x/W*mw,y+c.y/H*mh,5,0,Math.PI*2);ctx.fill();ctx.stroke()});ctx.strokeStyle='#c8ed8c';ctx.lineWidth=2;ctx.strokeRect(x-5,y-5,mw+10,mh+10);ctx.restore()}
function draw(){ctx.clearRect(0,0,W,H);const c=caps[active]||{x:cam.x,y:cam.y};cam.x+=(c.x-cam.x)*.18;cam.y+=(c.y-cam.y)*.18;const zoom=3.0;ctx.save();ctx.translate(W/2-cam.x*zoom,H/2-cam.y*zoom);ctx.scale(zoom,zoom);if(trackImg.complete&&trackImg.naturalWidth)ctx.drawImage(trackImg,0,0,W,H);else{ctx.fillStyle='#6c7565';ctx.fillRect(0,0,W,H)}caps.forEach(drawCap);if(drag){ctx.strokeStyle='#c8ed8c';ctx.lineWidth=4;ctx.setLineDash([9,7]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(drag.x,drag.y);ctx.stroke();ctx.setLineDash([])}ctx.restore();drawMini()}
function focusActive(){const start=performance.now();function step(now){draw();if(now-start<520)requestAnimationFrame(step)}requestAnimationFrame(step)}
function pos(e){return screenPoint(e)}
canvas.addEventListener('pointerdown',e=>{if(finished||moving||caps[active]?.type==='bot')return;const p=pos(e),c=caps[active];if(Math.hypot(p.x-c.x,p.y-c.y)<19){drag=p;canvas.setPointerCapture(e.pointerId);draw()}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;drag=pos(e);const c=caps[active],power=Math.min(100,Math.hypot(drag.x-c.x,drag.y-c.y)/1.5);document.getElementById('power').textContent=Math.round(power)+'%';document.getElementById('meter').style.width=power+'%';draw()});
canvas.addEventListener('pointerup',()=>{if(!drag)return;const c=caps[active],dx=c.x-drag.x,dy=c.y-drag.y,len=Math.hypot(dx,dy);drag=null;if(len>8){c.vx=dx/len*Math.min(17,len*.105);c.vy=dy/len*Math.min(17,len*.105);c.spin=(dx+dy)*.002;moving=true;last=0;document.getElementById('hint').textContent='KAPSEL W RUCHU!';raf=requestAnimationFrame(tick)}else draw();document.getElementById('power').textContent='—';document.getElementById('meter').style.width='0%'});
function startBotTurn(){if(finished||moving||caps[active]?.type!=='bot')return;document.getElementById('hint').textContent='BOT WYKONUJE RUCH…';botTimer=setTimeout(()=>{if(finished||moving||caps[active]?.type!=='bot')return;const c=caps[active],p=routeProgress(c),target=route[Math.min(route.length-1,Math.floor(p)+2)],dx=target.x-c.x,dy=target.y-c.y,len=Math.hypot(dx,dy)||1,power=7.5+Math.random()*3;c.vx=dx/len*power;c.vy=dy/len*power;c.spin=(dx-dy)*.0015;moving=true;last=0;document.getElementById('hint').textContent='BOT: '+c.name.toUpperCase();raf=requestAnimationFrame(tick)},650)}
function collideCaps(){for(let i=0;i<caps.length;i++)for(let j=i+1;j<caps.length;j++){const a=caps[i],b=caps[j];if(a.done||b.done)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=R*2;if(!d||d>=min)continue;const nx=dx/d,ny=dy/d,over=min-d;a.x-=nx*over*.5;a.y-=ny*over*.5;b.x+=nx*over*.5;b.y+=ny*over*.5;const av=a.vx*nx+a.vy*ny,bv=b.vx*nx+b.vy*ny,rv=bv-av;if(rv<0){const impulse=-1.55*rv*.5;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;a.spin-=impulse*.002;b.spin+=impulse*.002;if(impulse>1.8){const now=performance.now();if(av> -bv){a.lastHitBy=b;a.lastHitAt=now}else{b.lastHitBy=a;b.lastHitAt=now}}}}}
function rotatePoint(x,y,a){const c=Math.cos(a),s=Math.sin(a);return{x:x*c-y*s,y:x*s+y*c}}
function pointInPolygon(x,y,pts){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]))inside=!inside}return inside}
function resolveObstacles(c){
 for(const o of obstacles){
  const ang=-(Number(o.rotation)||0)*Math.PI/180,local=rotatePoint(c.x-o.x,c.y-o.y,ang);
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
function surfaceDrag(c){let drag=.987;for(const z of surfaceZones){const a=-(Number(z.rotation)||0)*Math.PI/180,p=rotatePoint(c.x-z.x,c.y-z.y,a);let inside=false;if(z.shape==='irregular'&&Array.isArray(z.points)){inside=pointInPolygon(p.x,p.y,z.points.map(v=>[v[0]*(z.w||60),v[1]*(z.h||60)]))}else if(z.shape==='rect'){inside=Math.abs(p.x)<(z.w||60)/2&&Math.abs(p.y)<(z.h||60)/2}else{inside=(p.x/(z.rx||30))**2+(p.y/(z.ry||30))**2<1}if(inside)drag=Math.min(drag,z.drag)}return drag}
function sendToStart(c){c.x=Number.isFinite(c.startX)?c.startX:route[0].x;c.y=Number.isFinite(c.startY)?c.startY:route[0].y;c.vx=c.vy=c.spin=0;c.angle=0;c.lastHitBy=null;c.lastHitAt=0;document.getElementById('hint').textContent='POZA TOREM! POWRÓT NA START';}
const eliminationSound=new Audio('music/wnogenoge.mp3');eliminationSound.preload='auto';
function unlockEliminationSound(){try{eliminationSound.muted=true;const p=eliminationSound.play();if(p&&p.then)p.then(()=>{eliminationSound.pause();eliminationSound.currentTime=0;eliminationSound.muted=false}).catch(()=>{eliminationSound.muted=false});}catch(e){eliminationSound.muted=false}}
function eliminateCaps(c){c.eliminated=true;c.done=true;c.vx=c.vy=c.spin=0;c.lastHitBy=null;c.lastHitAt=0;try{eliminationSound.pause();eliminationSound.currentTime=0;eliminationSound.muted=false;const playback=eliminationSound.play();if(playback&&playback.catch)playback.catch(error=>console.warn('Nie udało się odtworzyć dźwięku zepchnięcia:',error))}catch(e){console.warn('Błąd dźwięku zepchnięcia:',e)}}
function tick(t){const dt=Math.min((t-(last||t))/16.67,2);last=t;let still=false;const movedCaps=new Set();for(const c of caps){if(c.done)continue;const speed=Math.hypot(c.vx,c.vy);if(speed>.085){still=true;movedCaps.add(c);c.x+=c.vx*dt;c.y+=c.vy*dt;resolveObstacles(c);if(c.lastHitAt&&performance.now()-c.lastHitAt>5000){c.lastHitBy=null;c.lastHitAt=0;}c.angle+=c.spin*dt;c.spin*=Math.pow(.985,dt);const fr=surfaceDrag(c);c.vx*=Math.pow(fr,dt);c.vy*=Math.pow(fr,dt);if(routeProgress(c)>route.length-3&&Math.hypot(c.x-finish.x,c.y-finish.y)<34){c.done=true;c.vx=c.vy=0}}else{c.vx=c.vy=0;c.spin*=.8}}const beforeCollision=caps.map(c=>({x:c.x,y:c.y}));collideCaps();caps.forEach((c,i)=>{if(!c.done&&(Math.hypot(c.x-beforeCollision[i].x,c.y-beforeCollision[i].y)>.01))movedCaps.add(c)});for(const c of movedCaps){if(!c.done&&!capEntirelyOnTrack(c))sendToStart(c)}draw();update();if(still||caps.some(c=>Math.hypot(c.vx,c.vy)>.12)){raf=requestAnimationFrame(tick);return}moving=false;if(caps.every(c=>c.done)){finished=true;document.getElementById('hint').textContent='KONIEC WYŚCIGU!';update();return}do{active=(active+1)%caps.length}while(caps[active].done);update();if(!document.getElementById('hint').textContent.includes('POWRÓT NA START'))document.getElementById('hint').textContent='RUCH: '+caps[active].name.toUpperCase()+' — PSTRYKNJ KAPSEL';focusActive();if(caps[active]?.type==='bot')startBotTurn()}
function showSetup(){if(raf)cancelAnimationFrame(raf);if(botTimer)clearTimeout(botTimer);moving=false;drag=null;document.querySelector('.app').classList.remove('playing');document.getElementById('setupScreen').hidden=false;document.getElementById('hint').textContent='WYBIERZ GRACZY I ROZPOCZNIJ';draw()}
function chooseCount(n){playerCount=n;document.querySelectorAll('.count-option').forEach(b=>b.classList.toggle('selected',Number(b.dataset.count)===n));document.querySelectorAll('.player-slot').forEach((row,i)=>row.hidden=i>=n)}
document.querySelectorAll('.count-option').forEach(b=>b.addEventListener('click',()=>chooseCount(Number(b.dataset.count))));document.getElementById('startRace').addEventListener('click',()=>{const rows=[...document.querySelectorAll('.player-slot')];playerTypes=rows.map(row=>row.querySelector('.player-type').value);playerNames=rows.map((row,i)=>row.querySelector('.player-name').value.trim()||('Gracz '+(i+1)));playerColors=rows.map((row,i)=>row.querySelector('.player-color').value||colors[i]);unlockEliminationSound();setup()});document.getElementById('reset').addEventListener('click',showSetup);
const mainMenu=document.getElementById('mainMenu'),menuNotice=document.getElementById('menuNotice');
let menuNoticeTimer=0;
function showMenuNotice(message){menuNotice.textContent=message;menuNotice.classList.add('visible');clearTimeout(menuNoticeTimer);menuNoticeTimer=setTimeout(()=>menuNotice.classList.remove('visible'),2400)}
document.getElementById('menuPlay').addEventListener('click',()=>{mainMenu.hidden=true;document.getElementById('setupScreen').hidden=false;document.getElementById('hint').textContent='WYBIERZ GRACZY I ROZPOCZNIJ';requestLandscape()});
document.getElementById('menuCustomize').addEventListener('click',()=>showMenuNotice('WARSZTAT KAPSLI — JUŻ WKRÓTCE'));
document.getElementById('menuTracks').addEventListener('click',()=>showMenuNotice('WYBÓR PLANSZY — JUŻ WKRÓTCE'));
document.getElementById('menuSettings').addEventListener('click',()=>showMenuNotice('USTAWIENIA — JUŻ WKRÓTCE'));
chooseCount(1);
async function requestLandscape(){try{if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch(e){}}
document.addEventListener('click',e=>{if(e.target.closest('#game,#reset'))requestLandscape()},{passive:true});
function resize(){const dpr=Math.min(window.devicePixelRatio||1,2),r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw()}
window.addEventListener('resize',resize);window.addEventListener('orientationchange',()=>setTimeout(resize,180));trackImg.onload=()=>draw();resize();loadStage();requestLandscape();
})();