import assert from 'node:assert/strict'
import fs from 'node:fs'
import {textileLag,sampleCycle} from './knit.js'
import {chest} from './chest.js'
import * as T from './lib/three.module.min.js'

const folder=new URL('./clips/',import.meta.url)
const files=fs.readdirSync(folder).filter(name=>name.endsWith('.json'))
assert.equal(files.length,108)
const scene=new T.Scene(),model=chest(scene)
for(const name of files){
  const clip=JSON.parse(fs.readFileSync(new URL(name,folder)))
  const [motion,size,kind]=name.slice(0,-5).split('-')
  const id=['bra','sports','bikini','none'].indexOf(kind)
  const f=clip.frames
  assert.equal(f.length,{walk:64,run:40,jump:114}[motion])
  assert.deepEqual(sampleCycle(f,f.length),f[0])
  const lag=textileLag(f,id)
  const rotated=textileLag([...f.slice(1),f[0]],id)
  for(let i=0;i<f.length;i++){
    const mid=sampleCycle(f,i+.5)
    const prev=rotated[(i+f.length-1)%f.length]
    for(let j=0;j<f[i].length;j++){
      const next=f[(i+1)%f.length][j]
      assert.ok(mid[j]>=Math.min(f[i][j],next)-1e-12&&mid[j]<=Math.max(f[i][j],next)+1e-12)
      assert.ok(Math.abs(lag[i][j]-prev[j])<1e-12,name)
      assert.ok(Math.abs(lag[i][j])<=.012,name)
    }
  }
  if(motion!=='jump'||+size!==984.55)continue
  model.bind(clip,+size,kind)
  const render=i=>{
    model.animate(clip.poses[i][2],f[i],false,true,i)
    const a=scene.children[0].children[0].geometry.attributes.position.array
    assert.ok(a.every(Number.isFinite))
    return a.slice()
  }
  const a=render(56)
  assert.notDeepEqual(a,render(31))
  assert.deepEqual(a,render(56))
}
console.log('Passed loop checks for 108 clips and frame seeks for all four textiles.')
