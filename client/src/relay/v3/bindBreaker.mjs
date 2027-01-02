export const circuits=['MAIN','LIGHTS','RADIO','HEAT']
export function bindBreaker(root){
 const cover=root.getObjectByName('Cover')
 const switches={},lamps={}
 for(const id of circuits){
  switches[id]=root.getObjectByName('Switch_'+id)
  const lamp=lamps[id]=root.getObjectByName('Lamp_'+id)
  lamp.material=lamp.material.clone()
 }
 function open(t){cover.rotation.y=-Math.min(1,Math.max(0,t))*140*Math.PI/180}
 function set(id,state){
  if(!circuits.includes(id)||!['off','on','trip'].includes(state))throw Error('Unknown circuit or state')
  switches[id].rotation.x={off:.64,on:-.64,trip:0}[state]
  const m=lamps[id].material
  m.color.setHex({off:0x281c17,on:0x49ac6d,trip:0xd02108}[state])
  m.emissive.setHex({off:0,on:0x26ff72,trip:0xff3008}[state])
  m.emissiveIntensity=state==='off'?0:2
 }
 open(0)
 for(const id of circuits)set(id,'trip')
 return {cover,switches,lamps,open,set,dispose(){for(const lamp of Object.values(lamps))lamp.material.dispose()}}
}
