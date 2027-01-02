import {PointLight} from 'three'
export function bindBulkhead(root,{intensity=2.4,reducedMotion=false}={}){
 const lens=root.getObjectByName('Lens'),old=lens.material
 lens.material=old.clone()
 lens.material.emissive.setHex(0xff2109)
 const light=new PointLight(0xff2912,0,4,2)
 light.position.set(0,-.055,.255)
 root.add(light)
 function set(value){
  const x=Number.isFinite(value)?Math.max(0,Math.min(1,value)):0
  light.intensity=x*intensity
  light.visible=x>0
  lens.material.emissiveIntensity=2.8*x
 }
 function flicker(seconds,sequence=[[0,1],[.31,.16],[.6,.76],[1.1,.08],[1.45,.08],[2,1]]){
  if(reducedMotion||seconds>=sequence.at(-1)[0]){set(sequence.at(-1)[1]);return}
  if(seconds<=sequence[0][0]){set(sequence[0][1]);return}
  for(let i=1;i<sequence.length;i++){
   const [b,y]=sequence[i],[a,x]=sequence[i-1]
   if(seconds<=b){const t=(seconds-a)/(b-a);set(x+(y-x)*t*t*(3-2*t));return}
  }
 }
 set(1)
 return {light,set,flicker,dispose(){root.remove(light);light.dispose();lens.material.dispose();lens.material=old}}
}
