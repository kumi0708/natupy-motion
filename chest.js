import {knit,textileLag,sampleCycle} from './knit.js?v=9'
import * as T from './lib/three.module.min.js'
const {sin,cos,PI,abs,exp,sqrt}=Math
const smooth=T.MathUtils.smoothstep
export function chest(scene){
  const root=new T.Group()
  scene.add(root)
  const nx=224,ny=88
  const geometry=new T.PlaneGeometry(1,1,nx,ny)
  const fabric=knit(geometry,nx,ny)
  const pos=geometry.attributes.position
  const rest=pos.array.slice(),uv=geometry.attributes.uv
  const textile=new T.MeshPhysicalMaterial({
    side:T.DoubleSide,roughness:.78,sheen:.54,sheenColor:0x6da6a9,sheenRoughness:.78
  })
  const style={value:0}
  textile.onBeforeCompile=shader=>{
    shader.uniforms.styleId=style
    shader.vertexShader='attribute vec2 response; varying vec2 loadState; varying vec2 cloth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloth=uv;loadState=response;')
    shader.fragmentShader='uniform float styleId; varying vec2 loadState; varying vec2 cloth;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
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
      float fade=1.-smoothstep(1.15,2.85,length(fwidth(weave)));
      c*=1.+fade*(.095*sin(weave.x+sin(weave.y))+.072*cos(weave.y*1.6-weave.x));
      c*=1.+(1.-band)*.13*cos(cloth.x*3400.);
      if (u<.022 && abs(y+.089)<.005){
        float wave=abs(y+.089-.003*sin(cloth.x*490.));
        c=mix(c,vec3(.46,.89,.79),1.-smoothstep(.00065,.001,wave));
      }
      // Height in metres, following the garment UVs through deformation.
      float ridge=.00045*(1.-smoothstep(.0003,.002,abs(hem-.003)));
      float yarn=.000037;
      if(styleId==1.){
        ridge+=.00038*exp(-s*s*180000.)+.00021*stitch*(1.-smoothstep(.00025,.0011,seam));
        ridge+=.00012*(1.-band)*cos(cloth.x*3400.)*fade;
        yarn=.000063;
      }
      if(styleId==0.){
        // Satin with a scalloped lace border and a curved lower seam.
        float arc=length(vec2((u-.088)*.85,y-.023))-.089;
        float top=.104-y;
        float border=top-.024-.004*cos(310.*u);
        c=mix(vec3(.23,.052,.102),vec3(.088,.015,.045),smoothstep(-.002,.002,arc));
        c*=.72+.28*smoothstep(0.,.003,abs(arc));
        float thread=1.-smoothstep(.00025,.00085,abs(abs(arc)-.0019));
        c+=vec3(.17,.075,.07)*thread*step(.33,fract((u+abs(y)*.24)*365.));
        float vine=abs(top-.013-.006*sin(310.*u));
        float petal=abs(length(vec2(sin(310.*u),90.*(top-.013)))-.79);
        float lace=max(1.-smoothstep(.0004,.0013,vine),1.-smoothstep(.035,.135,petal));
        c+=vec3(.28,.109,.11)*max(lace,1.-smoothstep(.00035,.0014,abs(border)));
        ridge+=.00020*lace+.00024*(1.-smoothstep(.0003,.0015,abs(border)));
        ridge+=.00016*thread-.00042*exp(-arc*arc*135000.);
        float pleat=sin(1530.*u+12.*sin(42.*y));
        ridge+=.00009*pleat*exp(-abs(arc)*122.)*fade;
        if(border<0.) c*=.84+.16*cos(1760.*u)*cos(1800.*y);
        if(hem<.003)c=vec3(.116,.023,.054);
      }else if(styleId==2.){
        // Two-tone printed swim knit with contrast binding.
        vec2 q=vec2(cloth.x+.21*y,y-.21*cloth.x)*29.;
        q.x+=.5*floor(q.y);
        vec2 f=fract(q)-.5;
        float flower=.235+.082*cos(5.*atan(f.y,f.x));
        float printMask=1.-smoothstep(flower-.026,flower+.026,length(f));
        c=mix(vec3(.015,.086,.275),vec3(.84,.76,.56),printMask);
        c=mix(c,vec3(.93,.23,.095),1.-smoothstep(.051,.088,length(f)));
        c=mix(c,vec3(.94,.29,.105),1.-smoothstep(.004,.005,hem));
        c*=.78+.22*smoothstep(0.,.0013,abs(hem-.006));
        ridge+=.00033*(1.-smoothstep(.0004,.002,abs(u-.008)));
        ridge-=.0002*(1.-smoothstep(.0002,.001,abs(hem-.006)));
        yarn=.000024;
        if(u<.008)c=vec3(.87,.22,.085);
      }else if(styleId==3.){
        c=vec3(.40,.419,.402)*(.945+.055*cos(1850.*u));
        c*=.85+.15*smoothstep(.0002,.001,abs(hem-.006));
        ridge+=.00011*cos(1850.*u)*(1.-smoothstep(1.1,2.5,fwidth(u)*1850.));
        yarn=.000078;
        if(hem<.004)c*=.73;
      }
      float knitHeight=sin(weave.x+.76*cos(weave.y))+.64*cos(weave.y+.58*sin(weave.x));
      ridge+=fade*yarn*knitHeight*(1.-.32*loadState.x);
      c*=1.+fade*.076*sin(weave.x+.65*cos(weave.y))*cos(weave.y);
      // The UVs travel with the stretch. Yarn highlights become clearer
      // under tension and the inside of a crease receives less light.
      c*=1.+.054*loadState.x+.23*clamp(loadState.y,-1.,0.);
      c+=vec3(.008)*loadState.x*fade*cos(weave.x+weave.y);
      if(!gl_FrontFacing)c*=.36;
      diffuseColor.rgb=c;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Surface gradient in view space, with a bounded slope at silhouettes.
      vec3 tx=dFdx(-vViewPosition), ty=dFdy(-vViewPosition);
      vec3 bx=cross(ty,normal),by=cross(normal,tx);
      float area=dot(tx,bx);
      vec3 gradient=(bx*dFdx(ridge)+by*dFdy(ridge))*sign(area)/max(abs(area),1e-10);
      normal=normalize(normal-gradient/(1.+length(gradient)*1.35));
    `).replace('#include <roughnessmap_fragment>' ,'#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.12*loadState.x-.035*loadState.y,.28,1.);')
  }
  const surface=new T.Mesh(geometry,textile)
  surface.castShadow=surface.receiveShadow=true
  surface.frustumCulled=false
  root.add(surface)
  // Satin ribbon tied to the moving centre panel.
  const ribbon=new T.Group()
  root.add(ribbon)
  const satin=new T.MeshPhysicalMaterial({color:0xb34d69,roughness:.42,side:T.DoubleSide,sheen:.55,sheenColor:0xffb1be})
  const tails=[]
  for(const sign of [-1,1]){
    const loop=new T.PlaneGeometry(1,1,32,4)
    const v=loop.attributes.position
    for(let i=0;i<v.count;i++){
      const t=(v.getX(i)+.5)*2*PI
      const reach=(1-cos(t))*.5
      v.setXYZ(i,sign*.018*reach,.005*reach+v.getY(i)*(.004+.008*reach),.004*sin(t)+.005*reach)
    }
    loop.computeVertexNormals()
    ribbon.add(new T.Mesh(loop,satin))
    const strip=new T.PlaneGeometry(.005,.019,4,16)
    const tail=new T.Mesh(strip,satin)
    strip.translate(0,-.0095,0)
    tail.position.set(sign*.001,0,.003)
    tails.push(tail)
    tail.rotation.z=sign*.58
    ribbon.add(tail)
  }
  const knot=new T.Mesh(new T.SphereGeometry(.0045,18,12),satin)
  knot.scale.x=.78
  ribbon.add(knot)
  for(const piece of ribbon.children)piece.castShadow=piece.receiveShadow=true
  const dotGeo=new T.SphereGeometry(.0025,12,8)
  const dots=new T.InstancedMesh(dotGeo,new T.MeshBasicMaterial({color:0xabffe0}),38)
  dots.frustumCulled=false
  root.add(dots)
  const transform=new T.Matrix4()
  let weights=[],anchors=[],lag=[],centerPoints=[]
  function bind(clip,volume,condition){
    const styles=['bra','sports','bikini','none']
    const id=styles.indexOf(condition)
    lag=textileLag(clip.frames,id)
    centerPoints=clip.rest.map(([x,y],i)=>({i,d:x*x+(y-.021)**2}))
      .sort((a,b)=>a.d-b.d).slice(0,2).map(p=>3*p.i+1)
    style.value=id
    ribbon.visible=id===0
    textile.roughness=[.51,.78,.45,.93][id]
    textile.sheenColor.setHex([0xffbfce,0x6da6a9,0xffdfac,0xbdb9b1][id])
    textile.sheen=[.72,.54,.28,.18][id]
    uv.needsUpdate=true
    weights=[]
    anchors=clip.rest.map(()=>[Infinity,0])
    const size=(volume/400)**.34
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const a=(i/nx-.5)*2*PI,h=1-j/ny,c=cos(a),k=j*(nx+1)+i
      const front=smooth(c,0,.75)
      const cup=exp(-(((abs(a)-.68)/.48)**2))
      const u=abs(a)*.145
      const top=[
        .004+.043*front+.045*cup-.023*exp(-((u/.029)**2))+.0014*cos(310*u),
        .032+.061*front+.016*cup,
        -.024+.041*front+.086*exp(-(((abs(a)-.63)/.47)**2)),
        .064+.027*front
      ][id]
      const bottom=[-.079-.007*cup,-.104,-.045-.028*front-.006*cup,-.107][id]
      const y=bottom+h*(top-bottom)
      const rib=1-smooth(y,-.075,-.04)
      const rim=Math.min(1-h,h)*(top-bottom)
      const trim=.0018*exp(-(((rim-.003)/.0025)**2))+(id===1?.0013:0)*exp(-(((y+.074)/.002)**2))
      const x=(.148-.013*rib+.004*(size-1)+trim)*sin(a)
      const radius=(sqrt(x*x+.00024)-.079)/(.068*size**.23)
      const center=[.003,.006,-.002,-.009][id]
      const vertical=(y-center)/(y>center?.088:.063)
      const d=radius**2+vertical**2
      const bulge=[.067,.052,.065,.063][id]*size*exp(-.91*d-.155*d*d)*smooth(c,0,.52)*smooth(y,-.084,-.026)
      const gather=id===2?.0024*cos(550*y+42*u)*exp(-u/.023):0
      const wrinkles=id===3?.0017*sin(161*y+19*a+sin(39*u))*smooth(abs(a),.58,1.5):0
      const bridge=id===1?.016*exp(-((x/.062)**2)-((y/.074)**2))*front:0
      const z=-.036+(.097-.01*rib+trim+wrinkles)*c+bulge+bridge+gather
      rest.set([x,y,z],k*3)
      uv.setXY(k,a*.145,id===1?(y<-.074?y:-.074+.178*(y+.074)/(top+.074)):.208*h-.104)
      const fade=smooth(c,0,.52)*smooth(y,-.094,-.03)*(1-.65*smooth(y,.042,.109))
      if(fade===0)continue
      let total=0
      const list=[]
      clip.rest.forEach(([u,v,w],n)=>{
        const dist=(x-u)**2+(y-v)**2+(z-w)**2
        if(dist<anchors[n][0])anchors[n]=[dist,k*3]
        if(dist>.012)return
        // Localise each side near the cup while keeping the bridge continuous.
        const across=smooth(abs(x),.002,.034)
        const f=exp(-dist/.00155)*(x*u<0?1-.94*across:1)*(1-smooth(dist,.008,.012))
        list.push(n*3,f)
        total+=f
      })
      for(let l=1;l<list.length;l+=2)list[l]*=fade/total
      // Stitched edges and the lower band hold position more firmly.
      const free=smooth(rim,.003,.031)*smooth(y,-.081,-.036)
      const slip=free*[.47,.21,.55,.78][id]*(.5+.5*smooth(u,.02,.135))
      weights.push([3*k,list,slip])
    }
    fabric.fit(rest,id)
  }
  function animate(yaw,delta,show,detail=true,time=0){
    root.rotation.y=yaw
    const a=pos.array
    a.set(rest)
    const delayed=sampleCycle(lag,time)
    for(const [k,list,slip] of weights){
      let dx=0,dy=0,dz=0
      for(let i=0;i<list.length;i+=2){
        const n=list[i],w=list[i+1]
        a[k]+=w*delta[n];a[k+1]+=w*delta[n+1];a[k+2]+=w*delta[n+2]
        if(detail){
          dx+=w*delayed[n]
          dy+=w*delayed[n+1]
          dz+=w*delayed[n+2]
        }
      }
      a[k]+=slip*dx
      a[k+1]+=slip*dy
      a[k+2]+=.32*slip*dz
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
    if(detail)fabric.deform()
    else fabric.reset()
    pos.needsUpdate=true
    geometry.computeVertexNormals()
    if(ribbon.visible){
      const center=3*(7*(nx+1)+nx/2)
      ribbon.position.fromArray(a,center)
      ribbon.position.z+=.005
      // Let the free ends curl outward when the centre panel decelerates.
      for(const tail of tails){
        const strip=tail.geometry.attributes.position
        const side=Math.sign(tail.position.x)
        const bend=detail?(delayed[centerPoints[0]]+delayed[centerPoints[1]])* .24:0
        for(let i=0;i<strip.count;i++){
          const t=Math.floor(i/5)/16
          strip.setZ(i,t*t*(.0035+side*.00065+bend)+.001*sin(5*t)+strip.getX(i)*t*.28*side)
        }
        strip.needsUpdate=true
        tail.geometry.computeVertexNormals()
      }
      const left=center-9,right=center+9
      ribbon.rotation.z=Math.atan2(a[right+1]-a[left+1],a[right]-a[left])
      ribbon.rotation.y=-Math.atan2(a[right+2]-a[left+2],a[right]-a[left])
    }
    dots.visible=show
    if(show){
      anchors.forEach(([,k],i)=>dots.setMatrixAt(i,transform.makeTranslation(a[k],a[k+1],a[k+2])))
      dots.instanceMatrix.needsUpdate=true
    }
  }
  return {bind,animate}
}


