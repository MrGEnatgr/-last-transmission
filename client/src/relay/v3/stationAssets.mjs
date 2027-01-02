import {fittings} from './fittings.mjs'
import * as T from 'three'
export function install(scene,models){
 const pi=Math.PI
 // Recenter imported assets after orientation, then scale to the collision and connection points.
 function add(name,x,y,z,w,h,d,yaw=0,orient=0){
  const obj=models[name].clone(true),pivot=new T.Group()
  pivot.name=name
  obj.rotation.y=orient
  const bounds=new T.Box3().setFromObject(obj,true),size=bounds.getSize(new T.Vector3())
  obj.position.sub(bounds.getCenter(new T.Vector3()));pivot.add(obj)
  pivot.scale.set(w/size.x,h/size.y,d/size.z)
   pivot.position.set(x,y,z);pivot.rotation.y=yaw
   pivot.updateMatrix();pivot.matrixAutoUpdate=false
  scene.add(pivot)
  obj.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
  return pivot
 }
 const desk=add("desk",0,.456,.65,3.2,.902,.9,0,-pi/2)
 desk.traverse(o=>{if(o.isMesh)o.castShadow=true})
 add("chair",-.9,.502,1.57,.613,.99,.65,.32)
 add("archive",2.128,1.72,.297,1.02,1.13,.34,0,-pi/2)
 add("bulletin",-2.107,1.611,.162,.832,.99,.09,0,-pi/2)
 const ext=models.Exterior
 for(const n of ['Mast','Outpost','CabinGlow','Terrain'])ext.getObjectByName(n).visible=false
 ext.position.y=2.03
 const beacon=ext.getObjectByName('Beacon')
 beacon.position.set(1.5,2.99,-5)
 add('outpost',-6.4,3.58,-16.75,11.6,6.32,4.55,-.145)
 add('bridge',5.13,1.72,-16.6,13.65,3.92,1.81,.067,pi/2)
 add('tower',7.5,3.55,-22,2.74,7.04,2.7)
 add('ridge',5,3.36,-41,54,17.1,19,0,-pi/2)
 add('ridge',-15,2.1,-38,43,12.8,16,pi,-pi/2)
  const moon=new T.DirectionalLight(0xc1dcff,1.05)
 moon.position.set(6,12,4);moon.target.position.set(0,1,-17)
 scene.add(moon,moon.target)
 const amber=new T.PointLight(0xffb051,10,6)
 amber.position.set(-4,3.37,-13.03);scene.add(amber)
 for(const sign of [-1,1]){
  for(let j=0;j<3;j++)add('wall',sign*2.95,1.46,1+j*2,2,2.91,.133,-sign*pi/2,-pi/2)
  add('wall',sign*2.15,1.46,.064,1.71,2.92,.121,0,-pi/2)
  add('wall',sign*1.84,1.46,5.934,2.29,2.92,.14,pi,-pi/2)
  for(let j=0;j<2;j++)add('duct',sign*1.48,2.858,1.51+j*3,.76,.274,3)
 }
 add('locker',-2.64,1.051,3.28,1.75,2.1,.594,pi/2,-pi/2)
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)add('plate',-2.25+1.5*i,.0005,.75+1.5*j,1.498,.011,1.498,(i+j)*pi/2)
 return {amber,moon,fixtures:fittings(models,add)}
}
