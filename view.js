import * as T from './lib/three.module.min.js'
const $=id=>document.getElementById(id)
const canvas=$('stage'), renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.01,5)
const torso=new T.Group()
scene.add(torso,new T.HemisphereLight(0xddeeff,0x646076,1.35))
function light(x,y,z,color,power){
  const l=new T.DirectionalLight(color,power)
  l.position.set(x,y,z)
  scene.add(l)
}
light(-3,4,3,0xfff5e5,2.5)
light(3,2,-2,0x96ffff,4)
light(-3,1,-3,0xffffff,2)
const cloth=document.createElement('canvas')
cloth.width=2048
cloth.height=1024
const ctx=cloth.getContext('2d')
ctx.fillStyle='#205961'
ctx.fillRect(0,0,2048,1024)
for(const sign of [-1,1]){
  ctx.save()
  ctx.translate(1024,0)
  ctx.scale(sign,1)
  ctx.beginPath()
  ctx.moveTo(180,0)
  ctx.bezierCurveTo(180,350,530,180,314,640)
  ctx.lineTo(220,1024)
  ctx.lineTo(1024,1024)
  ctx.lineTo(1024,0)
  ctx.fillStyle='#122e40'
  ctx.fill()
  ctx.strokeStyle='#71bdb9'
  ctx.lineWidth=5
  ctx.stroke()
  ctx.translate(12,0)
  ctx.setLineDash([5,5])
  ctx.lineWidth=2
  ctx.stroke()
  ctx.restore()
}
for(const [y,h,color] of [[0,128,'#152937'],[128,6,'#9afae0'],[654,65,'#153746'],[661,3,'#71bdb9'],[989,35,'#142c38']]){
  ctx.fillStyle=color
  ctx.fillRect(0,y,2048,h)
}
ctx.fillStyle='#afffe3'
ctx.font='bold 28px sans-serif'
ctx.fillText('∿',1012,331)
ctx.fillStyle='#ffffff12'
for(let y=0;y<1024;y+=4) for(let x=y%8;x<2048;x+=7) ctx.fillRect(x,y,3,2)
const map=new T.CanvasTexture(cloth)
map.colorSpace=T.SRGBColorSpace
map.anisotropy=4
const fabric=new T.MeshStandardMaterial({map,roughness:.65,side:T.DoubleSide})
const nx=160,ny=128, geo=new T.PlaneGeometry(1,1,nx,ny)
const pos=geo.attributes.position, base=pos.array.slice()
torso.add(new T.Mesh(geo,fabric))
const markers=Array.from({length:38},()=>{
  const m=new T.Mesh(new T.SphereGeometry(.003,10,8),new T.MeshBasicMaterial({color:0x83ffca}))
  torso.add(m)
  return m
})
// Cross sections from waist to collar, in metres.
const profile=new T.CatmullRomCurve3([
  [.149,-.26,.103],[.12,-.18,.087],[.134,-.09,.092],[.152,.01,.096],
  [.165,.092,.093],[.201,.127,.085],[.195,.153,.075],[.14,.172,.068],
  [.068,.199,.059],[.052,.226,.052],[.05,.265,.05]
].map(p=>new T.Vector3(...p)))
let clip,weights,anchors,motion='run',time=0,playing=true,slow=false,request=0
const {sin,cos,exp,PI}=Math
function shape(volume){
  const radius=(volume/400)**.29
  weights=[]
  anchors=clip.rest.map(()=>[Infinity,0])
  for(let j=0;j<=ny;j++){
    const p=profile.getPointAt(1-j/ny)
    for(let i=0;i<=nx;i++){
      const a=(i/nx-.5)*2*PI, x=p.x*sin(a), y=p.y
      const d=((Math.abs(x)-.076)/(.078*radius**.4))**2+((y-.004)/(y>0?.102:.069))**2
      const z=p.z*cos(a)-.036+.066*radius*exp(-d*1.18)*Math.max(0,cos(a))**.34
      const k=j*(nx+1)+i
      base.set([x,y,z],3*k)
      if(cos(a)<.03||y<-.13||y>.17) continue
      const w=[]
      let total=0
      clip.rest.forEach(([u,v,r],n)=>{
        const dist=(x-u)**2+(y-v)**2+(z-r)**2
        if(dist<anchors[n][0]) anchors[n]=[dist,k]
        if(dist>.009) return
        const f=exp(-dist/.00135)
        w.push([n*3,f])
        total+=f
      })
      const fade=Math.min(1,(.17-y)/.085,(y+.13)/.078,cos(a)*2.1)
      if(total) weights.push([k*3,w.map(([n,f])=>[n,f*fade*fade*(3-2*fade)/total])])
    }
  }
  pos.array.set(base)
}
for(const n of [100,200,300,400,534.21,635.07,743.54,859.93,984.55])
  $('volume').add(new Option(n+' mL',n,false,n===400))
async function load(){
  const id=++request, volume=+$('volume').value
  $('status').textContent='LOADING'
  try{
    const response=await fetch('./clips/'+[motion,volume,$('condition').value].join('-')+'.json')
    const data=await response.json()
    if(id!==request)return
    clip=data
    shape(volume)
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
let angle=.43, elevation=.09, zoom=1
$('reset').onclick=()=>{angle=elevation=0;zoom=1}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  angle-=e.movementX*.009
  elevation=T.MathUtils.clamp(elevation+e.movementY*.006,-.55,.55)
}
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(.001*e.deltaY),.55,1.6)}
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
  torso.position.set(x,y,0)
  torso.rotation.y=yaw
  pos.array.set(base)
  for(const [k,list] of weights){
    for(const [n,w] of list){
      for(let c=0;c<3;c++)pos.array[k+c]+=w*delta[n+c]
    }
  }
  pos.needsUpdate=true
  geo.computeVertexNormals()
  markers.forEach((m,n)=>{
    m.visible=$('dots').checked
    m.position.fromBufferAttribute(pos,anchors[n][1])
  })
  camera.position.setFromSphericalCoords(zoom*Math.max(1.16,.84/camera.aspect),PI/2-elevation,angle)
  camera.lookAt(0,0,0)
  renderer.render(scene,camera)
  chart(time,delta[clip.tip*3+1])
})
load()
