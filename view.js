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
}
light(-3,4,3,0xfff5e5,2.5)
light(3,2,-2,0x96ffff,4)
light(-3,1,-3,0xffffff,2)
import {athlete} from './athlete.js'
const model=athlete(scene)
let clip,motion='run',active='run',time=0,playing=true,slow=false,request=0,distance=0
const PI=Math.PI
for(const n of [100,200,300,400,534.21,635.07,743.54,859.93,984.55])
  $('volume').add(new Option(n+' mL',n,false,n===400))
async function load(){
  const id=++request, volume=+$('volume').value
  $('status').textContent='LOADING'
  try{
    const response=await fetch('./clips/'+[motion,volume,$('condition').value].join('-')+'.json?v=2')
    const data=await response.json()
    if(id!==request)return
    clip=data
    active=motion;model.bind(clip,volume)
    time=0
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
let angle=.65, elevation=.055, zoom=1
$('reset').onclick=()=>{angle=elevation=0;zoom=1}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  angle-=e.movementX*.009
  elevation=T.MathUtils.clamp(elevation+e.movementY*.006,-.15,.55)
}
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(.001*e.deltaY),.42,1.6)}
new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
}).observe(canvas)
const g=$('plot').getContext('2d')
function chart(frame,dy){
  $('mm').textContent=(dy*1000).toFixed(1)+' mm'
  g.clearRect(0,0,540,144)
  const ys=clip.frames.map(f=>f[clip.tip*3+1])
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
let last=0
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  if(!clip)return
  const count=clip.frames.length
  if(playing)time=(time+dt*60*(slow?.25:1))%count
  const i=Math.floor(time),next=(i+1)%count
  const sample=arr=>arr[i].map((v,k)=>T.MathUtils.lerp(v,arr[next][k],time-i))
  const [x,y,yaw]=sample(clip.poses),delta=sample(clip.frames)
  if(playing)distance+=dt*(slow?.25:1)*(active==='run'?2.17:active==='walk'?.69:0)
  model.animate(active,time/count,[x,y,yaw],delta,distance,$('dots').checked)
  const target=(active==="jump"?1.045:.88)+Math.max(0,1-zoom)*.52
  camera.position.setFromSphericalCoords(zoom*Math.max(active==="jump"?3.96:3.36,1.82/camera.aspect),PI/2-elevation,angle)
  camera.position.y+=target
  camera.lookAt(0,target,0)
  renderer.render(scene,camera)
  chart(time,delta[clip.tip*3+1])
})
load()


