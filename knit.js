import * as T from './lib/three.module.min.js'

// Warp and weft strains from chords spanning several mesh edges.
// All distances are metres. Tune the knit separately from the motion model.
const fabrics=[
  // initial tension, fold height, wavelength, lateral contraction
  [.026,.0029,.022,.19],
  [.050,.0018,.028,.28],
  [.018,.0031,.020,.22],
  [.006,.0038,.026,.13]
]
const {sin,cos,abs,sqrt}=Math
const smooth=T.MathUtils.smoothstep
function chord(a,k,d){
  const x=a[k+d]-a[k-d], y=a[k+d+1]-a[k-d+1], z=a[k+d+2]-a[k-d+2]
  return sqrt(x*x+y*y+z*z)
}

// A damped response sampled at the clip rate, independent of display FPS.
// Solve on a periodic history so frame zero has the same state after a seek.
export function textileLag(frames,id){
  const seconds=[.038,.021,.046,.064][id]
  const decay=Math.exp(-1/(60*seconds))
  const count=frames.length
  const norm=(1-decay)/(1-decay**count)
  const state=new Float64Array(frames[0].length)
  for(let i=0;i<count;i++){
    const weight=norm*decay**i
    const previous=frames[count-1-i]
    for(let j=0;j<state.length;j++)state[j]+=weight*previous[j]
  }
  return frames.map(frame=>frame.map((x,j)=>{
    state[j]=state[j]*decay+(1-decay)*x
    // Limit slip at high acceleration, particularly at landing.
    return .012*Math.tanh((state[j]-x)/.012)
  }))
}

export function knit(geometry,nx,ny){
  const pos=geometry.attributes.position
  const response=new T.BufferAttribute(new Float32Array(2*pos.count),2)
  geometry.setAttribute('response',response)
  const row=3*(nx+1)
  const nodes=[]
  const offsets=new Float32Array(pos.count)
  let tension,contraction
  function fit(rest,id){
    nodes.length=0
    const [preload,height,period,poisson]=fabrics[id]
    tension=preload
    contraction=poisson
    response.array.fill(0)
    for(let j=3;j<ny-2;j++)for(let i=2;i<nx-1;i++){
      const v=j*(nx+1)+i,k=3*v
      const u=geometry.attributes.uv.getX(v),y=rest[k+1]
      const s=abs(u)
      if(s>.258)continue
      const edge=smooth(Math.min(j,ny-j),3,10)*(1-smooth(s,.205,.258))
      const side=smooth(s,.071,.172)
      const support=id===1?smooth(y,-.079,-.054):1
      const t=geometry.attributes.uv.getY(v)
      const line=id===0?abs(Math.hypot((s-.088)*.85,t-.023)-.089):
        id===1?abs(s-.158+.036*cos(17*(t+.025))):
        id===2?abs(s-.008):1
      const binding=.22+.78*smooth(line,.001,.009)
      const seam=.45+.55*Math.max(side,1-smooth(s,.01,.062),smooth(abs(y),.015,.06))
      // Curved creases fan out from the cup seams. Phase is fixed to the
      // material so a replay or a reverse scrub returns the same folds.
      const w=2*Math.PI/period
      const vertical=w*(y+.023*cos(s*23)+.003*sin(46*u+29*y))
      const across=w*(s+.29*y+.006*sin(49*y+12*u))
      nodes.push({v,k,edge:height*edge*seam*support*binding,vertical,across,
        x:1/chord(rest,k,6),y:1/chord(rest,k,3*row),
        d1:1/chord(rest,k,6+3*row),d2:1/chord(rest,k,6-3*row)})
    }
  }
  function deform(){
    const a=pos.array
    // Sample the entire smooth surface before moving any vertex.
    for(let i=0;i<nodes.length;i++){
      const n=nodes[i],k=n.k
      const ex=chord(a,k,6)*n.x-1, ey=chord(a,k,3*row)*n.y-1
      const shear=chord(a,k,6+3*row)*n.d1-chord(a,k,6-3*row)*n.d2
      const slackX=smooth(-ex-contraction*ey,tension,.235)
      const slackY=smooth(-ey-contraction*ex,tension,.29)
      const pull=smooth(Math.max(ex,ey),.01,.44)
      const v=n.vertical+1.3*shear, h=n.across-.94*shear
      const folds=slackY*(sin(v)+.23*sin(2*v+.5))+
        slackX*(.75*sin(h)+.18*cos(2*h))+
        .38*smooth(abs(shear),.035,.35)*sin(.77*v+.58*h)
      const offset=n.edge*folds*(1-.47*pull)
      offsets[n.v]=offset
      response.setXY(n.v,pull,offset*310)
    }
    response.needsUpdate=true
    for(let i=0;i<nodes.length;i++){
      const {k,v}=nodes[i]
      const d=offsets[v]
      if(!d)continue
      // Outward normal in the current pose, before adding the ridges.
      const x=a[k+3]-a[k-3],y=a[k+4]-a[k-2],z=a[k+5]-a[k-1]
      const X=a[k-row]-a[k+row],Y=a[k-row+1]-a[k+row+1],Z=a[k-row+2]-a[k+row+2]
      const p=y*Z-z*Y,q=z*X-x*Z,r=x*Y-y*X
      const scale=d/Math.max(1e-9,sqrt(p*p+q*q+r*r))
      offsets[v]=scale
      normals[k]=p;normals[k+1]=q;normals[k+2]=r
    }
    for(let i=0;i<nodes.length;i++){
      const {k,v}=nodes[i],scale=offsets[v]
      if(!scale)continue
      a[k]+=scale*normals[k]
      a[k+1]+=scale*normals[k+1]
      a[k+2]+=scale*normals[k+2]
    }
  }
  const normals=new Float32Array(pos.array.length)
  function reset(){
    response.array.fill(0)
    response.needsUpdate=true
  }
  return {fit,deform,reset}
}
