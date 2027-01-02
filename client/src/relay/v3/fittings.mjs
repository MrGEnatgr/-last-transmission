import * as T from 'three'
// All pivots refer to the retained gameplay nodes. The imported art sits on those pivots.
export function fittings(models,add){
 const pi=Math.PI
 function skin(name,parent,x,y,z,w,h,d,yaw=0,roll=0,pitch=0){
  const asset=models[name]
  if(!asset)return
  const a=asset.clone(true)
  a.rotation.set(pitch,yaw,roll,'YXZ')
  const box=new T.Box3().setFromObject(a,true),size=box.getSize(new T.Vector3())
  a.position.sub(box.getCenter(new T.Vector3()))
   let g=new T.Group();g.add(a);g.scale.set(w/size.x,h/size.y,d/size.z);g.position.set(x,y,z)
   g.updateMatrix();g.matrixAutoUpdate=false
  g.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true})
  parent.add(g);return g
 }
 function hide(o){o.traverse(n=>{if(n.isMesh)n.visible=false})}
 if(models.torch){
  hide(models.Flashlight)
  skin('torch',models.Flashlight,0,0,0,.089,.09,.277,pi)
 }
 if(models.tasklamp){
  hide(models.Lamp)
  skin('tasklamp',models.Lamp,.103,.281,0,.451,.566,.181,-pi/2)
 }
 if(models.hatch){
  skin('hatch',models.Door,0,1.155,.09,1.546,2.418,.114,-pi/2)
 }
 if(models.porthole){
  skin('porthole',models.Window,0,0,.133,2.702,1.137,.052,-pi/2)
 }
 if(models.fusebox){
  const cover=models.Breaker.getObjectByName('Cover')
  hide(cover)
  skin('fusebox',cover,.309,0,.034,.608,.842,.085,-pi/2)
  const c=document.createElement('canvas');c.width=512;c.height=360
  const ctx=c.getContext('2d');ctx.fillStyle='#151c1d';ctx.fillRect(0,0,512,360)
  ctx.font='bold 43px monospace'
  ;['RESET ORDER','01  MAIN','02  RADIO','03  HEAT','04  LIGHTS'].forEach((str,i)=>{ctx.fillStyle=i?'#efdeba':'#ffba54';ctx.fillText(str,66,64+i*62)})
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(.406,.28),new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x49413b}))
  plate.position.set(.309,.038,-.012);plate.rotation.y=pi;cover.add(plate)
 }
 if(models.ledger){
  hide(models.Logbook)
  skin('ledger',models.Logbook,0,.012,0,.317,.025,.222,-pi/2,pi/2)
 }
 if(models.keycase){
  const keys=models.Keyboard
  keys.getObjectByName('Housing').visible=false
  skin('keycase',keys,0,.011,0,.388,.022,.157,pi/2)
 }
 if(models.sconce){
  hide(models.Bulkhead)
  const g=skin('sconce',models.Bulkhead,0,0,.098,.52,.2,.19,-pi/2)
  const materials=[]
  g.traverse(n=>{if(n.isMesh){n.material=n.material.clone();n.material.emissiveMap=n.material.map;n.material.emissive.setHex(0xff250c);materials.push(n.material)}})
  return ()=>{for(const m of materials)m.emissiveIntensity=models.Bulkhead.getObjectByName('Lens').material.emissiveIntensity}
 }
 return ()=>{}
}
