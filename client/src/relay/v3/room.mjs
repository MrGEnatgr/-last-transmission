import {atmosphere} from './atmosphere.mjs'
import {dress} from './environment.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {bindWindow} from './bindWindow.mjs'
import {bindDoor} from './bindDoor.mjs'
import {bindKeyboard} from './bindKeyboard.mjs'
import {bindLamp} from './bindLamp.mjs'
import {bindBreaker} from './bindBreaker.mjs'
import {bindBulkhead} from './bindBulkhead.mjs'
import {bindFlashlight} from './bindFlashlight.mjs'
import {bindCRT} from './bindCRT.js'
import {bindRadio} from './bindRadio.mjs'
const $=id=>document.getElementById(id),hint=$('act'),msg=$('msg'),page=$('page'),keys=$('keys')
async function main(){
const scene=new T.Scene(),cam=new T.PerspectiveCamera(68,1,.025,110),r=new T.WebGLRenderer({preserveDrawingBuffer:true})
document.body.append(r.domElement)
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();const sc=Math.min(1,1440/innerWidth);r.setSize(innerWidth*sc,innerHeight*sc,false)}
onresize()
const models={};let ready=0;const total=document.querySelectorAll('script[type="text/plain"]').length
await Promise.all([...document.querySelectorAll('script[type="text/plain"]')].map(async el=>{
 const a=Uint8Array.from(atob(el.textContent),c=>c.charCodeAt(0))
 const bytes=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 models[el.id]=(await new GLTFLoader().parseAsync(bytes,'')).scene
 el.remove();keys.textContent="LOADING   "+(++ready)+" / "+total
}))
function place(name,x,y,z,angle=0,parent=scene){const o=models[name];o.position.set(x,y,z);o.rotation.y=angle;parent.add(o);return o}
scene.background=new T.Color(0x101f32);scene.fog=new T.FogExp2(0x263b50,.016)
const desk=new T.Group();desk.position.z=.65;scene.add(desk,cam)
const lamp=bindLamp(place('Lamp',0,0,0,0,desk))
bindKeyboard(place('Keyboard',0,0,0,0,desk))
const book=place('Logbook',-.32,.9,.323,0,desk)
page.src=book.getObjectByName('Pages').material.map.image instanceof ImageBitmap?bitmap(book.getObjectByName('Pages').material.map.image):book.getObjectByName('Pages').material.map.image.src
function bitmap(im){let c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);return c.toDataURL()}
function display(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const screen=display(640,460),freq=display(512,128),crt=bindCRT(place('CRT',-.72,.9,-.085,0,desk),screen),radio=bindRadio(place('Radio',.62,.901,-.08,0,desk),freq)
screen.flipY=false
place('Mic',-.02,.9,.25,0,desk)
const weather=bindWindow(place('Window',0,2.03,0),place('Exterior',0,2.03,0))
const door=bindDoor(place('Door',0,0,5.94,Math.PI)),red=bindBulkhead(place('Bulkhead',0,2.57,5.83,Math.PI))
const panel=bindBreaker(place('Breaker',2.98,1.45,3.7,-Math.PI/2))
const torch=bindFlashlight(place('Flashlight',.17,-.132,-.34,0,cam))
models.Flashlight.rotation.set(.125,.165,0);torch.lamp.angle=.54;models.Flashlight.visible=false
const metal=0x293337,blue=0x334349
function box(x,y,z,w,h,d,col){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:col,roughness:.72}));o.position.set(x,y,z);scene.add(o);return o
}
for(const i of [-1,1]){
 box(i*2.12,1.5,0,1.86,3,.09,blue)
 box(i*1.825,1.5,6,2.35,3,.1,blue)
 for(let j=0;j<8;j++){
  box(i*3.06,1.5,j*.75+.375,.12,3,.743,blue)
  box(i*2.991,1.04,j*.75+.375,.022,.094,.75,0x79502b)
 }
 for(let y of [.09,2.73,2.85])box(i*2.946,y,3,.1,.087,6,metal)
 for(let j=0;j<5;j++)box(i*2.93,2.78,.2+j*1.4,.15,.25,.06,0x596365)
}
box(0,.786,0,2.4,1.572,.1,blue);box(0,2.75,0,2.4,.56,.1,blue)
box(0,2.65,6,1.31,.71,.1,blue)
box(0,1.5,7.4,4,3,.1,0x090e12)
box(0,3.07,3,6,.14,6,metal)
for(let j=0;j<10;j++){
 box(0,-.055,.3+.6*j,6,.11,.594,j%2?0x242827:0x292c2d)
 if(j%2)box(0,2.945,.6*j,6,.095,.07,0x161f21)
}
const hemi=new T.HemisphereLight(0xa9cdff,0x443732,.49);scene.add(hemi)
function point(x,y,z,c,p,d){const l=new T.PointLight(c,p,d);l.position.set(x,y,z);scene.add(l);return l}
const warm=point(-1.19,1.51,1.13,0xffa649,1.5,3),ceiling=point(0,2.65,3,0xc6e1ff,3.25,5)
point(.2,2.21,.48,0x7cc6ff,1.4,3)
const tube=box(0,2.87,3,1.55,.065,.145,0x959a96)
tube.material.emissive.setHex(0xc5ddff)
const refresh=dress(scene,models,r,ceiling)
let stage=0,open=0,cover=false,lit=true,beam=false,clock=0,step=0,turn=0,now=0,until=0,knocks=[],audio
const order=['MAIN','RADIO','HEAT','LIGHTS']
function tone(f,d=.12,v=.08){
 if(!audio)return
 const a=audio.createOscillator(),b=audio.createGain(),t=audio.currentTime
 a.frequency.setValueAtTime(f,t);a.frequency.exponentialRampToValueAtTime(f*.55,t+d)
 b.gain.setValueAtTime(v,t);b.gain.exponentialRampToValueAtTime(.0001,t+d)
 a.connect(b).connect(audio.destination);a.start();a.stop(t+d)
}
function say(t,d=4){msg.textContent=t;until=now+d}
function sync(){
 const power=stage!==2,rx=power||step>=2
 warm.visible=lit&&power;lamp.power(lit,power);ceiling.visible=power;tube.material.emissiveIntensity=power?1.4:0
 hemi.intensity=power?.62:.19;red.set(power?.54:1);crt.power(rx)
 const c=screen.image.getContext('2d');c.fillStyle='#031810';c.fillRect(0,0,640,460);c.fillStyle='#81ffc4';c.textAlign='center'
 c.font='bold 44px monospace';c.fillText('VESPER   /   04',320,88)
 c.strokeStyle='#75e3ab';c.lineWidth=4;c.strokeRect(64,130,512,181)
 c.font='32px monospace';c.fillText(stage>=3?'DOOR  /  UNSEALED':'RELAY  •  ONLINE',320,208)
 c.fillText(stage?'CH 05   /   UNKNOWN':'CH 04   /   MERCER',320,269)
 c.fillText(stage?'7.132 MHz':'STANDING BY',320,390);screen.needsUpdate=true
 const f=freq.image.getContext('2d');f.fillStyle='#1a0e04';f.fillRect(0,0,512,128);f.fillStyle='#ffb544';f.font='bold 82px monospace';f.fillText(stage?'7.132':'7.104',45,96)
 radio.update({channel:stage?5:4,powered:rx})
 order.forEach((id,i)=>panel.set(id,power||i<step?'on':'trip'))
}
sync()
const held=new Set(),p=cam.position
p.set(.04,1.59,2.51)
let yaw=.02,pitch=-.13,drag=false,focus='',paused=false
const targets=[['Logbook',-.32,.93,.98],['Receiver',.63,1.24,.84],['Receiver',-.02,1.1,.96],['Receiver',-.72,1.26,.84],['Desk lamp',-1.39,1.33,.88],['Breaker',2.79,1.45,3.7],['Steel door',0,1.39,5.84]]
function interact(){
 if(!page.hidden){page.hidden=true;held.clear()
 if(!stage){stage=1;sync();knocks=[now+.6,now+.93,now+2];say('Two taps. Then one.   /   Check the receiver.',6)}
 return}
 if(!focus)return
 tone(226)
 if(focus==='Logbook')page.hidden=false
 if(focus==='Desk lamp'){lit=!lit;sync()}
 if(focus==='Receiver'){
 if(stage===0)say('MERCER   /   “Read Vale’s last entry. It’s beside the mic.”')
 else if(stage===1){stage=2;sync();weather.cabin(false);weather.gust(true);say('POWER LOST   /   F flashlight    •    Breaker on the right wall',8)}
 else say(stage===2?'NO CARRIER':'CH 05   /   “I can see you through the glass.”')
 }
 if(focus==='Breaker'){
 if(!cover){cover=true;say('Read the reset order inside the cover. Aim at a switch.',5)}
 else if(stage!==2)cover=false
 else say('Aim at the switch handle.')
 }
 if(order.includes(focus)&&stage===2){
 if(focus===order[step]){step++;tone(715);say(focus+' restored')}
 else{step=0;say('Trip detected. Start again with MAIN.')}
 if(step===4){stage=3;ambience?.latch();weather.gust(false);say('The lock is turning.   /   Check the steel door.',7)}
 sync()
 }
 if(focus==='Steel door'){
 if(stage===3){stage=4;say('CH 05   /   “You left it open last time, too.”',8)}
 else say(stage===4?'END OF WATCH   /   R to restart':'Sealed from the other side.')
 }
}
function look(dx,dy){if(paused||!page.hidden)return;yaw-=dx*.0026;pitch=T.MathUtils.clamp(pitch-dy*.0026,-1.42,1.42)}
let ambience,stride=0;function sound(){if(!audio){audio=new AudioContext();ambience=atmosphere(audio)}if(audio.state==='suspended')audio.resume()}
onmousedown=e=>{sound();if(paused){paused=false;return}if(!page.hidden){interact();return}
drag=true;if(!document.pointerLockElement)r.domElement.requestPointerLock?.()?.catch(()=>{})}
onmouseup=()=>drag=false
onmousemove=e=>{if(document.pointerLockElement||drag)look(e.movementX,e.movementY)}
onblur=()=>{held.clear();drag=false;paused=true;audio?.suspend()}
onkeyup=e=>held.delete(e.code)
onkeydown=e=>{
 if(e.repeat)return
 sound()
 const k=e.code
 if(k==='KeyR'&&stage===4){location.reload();return}
 if(k==='KeyP'||paused){paused=!paused;if(paused)audio?.suspend();held.clear();return}
 if(k==='KeyE'||k==='Space'||(k==='Escape'&&!page.hidden)){interact();return}
 if(!page.hidden)return
 held.add(k)
 if(k==='KeyF'){beam=!beam;models.Flashlight.visible=beam;torch.setPower(beam);tone(320,.06)}
}
const down=k=>+held.has(k)
function free(x,z){
 return Math.abs(x)<2.68&&z>.35&&z<5.47&&!(Math.abs(x)<1.87&&z<1.36)&&Math.hypot(x+.9,z-1.57)>.597&&!(x< -2.11&&z>2.13&&z<4.4)&&!(x>2.02&&z>2.66&&z<4.32)&&!(z>4.43&&x>-.83&&x<1.1)
}
const dir=new T.Vector3(),delta=new T.Vector3(),ray=new T.Raycaster()
function update(dt){
 now+=dt
 if(now>until)msg.textContent=''
 if(knocks.length&&now>=knocks[0]){knocks.shift();tone(125,.26,.25)}
 if(stage>=3){turn=Math.min(.56,turn+dt*.175);door.seek(turn)}
 open=T.MathUtils.clamp(open+(cover?1:-1)*dt*1.5,0,1);panel.open(open)
 const h=down('KeyD')-down('KeyA'),v=down('KeyW')-down('KeyS')
 yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.92
 pitch=T.MathUtils.clamp(pitch+(down('ArrowUp')-down('ArrowDown'))*dt*1.38,-1.42,1.42)
 const speed=dt*(down('ShiftLeft')?2.42:1.68)/Math.max(1,Math.hypot(h,v))
 let x=p.x+(Math.cos(yaw)*h-Math.sin(yaw)*v)*speed,z=p.z-(Math.sin(yaw)*h+Math.cos(yaw)*v)*speed
 const oldX=p.x,oldZ=p.z
 if(free(x,p.z))p.x=x
 if(free(p.x,z))p.z=z
 stride+=Math.hypot(oldX-p.x,oldZ-p.z);if(stride>.69){stride-=.69;ambience?.walk()}ambience?.update(now,p.z,stage===2)
 cam.rotation.set(pitch,yaw,0,'YXZ');cam.getWorldDirection(dir)
 focus='';let best=.92
 for(const [id,a,b,c] of targets){
 delta.set(a,b,c).sub(p)
 const dist=delta.length(),score=dir.dot(delta.normalize())
 if(dist<2.19&&score>best){best=score;focus=id}
 }
 if(stage===2&&cover&&open>.95&&p.distanceTo(new T.Vector3(2.8,1.45,3.7))<2.2){
 ray.set(p,dir);const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(-1,0,0),2.79),delta)
 if(hit&&Math.abs(hit.z-3.72)<.176&&Math.abs(hit.y-1.45)<.276)focus=['MAIN','LIGHTS','RADIO','HEAT'][Math.floor((1.726-hit.y)/.138)]
 }
 hint.textContent=focus?'[ E ]  '+focus:''
 weather.update(dt);refresh()
}
let last=0
r.setAnimationLoop(ms=>{
 const dt=Math.min(.09,(ms-last)/1000);last=ms
 if(!paused&&page.hidden)update(dt)
 keys.textContent=paused?'PAUSED   /   Click to return':!page.hidden?'E   /   Close log':stage===4?'END OF WATCH   /   R restart':'WASD move   ·   Click or drag to look   ·   Arrows turn   ·   E use   ·   F light   ·   P pause'
 r.render(scene,cam)
})
say('NIGHT WATCH   /   Read the log beside the microphone.',7)
}
main().catch(e=>{hint.textContent=e.message;console.error(e)})
