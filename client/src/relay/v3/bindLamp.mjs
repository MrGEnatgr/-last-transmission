import * as T from 'three'
// Call once per loaded gltf.scene, under the workstation's local coordinates.
export function bindLamp(root){
 root.position.set(-1.45,.90,.19)
 root.rotation.y=-.48
 const [shoulder,elbow,shade,key]=['shoulder','elbow','shade','switch'].map(n=>root.getObjectByName(n))
 const bulb=shade.getObjectByProperty('isMesh',true)
 let lens
 shade.traverse(o=>{if(o.material?.name==='Tungsten')lens=o})
 if(!lens)throw Error('Tungsten bulb missing')
 const old=lens.material
 lens.material=old.clone()
 const light=new T.SpotLight(0xffc07b,3.6,1.65,.86,.66,2)
 light.position.set(.09,-.186,0)
 light.target.position.set(.435,-.9,0)
 shade.add(light,light.target)
 const clamp=(x,n)=>T.MathUtils.clamp(x,-n,n)
 function pose(a=0,b=0,c=0){
  shoulder.rotation.z=clamp(a,.06)
  elbow.rotation.z=clamp(b,.11)
  shade.rotation.z=clamp(c,.15)
 }
 function power(on,feed=true){
  key.rotation.x=on?.19:-.19
  light.visible=!!(on&&feed)
  lens.material.emissive.setHex(0xffb559)
  lens.material.emissiveIntensity=light.visible?4:0
 }
 power(true)
 return {key,light,pose,power,dispose(){pose();key.rotation.x=0;shade.remove(light,light.target);light.dispose();lens.material.dispose();lens.material=old}}
}
