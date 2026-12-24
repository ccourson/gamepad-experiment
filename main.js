import {STANDARD_BUTTONS,STANDARD_AXES,PHYSICAL,clamp,deadzone,readPad,makeStats,updateStats,resetRanges,detectInput,nextPhysical,makeReport} from './gamepad.mjs';
import {drawDiagram} from './diagram.js';
const $=id=>document.getElementById(id);
const element=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const fmt=v=>Number.isFinite(v)?(Math.abs(v)<.0005?0:v).toFixed(3):'—';
const stamp=()=>new Date().toLocaleTimeString();
const devices=new Map(),stats=new Map(),logs=[];
let selected=null,current=null,axisViews=[],buttonViews=[],lastLogged=null,armed=null,signature='',zone=.12,lastFrame=0,hz=0,lastPaint=0,lastPoll=0,error='';
PHYSICAL.forEach(name=>$('physical').append(new Option(name,name)));
$('secure').textContent=window.isSecureContext?'Yes':'No';
function setText(id,text){const e=$(id);if(e.textContent!==text)e.textContent=text;}
function status(state,text){if($('status').dataset.state!==state)$('status').dataset.state=state;setText('status-text',text);}
function feedback(text){$('feedback').textContent=text;}
function log(text){
  logs.unshift({time:stamp(),text});if(logs.length>30)logs.pop();
  $('log').replaceChildren(...logs.map(l=>{const li=element('li');li.append(element('time',null,l.time),document.createTextNode(l.text));return li;}));
}
function clearLog(){logs.length=0;$('log').replaceChildren(element('li','muted','No activity yet.'));}
function cancelCapture(message='Choose a physical control, arm capture, then move only that control.'){
  armed=null;$('capture').textContent='Arm capture';$('capture-status').textContent=message;
}
function statsFor(p){
  const key=p.index,old=stats.get(key);
  if(!old||old.id!==p.id||old.mapping!==p.mapping||old.axes!==p.axes.length||old.buttons!==p.buttons.length)
    stats.set(key,{id:p.id,mapping:p.mapping,axes:p.axes.length,buttons:p.buttons.length,data:makeStats(p)});
  return stats.get(key).data;
}
function refreshDevices(pads){
  const key=pads.map(p=>[p.index,p.id,p.mapping,p.axes.length,p.buttons.length]).map(v=>JSON.stringify(v)).join('|');
  if(key===signature)return;
  signature=key;
  const active=new Set(pads.map(p=>p.index));
  for(const i of devices.keys())if(!active.has(i)){log('Controller '+i+' disconnected');stats.delete(i);}
  for(const p of pads)if(!devices.has(p.index))log('Controller '+p.index+' connected: '+p.id);
  devices.clear();pads.forEach(p=>devices.set(p.index,p));
  const select=$('device');
  select.replaceChildren();
  if(!pads.length){select.add(new Option('No controllers detected',''));selected=null;}
  else{
    pads.forEach(p=>select.add(new Option('#'+p.index+' · '+p.id,p.index)));
    if(!active.has(selected))selected=pads[0].index;
    select.value=String(selected);
  }
  select.disabled=!pads.length;$('count').textContent=pads.length;
  switchPad(pads.find(p=>p.index===selected)||null);
}
function switchPad(p){
  current=p;lastLogged=null;axisViews=[];buttonViews=[];feedback('');cancelCapture();
  $('device-id').textContent=p?p.id:'Plug in your USB receiver, turn on the controller, and press any button.';
  for(const id of ['copy','download','reset','idle','capture','skip','clear-map','mode','note','new-session'])$(id).disabled=!p;
  $('mapping').textContent=p?(p.mapping||'Raw'):'—';
  $('button-count').textContent=p?.buttons.length??'—';$('axis-count').textContent=p?.axes.length??'—';
  $('axes-body').replaceChildren();$('buttons-grid').replaceChildren();
  $('axes-empty').hidden=!!p?.axes.length;$('buttons-empty').hidden=!!p?.buttons.length;
  $('layout-label').textContent=p?.mapping==='standard'?'Live · standard mapping':p?'Raw mapping':'Standard layout reference';
  $('layout-note').textContent=p?.mapping==='standard'?'Standard labels are assigned by the browser; they may differ from labels printed on your controller.':p?'This controller is not standard-mapped. Use the raw tables and physical control capture.':'The diagram becomes live when a standard-mapped gamepad connects.';
  if(p){
    const s=statsFor(p);$('mode').value=s.mode;$('note').value=s.note;
    $('physical').value=nextPhysical(null,s.labels,s.skipped)??PHYSICAL[0];
    p.axes.forEach((_,i)=>{
      const tr=element('tr'),id=element('td',null,'A'+i),raw=element('td'),value=element('span'),track=element('div','axis-track'),fill=element('i','axis-fill');
      if(p.mapping==='standard'&&STANDARD_AXES[i])id.append(element('span','axis-name',STANDARD_AXES[i]));
      track.append(fill);raw.append(value,track);
      const filtered=element('td'),range=element('td'),idle=element('td');
      tr.append(id,raw,filtered,range,idle);$('axes-body').append(tr);
      axisViews.push({value,fill,filtered,range,idle});
    });
    p.buttons.forEach((_,i)=>{
      const tile=element('div','button-tile'),name=element('span','button-label',p.mapping==='standard'?STANDARD_BUTTONS[i]||'Extra':'Raw input'),
      value=element('output'),bar=element('div','button-meter'),fill=element('i'),state=element('span','button-state');
      bar.append(fill);tile.append(element('strong',null,'B'+i),name,value,bar,state);$('buttons-grid').append(tile);
      buttonViews.push({tile,value,fill,state});
    });
  }
  if(!p){$('mode').value='unspecified';$('note').value='';$('physical').value=PHYSICAL[0];}
  $('pressed-count').textContent=p?'0 pressed':'No input';renderLabels();drawDiagram($('diagram'),p,zone,deadzone);
}
function renderLabels(){
  const s=current?statsFor(current):null;
  const entries=s?PHYSICAL.filter(name=>Object.hasOwn(s.labels,name)||s.skipped.includes(name)):[];
  $('labels-empty').hidden=entries.length>0;$('labels').replaceChildren();
  for(const name of entries){
    const v=s.labels[name],tr=element('tr'),del=element('button',null,'Remove');
    del.type='button';del.setAttribute('aria-label','Remove '+name);
    del.onclick=()=>{delete s.labels[name];s.skipped=s.skipped.filter(v=>v!==name);renderLabels();};
    const info=v?describe(v):'Skipped / not present';
    const td=element('td');td.append(del);tr.append(element('td',null,name),element('td',v?'':'muted',info),td);$('labels').append(tr);
  }
}
function describe(v){return (v.kind==='axis'?'A':'B')+v.index+' · '+fmt(v.idle)+' → '+fmt(v.value);}
function advanceControl(name,s,message){
  const next=nextPhysical(name,s.labels,s.skipped);
  if(next){$('physical').value=next;cancelCapture(message+' · Next: '+next);}
  else cancelCapture(message+' · All controls captured or skipped. Download the report.');
}
function acceptLabel(v){
  if(!armed||!current)return;
  const name=armed.name,s=statsFor(current);
  s.labels[name]=v;s.skipped=s.skipped.filter(v=>v!==name);
  advanceControl(name,s,'Captured '+name+': '+describe(v));
  renderLabels();log('Label: '+name+' = '+describe(v));
}
function checkCapture(p){
  if(!armed||armed.waiting)return;
  const choices=detectInput(armed.base,p);if(!choices.length)return;
  if(choices.length===1){acceptLabel(choices[0]);return;}
  armed.waiting=true;
  const text=element('span',null,'Multiple changes detected. Choose the correct input for '+armed.name+':');
  const select=element('select');select.setAttribute('aria-label','Detected inputs');
  choices.forEach((v,i)=>select.add(new Option(describe(v),i)));
  const use=element('button',null,'Use selected input');use.onclick=()=>acceptLabel(choices[Number(select.value)]);
  $('capture-status').replaceChildren(text,select,use);
}
function trackLog(p){
  if(!lastLogged){lastLogged={axes:[...p.axes],buttons:p.buttons.map(b=>b.pressed)};return;}
  p.buttons.forEach((b,i)=>{if(b.pressed!==lastLogged.buttons[i]){log('B'+i+(b.pressed?' pressed':' released')+' ('+fmt(b.value)+')');lastLogged.buttons[i]=b.pressed;}});
  p.axes.forEach((v,i)=>{if(Math.abs(v-lastLogged.axes[i])>=.15){log('A'+i+' '+fmt(v));lastLogged.axes[i]=v;}});
}
function paint(p){
  const s=statsFor(p);
  p.axes.forEach((v,i)=>{
    const a=axisViews[i];if(!a)return;
    a.value.textContent=fmt(v);a.filtered.textContent=fmt(deadzone(v,zone));a.range.textContent=fmt(s.min[i])+' / '+fmt(s.max[i]);a.idle.textContent=fmt(s.idle[i]);
    const barValue=clamp(v,-1,1);a.fill.style.left=(barValue<0?50+50*barValue:50)+'%';a.fill.style.width=(50*Math.abs(barValue))+'%';
  });
  let pressed=0;
  p.buttons.forEach((b,i)=>{
    const view=buttonViews[i];if(!view)return;
    view.tile.dataset.pressed=b.pressed;view.value.textContent=fmt(b.value);view.fill.style.width=(b.value*100)+'%';
    view.state.textContent=b.pressed?'PRESSED':b.touched?'TOUCHED':s.seen[i]?'TESTED':'RELEASED';if(b.pressed)pressed++;
  });
  $('pressed-count').textContent=pressed+' pressed · '+s.seen.filter(Boolean).length+'/'+p.buttons.length+' tested';
  drawDiagram($('diagram'),p,zone,deadzone);
}
function read(){
  if(typeof navigator.getGamepads!=='function'){error='Gamepad API unavailable';return [];}
  try{error='';return Array.from(navigator.getGamepads()).filter(p=>p?.connected).map(readPad);}
  catch(e){error='Gamepad access blocked: '+e.name;return [];}
}
function frame(now){
  const dt=now-lastFrame;lastFrame=now;if(dt>0&&dt<1000)hz=hz?hz*.92+.08*1000/dt:1000/dt;
  const pads=read();refreshDevices(pads);
  if(error){status('error',error);setText('notice','Open in Chrome or Edge over HTTPS or localhost. If embedded, open the page directly.');}
  else if(!pads.length){status('waiting','Waiting for controller');setText('notice','Keep this tab focused, connect the USB receiver, power on the controller and press a button.');}
  else{status('connected',pads.length+' controller'+(pads.length===1?'':'s')+' connected');setText('notice','Input stays in this browser. Select a controller to inspect it; connect additional receivers to compare.');}
  if(now-lastPoll>300){$('poll').textContent=document.hidden?'Paused':Math.round(hz)+' Hz';lastPoll=now;}
  for(const p of pads)updateStats(p,statsFor(p));
  current=pads.find(p=>p.index===selected)||null;
  if(current){
    checkCapture(current);trackLog(current);
    if(now-lastPaint>=33){paint(current);lastPaint=now;}
  }
  requestAnimationFrame(frame);
}
$('device').onchange=()=>{selected=Number($('device').value);switchPad(read().find(p=>p.index===selected)||null);};
$('deadzone').oninput=()=>{zone=Number($('deadzone').value)/100;$('deadzone-value').value=Math.round(zone*100)+'%';if(current)paint(current);else drawDiagram($('diagram'),null,zone,deadzone);};
$('reset').onclick=()=>{if(current){resetRanges(current,statsFor(current));paint(current);feedback('Observed ranges and button test history reset.');}};
$('idle').onclick=()=>{if(current){statsFor(current).idle=[...current.axes];paint(current);feedback('Idle axis values captured.');}};
$('capture').onclick=()=>{
  if(armed){cancelCapture('Capture canceled.');return;}
  if(!current)return;
  armed={name:$('physical').value,base:current,waiting:false};$('capture').textContent='Cancel';
  $('capture-status').textContent='Listening for '+armed.name+' — move or press only that control.';
};
$('physical').onchange=()=>{if(armed)cancelCapture('Control changed. Arm capture again.');};
$('skip').onclick=()=>{
  if(!current)return;
  const name=$('physical').value,s=statsFor(current);
  delete s.labels[name];if(!s.skipped.includes(name))s.skipped.push(name);
  advanceControl(name,s,'Skipped '+name);renderLabels();
};
$('clear-map').onclick=()=>{if(current){const s=statsFor(current);s.labels={};s.skipped=[];$('physical').value=PHYSICAL[0];cancelCapture('Physical labels cleared.');renderLabels();}};
$('mode').onchange=()=>{if(current)statsFor(current).mode=$('mode').value;};
$('note').oninput=()=>{if(current)statsFor(current).note=$('note').value;};
$('new-session').onclick=()=>{
  if(!current)return;
  if(!confirm('Start a fresh measurement for this controller? Download the current report first if you want to keep it. Captured labels, ranges and idle readings will be cleared.'))return;
  const record=stats.get(current.index),old=statsFor(current);
  record.data=makeStats(current);record.data.mode=old.mode;record.data.note=old.note;
  switchPad(current);paint(current);feedback('Fresh measurement started. Release all controls and capture idle.');
};
$('clear-log').onclick=clearLog;
function report(){
  return current?JSON.stringify(makeReport(current,statsFor(current),zone,{userAgent:navigator.userAgent,secureContext:window.isSecureContext,origin:location.origin,capturedAt:new Date().toISOString()}),null,2):null;
}
$('copy').onclick=async()=>{
  const text=report();if(!text)return;
  try{await navigator.clipboard.writeText(text);feedback('JSON report copied to clipboard.');}
  catch{feedback('Clipboard unavailable here. Use Download JSON instead.');}
};
$('download').onclick=()=>{
  const text=report();if(!text)return;
  const url=URL.createObjectURL(new Blob([text+'\n'],{type:'application/json'})),a=element('a');a.href=url;a.download='gamepad-'+current.index+(statsFor(current).mode==='unspecified'?'':'-'+statsFor(current).mode)+'-report.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);feedback('Report downloaded.');
};
drawDiagram($('diagram'),null,zone,deadzone);requestAnimationFrame(frame);
