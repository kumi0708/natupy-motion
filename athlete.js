import * as T from './lib/three.module.min.js'
const {PI,sin,cos,abs,max,min,sqrt,exp}=Math, tau=2*PI
const V=(...a)=>new T.Vector3(...a), M=()=>new T.Matrix4()
const move=(x,y,z)=>M().makeTranslation(x,y,z)
const rot=(x,y=0,z=0)=>M().makeRotationFromEuler(new T.Euler(x,y,z,'YXZ'))
const around=(a,r,b=a)=>move(...b).multiply(r).multiply(move(-a.x,-a.y,-a.z))
const aim=(a,b)=>M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize()))
const data=await (await fetch('./athlete.json')).json()
export function athlete(scene){
 const geo=new T.BufferGeometry(), pos=new T.Float32BufferAttribute(data.p,3)
 geo.setAttribute('position',pos)
 geo.setIndex(data.f)
 const mat=new T.MeshStandardMaterial({roughness:.69})
 geo.setAttribute('rest',pos.clone())
 mat.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 rest; varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=rest;')
  s.fragmentShader='varying vec3 vRest;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    float x=abs(vRest.x),y=vRest.y,z=vRest.z;
    vec3 c=vec3(.66,.336,.211);
    vec3 navy=vec3(.016,.033,.059),mint=vec3(.18,.84,.71);
    if(y<1.347 && (y<.84 || x<.19 || y-.78*x>.827)){
      float belt=.984+.05*x;
      c=navy;
      if(y>belt){
        c=vec3(.016,.225,.219);
        float seam=x+.26*(y-1.15)-.122;
        if(seam>0.) c=vec3(.008,.101,.125);
        if(abs(seam)<.002 || abs(y-1.337)<.003)c=mint;
        if(y<1.062)c=vec3(.009,.12,.14);
        if(y>1.239&&y<1.25&&vRest.x>0.&&abs(x-.079-(y-1.24))<.015&&z>.09)c=mint;
      }else{
        if(y>belt-.045)c*=.55;
        if(abs(y-belt+.014)<.002)c=mint;
        if(abs(z-.026)<.017&&x>.11)c=vec3(.022,.091,.12);
        if(abs(z-.025)<.002&&x>.11)c=mint;
      }
      if(x>.344)c=navy;
      if(y<.126)c=vec3(.78,.85,.85);
    }
    if(y>1.4 && z>.11){
      float lip=length(vec2(x/.024,(y-1.438-6.*x*x)/.006));
      c=mix(c,vec3(.39,.078,.063),1.-smoothstep(.65,1.,lip));
      c*=1.-.29*exp(-pow((y-1.499)/.012,2.))*smoothstep(.01,.021,x);
      if(abs(y-1.516+.003*cos(105.*x))<.0026&&x>.011&&x<.053)c=vec3(.055,.022,.016);
    }
    diffuseColor.rgb=c;
  `.replace('pow((y-1.499)/.012,2.)','pow(abs(y-1.499)/.012,2.)'))
 }
 const body=new T.Mesh(geo,mat)
 body.frustumCulled=false
 scene.add(body)
 function group(){const g=new T.Group();scene.add(g);g.matrixAutoUpdate=false;return g}
 const head=group(), shoes=[group(),group()]
 function oval(parent,color,p,r){
  const m=new T.Mesh(new T.SphereGeometry(1,32,22),new T.MeshStandardMaterial({color,roughness:.64}))
  m.position.set(...p);m.scale.set(...r);parent.add(m);return m
 }
 const hair=0x321e1d
 oval(head,hair,[0,1.551,.042],[.082,.071,.091])
 oval(head,hair,[0,1.501,.005],[.081,.108,.065])
 oval(head,hair,[0,1.582,-.051],[.052,.052,.053])
 for(const s of [1,-1]){
  oval(head,hair,[s*.064,1.531,.063],[.016,.056,.052]).rotation.x=.65
  oval(head,0xeadbd4,[s*.029,1.497,.112],[.016,.014,.015])
  oval(head,0x301e19,[s*.029,1.497,.126],[.006,.006,.002])
  oval(head,0xffffff,[s*.029+.002,1.499,.128],[.001,.001,.001])
  const shoe=shoes[s===1?0:1]
  oval(shoe,0xe4efed,[0,-.031,.044],[.049,.042,.126])
  oval(shoe,0x182d40,[0,-.056,.047],[.051,.017,.13])
  oval(shoe,0x23cbb5,[0,-.043,.045],[.051,.013,.126])
  oval(shoe,0xe4efed,[0,-.007,.004],[.048,.035,.072])
  for(let j=0;j<4;j++)oval(shoe,0x1d414b,[0,.009-j*.005,.048+j*.012],[.031,.004,.004])
 }
 const marks=Array.from({length:38},()=>oval(scene,0x90ffac,[0,0,0],[.004,.004,.004]))
  // Relax the fingers around the palm in the rest pose.
 for(let i=0;i<data.p.length;i+=3){
   const side=Math.sign(data.p[i])
   const wrist=V(side*.424,.978,.167)
   const v=V().fromArray(data.p,i).sub(wrist)
   const axis=V(.111*side,-.124,.142).normalize()
   const along=v.dot(axis)
   if(Math.abs(data.p[i])<.35||along<.028)continue
   const curl=T.MathUtils.smoothstep(along,.036,.16)
   const center=axis.clone().multiplyScalar(.059)
   v.sub(center).multiplyScalar(1-.26*curl)
   v.applyAxisAngle(V(.77*side,.63,0).normalize(),-side*curl*.88)
   v.add(center).add(wrist).toArray(data.p,i)
 }
 const base=new Float32Array(data.p),source=base.slice()
 let binding=[],anchors=[]
 function bind(clip,volume){
  binding=[]
  anchors=clip.rest.map(()=>[Infinity,0])
  for(let k=0;k<base.length;k+=3){
   let x=data.p[k],y=data.p[k+1]-1.166,z=data.p[k+2]-.052
   if(abs(x)>.165||abs(y)>.144||z<.005)continue
   const falloff=exp(-(((abs(x)-.077)/.067)**2+(y/.075)**2))
      const blend=T.MathUtils.smoothstep(z,.013,.044)*(1-T.MathUtils.smoothstep(abs(y),.054,.117))*(1-T.MathUtils.smoothstep(abs(x),.108,.155))
   const contour=.134-2.05*x*x+.049*exp(-(((Math.sqrt(x*x+.0004)-.079)/.067)**2+(y/.071)**2))
   base[k+2]=T.MathUtils.lerp(data.p[k+2],contour,blend)+(.009+.063*((volume/400)**.34-1))*falloff
   z=base[k+2]-.052
   const ws=clip.rest.map(([a,b,c],i)=>{
    const d=(a-x)**2+(b-y)**2+(c-z)**2
    if(d<anchors[i][0])anchors[i]=[d,k]
    return exp(-d/.0014)
   })
   const sum=ws.reduce((a,b)=>a+b)
   const fade=min(1,(.165-abs(x))/.04,(.144-abs(y))/.06,(z-.005)/.04)
   binding.push([k,ws.map(w=>w*fade/sum)])
  }
 }
 const ground=new T.Group()
 scene.add(ground)
 const tile=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0x253942,roughness:1}))
 tile.rotation.x=-PI/2
 ground.add(tile)
 const lines=[]
 for(const s of [-1,1])for(let j=0;j<24;j++){
  const l=new T.Mesh(new T.PlaneGeometry(j%4?.042:.105,.009),new T.MeshBasicMaterial({color:0x759797}))
  l.rotation.x=-PI/2;l.position.set(.49*s,.001,0);ground.add(l);lines.push(l)
 }
 const shade=document.createElement('canvas');shade.width=shade.height=128
 const ctx=shade.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#000d');grad.addColorStop(1,'#0000');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const shadows=[0,1].map(()=>{
  const m=new T.Mesh(new T.PlaneGeometry(.31,.49),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}))
  m.rotation.x=-PI/2;scene.add(m);return m
 })
 const bones=[],v=V(),out=V()
 function animate(motion,t,[x,y,yaw],delta,distance,dots){
  const jump=motion==='jump',run=motion==='run',a=t*tau
  const squat=jump?max(0,-y)/.137:0
  const lean=run?.15:jump?squat*.34:.054
  const shift=jump?-.14*squat:run?-.055:-.022
  const lift=y+(run?-.01:jump?0:-.022)
  const hip=V(x,lift,shift)
  bones[0]=move(...hip)
  bones[1]=bones[0].clone().multiply(around(V(0,.90,.02),rot(lean,yaw)))
  bones[2]=bones[1].clone().multiply(around(V(0,1.36,.03),rot(-lean*.88,-yaw*.76)))
  head.matrix.copy(bones[2]);head.matrixWorldNeedsUpdate=true
  for(let h=0;h<2;h++){
   const s=h?-1:1,k=3+h*5,phase=(t+h*.5)%1
   const sh=V(.1554*s,1.275,.021),el=V(.3134*s,1.102,.025),wr=V(.4245*s,.978,.167)
   const swing=cos(phase*tau)
   const arm=jump?.86*squat-2.48*max(0,1-abs(t-.5)*4.4):swing*(run?.71:.48)+(run?.24:.12)
   const upper=V((.064+.042*squat)*s,-.23*cos(arm),-.23*sin(arm))
   const lower=arm-(jump?.21:run?1.41:.37)
   const fore=V((jump?.012:-.018)*s,-.22*cos(lower),-.22*sin(lower))
   bones[k]=bones[1].clone().multiply(around(sh,aim(el.clone().sub(sh),upper)))
   bones[k+1]=bones[1].clone().multiply(around(el,aim(wr.clone().sub(el),fore),sh.clone().add(upper)))
   const start=V(s*.0955,.8218,.0173),knee=V(s*.1354,.4496,.0479),ankle=V(.1661*s,.0688,.0297)
   const origin=start.clone().add(hip)
   const stance=run?.36:.61,u=max(0,(phase-stance)/(1-stance))
   const step=run?.26:.224
   const footZ=jump?.035:phase<stance?step*(1-2*phase/stance):-step*cos(PI*u)-(run?.176:.067)*sin(tau*u)
   const height=jump?max(0,y):sin(PI*u)**2*(run?.265:.091)*(1+.55*cos(PI*u))
   const pitch=jump?height*2:sin(PI*u)*(run?.91:.44)*(1+cos(PI*u))
   const foot=V(s*(jump?.121:.074),.074+height+.059*sin(pitch),footZ)
   const dir=foot.clone().sub(origin),d=min(.754,dir.length())
   dir.normalize()
   const bend=V(.08*s,0,1)
   bend.addScaledVector(dir,-bend.dot(dir)).normalize()
   const mid=origin.clone().addScaledVector(dir,d*.5-.005).addScaledVector(bend,sqrt(max(0,.376**2-(d*.5-.005)**2)))
   bones[k+2]=around(start,aim(knee.clone().sub(start),mid.clone().sub(origin)),origin)
   bones[k+3]=around(knee,aim(ankle.clone().sub(knee),foot.clone().sub(mid)),mid)
   bones[k+4]=around(ankle,rot(pitch),foot)
   shoes[h].matrix.copy(move(...foot).multiply(rot(pitch,s*.07)));shoes[h].matrixWorldNeedsUpdate=true
   shadows[h].position.set(foot.x,.003,foot.z+.04)
   shadows[h].material.opacity=.88/(1+height*10)
  }
  source.set(base)
  for(const [k,ws] of binding)for(let n=0;n<38;n++)for(let j=0;j<3;j++)source[k+j]+=delta[n*3+j]*ws[n]
  for(let i=0;i<pos.count;i++){
   out.set(0,0,0)
   for(const [b,w] of data.w[i])out.addScaledVector(v.fromArray(source,3*i).applyMatrix4(bones[b]),w)
   out.toArray(pos.array,3*i)
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
  marks.forEach((m,i)=>{m.visible=dots;m.position.fromArray(pos.array,anchors[i][1])})
  lines.forEach((l,i)=>l.position.z=((i%24)*.25+6-distance%6)%6-3)
 }
 return {bind,animate}
}


