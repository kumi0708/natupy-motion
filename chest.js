import * as T from './lib/three.module.min.js'
const {sin,cos,PI,abs,exp,sqrt}=Math
const smooth=T.MathUtils.smoothstep
export function chest(scene){
  const root=new T.Group()
  scene.add(root)
  const nx=224,ny=88
  const geometry=new T.PlaneGeometry(1,1,nx,ny)
  const pos=geometry.attributes.position
  const rest=pos.array.slice(),uv=geometry.attributes.uv
  const textile=new T.MeshPhysicalMaterial({
    side:T.DoubleSide,roughness:.78,sheen:.54,sheenColor:0x6da6a9,sheenRoughness:.78
  })
  textile.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 cloth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloth=uv;')
    shader.fragmentShader='varying vec2 cloth;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float u=abs(cloth.x),y=cloth.y;
      float s=u-.158+.036*cos(17.*(y+.025));
      float yoke=smoothstep(-.003,.003,s);
      vec3 c=mix(vec3(.016,.176,.194),vec3(.009,.075,.11),yoke);
      float hem=min(y+.104,.104-y);
      float band=smoothstep(-.075,-.074,y);
      c=mix(vec3(.008,.039,.063),c,band);
      float piping=min(abs(y+.074),hem-.005);
      c=mix(c,vec3(.012,.065,.085),1.-smoothstep(.0003,.0016,piping));
      float seam=min(abs(s),abs(piping-.002));
      float stitch=step(.31,fract((abs(s)<.002?y*1.4:u)*350.));
      c*=.81+.19*smoothstep(.0,.0017,seam);
      c+=vec3(.085,.18,.18)*stitch*(1.-smoothstep(.00022,.00065,seam));
      float edge=1.-smoothstep(.0006,.001,abs(hem-.003));
      c=mix(c,vec3(.13,.58,.52),edge);
      vec2 weave=cloth*vec2(4450.,3650.);
      float fade=1.-smoothstep(1.8,4.5,length(fwidth(weave)));
      c*=1.+fade*(.095*sin(weave.x+sin(weave.y))+.072*cos(weave.y*1.6-weave.x));
      c*=1.+(1.-band)*.13*cos(cloth.x*3400.);
      if (u<.022 && abs(y+.089)<.005){
        float wave=abs(y+.089-.003*sin(cloth.x*490.));
        c=mix(c,vec3(.46,.89,.79),1.-smoothstep(.00065,.001,wave));
      }
      if(!gl_FrontFacing)c*=.36;
      diffuseColor.rgb=c;
    `)
  }
  const surface=new T.Mesh(geometry,textile)
  surface.frustumCulled=false
  root.add(surface)
  const dotGeo=new T.SphereGeometry(.0025,12,8)
  const dots=new T.InstancedMesh(dotGeo,new T.MeshBasicMaterial({color:0xabffe0}),38)
  dots.frustumCulled=false
  root.add(dots)
  const transform=new T.Matrix4()
  let weights=[],anchors=[]
  function bind(clip,volume){
    weights=[]
    anchors=clip.rest.map(()=>[Infinity,0])
    const size=(volume/400)**.34
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const a=(i/nx-.5)*2*PI,h=1-j/ny,c=cos(a),k=j*(nx+1)+i
      const front=smooth(c,0,.75)
      const top=.027+.054*front+.019*exp(-(((abs(a)-.68)/.39)**2))
      const y=-.104+h*(top+.104)
      const rib=1-smooth(y,-.075,-.04)
      const rim=Math.min(1-h,h)*(top+.104)
      const trim=.0018*exp(-(((rim-.003)/.0025)**2))+.0013*exp(-(((y+.074)/.002)**2))
      const x=(.148-.013*rib+.004*(size-1)+trim)*sin(a)
      const radius=(sqrt(x*x+.00024)-.079)/(.068*size**.23)
      const vertical=(y-.001)/(y>0?.088:.063)
      const d=radius**2+vertical**2
      const bulge=.064*size*exp(-.91*d-.155*d*d)*smooth(c,0,.52)*smooth(y,-.084,-.026)
      const z=-.036+(.097-.01*rib+trim)*c+bulge
      rest.set([x,y,z],k*3)
      uv.setXY(k,a*.145,y<-.074?y:-.074+.178*(y+.074)/(top+.074))
      const fade=smooth(c,0,.52)*smooth(y,-.094,-.03)*(1-.65*smooth(y,.042,.109))
      if(fade===0)continue
      let total=0
      const list=[]
      clip.rest.forEach(([u,v,w],n)=>{
        const dist=(x-u)**2+(y-v)**2+(z-w)**2
        if(dist<anchors[n][0])anchors[n]=[dist,k*3]
        if(dist>.012)return
        const f=exp(-dist/.002)
        list.push(n*3,f)
        total+=f
      })
      for(let l=1;l<list.length;l+=2)list[l]*=fade/total
      weights.push([3*k,list])
    }
  }
  function animate(yaw,delta,show){
    root.rotation.y=yaw
    const a=pos.array
    a.set(rest)
    for(const [k,list] of weights){
      for(let i=0;i<list.length;i+=2){
        const n=list[i],w=list[i+1]
        a[k]+=w*delta[n];a[k+1]+=w*delta[n+1];a[k+2]+=w*delta[n+2]
      }
    }
    // Keep neighbouring rows ordered during compression. Leave the
    // measured trace untouched and constrain only the rendered textile.
    const stride=3*(nx+1)
    for(let i=0;i<=nx;i++){
      const first=i*3+1,last=first+stride*ny
      for(let k=last-stride;k>=first;k-=stride){
        const gap=(rest[k]-rest[k+stride])*.22
        a[k]=Math.max(a[k],a[k+stride]+gap)
      }
    }
    pos.needsUpdate=true
    geometry.computeVertexNormals()
    dots.visible=show
    if(show){
      anchors.forEach(([,k],i)=>dots.setMatrixAt(i,transform.makeTranslation(a[k],a[k+1],a[k+2])))
      dots.instanceMatrix.needsUpdate=true
    }
  }
  return {bind,animate}
}


