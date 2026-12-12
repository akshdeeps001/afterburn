import assert from 'node:assert/strict'
import {Run} from '../src/drive.js'
import {routes,simulate,input,dt} from './bench.mjs'

for(const track of routes){
  const p=track.id
  for(const policy of ['W','W+boost','smart']){
   const {summary,r}=simulate(p,policy)
   assert.equal(r.complete,true,track.t.name+' did not finish')
   assert.equal(summary.reset,0,'Unexpected reset')
   if(policy==='smart')assert.equal(r.place,1)
   console.log(track.t.name,policy,summary.finish+'s',summary.pos+'/6')
  }
}
const run=new Run(routes[0],1,()=>{})
const neutral={...input,throttle:0}
run.jump(neutral)
assert.ok(run.air)
for(let i=0;i<30;i++)run.step(neutral,dt)
run.jump(neutral)
assert.equal(run.canFlip,false)
let height=0
for(let i=0;i<230;i++){
 run.step(neutral,dt)
 height=Math.max(height,run.y-run.ground)
}
assert.ok(height>5&&!run.air)
run.jump(input)
for(let i=0;i<24;i++)run.step(input,dt)
run.jump(input)
assert.equal(run.tricks,1)
assert.ok(run.flip>0)
for(let i=0;i<150;i++)run.step({...input,boost:true},dt)
assert.ok(run.fuel<100)
assert.ok(run.speed>30)
run.recover()
assert.equal(run.speed,0)
assert.equal(run.air,false)
console.log('All driving checks passed.')
