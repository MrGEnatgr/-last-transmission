export function bindDoor(root){
 const get=name=>root.getObjectByName(name)
 const leaf=get('Leaf'), wheel=get('Wheel'), bolts=['UpperBolt','LowerBolt'].map(get)
 const clamp=x=>Math.min(1,Math.max(0,x))
 function pose(unlock,swing){
  const u=clamp(unlock),s=u===1?clamp(swing):0
  wheel.rotation.z=-u*Math.PI/2
  for(const bolt of bolts)bolt.position.x=.567-.115*u
  leaf.rotation.y=-s*Math.PI/2
 }
 function seek(time){
  const ease=x=>clamp(x)**2*(3-2*clamp(x))
  pose(ease(time/.35),ease((time-.35)/.65))
 }
 seek(0)
 return {seek,pose,leaf,wheel,bolts,pane:get('Pane')}
}
