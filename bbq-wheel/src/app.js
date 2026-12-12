import * as T from 'three';
import {makeScene,ratio,H,R} from './scene.js';
import {ico} from './icons.js';
import {names,detail,steps,guides} from './text.js';
const by=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const viewer=by('view'),panel=by('panel'),phase=by('phase'),label=by('degrees'),pinBox=by('pins'),overlay=by('overlay');
const pi=Math.PI,tau=pi*2,rad=pi/180,clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),mix=(a,b,k)=>a+(b-a)*k;
const small=()=>matchMedia('(max-width:900px)').matches;
const prefersStill=matchMedia('(prefers-reduced-motion:reduce)').matches;
const S={angle:0,playing:false,speed:6,tab:'model',mode:'build',focus:-1,isolated:-1,step:0,explode:0,drawer:0,loaded:true,open:false,pins:true,hover:-1};
let renderer,world,w=0,h=0,dpr=1,previous=0,raf=0,dirty=true,anim=null,camName=0,moving=false,noticeTimer;
let fallback=false,miniFrames=null,spriteNames=new Set(),loadingSprites=new Set();
const cam=new T.PerspectiveCamera(25,1,15,60000),v=new T.Vector3(),ray=new T.Raycaster();
const common=[-.745,.248,0,916,0,3175,3560];
const live={yaw:common[0],pitch:common[1],x:0,y:916,z:0,span:3175,wide:3560,zoom:1};
const angles=[[common[0],common[1]],[0,.012],[-pi/2,.012],[pi/2,.012],[0,pi/2-.002],[pi,.012]];
const partViews=[
 [-1.16,.173,-120,934,0,3220,3550],[-.295,.24,0,969,0,3240,3370],[-1.107,.24,-1010,1260,0,1375,1870],[1.422,.14,393,995,0,2990,3410],[-.87,.38,0,922,-130,3520,3780],[-.59,.35,-35,1000,360,3770,4490]
];
const aloneViews=[
 [-.99,.22,0,877,0,2800,3460],[-.4,.59,0,1280,0,1450,2340],[-1.08,.32,-1272,1300,0,627,665],[1.568,.016,925,1300,0,2110,2180],[-.51,.25,0,975,-1110,2300,2560],[-.65,.56,0,240,0,2290,3350]
];
const stepViews=[[-.95,.16,0,983,0,3060,3400],[-1.183,.2,-235,969,0,3230,3480],aloneViews[3],[1.052,.3,0,934,-45,3460,3790],partViews[5]];
function getBase(){
 if(S.isolated===7)return stepViews[3];
 if(S.isolated>=0)return aloneViews[S.isolated===6?3:S.isolated];
 if(S.focus>=0)return partViews[S.focus];
 if(S.tab==='principle')return stepViews[S.step];
 if(S.mode==='explode')return [-.485,.37,-30,930,0,4350,6180];
 if(S.mode==='size')return [-.69,.286,-115,806,0,4150,4800];
 return common;
}
function queue(){dirty=true;if(!raf)raf=requestAnimationFrame(loop)}
function fly(preset=getBase(),duration=550,which=0){
 const [yaw,pitch,x,y,z,span,wide]=preset;
 const dy=Math.atan2(Math.sin(yaw-live.yaw),Math.cos(yaw-live.yaw));
 camName=which;by('cameraName').textContent=all('[data-camera]')[which].textContent;
 const e=S.mode==='explode'?+by('spread').value/100:0;
 const drawer=S.focus===5&&S.isolated<0||S.tab==='principle'&&S.step===4?1:0;
 anim={from:{...live,explode:S.explode,drawer:S.drawer},to:{yaw:live.yaw+dy,pitch,x,y,z,span,wide,zoom:1,explode:e,drawer},start:performance.now(),ms:prefersStill?0:duration};
 queue()
}
function interpolate(time){
 if(!anim)return;
 const t=anim.ms?clamp((time-anim.start)/anim.ms,0,1):1,k=t*t*(3-2*t);
 for(let key in anim.to)(key in live?live:S)[key]=mix(anim.from[key],anim.to[key],k);
 if(t===1)anim=null;
}
function finishFly(){if(anim)interpolate(anim.start+anim.ms+10)}
function size(){
 const r=viewer.getBoundingClientRect();w=Math.max(1,Math.round(r.width));h=Math.max(1,Math.round(r.height));cam.aspect=w/h;
 dpr=clamp(devicePixelRatio,1.3,2);if(w*h*dpr*dpr>2700000)dpr=Math.sqrt(2700000/(w*h));
 cam.updateProjectionMatrix();if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
 overlay.setAttribute('viewBox',`0 0 ${w} ${h}`);queue()
}
function setupCamera(){
 const a=w/h,margin=(w<560?1.03:w<790&&h<520?1.075:1);let dist=Math.max(live.span,live.wide/a)*margin/(2*Math.tan(12.5*rad)*live.zoom);
 cam.position.setFromSphericalCoords(dist,pi/2-live.pitch,live.yaw).add(v.set(live.x,live.y,live.z));
 cam.lookAt(live.x,live.y,live.z);cam.updateMatrixWorld()
}
function screen(x,y,z){
 let p=v.set(x,y,z).project(cam);return [(1+p.x)*w/2,(1-p.y)*h/2]
}
function range(input,n=Number(input.value)){
 input.style.setProperty('--pc',((n-input.min)/(input.max-input.min)*100)+'%')
}
function notice(msg){clearTimeout(noticeTimer);by('notice').textContent=msg;by('notice').hidden=false;noticeTimer=setTimeout(()=>by('notice').hidden=true,2400)}
function play(b){
 S.playing=b;previous=0;by('play').innerHTML=ico(b?'pause':'play')+'<span>'+(b?'Пауза':'Запустить')+'</span>';
 by('play').setAttribute('aria-label',b?'Приостановить вращение':'Запустить вращение');
 by('hintText').textContent=b?'Колесо 0,5 об/мин · Вертел 2,125 об/мин · Показ '+S.speed+'×':'Перетащите для вращения модели';
 queue()
}
function degreeText(deg){return Math.round(deg)+'°'}
function loop(time){
 raf=0;
 if(anim)interpolate(time);
 if(S.playing&&previous){S.angle=(S.angle+Math.min(800,time-previous)*S.speed*tau/120000)%(tau*4)}
 previous=time;setupCamera();
 if(!fallback){
   if(S.playing||anim){
     if(renderer.getPixelRatio()!==Math.min(dpr,1.12))renderer.setPixelRatio(Math.min(dpr,1.12));
   }else if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
   world.transform(S);renderer.render(world.scene,cam)
 }else drawSprite();
 const deg=(S.angle/rad)%360,now=deg<.001&&S.angle>0&&!S.playing?360:deg;
 phase.value=String(now);label.textContent=degreeText(now);range(phase,now);
 drawOverlays();gizmo();updatePlan();dirty=false;
 if(S.playing||anim)raf=requestAnimationFrame(loop)
}
function gizmo(){
 const a=by('axis');if(!a.clientWidth)return;
 let q=cam.quaternion.clone().invert();let str='';
 let arr=[['X',1,0,0,'#dd653d'],['Y',0,1,0,'#488e62'],['Z',0,0,1,'#4978c9']].map(([id,x,y,z,c])=>{
   let p=new T.Vector3(x,y,z).applyQuaternion(q);return {id,x:45+p.x*32,y:45-p.y*32,z:p.z,c}
 }).sort((a,b)=>a.z-b.z);
 if(Math.hypot(arr[2].x-arr[1].x,arr[2].y-arr[1].y)<18){arr[2].y+=5;arr[1].y-=5}
 for(let p of arr)str+=`<path d="M${90-p.x} ${90-p.y} 45 45" stroke="#aab0ac" stroke-width="1.2" stroke-dasharray="2 3"/>`;
 for(let {id,x,y,c} of arr)str+=`<path d="M45 45 ${x} ${y}" stroke="${c}" stroke-width="1.7"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/><text x="${x}" y="${y+3.6}" text-anchor="middle" font-size="10" fill="white" font-weight="750">${id}</text>`;
 a.innerHTML=str+'<circle cx="45" cy="45" r="3" fill="#919692"/>';
}
let entries=[],pins=[];
function hover(i){
 S.hover=i;[entries,pins].forEach(list=>list.forEach((el,j)=>el.classList.toggle('active',j===i)));queue()
}
function buildPins(){
 names.forEach((name,i)=>{
  const row=document.createElement('button');row.className='entry';row.innerHTML=`<span class="num">0${i+1}</span><span class="thumb" style="--idx:${i}"></span><span>${name}</span>${ico('next')}`;by('partList').append(row);entries.push(row);
  let pin=document.createElement('button');pin.className='pin';pin.setAttribute('aria-label',name);pin.title=name;pin.textContent='0'+(i+1);pinBox.append(pin);pins.push(pin);
  for(let tag of [row,pin]){
   tag.onmouseenter=()=>hover(i);tag.onmouseleave=()=>hover(-1);tag.onclick=()=>showPart(i)
  }
 })
}
function pinLines(){
 const e=S.explode,r=R+e*230;
 const a=S.angle+Array.from({length:6},(_,i)=>i*tau/6).reduce((best,x)=>Math.sin(x+S.angle)>Math.sin(best+S.angle)?x:best,0);
 const fixedLeft=Math.sin(live.yaw)<0;
 const anchors=[
  [-878-e*415,H+741,90], [299,H+r*Math.cos(a),r*Math.sin(a)+14], [-1390-e*950,H,60],
  [(S.open?936+891*e:969+1410*e),H+507,515],[-827,1650,-1006-e*870],[592,250+240*e,1096+1180*e]
 ];
 const normal=(Math.abs(Math.atan2(Math.sin(live.yaw+.745),Math.cos(live.yaw+.745)))<.44&&Math.abs(live.pitch-.25)<.43);
 const dxs=[w<550?-65:-24,167,-122,96,-104,113],dys=[-58,1,-3,-70,-55,39];
 let f=Math.min(w/955,h/650),pad=w<550?17:23,used=[],s='';
 anchors.forEach((pos,i)=>{
   const [x,y]=screen(...pos),p=pins[i],c=i===S.hover?'#ed541e':'#676e6d';
   if(x<-3||x>w+3||y<-3||y>h+3){p.hidden=true;return}
   p.hidden=false;
   let dx=dxs[i]*f,dy=dys[i]*f;
   if(!normal||e>.05){
     let ang=Math.atan2(y-h/2,x-w/2);
     dx=85*Math.cos(ang)*f;dy=75*Math.sin(ang)*f;
     if(Math.abs(dx)<12)dx=12*(fixedLeft?-1:1);
   }
   let px=clamp(x+dx,pad,w-pad),py=clamp(y+dy,pad,h-pad);
   if(w>560&&px<258&&py<91&&i===0){px=Math.max(px,259);py=Math.max(py,58)}
   if((Math.sin(live.yaw)>.38&&i===2&&e<.1)||(Math.cos(live.yaw)<-.54&&i===5&&e<.1)){p.hidden=true;return}
   if(w>560&&px<251&&py<90&&i!==0)py=94;
   if(w>580&&px>w-92&&Math.abs(py-h*.5)<112)px=w-96;
   const spacing=w>550?42:29;
   for(let k=0;k<8&&used.some(([u,v])=>Math.hypot(u-px,v-py)<spacing);k++)py=py+spacing>h-pad?py-2*spacing:py+spacing;
   used.push([px,py]);p.style.left=px+'px';p.style.top=py+'px';
   let sign=Math.sign(px-x),elbow=px-sign*Math.min(26*f,Math.abs(px-x)*.33);
   s+=`<path d="M${x} ${y}L${elbow} ${py}H${px}" fill="none" stroke="#fff" stroke-opacity=".73" stroke-width="2.8"/><path d="M${x} ${y}L${elbow} ${py}H${px}" fill="none" stroke="${c}" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="${w<550?3.2:4.1}" fill="#f45c20" stroke="#fff" stroke-width="1.5"/>`;
 });
 return s
}
function dimensions(){
 const top=S.loaded?2220:2180,sv=w<540?11:13;
 const comp=(a,b,l,off)=>{
  const [x1,y1]=screen(...a),[x2,y2]=screen(...b);const len=Math.hypot(x2-x1,y2-y1);
  if(len<47)return '';
  const nx=(y1-y2)/len,ny=(x2-x1)/len,u=nx*off,t=ny*off;
  let x=(x1+x2)*.5+u,y=(y1+y2)*.5+t;
  const dw=l.length*sv*.61+17;
  x=clamp(x,dw*.5+3,w-dw*.5-3);y=clamp(y,13,h-13);
  const ext=(m,n)=>`<path d="M${m} ${n}l${u*1.22} ${t*1.22}" stroke="#787f7b" stroke-width="1" stroke-dasharray="3 2"/><circle cx="${m+u}" cy="${n+t}" r="2.8" fill="#ee541c"/>`;
  return `${ext(x1,y1)}${ext(x2,y2)}<path d="M${x1+u} ${y1+t}L${x2+u} ${y2+t}" stroke="#eb511f" stroke-width="1.3"/>
    <rect x="${x-dw/2}" y="${y-12}" width="${dw}" height="24" rx="5" fill="#25292a"/><text x="${x}" y="${y+sv*.34}" text-anchor="middle" font-family="monospace" font-weight="600" font-size="${sv}" fill="white">${l}</text>`;
 };
 const sign=Math.cos(live.yaw)>=0?1:-1,sx=Math.sin(live.yaw)>=0?1:-1;
 const xf=sx<0?-1440:1122,xb=sx<0?1122:-1440,zf=sign>0?1120:-1240,zb=sign>0?-1240:1120;
 const pad=Math.min(w,h)*.041;
 return comp([xf,0,zf],[xb,0,zf],'2 562 мм',-sx*sign*pad)+comp([xf,0,zb],[xf,0,zf],'2 360 мм',-sx*sign*pad)+comp([xb,0,zf],[xb,top,zf],(S.loaded?'2 220':'2 180')+' мм',-sx*sign*pad);
}
function drawOverlays(){
 const show=!fallback&&S.tab==='model'&&S.mode!=='size'&&S.pins&&S.focus<0&&live.zoom<1.65;
 pinBox.hidden=!show;
 let s=show?pinLines():'';
 if(S.mode==='size'&&!fallback)s=dimensions();
 if(!fallback&&S.tab==='principle'&&S.step===3){
   for(const yy of [731,1094,1460]){
      let [x1,y1]=screen(430,yy,-973),[x2,y2]=screen(430,yy,-435);
      s+=`<g transform="translate(${x1} ${y1}) rotate(${Math.atan2(y2-y1,x2-x1)/rad})"><path d="M0 0H${Math.hypot(x2-x1,y2-y1)-4}" stroke="#ff692b" stroke-width="3.5" stroke-dasharray="6 3"/><path d="M${Math.hypot(x2-x1,y2-y1)} 0l-10 5v-10z" fill="#ff692b"/></g>`;
   }
 }
 if(!fallback&&S.tab==='principle'&&[0,2].includes(S.step)){
    const [x,y]=screen(S.step===0?-918:951,H+R*Math.cos(S.angle),R*Math.sin(S.angle));
    s+=`<circle cx="${x}" cy="${y}" r="${w<550?11:18}" stroke="white" stroke-width="5" fill="none"/><circle cx="${x}" cy="${y}" r="${w<550?11:18}" stroke="#fa5a19" stroke-width="3" fill="none"/>`;
 }
 overlay.innerHTML=s;
}

