const cv=document.querySelector('canvas'),c=cv.getContext('2d'),{sin,cos,PI,random:r}=Math;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),ink='#11151d',gold='#ffcd54';
function sprite(w,h,paint){
 let a=document.createElement('canvas');a.width=w;a.height=h;paint(a.getContext('2d'));return a
}
// Each outline follows the hem or trouser seam. Mirror the full forward leg to reconstruct the hidden foot.
const cuts=[
 [107,324,'M0 0H280V290L209 291L172 321L146 330L104 331L72 319L0 300Z','M74 303L129 310L132 378L127 421L152 560H65Z'],
 [112,277,'M0 0H280V560H191L212 335L206 264L164 292L145 303L89 297L71 266L69 354L90 560H0Z','M70 251L132 250L151 350L143 407L154 493L145 560H81L81 356Z'],
 [108,337,'M0 0H280V300L177 333L154 344L131 348L94 336L76 335L0 298Z','M75 315L129 319L133 409L128 457L153 560H72Z'],
 [100,294,'M0 0H280V560H186L190 341L206 270L166 294L140 312L74 301L56 279L55 354L0 364Z','M58 267L131 267L135 396L140 460L130 560H56Z']
];
const parts=[];
function cutMob(){
 let edges=[0,465,845,1328,1774];
 cuts.forEach(([x,y,body,leg],i)=>{
 function piece(path,flash){return sprite(280,560,g=>{
 g.clip(new Path2D(path));g.imageSmoothingQuality='high';g.drawImage(mob,edges[i],0,edges[i+1]-edges[i],887,0,0,280,560);
 if(flash){g.globalCompositeOperation='source-atop';g.fillStyle='#fff7cfbb';g.fillRect(0,0,280,560)}
 })}
 parts.push([false,true].map(f=>[piece(body,f),piece(leg,f)]))
 })
}
let road,mob,hero,load,state,foes,bullets,fx,time,ammo,hp,reload,shot,kills,wave,spawned,shake,red,held,dir,banner,clock,ac;
let speed=1,sound=true,aim={x:270,y:410};
function tone(hz,d,v,type='sine'){
 if(!sound||!ac)return;
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(hz*.21,t+d);
 g.gain.value=v;g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d)
}
const WAVES=20, PERIOD=15
const waveSize=n=>3+2*(n-1)
function advanceWave(){
 const next=Math.min(WAVES,1+Math.floor((time+1e-7)/PERIOD))
 if(next!==wave){wave=next;spawned=0;banner=1.25}
 const n=waveSize(wave),elapsed=time-(wave-1)*PERIOD
 // Introduce one of each special type in the opening wave.
 while(spawned<n && elapsed+1e-7>=spawned*PERIOD/n){
  const k=wave===1?[0,1,3][spawned]:[0,2,0,1,2,0,2,1,0,2,0,3][(spawned+wave*5)%12]
  const x=wave===1?[270,127,396][spawned]:70+((spawned*153+wave*67)%400)+r()*28-14
  enemy(x,0,k)
  spawned++
 }
}
function enemy(x,y,k){
 let life=[2,3,2,6][k];
 foes.push({x,y,k,life,max:life,phase:r()*6.28,rate:.39+r()*.065,slope:k===1?(x<270?.23:-.23):0,v:(45+r()*8)*(k===3?.6:1),flip:r()<.5?-1:1,hit:0,dead:0,attack:0,delay:r()*.55})
}
function reset(){
 state='ready';foes=[];bullets=[];fx=[];time=clock=reload=shot=kills=shake=red=banner=0;held=false;dir=2;ammo=18;hp=100;wave=1;spawned=0;
}
const scale=e=>(.162+.000093*e.y)*(e.k%2?1.09:1);
function point(e){return [e.x+sin(e.phase)*6,e.y-scale(e)*322]}
function changeMag(){if(ammo<18&&!reload){reload=1.4;tone(530,.12,.08,'triangle')}}
function direction(x){return clamp(Math.floor(x/108),0,4)}
function fire(){
 dir=direction(aim.x)
 let mx=198+[89,117,143,155,165][dir]*.6,my=680+[19,19,23,25,27][dir]*.601+sin(clock*4)*1.1
 const angle=Math.atan2(aim.y-my,aim.x-mx)
 bullets.push({x:mx,y:my,angle,vx:Math.cos(angle)*1290,vy:Math.sin(angle)*1290})
 fx.push({mx,my,angle,t:.069})
 tone(180,.13,.18,'sawtooth');tone(1150,.045,.05,'square');shake=Math.max(shake,2.2);shot=.17;
 if(!--ammo)changeMag()
}
function fly(dt){
 bullets=bullets.filter(b=>{
 b.x+=dt*b.vx;b.y+=dt*b.vy
 let {x,y}=b
 if(y<-30||x<-30||x>570)return false
 for(let e of foes){
 if(e.dead||e.y<80)continue
 let [cx,cy]=point(e),s=scale(e)
 // Collide with the torso and head in small simulation steps.
 if(Math.hypot((x-cx)/(116*s+6),(y-cy)/(198*s+4))>1)continue
 let crit=Math.abs(x-cx)<48*s
 e.hit=.11;e.life-=crit?2:1
 if(e.life<=0){e.dead=.27;kills++;tone(315,.13,.045,'triangle')}
 else e.y-=4
 fx.push({num:crit?'200':'100',x:cx+18*r()-9,y:cy-12,t:.56,crit})
 for(let i=0;i<8;i++)fx.push({x,y,vx:r()*270-135,vy:r()*260-190,t:.21})
 return false
 }
 return true
 })
}
function projectile(b){
 c.save();c.translate(b.x,b.y);c.rotate(b.angle)
 let glow=c.createRadialGradient(-10,0,1,-10,0,23)
 glow.addColorStop(0,'#ffb000dc');glow.addColorStop(1,'#ff910000')
 ellipse(-10,0,23,23,glow)
 let tail=c.createLinearGradient(-44,0,0,0)
 tail.addColorStop(0,'#ff880000');tail.addColorStop(1,'#ffbf00da')
 c.fillStyle=tail;c.beginPath();c.moveTo(-45,0);c.lineTo(-5,-5);c.lineTo(-5,5);c.fill()
 box(-12,-4.3,11,8.6,'#ffae00',2)
 ellipse(0,0,9,4.3,'#ffed48');ellipse(2,-.7,6.6,2.8,'#fffeba')
 c.restore()
}
function step(dt){
 if(state==='pause'||state==='win'||state==='lost')return;
 clock+=dt;
 if(state==='ready')return;
 time+=dt;shake=Math.max(0,shake-dt*29);red-=dt;banner-=dt;shot=Math.max(0,shot-dt);
 if(reload>0){reload=Math.max(0,reload-dt);if(!reload){ammo=18;tone(680,.12,.07,'triangle')}}
 fly(dt);if(held&&!reload&&!shot)fire();
 advanceWave()
 for(let e of foes){
 e.hit-=dt;
 if(e.dead){e.dead-=dt;continue}
 if(e.y<670){let advance=Math.min(670-e.y,dt*e.v*(1+.28*cos(2*e.phase)));e.phase+=PI*advance/(scale(e)*(560-cuts[e.k][1])*e.rate);e.y+=advance;
 if(e.slope){
  e.x+=e.slope*advance
  if(e.x<55||e.x>485){e.x=clamp(e.x,55,485);e.slope*=-1}
 }
 continue}
 e.delay-=dt;e.attack=Math.max(0,e.attack-dt);
 if(e.delay<=0){e.delay=1.55;e.attack=.42;hp=Math.max(0,hp-(e.k===3?9:4));red=.26;shake=6;tone(85,.26,.23,'triangle');if(!hp){state='lost';held=false;return}}
 }
 foes=foes.filter(e=>e.life>0||e.dead>0);
 if(wave===WAVES && spawned===waveSize(wave) && !foes.length){
  state='win';held=false;return
 }
 for(let f of fx){f.t-=dt;if(f.num)f.y-=dt*75;if(f.vx!=null){f.x+=dt*f.vx;f.y+=dt*f.vy;f.vy+=dt*460}}
 fx=fx.filter(f=>f.t>0)
}
function ellipse(x,y,w,h,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill()}
function zombie(e){
 let s=scale(e),waiting=state==='ready',p=e.phase+(waiting?clock*1.9:0),walk=e.y<670?waiting?.24:clamp((670-e.y)/18,0,1):0,a=sin(p)*walk,lunge=sin(e.attack/.42*PI);
 let [hip,h]=cuts[e.k],[body,leg]=parts[e.k][+(e.hit>.04)];
 c.save();c.translate(e.x,e.y);c.scale(s*e.flip,s);if(e.dead)c.globalAlpha=e.dead/.27
 ellipse(0,-44,126,45,'#14172269');
 if(e.dead)c.rotate((.27-e.dead)*3)
 let bob=12*cos(2*p)*walk+sin(clock*4+e.phase)*4+35*lunge;
 c.translate(6*a,-560+bob);
 function foot(side){
 // The planted foot travels backward by exactly one step in local space.
 let u=((p/(2*PI)+(side>0?.25:.75))%1+1)%1;
 let t=u*2,swing=t<1?sin(t*PI):0;
 let reach=t<1?t*t*(3-2*t):2-t;
 let bend=swing*walk, length=560-h;
 let stretch=.84+walk*(.16-e.rate*(1-reach)-.09*swing)-bob/length;
 c.save();c.translate(side*(140-hip),h);c.scale(-side,stretch);c.transform(1,0,(-side*6*a+9*bend)/length,1,0,0);
 let knee=Math.round(h+length*.48);
 c.save();c.transform(1,0,-bend*.13,1,0,0);
 c.drawImage(leg,0,0,280,knee+1,-hip,-h,280,knee+1);c.restore();
 c.translate(-bend*.13*(knee-h),knee-h);c.transform(1,0,bend*.12,1,0,0);
 c.drawImage(leg,0,knee,280,560-knee,-hip,0,280,560-knee)
 c.restore()
 }
 foot(a>0?-1:1);foot(a>0?1:-1);
 c.translate(0,h);c.rotate(.10*sin(p-.42)*walk+.027*sin(clock*3+e.phase)+lunge*.14);
 c.scale(1,1-lunge*.13);c.drawImage(body,-140,-h);c.restore()
}

