import {SpotLight} from 'three'
export function bindFlashlight(root,{shadows=false}={}){
 const get=n=>root.getObjectByName(n)
 const slider=get('Slider'),cap=get('Cap'),emitter=get('Emitter'),cells=[get('Cell0'),get('Cell1')]
  const lamp=new SpotLight(0xffe6bd,0,16,.33,.72,2)
 lamp.position.set(0,0,-.135)
 lamp.target.position.set(0,0,-3)
 lamp.castShadow=shadows
 lamp.shadow.mapSize.set(512,512)
 lamp.shadow.camera.near=.05
 root.add(lamp,lamp.target)
 const original=emitter.material
 emitter.material=original.clone()
 emitter.material.emissive.setHex(0xffce84)
 let charge=1,requested=false,opening=0
 const clamp=x=>Number.isFinite(x)?Math.min(1,Math.max(0,x)):0
 function update(){
  slider.position.z=requested?-.012:0
  const power=requested&&opening===0&&charge>0?Math.min(1,charge*5):0
   lamp.intensity=power*48
  lamp.visible=power>0
  emitter.material.emissiveIntensity=power*4
 }
 function setPower(on){requested=!!on;update()}
 function setCharge(x){charge=clamp(x);update()}
 function service(x){
  opening=clamp(x)
  cap.rotation.z=Math.min(1,opening*4)*Math.PI*2
  cap.position.z=.024*Math.min(1,opening*4)+.143*Math.max(0,(opening-.25)/.75)
  for(const cell of cells)cell.position.z=.14*Math.max(0,(opening-.25)/.75)
  update()
 }
 service(0)
 return {lamp,slider,cap,cells,setPower,setCharge,service,dispose(){
  service(0);setPower(false);root.remove(lamp,lamp.target);lamp.dispose()
  emitter.material.dispose();emitter.material=original
 }}
}
