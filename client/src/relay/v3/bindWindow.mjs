import * as T from 'three'
export function bindWindow(frame,world){
 const glass=frame.getObjectByName('Glass'),old=glass.material
 glass.material=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
 varying vec2 p;
 void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec2 p;
 float hash(vec2 v){return fract(sin(dot(v,vec2(47.1,311.7)))*43758.54);}
 float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){
 float d=min(1.18-abs(p.x),.4-abs(p.y));
 float n=noise(p*17.)*.35+noise(p*54.)*.3+noise(p*133.)*.25+hash(floor(p*550.))*.1;
 float f=1.-smoothstep(.0,.109,d+.125-n*.25);
  gl_FragColor=vec4(.54,.73,.9,.018+f*(.07+.2*n));
 }`})
  const beacon=world.getObjectByName('Beacon'),cabin=world.getObjectByName('CabinGlow'),rime=frame.getObjectByName('Rime')
  rime.visible=false
  const saved=[beacon.material,cabin.material,rime.material]
  rime.material=rime.material.clone();rime.material.transparent=true;rime.material.opacity=.12;rime.material.depthWrite=false
 beacon.material=beacon.material.clone();cabin.material=cabin.material.clone()
 beacon.material.emissive.setHex(0xff1002);cabin.material.emissive.setHex(0xff8f31)
 const count=4500,geo=new T.BufferGeometry(),arr=new Float32Array(count*6)
 let seed=55
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const flakes=Array.from({length:count},()=>[random()*22,random()*12,-.21-random()*14,.55+random()*.75])
 geo.setAttribute('position',new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage))
 const snow=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xc3deff,opacity:.36,transparent:true,depthWrite:false}))
 snow.frustumCulled=false;world.add(snow)
 let time=0,wind=0,storm=false
 function update(dt){
 time+=dt;wind+=dt*(storm?6:2.4)
 for(let i=0;i<count;i++){
 const [u,v,z,s]=flakes[i],k=i*6
 arr[k]=(u+wind*s)%22-11;arr[k+1]=6-(v+time*s*1.22)%12;arr[k+2]=z
 arr[k+3]=arr[k]+s*(storm?.113:.044);arr[k+4]=arr[k+1]-.023*s;arr[k+5]=z
 }
 geo.attributes.position.needsUpdate=true
 beacon.material.emissiveIntensity=.55+4*Math.pow(.5+.5*Math.cos(time*3),8)
 }
 function gust(on){storm=on;geo.setDrawRange(0,on?count*2:4000)}
 gust(false);update(0)
 return {update,gust,cabin(on){cabin.material.emissiveIntensity=on?2:0},dispose(){
 world.remove(snow);geo.dispose();snow.material.dispose()
  for(const obj of [glass,beacon,cabin,rime])obj.material.dispose()
  glass.material=old;[beacon.material,cabin.material,rime.material]=saved
 }}
}
