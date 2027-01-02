// Feed the adapter confirmed game state. No requests or input listeners here.
export function bindRadio(root,texture){
 const get=id=>{let o=root.getObjectByName(id);if(!o||(!o.isMesh&&id!=='frequency-dial'))throw Error(id);return o}
 const display=get('display'),dial=get('frequency-dial'),ptt=get('ptt-key')
 const buttons=Array.from({length:5},(_,i)=>get('channel-'+(i+1)))
 const map=texture.clone();map.flipY=false;map.needsUpdate=true;const original=display.material,live=original.clone()
 live.color.setHex(0);live.emissive.setHex(0xffffff);live.emissiveMap=map;live.toneMapped=false
 const old=buttons.map(k=>k.material)
 buttons.forEach(k=>k.material=k.material.clone())
 const caps=[...buttons,ptt],rest=caps.map(k=>k.position.z),zero=dial.rotation.z
 function update({channel,transmitting=false,angle=0,powered=true}){
  if(powered)map.needsUpdate=true;display.material=powered?live:original
  buttons.forEach((k,i)=>{
   const on=powered&&channel===i+1
   k.material.emissive.setHex(on?0xe68c22:0)
   k.position.z=rest[i]-(on?.005:0)
  })
  ptt.position.z=rest[5]-(powered&&transmitting?.007:0)
  dial.rotation.z=zero+angle
 }
 function dispose(){update({powered:false});buttons.forEach((k,i)=>{k.material.dispose();k.material=old[i]});live.dispose();map.dispose()}
 return {buttons,dial,ptt,display,update,dispose}
}
