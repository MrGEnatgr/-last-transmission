import {spawn} from 'node:child_process'
import fs from 'node:fs'
const proc=spawn('/tmp/chromium',['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=9321','--window-size=1152,720','file://'+process.cwd()+'/Dead-Air-Relay04.html'])
proc.stderr.pipe(process.stderr)
const wait=n=>new Promise(r=>setTimeout(r,n))
try{
await wait(3600)
const page=(await (await fetch('http://127.0.0.1:9321/json')).json())[0]
const w=new WebSocket(page.webSocketDebuggerUrl)
await new Promise(r=>w.onopen=r)
let id=0
function send(method,params={}){return new Promise(r=>{w.onmessage=e=>{const a=JSON.parse(e.data);if(a.id===id)r(a.result)};w.send(JSON.stringify({method,id:++id,params}))})}
async function js(expression){return (await send('Runtime.evaluate',{expression})).result?.value}
for(let i=0;i<25;i++){await wait(600);let a=await js('document.getElementById("act")?.textContent');if(a!==undefined&&a!=='Starting receiver…'){console.log(a);break}}
await wait(1000)
console.log(await js('document.body.innerText.slice(0,300)'))
const snap=async n=>fs.writeFileSync(n+'.jpg',Buffer.from(await js('document.querySelector("canvas").toDataURL("image/jpeg",.88).split(",")[1]'),'base64'))
await snap('StationGame')
w.close()
}finally{proc.kill()}
