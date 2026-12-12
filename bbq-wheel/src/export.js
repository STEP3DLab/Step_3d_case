// Offline utility. Bundle with esbuild, serve locally and call orbitExport() for the GLB binary data.
import * as T from 'three';
import {makeScene,H,R,ratio} from './scene.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
const {scene,root,groups,transform,floor}=makeScene(renderer);
const tau=Math.PI*2;
const c=new T.PerspectiveCamera(25,1,15,60000);
window.rasterize=async function(mode,count,ww=648,height=586){
 root.scale.setScalar(1);
 renderer.setSize(ww,height);c.aspect=ww/height;c.updateProjectionMatrix();
 let cols=4,rows=Math.ceil(count/4);
 let out=document.createElement('canvas');out.width=ww*cols;out.height=height*rows;
 let ctx=out.getContext('2d');const ex=mode==='exploded',spin=mode==='spin',gears=mode==='gears';
 for(let i=0;i<count;i++){
   let yaw=gears?1.57:spin?-.745:-.745+tau*i/count,pitch=gears?.013:ex?.41:.248;
   let d=gears?4540:ex?13200:7960,x=gears?925:0,y=gears?1300:916;
   c.position.setFromSphericalCoords(d,Math.PI/2-pitch,yaw).add(new T.Vector3(x,y,0));c.lookAt(x,y,0);c.updateMatrixWorld();
   transform({angle:(gears||spin)?i*tau/count:0,loaded:!['empty','exploded','gears'].includes(mode),explode:ex?1:0,open:gears,isolated:gears?6:-1});
   renderer.render(scene,c);ctx.drawImage(renderer.domElement,i%cols*ww,Math.floor(i/cols)*height);
 }
 return out.toDataURL("image/webp",.81).split(',')[1]
};
window.orbitExport=async function(){
  transform({angle:0,loaded:true,explode:0,open:false,isolated:-1});
  root.scale.setScalar(.001);root.name='Orbit_06';
  const tracks=[],time=[],pos=[],quats=[];const ax=new T.Vector3(1,0,0);
  // 4 wheel turns × 4.25 = 17 spindle turns. 80 s at the 6× preview speed.
  const nt=288;
  for(let k=0;k<=nt;k++)time.push(80*k/nt);
  for(const node of root.children){
   const spindle=node.name.startsWith('spin');
   if(!spindle&&!['rotor','right','left'].includes(node.name))continue;
   const p=[],q=[];
   for(let k=0;k<=nt;k++){
     const a=4*tau*k/nt;
     q.push(...new T.Quaternion().setFromAxisAngle(ax,a*(spindle?ratio:1)).toArray());
     if(spindle){const b=a+Number(node.name.slice(4))*tau/6;p.push(0,H+R*Math.cos(b),R*Math.sin(b))}
   }
   tracks.push(new T.QuaternionKeyframeTrack(node.name+'.quaternion',time,q));
   if(spindle)tracks.push(new T.VectorKeyframeTrack(node.name+'.position',time,p))
  }
  const clip=new T.AnimationClip('Planetary_drive_6x',80,tracks);
  let raw=await new GLTFExporter().parseAsync(root,{binary:true,animations:[clip],maxTextureSize:1024});
  return await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([raw]))})
};
document.title='ready'
