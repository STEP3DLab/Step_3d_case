import { KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { NodeIO } from '@gltf-transform/core';
import { weld, dedup, prune } from '@gltf-transform/functions';
const io=new NodeIO().registerExtensions([KHRMaterialsUnlit]);
const doc=await io.read('raw.glb');
for(const p of doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives())){
 if(!p.getMaterial()?.getBaseColorTexture())p.setAttribute('TEXCOORD_0',null)
}
await doc.transform(weld(),dedup(),prune());
await io.write('bbq-wheel/ORBIT-06.glb',doc);
const result=await io.read('bbq-wheel/ORBIT-06.glb'),root=result.getRoot();
console.log(root.listMeshes().length,root.listAnimations().map(a=>[a.getName(),a.listChannels().length]),root.listNodes().length);
