import test from 'node:test';
import assert from 'node:assert/strict';
import {deadzone,readPad,makeStats,updateStats,resetRanges,detectInput,makeReport} from '../gamepad.mjs';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
function pad(axes=[0,0,-1,0],values=[0,0],mapping=''){
  return readPad({id:'Generic receiver',index:2,mapping,timestamp:123,axes,
    buttons:values.map(v=>({value:v,pressed:v>.5,touched:v>0}))});
}
test('dead zone is continuous, signed, rescaled, bounded and preserves full deflection',()=>{
  assert.equal(deadzone(0),0);assert.equal(deadzone(.12),0);assert.equal(deadzone(-.1),0);
  near(deadzone(.56),.5);near(deadzone(-.56),-.5);assert.equal(deadzone(1),1);assert.equal(deadzone(-1),-1);
  assert.equal(deadzone(2),1);assert.equal(deadzone(NaN),0);assert.equal(deadzone(.5,0),.5);
});
test('snapshot preserves indexes, values, mapping and extended raw axis readings',()=>{
  const p=pad([-.125,1,3.28],[.37,1],'standard');
  assert.equal(p.index,2);assert.equal(p.mapping,'standard');assert.deepEqual(p.axes,[-.125,1,3.28]);
  assert.deepEqual(p.buttons,[{value:.37,pressed:false,touched:true},{value:1,pressed:true,touched:true}]);
});
test('observed ranges, analog button maxima and idle samples remain distinct',()=>{
  const first=pad(),s=makeStats(first);
  s.idle=[...first.axes];s.labels.Start={kind:'button',index:1,idle:0,value:1};
  updateStats(pad([.9,-.7,1,0],[.75,1]),s);
  updateStats(pad([-.4,.6,-.5,0],[.1,0]),s);
  assert.deepEqual(s.min,[-.4,-.7,-1,0]);assert.deepEqual(s.max,[.9,.6,1,0]);
  assert.deepEqual(s.peak,[.75,1]);assert.deepEqual(s.seen,[true,true]);
  resetRanges(first,s);assert.deepEqual(s.min,first.axes);assert.deepEqual(s.idle,first.axes);
  assert.ok(s.labels.Start);
});
test('capture detects digital presses, analog triggers, inverted axes and ambiguous combinations',()=>{
  const base=pad();
  assert.deepEqual(detectInput(base,pad([.04,-.07,-1,0],[.02,0])),[]);
  assert.deepEqual(detectInput(base,pad(base.axes,[1,0])),[{kind:'button',index:0,idle:0,value:1,pressed:true}]);
  assert.deepEqual(detectInput(base,pad([0,0,0,0])),[{kind:'axis',index:2,idle:-1,value:0,direction:1}]);
  const inverted=detectInput(base,pad([-.8,0,-1,0]));
  assert.equal(inverted[0].direction,-1);assert.equal(inverted[0].index,0);
  assert.equal(detectInput(base,pad([.7,.6,-1,0],[0,1])).length,3);
});
test('diagnostic report is JSON data with raw and processed readings and captured labels',()=>{
  const p=pad([.56,-.3,-1,0],[.75,0]),s=makeStats(p);s.idle=[0,0,-1,0];s.labels['Left stick right']={kind:'axis',index:0,idle:0,value:.56,direction:1};
  const r=JSON.parse(JSON.stringify(makeReport(p,s,.12,{secureContext:true})));
  assert.equal(r.device.mapping,null);assert.equal(r.axes[0].raw,.56);near(r.axes[0].filtered,.5);assert.equal(r.buttons[0].peak,.75);
  assert.equal(r.physicalControls['Left stick right'].index,0);
});

test('capture progression skips missing Home and continues to sticks and Mode',async()=>{
  const {PHYSICAL,nextPhysical}=await import('../gamepad.mjs');
  const labels={};
  // Earlier gaps should not interrupt progression through the current run.
  assert.equal(nextPhysical('Home',labels,['Home']),'Left stick right');
  assert.equal(nextPhysical('Right stick down',labels,['Home']),'Mode');
  PHYSICAL.filter(x=>!['Home','Mode'].includes(x)).forEach(x=>labels[x]={kind:'button',index:0});
  assert.equal(nextPhysical('Right stick down',labels,['Home']),'Mode');
  labels.Mode={kind:'button',index:12};
  assert.equal(nextPhysical('Mode',labels,['Home']),null);
});

test('report carries explicitly skipped controls, user-observed mode and session note separately',()=>{
  const p=pad(),s=makeStats(p);s.skipped=['Home'];s.mode='digital';s.note='Original receiver';
  s.labels.Mode={kind:'button',index:12,idle:0,value:1};
  const r=makeReport(p,s,.12,{});
  assert.deepEqual(r.skippedControls,['Home']);
  assert.equal(r.physicalControls.Mode.index,12);
  assert.deepEqual(r.measurement,{mode:'digital',note:'Original receiver'});
});
