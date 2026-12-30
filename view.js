import * as T from './lib/three.module.min.js'
const $=id=>document.getElementById(id)
const canvas=$('stage'), renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.01,5)

scene.add(new T.HemisphereLight(0xddeeff,0x646076,1.35))
function light(x,y,z,color,power){
  const l=new T.DirectionalLight(color,power)
  l.position.set(x,y,z)
  scene.add(l)
  return l
}
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const key=light(-3,4,3,0xfff5e5,2.65)
key.castShadow=true
key.shadow.mapSize.set(1024,1024)
Object.assign(key.shadow.camera,{left:-.235,right:.235,top:.235,bottom:-.235,near:5.3,far:6.4})
key.shadow.camera.updateProjectionMatrix()
key.shadow.normalBias=.00085
key.shadow.bias=-.00028
key.shadow.radius=2.3
key.shadow.intensity=.65
light(2,-2,3,0xcdeeff,.56)
light(3,2,-2,0x96ffff,4)
light(-3,1,-3,0xffffff,2)
import {chest} from './chest.js?v=8'
const model=chest(scene)
let clip,motion='run',time=0,playing=true,slow=false,request=0
const PI=Math.PI
for(const n of [100,200,300,400,534.21,635.07,743.54,859.93,984.55])
  $('volume').add(new Option(n+' mL',n,false,n===400))
async function load(){
  const id=++request, volume=+$('volume').value
  $('status').textContent='LOADING'
  try{
    const response=await fetch('./clips/'+[motion,volume,$('condition').value].join('-')+'.json?v=4')
    const data=await response.json()
    if(id!==request)return
    const phase=clip ? time/clip.frames.length : 0
    clip=data
    model.bind(clip,volume,$('condition').value)
    time=phase*clip.frames.length
    $('status').textContent='●  '+motion.toUpperCase()+'  /  60 FPS DATA'
  }catch(e){if(id===request)$('status').textContent='読み込みエラー'}
}
$('condition').onchange=$('volume').onchange=load
$('motions').onclick=e=>{
  if(!e.target.value)return
  motion=e.target.value
  for(const b of $('motions').children)b.classList.toggle('active',b.value===motion)
  load()
}
$('play').onclick=()=>{$('play').textContent=(playing=!playing)?'一時停止':'再生'}
$('slow').onclick=()=>$('slow').classList.toggle('active',slow=!slow)
let angle=.42, elevation=.18, zoom=1
$('reset').onclick=()=>{angle=elevation=0;zoom=1}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  angle-=e.movementX*.009
  elevation=T.MathUtils.clamp(elevation+e.movementY*.006,-.65,.85)
}
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(.001*e.deltaY),.42,1.6)}
new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
}).observe(canvas)
const plot=$('plot'),g=plot.getContext('2d')
function seek(frame){
  if(!clip)return
  playing=false
  $('play').textContent='再生'
  time=T.MathUtils.clamp(frame,0,clip.frames.length-1)
}
function scrub(event){
  if(!clip)return
  const box=plot.getBoundingClientRect()
  seek(Math.round((event.clientX-box.left)/box.width*clip.frames.length))
}
plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);scrub(e)}
plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))scrub(e)}
plot.onkeydown=e=>{
  if(!clip)return
  const keys={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}
  if(Object.hasOwn(keys,e.key)){
    e.preventDefault()
    const count=clip.frames.length
    seek((Math.floor(time)+keys[e.key]+count)%count)
  }
}
function chart(frame,dy){
  $('mm').textContent=(dy*1000).toFixed(1)+' mm'
  g.clearRect(0,0,540,144)
  const ys=clip.frames.map(f=>f[clip.tip*3+1])
  const number=Math.floor(frame)+1
  $('frame').textContent=number+' / '+ys.length
  plot.setAttribute('aria-valuemax',ys.length)
  plot.setAttribute('aria-valuenow',number)
  g.fillStyle='#78efd155'
  g.fillRect(frame*540/ys.length,0,2,144)
  const scale=65/Math.max(.005,...ys.map(Math.abs))
  g.strokeStyle='#45545b'
  g.lineWidth=2
  g.strokeRect(0,72,540,0.1)
  g.beginPath()
  ys.concat(ys[0]).forEach((y,i)=>g.lineTo(i*540/ys.length,72-y*scale))
  g.strokeStyle='#78efd1'
  g.lineWidth=3
  g.stroke()
  g.beginPath()
  g.arc(frame*540/ys.length,72-dy*scale,7,0,2*PI)
  g.fillStyle='#fff'
  g.fill()
}
let last=0,lastClip,lastTime,lastDots,lastFabric
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  if(!clip)return
  const count=clip.frames.length
  if(playing)time=(time+dt*60*(slow?.25:1))%count
  const i=Math.floor(time),next=(i+1)%count
  const sample=arr=>arr[i].map((v,k)=>T.MathUtils.lerp(v,arr[next][k],time-i))
  const yaw=sample(clip.poses)[2],delta=sample(clip.frames)
  const dots=$('dots').checked,fabric=$('fabric').checked
  if(lastClip!==clip || lastTime!==time || lastDots!==dots || lastFabric!==fabric){
    model.animate(yaw,delta,dots,fabric,time)
    lastClip=clip
    lastTime=time
    lastDots=dots
    lastFabric=fabric
    chart(time,delta[clip.tip*3+1])
  }
  camera.position.setFromSphericalCoords(zoom*Math.max(.59,.69/camera.aspect),PI/2-elevation,angle)
  camera.lookAt(0,0,0)
  renderer.render(scene,camera)
})
load()

