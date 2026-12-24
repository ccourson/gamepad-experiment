// Pure, reusable input math. No DOM, network, or hardware permissions.
export const STANDARD_BUTTONS=['South (Cross / A)','East (Circle / B)','West (Square / X)','North (Triangle / Y)','L1 / LB','R1 / RB','L2 / LT','R2 / RT','Select / Back','Start','L3','R3','D-pad up','D-pad down','D-pad left','D-pad right','Home'];
export const STANDARD_AXES=['Left X','Left Y','Right X','Right Y'];
export const PHYSICAL=['Cross / South','Circle / East','Square / West','Triangle / North','L1 / LB','R1 / RB','L2 / LT','R2 / RT','Select / Back','Start','L3','R3','D-pad up','D-pad down','D-pad left','D-pad right','Home','Left stick right','Left stick down','Right stick right','Right stick down','Mode'];
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,Number.isFinite(v)?v:0));
export function deadzone(value,zone=.12){
  const v=clamp(value,-1,1),z=clamp(zone,0,.99),n=Math.abs(v);
  return n<=z?0:Math.sign(v)*(n-z)/(1-z);
}
export function readPad(p){
  return {index:p.index,id:String(p.id),mapping:p.mapping||'',timestamp:p.timestamp,
    axes:Array.from(p.axes,v=>Number.isFinite(v)?v:0),
    buttons:Array.from(p.buttons,b=>({value:clamp(b.value,0,1),pressed:!!b.pressed,touched:!!b.touched}))};
}
export function makeStats(p){
  return {min:[...p.axes],max:[...p.axes],idle:p.axes.map(()=>null),labels:{},skipped:[],mode:'unspecified',note:'',peak:p.buttons.map(b=>b.value),seen:p.buttons.map(b=>b.pressed)};
}
export function updateStats(p,s){
  p.axes.forEach((v,i)=>{s.min[i]=Math.min(s.min[i]??v,v);s.max[i]=Math.max(s.max[i]??v,v);});
  p.buttons.forEach((b,i)=>{s.peak[i]=Math.max(s.peak[i]??0,b.value);s.seen[i]=s.seen[i]||b.pressed;});
}
export function resetRanges(p,s){
  const fresh=makeStats(p);s.min=fresh.min;s.max=fresh.max;s.peak=fresh.peak;s.seen=fresh.seen;
}
// Observe deviations from a deliberately captured baseline; ambiguous analog
// combinations are not guessed. Record raw idle and captured values for hats/triggers.
export function detectInput(base,p,threshold=.45){
  const candidates=[];
  p.buttons.forEach((b,i)=>{
    const prev=base.buttons[i];
    if(prev&&((b.pressed&&!prev.pressed)||b.value-prev.value>=threshold))
      candidates.push({kind:'button',index:i,idle:prev.value,value:b.value,pressed:b.pressed});
  });
  p.axes.forEach((v,i)=>{
    const old=base.axes[i];
    if(Number.isFinite(old)&&Math.abs(v-old)>=threshold)candidates.push({kind:'axis',index:i,idle:old,value:v,direction:Math.sign(v-old)});
  });
  return candidates;
}
// Progress in physical order, ignoring recorded and explicitly skipped controls.
export function nextPhysical(current,labels,skipped){
  const start=PHYSICAL.indexOf(current);
  for(let offset=1;offset<=PHYSICAL.length;offset++){
    const name=PHYSICAL[(start+offset)%PHYSICAL.length];
    if(!Object.hasOwn(labels,name)&&!skipped.includes(name))return name;
  }
  return null;
}
export function makeReport(p,s,zone,environment){
  return {schema:1,experiment:'gamepad-experiment',version:'0.1.1',environment,
    device:{index:p.index,id:p.id,mapping:p.mapping||null,buttonCount:p.buttons.length,axisCount:p.axes.length},deadzone:zone,measurement:{mode:s.mode,note:s.note},
    axes:p.axes.map((raw,i)=>({index:i,raw,filtered:deadzone(raw,zone),min:s.min[i],max:s.max[i],idle:s.idle[i]})),
    buttons:p.buttons.map((b,i)=>({index:i,...b,peak:s.peak[i],everPressed:!!s.seen[i]})),physicalControls:s.labels,skippedControls:[...s.skipped]};
}