function box(x,y,w,h,fill,radius=8,line){
 c.beginPath();c.roundRect(x,y,w,h,radius);c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.lineWidth=1.6;c.stroke()}
}
function label(str,x,y,size,color='#fff',align='center'){
 c.font='900 '+size+'px "Malgun Gothic",sans-serif';c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';c.lineWidth=3.7;c.strokeStyle='#11151dde';c.strokeText(str,x,y);c.fillStyle=color;c.fillText(str,x,y)
}
function line(x,y,u,v,w,col){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
function reticle(x,y,col){
 c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.arc(x,y,15,0,2*PI);c.stroke();
 for(let i=0;i<4;i++){let a=i*PI/2;line(x+10*cos(a),y+10*sin(a),x+23*cos(a),y+23*sin(a),3,col)}
}
function footShadow(x,y,rx,ry,opacity){
 c.save()
 c.translate(x,y)
 c.scale(rx,ry)
 const fade=c.createRadialGradient(0,0,0,0,0,1)
 fade.addColorStop(0,'#221d20')
 fade.addColorStop(.32,'#221d20d0')
 fade.addColorStop(.68,'#221d204d')
 fade.addColorStop(1,'#221d2000')
 c.globalAlpha=opacity
 c.fillStyle=fade
 c.fillRect(-1,-1,2,2)
 c.restore()
}
function draw(){
 c.setTransform(2,0,0,2,0,0);c.save();c.translate(shake*(r()-.5),shake*(r()-.5));
 c.drawImage(road,-4,-4,548,968);
 foes.sort((a,b)=>a.y-b.y).forEach(zombie);
 footShadow(274,887,78,35,.62)
 footShadow(242,871,23,10,.44)
 footShadow(307,906,25,10,.44)
 if(reload){
 let i=Math.min(15,Math.floor((1-reload/1.4)*16));c.drawImage(load,i%4*280,Math.floor(i/4)*416,280,416,196,696,154,228)
 }else{
 let j=shot>.127?3:shot>.091?2:shot>.047?1:0;
 c.drawImage(hero,dir*240,j*416,240,416,198,680+sin(clock*4)*1.1,144,250)
 }
 bullets.forEach(projectile);
 for(let f of fx){
 c.save();
 if(f.mx){
 c.globalAlpha=f.t/.069;
 c.translate(f.mx,f.my);c.rotate(f.angle);c.fillStyle='#ffbd35';c.beginPath();
 for(let i=0;i<12;i++){let b=i%2?7:i?19:41;c.lineTo(cos(i*PI/6)*b,sin(i*PI/6)*b)}c.fill();ellipse(5,0,14,7,'white')
 }else if(f.num){c.globalAlpha=Math.min(1,f.t*5);label(f.num,f.x,f.y,f.crit?33:26,f.crit?gold:'#fff1e7')}
 else{c.globalAlpha=f.t/.21;line(f.x,f.y,f.x-f.vx*.06,f.y-f.vy*.06,3,gold)}
 c.restore()
 }
 if(held)reticle(aim.x,aim.y,reload?gold:'#fff');
 c.restore();
 if(red>0){let g=c.createLinearGradient(0,480,0,822);g.addColorStop(0,'#ff280000');g.addColorStop(1,'#ff281788');c.globalAlpha=red*3;c.fillStyle=g;c.fillRect(0,480,540,380);c.globalAlpha=1}
 box(11,13,518,58,'#11161ee3',14,'#ffffff68');
 box(21,22,39,39,'#ffffff1c');for(let x of [33,44])box(x,31,6,20,'white',1)
 label(new Date(time*1000).toISOString().slice(14,19),105,42,22);
 label('학교 정문',222,41,23);label('WAVE '+wave+'/'+WAVES,340,42,17,gold);
 label('×'+speed,430,42,20);
 for(let i=0;i<3;i++)box(476+i*7,48-i*6,5,7+i*6,sound?'white':'#999',1);
 if(!sound)line(473,29,499,56,3,'#ff6351');
 box(17,76,506,9,ink,4);box(19,78,Math.max(1,502*clamp((time-(wave-1)*PERIOD)/PERIOD,0,1)),5,gold,3);
 box(16,97,102,38,'#161923cf',7);reticleSmall();label(String(kills).padStart(3,'0'),80,117,21);
 box(32,918,476,32,'#10151ced',8,'#fff8');box(39,925,462*hp/100,18,hp>30?'#4fcb87':'#ff5339',4);
 label('방어선   '+hp+' / 100',270,934,17)
 box(382,822,140,81,'#0e141de6',10,'#f7f0d1aa');
 label(reload?'재장전 중':'↻  재장전',452,842,17,gold);label(reload?reload.toFixed(1)+' s':ammo+' / 18',452,873,25);
 for(let i=0;i<18;i++)box(391+i*6.9,891,5,6,i<(reload?(1-reload/1.4)*18:ammo)?gold:'#454c52',1)
 if(state==='ready'){label('WAVE 01   /   03마리',270,563,21,gold);box(120,598,300,54,'#17191ff2',10,gold);reticle(155,625,gold);label('누르고 드래그해 사격',292,625,21)}
 if(banner>0)label('WAVE  '+String(wave).padStart(2,'0'),270,188,32,gold)
 if(['pause','lost','win'].includes(state)){
 box(0,0,540,960,'#0b101cac',0);label({pause:'일시 정지',lost:'방어선 붕괴',win:'방어 성공'}[state],270,388,43,gold);
 label('WAVE '+wave+'    /    처치 '+kills,270,448,23);box(155,494,230,62,'#161923',10,gold);label(state==='pause'?'계속하기':'다시 시작',270,525,24)
 }
}
function reticleSmall(){c.save();c.translate(40,116);c.scale(.62,.62);reticle(0,0,gold);c.restore()}
function pause(){held=false;if(state==='play')state='pause';else if(state==='pause')state='play'}
function pos(e){let b=cv.getBoundingClientRect();return {x:(e.clientX-b.left)*540/b.width,y:(e.clientY-b.top)*960/b.height}}
function target(e){aim=pos(e);aim.y=Math.min(aim.y,665);dir=direction(aim.x)}
function controls(){
 cv.onpointerdown=e=>{
 if(!e.isPrimary)return;
 if(!ac&&window.AudioContext)ac=new AudioContext();ac?.resume();
 let {x,y}=pos(e);
 if(state==='pause'){pause();return}
 if(state==='win'||state==='lost'){if(y>480&&y<580)reset();return}
 if(y<82){
 if(x<73)pause();else if(x>462)sound=!sound;else if(x>394)speed=speed===1?1.5:1;return
 }
 if(x>370&&y>805){changeMag();return}
 state='play';target(e);held=true;cv.setPointerCapture(e.pointerId);if(!shot&&!reload)fire()
 };
 cv.onpointermove=e=>{if(e.isPrimary&&(e.clientY<cv.getBoundingClientRect().top+cv.clientHeight*.71||held))target(e)};
 cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.isPrimary)held=false};
 window.onkeydown=e=>{if(e.repeat)return;if(e.code==='KeyP'||e.code==='Escape')pause();if(e.code==='KeyR'&&state==='play')changeMag()};
 window.onblur=()=>{if(state==='play')pause()}
}
Promise.all(['road','mob','hero','load'].map(async n=>{let a=new Image();a.src='assets/'+n+'.png';await a.decode();return a})).then(images=>{
 [road,mob,hero,load]=images;cutMob();reset();controls();let last=performance.now();
 if(location.search.includes("walk")||document.body.hasAttribute("data-walk")){walkDemo();return}
 function loop(t){let dt=Math.min(.1,(t-last)/1000)*speed;last=t;while(dt>0){let d=Math.min(dt,1/120);step(d);dt-=d}draw();requestAnimationFrame(loop)}
 requestAnimationFrame(loop)
})
function walkDemo(){
 state='play';foes=[];for(let i=0;i<4;i++){enemy(0,550,i);Object.assign(foes[i],{flip:1,rate:.42})}
 let slow=false,prev=performance.now();
 cv.onpointerdown=()=>slow=!slow;cv.onpointermove=null;
 function frame(t){
 clock+=(t-prev)*.001*(slow?.35:1);prev=t;
 c.setTransform(2,0,0,2,0,0);c.drawImage(road,0,0,540,960);
 box(0,0,540,960,'#11192655',0);
 label('808   /   보행 테스트',270,55,26,gold);
 foes.forEach((e,i)=>{
 c.save();c.translate(142+256*(i%2),439+419*Math.floor(i/2));c.scale(2.56,2.56);c.translate(0,-550);
 e.phase=clock*4.6+i*PI;zombie(e);c.restore()
 });
 label(slow?'×0.35     터치해서 기본 속도로':'×1     터치해서 느리게 보기',270,911,20);
 requestAnimationFrame(frame)
 }requestAnimationFrame(frame)
}