const facts=rows=>'<div class="facts">'+rows.map(([a,b])=>`<div class="pair"><span>${a}</span><strong>${b}</strong></div>`).join('')+'</div>';
const note=s=>`<div class="note">${ico('info')}<span>${s}</span></div>`;
const planSVG=`<svg id="plan" viewBox="0 0 320 174" aria-label="Вращение колеса и вертела">
  <g transform="translate(90 87)">
    <circle r="65" fill="none" stroke="#a0a6a5" stroke-dasharray="3 3"/>
    <circle r="49.71" fill="#dedfdc" stroke="#9da2a1" stroke-width="1.3"/>
    <circle r="30" fill="#f6f7f4" stroke="#c2c5c1"/>
    <text text-anchor="middle" y="4" fill="#393f3e" font-family="monospace" font-weight="700" font-size="13">104</text>
    <g id="crank">${Array.from({length:6},(_,i)=>`<g transform="rotate(${i*60})"><circle cy="-65" r="15.29" fill="${i===0?'#ee531a':'#fdfdfd'}" stroke="${i===0?'#ce400c':'#afb6b2'}"/><circle cy="-65" r="3.1" fill="${i===0?'#fff':'#999e9d'}"/></g>`).join('')}
      <g transform="translate(0 -65)"><path id="needle" d="M0 0V-12" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
    </g>
  </g>
  <g font-size="12" fill="#555d59" font-family="Manrope, sans-serif"><text x="196" y="45">Колесо</text><text x="196" y="111">Вертел</text>
    <g font-size="22" font-weight="750" fill="#252827"><text x="196" y="72" id="wheelDeg">0°</text><text x="196" y="137" id="spinDeg" fill="#e5460e">0°</text></g>
  </g>
</svg>`;
function updatePlan(){
 if(!by('plan'))return;
 const deg=S.angle/rad;
 by('crank').setAttribute('transform','rotate('+(-deg)+')');by('needle').setAttribute('transform','rotate('+(-deg*(ratio-1))+')');
 by('wheelDeg').textContent=label.textContent;by('spinDeg').textContent=degreeText((deg*ratio)%360)
}
function showPanel(id){
 for(const el of panel.children)el.hidden=el.id!==id;
 panel.scrollTop=0;
}
function adjustMobile(){
 if(small()&&!document.body.classList.contains('big')&&innerHeight>560) {
   const offset=panel.getBoundingClientRect().top+scrollY;
   const left=clamp(innerHeight*.45,185,380);
   scrollTo({top:Math.max(0,Math.min(offset-left,document.querySelector('main').offsetTop)),behavior:prefersStill?'instant':'smooth'})
 }
}
function subt(s){by('subtitle').textContent=s}
function clearSelections(){
 S.focus=-1;S.isolated=-1;S.hover=-1;S.open=by('open').checked;S.loaded=by('loaded').checked;
 S.mode='build';by('spreadBox').hidden=true;
 all('[data-mode]').forEach(b=>{b.classList.toggle('selected',b.dataset.mode==='build');b.setAttribute('aria-pressed',b.dataset.mode==='build')});
 hover(-1)
}
function showPart(i){
 if(document.body.classList.contains('big'))full(false);
 clearSelections();S.focus=i;S.open=i===3;S.loaded=by('loaded').checked;
 if(i===4){S.loaded=false;S.isolated=4}
 play(false);const info=detail[i];
 if(i===5)S.loaded=false;
 by('detail').innerHTML=`<button class="back" id="return">${ico('back')}Все узлы</button>
 <div class="blurb"><span class="pageno">УЗЕЛ 0${i+1} / 06</span><span class="thumb" style="--idx:${i}"></span></div>
 <h2 class="large">${names[i]}</h2><p>${info.desc}</p>${facts(info.facts)}
 <button class="action" id="isolate">${ico('eye')}Только этот узел</button>
 ${i===1?'<button class="action light" id="loadPart"></button>':''}
 ${i===3?'<button class="action light" id="study">'+ico('motion')+'Разобрать движение</button>':''}
 ${note(info.tip)}
 <div class="step-bottom"><button id="prevPart">${ico('back')}Назад</button><button id="nextPart">Следующий${ico('right')}</button></div>`;
 by('return').onclick=()=>openTab('model');
 const toggleText=()=>by('isolate').innerHTML=ico(S.isolated<0?'eye':'cube')+(S.isolated>=0?'Показать в сборке':'Только этот узел');
 toggleText();
 by('isolate').onclick=()=>{S.isolated=S.isolated>=0?-1:i;toggleText();fly();adjustMobile()};
 if(i===1){
  let el=by('loadPart');const caption=()=>el.innerHTML=ico('cube')+(S.loaded?'Скрыть тушки':'Показать тушки');caption();
  el.onclick=()=>{S.loaded=!S.loaded;caption();queue()}
 }
 if(i===3)by('study').onclick=()=>{history.replaceState(null,'','#principle');openTab('principle',2)};
 by('prevPart').onclick=()=>showPart((i+5)%6);by('nextPart').onclick=()=>showPart((i+1)%6);
 subt('Узел 0'+(i+1)+'  /  '+names[i]);showPanel('detail');fly();adjustMobile()
}
function guideStep(i){
 clearSelections();S.step=i;S.loaded=true;
 if(S.tab==='principle')history.replaceState(null,'',i===2?'#drive':'#principle');S.open=i===2;
 if(i===2)S.isolated=6;
 if(i===4){S.loaded=false;play(false)}
 if(i===3){S.open=true;S.isolated=7}
 const info=steps[i];
 by('guide').innerHTML=`<div class="section-heading"><h2>Принцип работы</h2><span class="pageno">0${i+1} / 05</span></div>
 <div class="ticks">${guides.map((n,j)=>`<button title="${n}" aria-label="${n}" class="${j===i?'active':''}" data-step="${j}">0${j+1}</button>`).join('')}</div>
 <div class="divide"></div>
 <h2 class="large">${info.name}</h2><p>${info.desc}</p>
 ${[0,1,2].includes(i)?planSVG:i===3?facts([['Сдвиг за круг','90°'],['Повтор ориентации','4 круга']]):facts([['Поддон','1 860 × 1 930 мм']])}
 ${note(info.hint)}
 <div class="step-bottom"><button id="prevStep">${ico('back')}${i===0?'К модели':'Назад'}</button><button class="onward" id="nextStep">${i===4?'К модели':'Далее'}${ico('right')}</button></div>`;
 all('[data-step]').forEach(b=>b.onclick=()=>guideStep(+b.dataset.step));
 by('nextStep').onclick=()=>i===4?goModel():guideStep(i+1);
 by('prevStep').onclick=()=>i===0?goModel():guideStep(i-1);
 subt('Шаг 0'+(i+1)+'  /  '+guides[i]);showPanel('guide');fly();adjustMobile();
 if(!prefersStill&&i!==4)play(true)
}
function goModel(){history.replaceState(null,'','#model');openTab('model')}
function specs(){
 S.mode='size';S.loaded=false;S.open=false;play(false);
 by('specs').innerHTML=`<div class="section-heading"><h2>Параметры</h2><span class="kicker">ЭСКИЗ</span></div>
 <a class="action light sheet" href="./ORBIT-06.pdf" target="_blank" rel="noopener">${ico('download')}Схемы и размеры · PDF</a>
 <h3>Габариты, мм</h3>
 ${facts([['Ширина с приводом','2 562'],['Глубина','2 360'],['Высота без загрузки','2 180'],['Высота с загрузкой','до 2 220'],['Радиус до вертела','680'],['Тушка с креплением','1 300 × Ø480']])}
 <h3>Оценка нагрузки</h3>
 <div class="rangeBox"><label for="mass">Масса одной тушки</label><output for="mass" id="massValue"></output><input id="mass" type="range" min="10" max="30" value="25" step="1"></div>
 <div class="stat"><strong id="total"></strong><span>на 6 вертелах без массы конструкции</span></div>
 <p>Если одно место пустует, пиковый момент от дисбаланса тушек составит около <b id="moment"></b>. Это оценка m × 9,81 × 0,68 без трения и разгона. Мощность мотора и допустимая нагрузка требуют расчёта.</p>
 <details><summary>Геометрия и кинематика</summary>
 <p>Между осями соседних вертелов 680 мм. При диаметре вращения каждой тушки 480 мм зазор между соседними габаритами равен 200 мм. Нижняя точка габарита в 380 мм от основания, над передней панелью поддона остаётся 64 мм.</p>
 <p>Для колёс с модулем 10 мм и 104 и 32 зубьями межосевое расстояние равно 10 × (104 + 32) / 2 = 680 мм. В модели принято 0,5 об/мин на общем валу и 2,125 об/мин на вертелах относительно рамы.</p></details>
 <details><summary>Что проверить до изготовления</summary>
 <p>Это компоновка. Массы в калькуляторе — сценарии, грузоподъёмность не подтверждена. Нужны расчёты рамы, опор, соединений, подшипников, мест крепления тушек, привода и тормоза при несимметричной загрузке.</p>
 <p>Требуются ограждения доступных вращающихся частей, блокировки пуска, аварийный останов и механическое удержание при загрузке. Визуально снятый кожух предназначен только для изучения модели.</p>
 <p>Угольная установка предназначена для открытого воздуха. Нужны проверка тепловых зазоров и пожарной безопасности, выбор пищевых материалов и испытания сбора жира, очистки и равномерности нагрева.</p></details>
 <div class="divide"></div><a class="action" href="./ORBIT-06.step.zip" download>${ico('download')}STEP-сборка · ZIP, 3,6 МБ</a>
 <div class="links"><a href="./ORBIT-06.glb" download>3D-модель GLB</a><a href="https://github.com/STEP3DLab/Step_3d_case/tree/main/bbq-wheel" target="_blank" rel="noopener">Исходники</a></div>
 ${note('Сборка STEP содержит 835 твёрдых тел. Без тушек и углей. Сопряжения, зубья, крепёж и двигательный блок показаны упрощённо.')}
 <div class="links"><a target="_blank" rel="noopener" href="https://mechanics.ju.se/MachineElements/planetary-gears.html">Кинематика</a><a target="_blank" rel="noopener" href="https://www.osha.gov/etools/machine-guarding/introduction/hazardous-motions-actions">Ограждения</a><a target="_blank" rel="noopener" href="https://www.cdc.gov/natural-disasters/psa-toolkit/avoiding-carbon-monoxide-poisoning.html">Уголь и CO</a></div>`;
 function recalc(){
   const m=+by('mass').value;by('massValue').textContent=m+' кг';range(by('mass'));
   by('total').textContent=6*m+' кг';by('moment').textContent=(m*9.81*.68).toFixed(1).replace('.',',')+' Н·м'
 }
 by('mass').oninput=recalc;recalc();subt('Габариты без загрузки · мм');showPanel('specs');fly()
}
function openTab(tab,step=0){
 S.tab=tab;clearSelections();play(false);
 by('guide').innerHTML='';by('detail').innerHTML='';
 all('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===tab);if(a.dataset.nav===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(tab==='model'){showPanel('assembly');subt('Колесо-гриль на шесть баранов');fly()}
 if(tab==='principle')guideStep(step);
 if(tab==='specs')specs();
 if(small())window.scrollTo({top:0,behavior:'instant'})
}
function mode(id){
 S.mode=id;S.open=by('open').checked;if(id==='explode'&&!+by('spread').value){by('spread').value=100;by('spreadValue').textContent='100%';range(by('spread'))}by('spreadBox').hidden=id!=='explode'||fallback;
 all('[data-mode]').forEach(b=>{b.classList.toggle('selected',b.dataset.mode===id);b.setAttribute('aria-pressed',b.dataset.mode===id)});
 if(id==='size'){play(false);subt(S.loaded?'Габариты с загрузкой · мм':'Габариты без загрузки · мм')}
 if(id==='explode'){play(false);subt('Разнесённые узлы гриля')}
 if(id==='build')subt('Колесо-гриль на шесть баранов');
 fly()
}
function full(on){
 document.body.classList.toggle('big',on);by('expand').innerHTML=ico(on?'shrink':'expand');
 by('expand').title=on?'Выйти из полноэкранного режима':'На весь экран';by('expand').setAttribute('aria-label',by('expand').title);
 if(on)scrollTo(0,0);
 if(on&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});
 if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 size()
}
function onZoom(factor){finishFly();live.zoom=clamp(live.zoom*factor,.55,4.3);queue()}
function closeMenus(){by('speedMenu').hidden=true;by('cameraMenu').hidden=true}
function wire(){
 all('[data-icon]').forEach(el=>el.outerHTML=ico(el.dataset.icon));
 buildPins();
 [...all('[data-nav]'),document.querySelector('.brand')].forEach(a=>a.onclick=e=>{
   e.preventDefault();let id=a.dataset.nav||'model';if(location.hash!=='#'+id)history.pushState(null,'','#'+id);openTab(id)
 });
 window.addEventListener('hashchange',route);
 all('[data-mode]').forEach(b=>b.onclick=()=>mode(b.dataset.mode));
 by('pinToggle').onclick=()=>{if(S.mode==='size'){S.pins=true;mode('build')}else S.pins=!S.pins;by('pinToggle').setAttribute('aria-pressed',S.pins);queue()};
 by('loaded').onchange=()=>{S.loaded=by('loaded').checked;if(S.mode==='size')subt(S.loaded?'Габариты с загрузкой · мм':'Габариты без загрузки · мм');queue()};
 by('open').onchange=()=>{S.open=by('open').checked;
  if(S.open&&S.mode==='build')fly([1.34,.17,90,900,0,3160,3560]);else fly();
  if(S.open)notice('Кожух скрыт для осмотра')
 };
 by('spread').oninput=()=>{finishFly();S.explode=+by('spread').value/100;by('spreadValue').textContent=by('spread').value+'%';range(by('spread'));queue()};
 range(by('spread'));by('play').onclick=()=>{
   if(S.isolated===2||S.isolated===4||S.isolated===5){S.isolated=-1;fly();if(by('isolate'))by('isolate').innerHTML=ico('eye')+'Только этот узел'}
   play(!S.playing)
 };
 phase.oninput=()=>{play(false);const laps=Math.floor((S.angle+1e-6)/tau);S.angle=(laps-(S.angle>0&&Math.abs(S.angle-laps*tau)<.000001?1:0))*tau+Number(phase.value)*rad;queue()};
 for(const key of ['speed','camera']){
   by(key).onclick=e=>{e.stopPropagation();let menu=by(key+'Menu');const old=menu.hidden;closeMenus();menu.hidden=!old}
 }
 document.addEventListener('click',closeMenus);
 all('[data-speed]').forEach(b=>b.onclick=()=>{
    S.speed=+b.dataset.speed;by('speed').firstElementChild.textContent=S.speed+'×';all('[data-speed]').forEach(n=>n.classList.toggle('current',n===b));play(S.playing)
 });
 all('[data-camera]').forEach(b=>b.onclick=()=>{
   let j=+b.dataset.camera,p=[...getBase()];
   if(j){[p[0],p[1]]=angles[j];if(S.isolated<0&&S.mode==='build'){p[2]=0;p[3]=j===4?1050:970;p[4]=0;p[5]=j===4?3500:3040;p[6]=3240}}
   fly(p,520,j)
 });
 by('plus').onclick=()=>onZoom(1.22);by('minus').onclick=()=>onZoom(1/1.22);
 by('reset').onclick=()=>fly();by('expand').onclick=()=>full(!document.body.classList.contains('big'));
 document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('big'))full(false)});
 document.addEventListener('visibilitychange',()=>{previous=0});
 window.onkeydown=e=>{
   if(e.key==='Escape'){closeMenus();if(document.body.classList.contains('big'))full(false);else if(S.focus>=0)goModel();return}
   if(e.target.closest('input,button,a,summary'))return;
   if(e.key===' '){e.preventDefault();by('play').click()}
   if(e.key==='+'||e.key==='=')onZoom(1.17);if(e.key==='-')onZoom(.85);
   if(e.key==='Home')fly();
   if(e.key.startsWith('Arrow')){e.preventDefault();finishFly();if(e.key==='ArrowLeft')live.yaw+=.12;if(e.key==='ArrowRight')live.yaw-=.12;
    live.pitch=clamp(live.pitch+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),-1.55,1.55);queue()}
 };
 gestures();
}
function route(){if(location.hash==='#drive'){openTab('principle',2);return}openTab(['#model','#principle','#specs'].includes(location.hash)?location.hash.slice(1):'model')}
function gestures(){
 const points=new Map();let prev,start,secs=0;
 function calc(){
   let p=[...points.values()];let a=p[0],b=p[1]||a;if(!a)return;
   return {x:(a[0]+b[0])*.5,y:(a[1]+b[1])*.5,d:Math.hypot(a[0]-b[0],a[1]-b[1])}
 }
 viewer.addEventListener('contextmenu',e=>e.preventDefault());
 viewer.addEventListener('pointerdown',e=>{
   if(e.target.closest('button'))return;
   closeMenus();finishFly();
   viewer.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);prev=calc();if(points.size===1){start=prev;moving=false}else moving=true;
   secs=performance.now();
 });
 viewer.addEventListener('pointermove',e=>{
   if(!points.has(e.pointerId))return;
   points.set(e.pointerId,[e.clientX,e.clientY]);let p=calc();
   const dx=p.x-prev.x,dy=p.y-prev.y;
   if(Math.hypot(p.x-start.x,p.y-start.y)>4)moving=true;
   if(points.size===2||e.buttons===2||e.shiftKey){
    if(prev.d>2&&p.d>2)onZoom(p.d/prev.d);
    const f=Math.max(live.span/h,live.wide/w)/live.zoom;
    v.set(-dx*f,dy*f,0).applyQuaternion(cam.quaternion);
    live.x+=v.x;live.y+=v.y;live.z+=v.z;
   }else{
     live.yaw-=dx*4.65/Math.min(w,h);live.pitch=clamp(live.pitch+dy*3.4/Math.min(w,h),-1.49,1.565);
   }
   prev=p;queue()
 });
 function up(e){
   if(!points.has(e.pointerId))return;
   points.delete(e.pointerId);prev=calc();
   if(e.type==='pointerup'&&!moving&&S.focus<0&&S.tab==='model'&&S.mode!=='size'&&!fallback&&performance.now()-secs<500){
     const r=viewer.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/w*2-1,1-2*(e.clientY-r.top)/h),cam);
     const hit=ray.intersectObjects(world.root.children.filter(g=>g.visible),true).find(t=>t.object.visible);
     if(hit){let g=hit.object;while(g.parent&&g.parent!==world.root)g=g.parent;showPart(world.nodeID(g.name))}
   }
 }
 viewer.addEventListener('pointerup',up);viewer.addEventListener('pointercancel',up);viewer.addEventListener('lostpointercapture',up);
 viewer.addEventListener('wheel',e=>{e.preventDefault();onZoom(Math.exp(clamp(-e.deltaY*.001,-.31,.31)))},{passive:false});
 viewer.addEventListener('dblclick',()=>fly())
}
function drawSprite(){
 const layer=miniFrames;
 if(!layer)return;
 let spinning=S.playing||(S.angle%tau!==0&&Math.abs(live.yaw-common[0])<.02),key=S.isolated===6||S.focus===3||(S.open&&S.isolated!==7)?'gears':S.mode==='explode'?'exploded':S.playing?'spin':!S.loaded?'empty':spinning?'spin':'turn';
 let n=['empty','exploded'].includes(key)?12:24,rows=n/4;
 let i=(key==='spin'||key==='gears'?Math.round(S.angle/tau*n):Math.round((live.yaw-common[0])/tau*n))%n;i=(i+n)%n;
 if(!spriteNames.has(key)){
   if(loadingSprites.has(key))return;loadingSprites.add(key);const pic=new Image();pic.onload=()=>{spriteNames.add(key);queue()};pic.src='./assets/'+key+'.webp';return
 }
 by('poster').hidden=true;
 layer.style.backgroundImage='url("./assets/'+key+'.webp")';
 layer.style.backgroundSize='400% '+rows*100+'%';layer.style.backgroundPosition=i%4/3*100+'% '+Math.floor(i/4)/(rows-1)*100+'%';
 layer.style.width=Math.min(w,h*648/586)*live.zoom+'px';
 if(S.mode==='size')by('fallback').textContent='2 562 × 2 360 × '+(S.loaded?'2 220':'2 180')+' мм';
 else by('fallback').textContent='Обзор по кадрам · Для 3D нужен WebGL 2'
}
function noWebgl(){
 fallback=true;renderer=null;by('fallback').hidden=false;
 by('view').parentElement.classList.add('fallback');
 document.querySelector('[data-camera="4"]').hidden=true;
 miniFrames=document.createElement('div');miniFrames.className='sprites';viewer.prepend(miniFrames);
}
function boot(){
 wire();
 try{
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!gl)throw Error('WebGL 2 unavailable');
  renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});world=makeScene(renderer);
  viewer.prepend(canvas);by('poster').hidden=true;
 }catch(err){console.warn('Orbit: using rendered views.',err);noWebgl()}
 new ResizeObserver(size).observe(viewer);size();route();finishFly();queue()
}
boot();
