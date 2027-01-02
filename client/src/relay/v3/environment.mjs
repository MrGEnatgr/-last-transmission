import {install} from './stationAssets.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function dress(scene,models,r,ceiling){
let seed=734
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const V=(...a)=>new T.Vector3(...a),iron=0x293435,steel=0x657075,dark=0x121817,ochre=0xbc752c,rust=0x873427
function canvas(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
}
const texture=canvas(512,512,(c,w,h)=>{
 c.fillStyle='#c9c5b9';c.fillRect(0,0,w,h)
 for(let i=0;i<190;i++){
 let x=rand()*512,y=rand()*512,s=rand()*110+8
 const g=c.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,'#20150b35');g.addColorStop(1,'#14131400');c.fillStyle=g;c.fillRect(x-s,y-s,s*2,s*2)
 }
 for(let i=0;i<47000;i++){
 c.fillStyle=rand()<.5?'#f5faf844':'#10090655';c.fillRect(rand()*512,rand()*512,rand()*2,rand()*2)}
 for(let j=0;j<4;j++){
 c.translate(512,0);c.rotate(Math.PI/2)
 let g=c.createLinearGradient(0,0,0,37);g.addColorStop(0,'#080904b0');g.addColorStop(1,'#08090400');c.fillStyle=g;c.fillRect(0,0,512,37)
 for(let k=0;k<220;k++){c.fillStyle=rand()<.5?'#67371799':'#efe3c96a';c.fillRect(rand()*512,rand()**3*22,rand()*9,rand()*4)}
 for(let k=0;k<100;k++){c.fillStyle='#f4faf933';c.fillRect(rand()*512,rand()*512,rand()*48,1)}
 }
})
const mats=new Map(),batches=new Map()
function material(col){
 if(col.isMaterial)return col
 if(!mats.has(col))mats.set(col,new T.MeshStandardMaterial({color:col,map:texture,roughness:.64,bumpMap:texture,bumpScale:.006,metalness:.24}))
 return mats.get(col)
}
function mesh(g,col){
 const m=material(col)
 if(!batches.has(m))batches.set(m,[])
 batches.get(m).push(g)
}
function bar(x,y,z,w,h,d,col,a=0){mesh(new T.BoxGeometry(w,h,d).rotateY(a).translate(x,y,z),col)}
function pipe(a,b,rad,col){
 let u=V(...a),v=V(...b),dir=v.clone().sub(u),mid=u.lerp(v,.5)
 mesh(new T.CylinderGeometry(rad,rad,dir.length(),12).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize())).translate(...mid),col)
}
function cable(points,radius,col){mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),32,radius,7),col)}
function label(x,y,z,w,h,a,txt,bg='#202827',fg='#e3d6af'){
 let map=canvas(768,256,c=>{
 c.fillStyle=bg;c.fillRect(0,0,768,256);c.strokeStyle=fg;c.lineWidth=5;c.strokeRect(11,11,746,234)
 let lines=txt.split('|');c.fillStyle=fg;c.font='bold '+Math.min(170,185/lines.length)+'px monospace';c.textAlign='center';c.textBaseline='middle'
 lines.forEach((l,i)=>c.fillText(l,384,135+(i-(lines.length-1)/2)*108,687))
 c.globalAlpha=.22;c.fillStyle='#18140f';for(let i=0;i<6000;i++)c.fillRect(rand()*768,rand()*256,rand()*6,2)
 })
 const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map}));o.position.set(x,y,z);o.rotation.y=a;scene.add(o)
}
for(const o of scene.children.filter(o=>o.isMesh)){
 if(o.position.y===-.055)o.material.color.setHex(0x12191b)
 else if(o.position.y!==2.87)o.material=material(o.material.color.getHex())
}
for(let i=-1;i<=1;i+=2){
 for(let j=0;j<2;j++){let x=i*(.945+j*1.04)
 pipe([x,0,5.83],[x,2.88,5.83],.045,j?steel:iron)
 for(let k=0;k<5;k++)pipe([x,.36+k*.57,5.83],[x,.405+k*.57,5.83],.059,ochre)
 }
 for(let j=0;j<3;j++){
 let x=i*(1.391+j*.076)
 pipe([x,.02,.15],[x,3,.15],.032,j===1?rust:steel)
 for(let h of [.36,1.45,2.44])pipe([x,h,.15],[x,h+.056,.15],.041,iron)
 pipe([i*(2.44+j*.15),2.83,0],[i*(2.44+j*.15),2.83,6],.067,j===1?rust:steel)
 }
 for(let j=0;j<3;j++)cable([[i*1.39,2.99,.17],[i*1.24,2.66+j*.034,.173],[i*.6,2.63+j*.031,.18],[0,2.6+j*.034,.19],[i*-.94,2.71+j*.043,.175],[i*-1.69,2.9,.18]],.012,j===1?rust:dark)
 for(let j=0;j<4;j++)bar(i*(.95+j*.102),.007,5.57,.055,.006,.32,ochre,-.46)
 bar(i*.7,.009,5.7,1.39,.007,.04,ochre)
}
bar(0,2.935,3,1.8,.092,.38,dark)
for(let j=0;j<13;j++)bar(-.78+j*.13,2.823,3,.013,.02,.31,iron)
bar(0,.01,4.86,1.56,.015,.26,dark)
for(let i=-21;i<=21;i++)bar(.035*i,.022,4.86,.016,.013,.238,steel)
label(-1.43,1.85,5.81,.69,.23,Math.PI,'AIRLOCK  04|CHECK SEAL','#9c3e29')
label(2.877,2.076,3.7,.55,.155,-Math.PI/2,'BUS  A   /   04','#bb862f','#14191a')
label(1.065,1.317,.07,.383,.108,0,'HF   /   7.132')
label(-2.1,2.205,.182,.544,.111,0,"NIGHT WATCH")
for(let i=0;i<3;i++)cable([[-.85+i*.54,1,.54],[-.85+i*.54,.933,.26],[-.46,.93,.245+i*.03],[.25,.927,.29+i*.03],[.49,.97,.53]],.009,dark)
cable([[-.015,.925,.92],[.13,.92,.96],[.34,.918,.97],[.53,.923,.924],[.6,1,.868]],.008,dark)
pipe([1.286,.91,.95],[1.286,1.047,.95],.058,0xefe4c7)
pipe([1.286,1.046,.95],[1.286,1.052,.95],.055,dark)
cable([[1.33,1.022,.95],[1.386,1.018,.95],[1.39,.955,.95],[1.33,.929,.95]],.009,steel)
label(.979,.79,1.111,.49,.083,0,'DO NOT ANSWER  05','#dac194','#61221b')
pipe([-.132,.913,.82],[-.12,.913,1.012],.006,ochre)
for(let i=0;i<9;i++){
 let z=5.43-i*.4,x=.12*(i%2?1:-1)+Math.sin(i*.6)*.25
 for(let k=0;k<7;k++)bar(x,.009,z+k*.028,.087+rand()*.03,.003,.016,0x212422,.13)
}
const shade=canvas(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#000e');g.addColorStop(.52,'#0009');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)})
const work=new T.PointLight(0xffc384,1.65,3.2)
work.position.set(2.46,2.31,3.7);scene.add(work)
const strip=new T.MeshStandardMaterial({color:0xb09d77,emissive:0xffce8a,emissiveIntensity:2})
bar(2.9,2.46,3.7,.19,.063,.88,iron)
bar(2.902,2.4,3.7,.11,.072,.72,strip)
for(let i=-4;i<=4;i++)bar(2.84,2.4,3.7+i*.08,.017,.10,.013,dark)
for(let j=0;j<3;j++){
 let z=3.55+.14*j
 pipe([2.92,1.92,z],[2.92,2.335,z],.021,steel)
 pipe([2.92,.11,z],[2.92,1.01,z],.026,iron)
}
for(let j=0;j<2;j++){
 let z=4.89+j*.106
 pipe([2.827,.1,z],[2.827,2.77,z],.045,j?rust:steel)
 for(let i=0;i<5;i++)pipe([2.827,.21+i*.57,z],[2.827,.27+i*.57,z],.062,iron)
}
for(let j=0;j<3;j++)cable([[2.76,2.8,2.1],[2.76,2.33+j*.051,2.52],[2.85,2.36+j*.043,2.93],[2.91,2.72,3.28]],.013,dark)
const port=new T.PointLight(0x85bbec,1.04,3.5)
port.position.set(-1.77,2.23,4.65);scene.add(port)
function shadow(x,y,z,w,d){
 let o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));o.rotation.x=-Math.PI/2;o.position.set(x,y,z);scene.add(o)
}
for(let [x,z,w,d] of [[-.72,.56,1.31,.98],[.62,.58,1.39,.89],[-.02,.89,.46,.35],[-1.44,.84,.39,.34],[1.29,.95,.23,.23],[-.32,.98,.51,.31],[-.72,.99,.6,.29]])shadow(x,.903,z,w,d)
shadow(-.9,.012,1.57,1.1,.84);shadow(0,.012,.6,4.64,2.2);shadow(-2.62,.014,3.22,1.62,3.31)
// Exterior terrain, storm sky, illuminated service bridge
const ext=models.Exterior
const {amber,moon,fixtures}=install(scene,models)
const drift=new T.PlaneGeometry(112,68,280,180).rotateX(-Math.PI/2)
const pos=drift.attributes.position
for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),z=pos.getZ(i)-34.4,d=-z
 const ridge=0
 const y=.61+.22*Math.sin(x*.9+d*.3)+.13*Math.cos(x*1.7-d*.75)+rand()*.048+ridge*(.19+.075*Math.sin(x*.41)+.062*Math.cos(x*.77-d*.24)+.036*Math.sin(x*2+d*.31)+.037*rand())
 pos.setXYZ(i,x,y,z)
}
drift.computeVertexNormals()
scene.add(new T.Mesh(drift,new T.MeshStandardMaterial({color:0x8eacc8,roughness:.88})))
const halo=canvas(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.15,'#ff5a3388');g.addColorStop(1,'#f3100000');c.fillStyle=g;c.fillRect(0,0,128,128)})
let sprite=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false}));sprite.position.set(7.5,7.27,-21.79);sprite.scale.setScalar(1.75);scene.add(sprite)
const sky=new T.Mesh(new T.SphereGeometry(83,40,25),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec3 d;
 float h(vec2 p){return fract(sin(dot(p,vec2(41.7,65.1)))*31405.5);}
 float n(vec2 p){vec2 q=floor(p),v=fract(p);v=v*v*(3.-2.*v);return mix(mix(h(q),h(q+vec2(1,0)),v.x),mix(h(q+vec2(0,1)),h(q+vec2(1)),v.x),v.y);}
 void main(){vec3 v=normalize(d);vec2 p=v.xy*vec2(9.,28.);float m=n(p)*.45+n(p*2.4)*.28+n(p*6.)*.18+n(p*14.)*.09;
 gl_FragColor=vec4(mix(vec3(.026,.055,.11),vec3(.33,.47,.61),clamp((.4-v.y)*1.9+m*.56-.26,0.,1.)),1.);}`}))
scene.add(sky)
for(const [mat,items] of batches){
 const o=new T.Mesh(mergeGeometries(items),mat);o.receiveShadow=true;scene.add(o)
 for(const g of items)g.dispose()
}
r.shadowMap.enabled=false;r.shadowMap.type=T.PCFShadowMap
const down=new T.SpotLight(0xb7dcff,3.2,5.7,1.16,.74,2)
down.position.set(.3,2.8,2.56);down.target.position.set(0,0,2.2);down.castShadow=false
down.shadow.mapSize.set(1024,1024);down.shadow.normalBias=.012;down.shadow.bias=-.0004;down.shadow.autoUpdate=false;down.shadow.needsUpdate=true
scene.add(down,down.target)
for(const id of ['Lamp','CRT','Mic','Radio','Keyboard','Logbook','Breaker'])models[id].traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true})
return ()=>{fixtures();moon.intensity=ceiling.visible?1.05:.24;amber.visible=ceiling.visible;strip.emissiveIntensity=ceiling.visible?2:0;work.visible=port.visible=down.visible=ceiling.visible;sprite.material.opacity=Math.min(1,ext.getObjectByName('Beacon').material.emissiveIntensity*.47)}
}
