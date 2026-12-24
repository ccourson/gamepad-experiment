// Functional drawing of the browser's standard mapping, not a hardware model.
export function drawDiagram(canvas,p,zone,deadzone){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const standard=p?.mapping==='standard',buttons=standard?p.buttons:[],axes=standard?p.axes:[];
  const active='#65dcc6',muted='#7890a6',line='#536d83',base='#25394c',light='#d5e4ee';
  const down=i=>buttons[i]?.pressed||buttons[i]?.value>.05;
  function rounded(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
  function text(s,x,y,c=light,size=13){ctx.fillStyle=c;ctx.font='600 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,x,y);}
  function circle(x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=2;ctx.strokeStyle=stroke;ctx.stroke();}}
  function key(x,y,i,label,r=17){circle(x,y,r,down(i)?active:'#122131',down(i)?active:line);text(label,x,y,down(i)?'#081e23':light,13);}
  function shoulder(x,y,i,label){rounded(x,y,136,27,8,down(i)?active:base,line);const v=buttons[i]?.value??0;if(v>0&&v<1)rounded(x,y,136*v,27,8,'#3a8f8b');text(label,x+68,y+13,down(i)?'#0a2024':light,12);}
  shoulder(103,30,6,'L2 / '+(buttons[6]?.value??0).toFixed(2));shoulder(481,30,7,'R2 / '+(buttons[7]?.value??0).toFixed(2));
  shoulder(103,61,4,'L1');shoulder(481,61,5,'R1');
  // Controller silhouette: rounded shoulders, grips, central deck.
  ctx.beginPath();ctx.moveTo(135,90);ctx.bezierCurveTo(80,89,69,133,53,202);ctx.bezierCurveTo(40,256,28,342,69,355);ctx.bezierCurveTo(89,364,106,343,129,318);ctx.lineTo(213,247);ctx.lineTo(507,247);ctx.lineTo(591,318);ctx.bezierCurveTo(614,343,631,364,651,355);ctx.bezierCurveTo(692,342,680,256,667,202);ctx.bezierCurveTo(651,133,640,89,585,90);ctx.closePath();ctx.fillStyle='#30485d';ctx.fill();ctx.strokeStyle=line;ctx.lineWidth=3;ctx.stroke();
  rounded(257,103,206,61,12,'#172637','#435e73');text('STANDARD',360,123,muted,13);text('GAMEPAD',360,145,light,15);
  rounded(268,173,62,22,7,down(8)?active:'#192a3a',line);text('SELECT',299,184,down(8)?'#0a2024':light,10);
  rounded(390,173,62,22,7,down(9)?active:'#192a3a',line);text('START',421,184,down(9)?'#0a2024':light,10);key(360,216,16,'H',13);
  const dx=164,dy=168;
  rounded(dx-20,dy-64,40,128,9,'#172638',line);rounded(dx-64,dy-20,128,40,9,'#172638',line);
  key(dx,dy-43,12,'↑',15);key(dx,dy+43,13,'↓',15);key(dx-43,dy,14,'←',15);key(dx+43,dy,15,'→',15);
  key(556,125,3,'△');key(599,168,1,'○');key(556,211,0,'×');key(513,168,2,'□');
  function stick(x,y,a,b,click,label){
    circle(x,y,48,'#122131',line);
    circle(x,y,38,'#1e3346','#365267');
    ctx.beginPath();ctx.arc(x,y,38*zone,0,Math.PI*2);ctx.strokeStyle='#6b8192';ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);
    const rawX=axes[a]??0,rawY=axes[b]??0,px=deadzone(rawX,zone),py=deadzone(rawY,zone);
    // Scale diagonals to the circular reference, keeping raw numeric values in the table.
    const n=Math.max(1,Math.hypot(px,py)),r=28;circle(x+px/n*r,y+py/n*r,20,down(click)?active:'#72b2ed','#b8d8f1');
    text(label,x,y+66,light,12);text(rawX.toFixed(2)+' / '+rawY.toFixed(2),x,y+83,muted,11);
  }
  stick(265,278,0,1,10,'LEFT STICK');stick(455,278,2,3,11,'RIGHT STICK');
  if(!standard){ctx.fillStyle='rgba(10,17,26,.62)';ctx.fillRect(0,0,w,h);rounded(208,207,304,36,7,'#101c2a','#536d83');text(p?'Raw mapping · use index tables':'Awaiting standard gamepad',360,225,light,14);}
}
