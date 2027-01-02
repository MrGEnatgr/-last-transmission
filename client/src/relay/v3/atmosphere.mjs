export function atmosphere(ctx){
 const buf=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
 const data=buf.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 function noise(freq,level,seconds=0){
  const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
  n.buffer=buf;n.loop=true;f.type='lowpass';f.frequency.value=freq;g.gain.value=level
  n.connect(f).connect(g).connect(ctx.destination)
  n.start(0,Math.random()*4)
  if(seconds){g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+seconds);n.stop(ctx.currentTime+seconds)}
  return {g,f}
 }
 const air=noise(420,.083)
 let last=0
 return {
  update(t,z,storm){
   if(t-last<.12)return
   last=t
   air.f.frequency.setTargetAtTime(270+170*Math.sin(t*.8)**2+125/Math.max(z,.6),ctx.currentTime,.21)
   air.g.gain.setTargetAtTime((storm?.145:.065)+.025*Math.sin(t*1.3),ctx.currentTime,.22)
  },
  walk(){noise(185,.43,.19);noise(1550,.06,.11)},
  latch(){noise(950,.27,.47);noise(180,.34,1.5)}
 }
}
