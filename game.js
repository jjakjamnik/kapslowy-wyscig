(()=>{'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const W=1344,H=768,R=8,finish={x:930,y:405};
const names=['Czerwona Błyskawica','Złoty Orzeł','Niebieski Meteor','Zielona Żaba'],colors=['#d94c3e','#d6a53c','#367fbd','#45966a'],dark=['#7d211e','#805c1e','#17446d','#205b3b'],labels=['BŁYSK','ORZEŁ','METEOR','ŻABA'];
const trackImg=new Image();trackImg.src='assets/plansza/Gemini_Generated_Image_74e5f39e5bd7ee93.jpeg';
// Oś przejazdu odwzorowana na grafice planszy (start -> pętla zewnętrzna -> finałowa prosta).
const route=[
{x:140,y:675},{x:140,y:610},{x:135,y:535},{x:130,y:455},{x:125,y:380},
{x:125,y:325},{x:175,y:292},{x:245,y:278},{x:330,y:278},{x:410,y:278},{x:430,y:300},{x:470,y:310},{x:495,y:285},{x:535,y:305},{x:580,y:300},{x:620,y:270},{x:700,y:265},{x:770,y:238},
{x:850,y:230},{x:925,y:178},{x:1010,y:170},{x:1080,y:190},{x:1140,y:235},
{x:1170,y:305},{x:1175,y:390},{x:1170,y:475},{x:1145,y:545},{x:1100,y:600},
{x:1035,y:642},{x:950,y:665},{x:900,y:625},{x:850,y:620},{x:800,y:625},{x:750,y:630},{x:700,y:645},{x:665,y:680},
{x:580,y:668},{x:510,y:648},{x:450,y:615},{x:405,y:570},{x:365,y:545},
{x:365,y:495},{x:405,y:465},{x:445,y:465},{x:510,y:445},{x:590,y:425},{x:680,y:412},
{x:770,y:405},{x:855,y:405},{x:930,y:405}
];
// Twarde przeszkody: kapsel odbija się od nich, ale nie jest karany powrotem.
const obstacles=[
{x:478,y:137,r:17},{x:520,y:145,r:17},{x:451,y:255,r:17},{x:520,y:263,r:17},{x:562,y:267,r:17},
{x:420,y:185,r:8},{x:560,y:178,r:8},{x:602,y:190,r:8},{x:600,y:228,r:8},
{x:806,y:177,w:92,h:54,type:'rect'},
{x:742,y:678,r:17},{x:780,y:665,r:20},{x:820,y:687,r:16},{x:856,y:660,r:15}
];
// Miękkie nawierzchnie: kałuże i żwir tylko wytracają prędkość — nie blokują kapsla.
const surfaceZones=[
{x:220,y:190,rx:72,ry:43,drag:.972,type:'puddle'},
{x:424,y:520,rx:43,ry:34,drag:.968,type:'puddle'},
{x:790,y:675,rx:112,ry:66,drag:.979,type:'gravel'}
];
const TRACK_OUT_LIMIT=95;
let caps=[],active=0,drag=null,moving=false,finished=false,raf=0,last=0,cam={x:110,y:620},playerCount=1,playerTypes=['human','human','human','human'],botTimer=0;
function setup(){if(raf)cancelAnimationFrame(raf);if(botTimer)clearTimeout(botTimer);caps=Array.from({length:playerCount},(_,i)=>({slot:i,name:names[i],color:colors[i],dark:dark[i],type:playerTypes[i],x:125+i*20,y:675+i*4,vx:0,vy:0,angle:0,spin:0,done:false}));active=0;moving=finished=false;drag=null;cam={x:112,y:620};document.querySelector('.app').classList.add('playing');document.getElementById('setupScreen').hidden=true;document.getElementById('hint').textContent='DOTKNIJ KAPSEL, PRZECIĄGNIJ DO TYŁU I PUŚĆ';update();draw();if(caps[active]?.type==='bot')startBotTurn()}
function update(){document.getElementById('activeName').textContent=finished?'Wyścig zakończony':(caps[active]?.name||'—');document.getElementById('progress').textContent=caps.filter(c=>c.done).length+' / '+caps.length;document.getElementById('racers').innerHTML=caps.map((c,i)=>'<div class="racer '+(i===active&&!finished?'active':'')+'"><b style="color:'+c.color+'">● '+c.name+'</b><small>'+(c.type==='bot'?'BOT · ':'CZŁOWIEK · ')+(c.done?'META':Math.max(0,Math.round((routeProgress(c)/ (route.length-1))*100))+'% TRASY')+'</small></div>').join('')}
function routeDistance(x,y){let best=1e9;for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy)))}return best}
function routeProgress(c){let best=1e9,index=0;for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy))),d=Math.hypot(c.x-(a.x+t*dx),c.y-(a.y+t*dy));if(d<best){best=d;index=i-1+t}}return index}
function screenPoint(e){const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)/r.width*W,sy=(e.clientY-r.top)/r.height*H,zoom=3.0;return{x:(sx-W/2)/zoom+cam.x,y:(sy-H/2)/zoom+cam.y}}
function drawCap(c,i){ctx.save();ctx.translate(c.x,c.y);ctx.scale(1/3,1/3);ctx.rotate(c.angle);ctx.fillStyle='#10191588';ctx.beginPath();ctx.ellipse(5,9,29,21,0,0,Math.PI*2);ctx.fill();let metal=ctx.createRadialGradient(-10,-12,2,0,0,31);metal.addColorStop(0,'#fff');metal.addColorStop(.3,'#bfc4bc');metal.addColorStop(.65,'#737d78');metal.addColorStop(.85,'#e1e2d6');metal.addColorStop(1,'#434d49');ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();for(let k=0;k<28;k++){let a=k*Math.PI*2/28;ctx.strokeStyle=k%2?'#59635f':'#f3f1e8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(Math.cos(a)*23,Math.sin(a)*23);ctx.lineTo(Math.cos(a)*27,Math.sin(a)*27);ctx.stroke()}let face=ctx.createRadialGradient(-9,-10,1,0,0,23);face.addColorStop(0,'#fff');face.addColorStop(.2,c.color);face.addColorStop(1,c.dark);ctx.fillStyle=face;ctx.beginPath();ctx.arc(0,0,21,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff4d8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 9px sans-serif';ctx.fillText(labels[c.slot],0,1);ctx.restore()}
function drawMini(){const mw=245,mh=140,x=W-mw-22,y=22;ctx.save();ctx.fillStyle='#111b18dd';ctx.fillRect(x-5,y-5,mw+10,mh+10);ctx.drawImage(trackImg,x,y,mw,mh);caps.forEach(c=>{ctx.fillStyle=c.color;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+c.x/W*mw,y+c.y/H*mh,5,0,Math.PI*2);ctx.fill();ctx.stroke()});ctx.strokeStyle='#c8ed8c';ctx.lineWidth=2;ctx.strokeRect(x-5,y-5,mw+10,mh+10);ctx.restore()}
function draw(){ctx.clearRect(0,0,W,H);const c=caps[active]||{x:cam.x,y:cam.y};cam.x+=(c.x-cam.x)*.18;cam.y+=(c.y-cam.y)*.18;const zoom=3.0;ctx.save();ctx.translate(W/2-cam.x*zoom,H/2-cam.y*zoom);ctx.scale(zoom,zoom);if(trackImg.complete&&trackImg.naturalWidth)ctx.drawImage(trackImg,0,0,W,H);else{ctx.fillStyle='#6c7565';ctx.fillRect(0,0,W,H)}caps.forEach(drawCap);if(drag){ctx.strokeStyle='#c8ed8c';ctx.lineWidth=4;ctx.setLineDash([9,7]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(drag.x,drag.y);ctx.stroke();ctx.setLineDash([])}ctx.restore();drawMini()}
function focusActive(){const start=performance.now();function step(now){draw();if(now-start<520)requestAnimationFrame(step)}requestAnimationFrame(step)}
function pos(e){return screenPoint(e)}
canvas.addEventListener('pointerdown',e=>{if(finished||moving||caps[active]?.type==='bot')return;const p=pos(e),c=caps[active];if(Math.hypot(p.x-c.x,p.y-c.y)<19){drag=p;canvas.setPointerCapture(e.pointerId);draw()}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;drag=pos(e);const c=caps[active],power=Math.min(100,Math.hypot(drag.x-c.x,drag.y-c.y)/1.5);document.getElementById('power').textContent=Math.round(power)+'%';document.getElementById('meter').style.width=power+'%';draw()});
canvas.addEventListener('pointerup',()=>{if(!drag)return;const c=caps[active],dx=c.x-drag.x,dy=c.y-drag.y,len=Math.hypot(dx,dy);drag=null;if(len>8){c.vx=dx/len*Math.min(17,len*.105);c.vy=dy/len*Math.min(17,len*.105);c.spin=(dx+dy)*.002;moving=true;last=0;document.getElementById('hint').textContent='KAPSEL W RUCHU!';raf=requestAnimationFrame(tick)}else draw();document.getElementById('power').textContent='—';document.getElementById('meter').style.width='0%'});
function startBotTurn(){if(finished||moving||caps[active]?.type!=='bot')return;document.getElementById('hint').textContent='BOT WYKONUJE RUCH…';botTimer=setTimeout(()=>{if(finished||moving||caps[active]?.type!=='bot')return;const c=caps[active],p=routeProgress(c),target=route[Math.min(route.length-1,Math.floor(p)+2)],dx=target.x-c.x,dy=target.y-c.y,len=Math.hypot(dx,dy)||1,power=7.5+Math.random()*3;c.vx=dx/len*power;c.vy=dy/len*power;c.spin=(dx-dy)*.0015;moving=true;last=0;document.getElementById('hint').textContent='BOT: '+c.name.toUpperCase();raf=requestAnimationFrame(tick)},650)}
function collideCaps(){for(let i=0;i<caps.length;i++)for(let j=i+1;j<caps.length;j++){const a=caps[i],b=caps[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=R*2;if(!d||d>=min)continue;const nx=dx/d,ny=dy/d,over=min-d;a.x-=nx*over*.5;a.y-=ny*over*.5;b.x+=nx*over*.5;b.y+=ny*over*.5;const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv<0){const impulse=-1.55*rv*.5;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;a.spin-=impulse*.002;b.spin+=impulse*.002}}}
function resolveObstacles(c){
 for(const o of obstacles){
  let nx=0,ny=0,penetration=0;
  if(o.type==='rect'){
   const qx=Math.max(o.x-o.w/2,Math.min(c.x,o.x+o.w/2)),qy=Math.max(o.y-o.h/2,Math.min(c.y,o.y+o.h/2));
   const dx=c.x-qx,dy=c.y-qy,d=Math.hypot(dx,dy);
   if(d<R&&d>0){nx=dx/d;ny=dy/d;penetration=R-d}
   else if(d===0){const left=Math.abs(c.x-(o.x-o.w/2)),right=Math.abs(o.x+o.w/2-c.x),top=Math.abs(c.y-(o.y-o.h/2)),bottom=Math.abs(o.y+o.h/2-c.y),m=Math.min(left,right,top,bottom);if(m===left){nx=-1;penetration=R+left}else if(m===right){nx=1;penetration=R+right}else if(m===top){ny=-1;penetration=R+top}else{ny=1;penetration=R+bottom}}
  }else{const dx=c.x-o.x,dy=c.y-o.y,d=Math.hypot(dx,dy),min=R+o.r;if(d<min){if(d>0){nx=dx/d;ny=dy/d}else{nx=1;ny=0}penetration=min-d}}
  if(penetration>0){c.x+=nx*(penetration+.15);c.y+=ny*(penetration+.15);const dot=c.vx*nx+c.vy*ny;if(dot<0){const impulse=1.22*dot;c.vx-=impulse*nx;c.vy-=impulse*ny;c.spin+=dot*.0025}}
 }
}
function surfaceDrag(c){let drag=.987;for(const z of surfaceZones){const q=((c.x-z.x)/z.rx)**2+((c.y-z.y)/z.ry)**2;if(q<1)drag=Math.min(drag,z.drag)}return drag}
function sendToStart(c){c.x=route[0].x;c.y=route[0].y;c.vx=c.vy=c.spin=0;c.angle=0;document.getElementById('hint').textContent='POZA TOREM! POWRÓT NA START';}
function tick(t){const dt=Math.min((t-(last||t))/16.67,2);last=t;let still=false;for(const c of caps){if(c.done)continue;const speed=Math.hypot(c.vx,c.vy);if(speed>.085){still=true;c.x+=c.vx*dt;c.y+=c.vy*dt;c.angle+=c.spin*dt;c.spin*=Math.pow(.985,dt);const fr=surfaceDrag(c);c.vx*=Math.pow(fr,dt);c.vy*=Math.pow(fr,dt);resolveObstacles(c);if(routeDistance(c.x,c.y)>TRACK_OUT_LIMIT){sendToStart(c)}else if(routeProgress(c)>route.length-3&&Math.hypot(c.x-finish.x,c.y-finish.y)<34){c.done=true;c.vx=c.vy=0}}else{c.vx=c.vy=0;c.spin*=.8}}collideCaps();draw();update();if(still||caps.some(c=>Math.hypot(c.vx,c.vy)>.12)){raf=requestAnimationFrame(tick);return}moving=false;if(caps.every(c=>c.done)){finished=true;document.getElementById('hint').textContent='KONIEC WYŚCIGU!';update();return}do{active=(active+1)%caps.length}while(caps[active].done);update();if(!document.getElementById('hint').textContent.includes('POWRÓT NA START'))document.getElementById('hint').textContent='RUCH: '+caps[active].name.toUpperCase()+' — PSTRYKNIJ KAPSEL';focusActive();if(caps[active]?.type==='bot')startBotTurn()}
function showSetup(){if(raf)cancelAnimationFrame(raf);if(botTimer)clearTimeout(botTimer);moving=false;drag=null;document.querySelector('.app').classList.remove('playing');document.getElementById('setupScreen').hidden=false;document.getElementById('hint').textContent='WYBIERZ GRACZY I ROZPOCZNIJ';draw()}
function chooseCount(n){playerCount=n;document.querySelectorAll('.count-option').forEach(b=>b.classList.toggle('selected',Number(b.dataset.count)===n));document.querySelectorAll('.player-slot').forEach((row,i)=>row.hidden=i>=n)}
document.querySelectorAll('.count-option').forEach(b=>b.addEventListener('click',()=>chooseCount(Number(b.dataset.count))));document.getElementById('startRace').addEventListener('click',()=>{playerTypes=Array.from(document.querySelectorAll('.player-slot select')).map(s=>s.value);setup()});document.getElementById('reset').addEventListener('click',showSetup);chooseCount(1);
async function requestLandscape(){try{if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch(e){}}
document.addEventListener('click',e=>{if(e.target.closest('#game,#reset'))requestLandscape()},{passive:true});
function resize(){const dpr=Math.min(window.devicePixelRatio||1,2),r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw()}
window.addEventListener('resize',resize);window.addEventListener('orientationchange',()=>setTimeout(resize,180));trackImg.onload=()=>draw();resize();requestLandscape();
})();