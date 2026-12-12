import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import data from './model.json';
import raw from './load.js';
export const {H,R,ratio}=data;
const pi=Math.PI, TAU=2*pi;
let rand=938913;function random(){rand=(Math.imul(1664525,rand)+1013904223)>>>0;return rand/4294967296}
function texture(w,h,paint){
 const c=document.createElement('canvas'); c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function embers(){
 return texture(512,1024,(ctx,w,h)=>{
  ctx.fillStyle='#fe5113';ctx.fillRect(0,0,w,h);
  for(let i=0;i<1470;i++){
    const x=random()*w,y=random()*h,r=10+random()*25;
    const grad=ctx.createRadialGradient(x,y,1,x,y,r);
    grad.addColorStop(0,random()>.25?'#1b100d':'#a42c11');grad.addColorStop(.6,random()>.25?'#351312':'#e63805');
    grad.addColorStop(.89,random()>.45?'#8c1803':'#ff7308');grad.addColorStop(1,random()>.4?'#ffe279':'#ff4707');
    ctx.fillStyle=grad;ctx.beginPath();
    for(let j=0;j<9;j++){let a=j*TAU/9,rr=(.68+random()*.31)*r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}
    ctx.closePath();ctx.fill()
  }
 });
}
function studio(renderer,scene){
 // A neutral cyclorama with three tall strip lights, used only for reflections.
 const w=256,h=128,pix=new Float32Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   let y=j/h-.5,a=i/w;
   const box=(cx,cy,l,v,q)=>Math.abs(a-cx)<l&&Math.abs(y-cy)<v?q:0;
   let b=.14+Math.max(0,y)*1.67+.29*Math.max(0,-y)+box(.16,.16,.06,.21,4.4)+box(.48,.31,.18,.065,6)+box(.79,.07,.015,.26,3)+box(.64,.07,.062,.12,1.2)+box(.035,.21,.033,.035,2.4);
   if(y<.03&&y>-.12)b*=.16;
   pix.set([b*1.02,b*1.015,b,1],4*(j*w+i))
 }
 const map=new T.DataTexture(pix,w,h,T.RGBAFormat,T.FloatType);map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;
 const filter=new T.PMREMGenerator(renderer);scene.environment=filter.fromEquirectangular(map).texture;map.dispose();filter.dispose();
 scene.environmentIntensity=.79;
 const key=new T.DirectionalLight(0xfff4e6,2.18);key.position.set(-3300,5700,2600);key.target.position.y=960;
 key.castShadow=true;key.shadow.mapSize.setScalar(1536);
 Object.assign(key.shadow.camera,{left:-2800,right:2800,top:2600,bottom:-2400,near:100,far:11000});key.shadow.normalBias=3.5;key.shadow.bias=-.00015;key.shadow.radius=3;
 scene.add(key,key.target,new T.HemisphereLight(0xfffaff,0xffe1c5,.48));
 const rim=new T.DirectionalLight(0xe8f4ff,1.9);rim.position.set(2800,2700,-3500);scene.add(rim);
 const gl=new T.PointLight(0xff611e,510000,1410,2);gl.position.set(15,998,-970);scene.add(gl);return gl;
}
function shadowLayer(){
 let ground=new T.Group();
 const map=texture(512,512,(ct,w,h)=>{
   ct.clearRect(0,0,w,h);
   ct.fillStyle='black';ct.filter='blur(33px)';ct.fillRect(96,96,320,320);
 });
 function spot(x,z,w,h,opacity){
   let plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map,opacity}));
   plane.rotation.x=-pi/2;plane.position.set(x,-2,z);ground.add(plane);
 }
 spot(10,-50,4050,3850,.125);spot(35,-80,3100,3050,.2);
 for(let x of [-1030,1030])for(let z of [-907,907]){spot(x,z,412,386,.18);spot(x,z,228,219,.48)}
 const p=new T.Mesh(new T.PlaneGeometry(13000,13000),new T.ShadowMaterial({opacity:.115,depthWrite:false}));p.rotation.x=-pi/2;p.receiveShadow=true;p.position.y=-3;ground.add(p);
 return ground;
}
function materialBook(){
 const defs={
 ink:[0x18191a,.32,.39],rubber:[0x17181a,.08,.72],black:[0x292d30,.46,.375],iron:[0x41474b,.5,.39],
 titanium:[0x909797,.82,.33],inox:[0xbac1c3,.86,.26],steel:[0xe8edeb,.8,.29],copper:[0xdf8b3d,.72,.34],void:[0x0a0b0c,.1,.8],accent:[0xfe510b,.3,.31]
 };
 const mats={};for(const [k,[color,metalness,roughness]] of Object.entries(defs))mats[k]=new T.MeshStandardMaterial({color,metalness,roughness});
 mats.ember=new T.MeshBasicMaterial({map:embers(),color:new T.Color(1.85,1.41,1.2)});
 return mats;
}
function gear(t,phase){
 let outline=new T.Shape(data.gears[t].map(([y,z])=>new T.Vector2(y,z)));
 const circ=(x,y,r)=>{let p=new T.Path();p.absarc(x,y,r,0,TAU,true);outline.holes.push(p)};
 let [r,n,hole,shaft]=t===104?[320,8,110,83]:[103,5,25,25];
 circ(0,0,shaft);for(let j=0;j<n;j++)circ(r*Math.cos(TAU*j/n),r*Math.sin(TAU*j/n),hole);
 const g=new T.ExtrudeGeometry(outline,{depth:28,curveSegments:15,bevelEnabled:false});g.translate(0,0,-14);g.rotateY(pi/2);g.rotateX(pi/2+phase);return g;
}
function part([t,mat,x,...p]){
 let g;
 if(t==='b'){
   const [y,z,l,h,d,a,b]=p;
   g=b>0&&Math.min(l,h,d)>3?new RoundedBoxGeometry(l,h,d,1,b):new T.BoxGeometry(l,h,d);
   g.rotateX(a);g.translate(x,y,z);
 }else if(t==='c'){
   const [y,z,r,l,axis,inner,n]=p;
   if(inner){
     let pts=[[inner,.5*l],[r,.5*l],[r,-.5*l],[inner,-.5*l],[inner,.5*l]];
     // Four independent surfaces preserve the sharp outer edge of each ring.
     g=mergeGeometries(pts.slice(1).map((pt,j)=>new T.LatheGeometry([pts[j],pt].map(([u,v])=>new T.Vector2(u,v)).reverse(),n)));
   }else g=new T.CylinderGeometry(r,r,l,n);
   if(axis==='x')g.rotateZ(-pi/2);if(axis==='z')g.rotateX(pi/2);
   g.translate(x,y,z);
 }else if(t==='g')g=gear(...p).translate(x,0,0);
 if(g.index){let old=g;g=g.toNonIndexed();old.dispose()}
 return g
}
function foodGeometry(){
 let bin=Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer;
 let count=new Uint16Array(bin,0,1)[0], pos=Float32Array.from(new Int16Array(bin,2,count*3),v=>v/16);
 let geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(pos,3));
 geom.setIndex(new T.BufferAttribute(new Uint16Array(bin,2+count*6).reverse(),1));geom.computeVertexNormals();return geom
}
function foodMaterial(){
 let m=new T.MeshStandardMaterial({color:0xc57734,roughness:.43,metalness:0});
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 meatPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmeatPos = position;');
  s.fragmentShader=`varying vec3 meatPos;
float hash31(vec3 p) {
 p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float grain(vec3 p){
 vec3 q=floor(p),s=fract(p);s=s*s*(3.-2.*s);
 return mix(mix(mix(hash31(q),hash31(q+vec3(1,0,0)),s.x),mix(hash31(q+vec3(0,1,0)),hash31(q+vec3(1,1,0)),s.x),s.y),
 mix(mix(hash31(q+vec3(0,0,1)),hash31(q+vec3(1,0,1)),s.x),mix(hash31(q+vec3(0,1,1)),hash31(q+vec3(1,1,1)),s.x),s.y),s.z);
}
`+s.fragmentShader.replace('#include <color_fragment>',`
  vec3 p=meatPos;
  float freckle=grain(p*.32);
  float u=.41*grain(p*.012)+.30*grain(p*.037)+.18*grain(p*.103)+.11*freckle;
  float toasted=smoothstep(.26,.71,u+.089*sin(p.y*.013+p.z*.014));
  vec3 c=mix(vec3(.105,.024,.006),vec3(.34,.075,.014),smoothstep(.0,.55,toasted));
  c=mix(c,vec3(.68,.252,.045),smoothstep(.4,1.,toasted));
  c=mix(c,vec3(.041,.012,.003),smoothstep(.745,.86,freckle)*.45);
  diffuseColor.rgb=c*(.86+.24*grain(p*.17));
 `);
 };
 return m;
}
function badge(group){
 const t=texture(1024,155,(c,w,h)=>{
   c.fillStyle='#232629';c.fillRect(0,0,w,h);c.font='bold 104px Arial';c.textAlign='left';
   c.fillStyle='#e6e6df';c.fillText('O R B I T',158,113);c.fillStyle='#ff621f';c.fillText('0 6',715,113);
   for(let i=0;i<2;i++){c.fillStyle='#888';let x=i?990:34;c.beginPath();c.arc(x,78,10,0,TAU);c.fill()}
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(455,69),new T.MeshBasicMaterial({map:t}));
 mesh.position.set(0,147,1013);group.add(mesh);
}
export function makeScene(renderer){
 const scene=new T.Scene(),mats=materialBook(),groups={};
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.99;
 const glow=studio(renderer,scene);const floor=shadowLayer();scene.add(floor);
 const root=new T.Group();scene.add(root);
 // Batch solids by material inside each kinematic link.
 for(const [key,parts] of Object.entries(data.groups)){
   const node=new T.Group();node.name=key;root.add(node);groups[key]=node;
   const batches={};
   for(const def of parts)(batches[def[1]]??=[]).push(part(def));
   for(const [mat,geos] of Object.entries(batches)){
      const g=mergeGeometries(geos);let surface=mats[mat];
      if(key==='tray'&&mat==='inox'){surface=surface.clone();surface.roughness=.47;surface.color.setHex(0x939693)}
      let mesh=new T.Mesh(g,surface);
      mesh.name=key+'_'+mat;mesh.castShadow=true;mesh.receiveShadow=true;node.add(mesh);
      geos.forEach(q=>q.dispose());
   }
 }
 badge(groups.base);
 const food=foodGeometry(),foodMat=foodMaterial();
 for(let i=0;i<6;i++){
   let carcass=new T.Mesh(food,foodMat);carcass.name='load'+i;
   carcass.castShadow=carcass.receiveShadow=true;groups['spin'+i].add(carcass);groups['load'+i]=carcass;
   carcass.rotation.x=[.28,-.39,.06,.8,-.2,.6][i];
 }
 const lightParts={base:0,left:0,right:0,rotor:0,sun:3,guard:3,motor:2,fire:4,tray:5};
 function nodeID(key){return key.startsWith('spin')||key.startsWith('load')?1:lightParts[key]}
 function transform({angle,explode,loaded,open,isolated,focus,drawer=0}){
   for(const [k,v] of Object.entries(groups)){
     v.visible=isolated<0||nodeID(k)===isolated;
     if(isolated===1)v.visible=k==='spin0';
     if(isolated===3)v.visible=k==='sun'||k.startsWith('spin');
     if(isolated===7)v.visible=!['right','guard','sun'].includes(k);
     if(isolated===6)v.visible=k==='sun'||k.startsWith('spin')||k==='right'||k==='rotor';
     if(k.startsWith('load'))v.visible=loaded&&isolated!==3&&isolated!==6;
     if(k==='guard')v.visible=!open&&v.visible;
     if(['rotor','left','right'].includes(k))v.rotation.x=angle;
     if(['rotor','left','right','sun','guard'].includes(k))v.position.y=H;
   }
   groups.left.position.x=-415*explode;groups.right.position.x=415*explode;
   groups.guard.position.x=1410*explode;groups.motor.position.x=-950*explode;
   groups.sun.position.x=891*explode;
   groups.fire.position.z=-870*explode;groups.tray.position.z=1180*explode+drawer*890;
   groups.tray.position.y=240*explode;
   for(let i=0;i<6;i++){
     let a=angle+i*TAU/6,spin=groups['spin'+i],dist=R+explode*230;
     if(isolated===1) spin.position.set(0,H,0);else spin.position.set(0,H+Math.cos(a)*dist,Math.sin(a)*dist);
     spin.rotation.x=ratio*angle;
   }
   floor.visible=isolated<0||isolated===0||isolated===7;glow.visible=groups.fire.visible;glow.position.z=-970-870*explode;
   root.updateMatrixWorld(true);
 }
 return {scene,root,groups,transform,floor,nodeID}
}
