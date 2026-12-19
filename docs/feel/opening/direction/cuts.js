// Ein Schnitt pro Ortswechsel. Die Uhr läuft erst nach einem Handgriff.
globalThis.createOpening=function({wind,weather,quietMotion=false,sound=()=>{}}){
 const K=TakeSettings,G=K.glass;
 let shot,time,seats,flight,drag,move,secondLook,glow;
 function cut(to){shot=to;time=0;drag=move=null;glow=0;}
 function reset(){seats=[-1,-1];secondLook=false;flight=null;cut('strap')}
 reset();
 const count=()=>seats.filter(s=>s>=0).length;
 function position(id){
   const seat=seats[id];
   return seat<0?{x:G.positions[id],y:G.base}:{x:G.mounts[seat],y:G.seated};
 }
 function pose(id){
   const p=position(id);
   if(drag?.id===id)return {x:drag.x,y:drag.y,angle:drag.angle,front:true};
   if(move?.id!==id)return p;
   const f=Math.max(0,1-(time-move.start)/G.snap)**3;
   return {x:p.x+(move.x-p.x)*f,y:p.y+(move.y-p.y)*f,angle:move.angle*f,front:true};
 }
 function pick(x,y){
   if(shot!=='bed')return -1;
   return seats.findIndex((s,i)=>{
     const p=position(i);
     return Math.abs(x-p.x)<G.radius&&y>=p.y-G.height&&y<=p.y;
   });
 }
 function begin(x,y){
   const id=pick(x,y);if(id<0||drag)return false;
   const p=position(id);move=null;
   drag={id,x:p.x,y:p.y-G.lift,angle:0,dx:p.x-x,dy:p.y-y,fromX:x,fromY:y,moved:false};return true;
 }
 function pull(x,y){
   if(!drag)return;
   drag.moved ||= Math.hypot(x-drag.fromX,y-drag.fromY)>G.drag;
   drag.angle=quietMotion?0:Math.tanh((x+drag.dx-drag.x)/G.radius)*G.lean;
   drag.x=x+drag.dx;drag.y=y+drag.dy-G.lift;
 }
 function place(id,seat){
   if(shot!=='bed'||![0,1].includes(id)||![-1,0,1].includes(seat))return false;
   if(seat>=0&&seats[1-id]===seat)seat=1-seat;
   const last=pose(id),changed=seats[id]!==seat;
   drag=null;seats[id]=seat;
   if(!quietMotion)move={...last,start:time,angle:last.angle||0,id};
   if(changed)sound(seat<0?'lift':'seat');
   return changed;
 }
 function toggle(id){return place(id,seats[id]===-1?id:-1)}
 function end(x,y,cancel=false){
   if(!drag)return;
   const id=drag.id;
   if(cancel)return place(id,seats[id]);
   pull(x,y);
   if(!drag.moved)return toggle(id);
   const [l,t,r,b]=G.basket;
   const inside=(x,y)=>x>=l&&x<=r&&y>=t&&y<=b;
   if(inside(x,y)||inside(drag.x,drag.y-G.height/2))
     return place(id,x<K.width/2?0:1);
   const onDeck=G.positions.some(p=>Math.abs(p-x)<G.radius*1.5&&y>G.base-G.height&&y<G.base+G.radius);
   return place(id,onDeck?-1:seats[id]);
 }
 function field(){flight=Launch.create(count(),weather);cut('field')}
 function action(){
   if(drag)return;
   if(shot==='strap'){cut('click');sound('click')}
   else if(shot==='bed'&&count()){
     if(secondLook||quietMotion)field();
     else{cut('drive');sound('motor')}
   }else if(shot==='drive')field();
   else if(shot==='field'&&flight.fire())sound('fire');
 }
 function reload(){
   if(shot!=='field')return;
   secondLook=true;flight=null;cut('bed');
 }
 function tick(dt){
   time+=dt;
   if(move&&time-move.start>=G.snap)move=null;
   if(shot==='click'&&(quietMotion||time>=K.loadCut))cut('bed');
   else if(shot==='drive'&&time*K.driveSpeed+K.driveFrom>=wind.stop+K.driveTail)field();
   else if(shot==='field'){
     flight.tick(dt);
     glow=flight.read().burning?1:glow*Math.exp(-dt/K.falloff);
   }
 }
 function read(){
   const clock=shot==='drive'?time*K.driveSpeed+K.driveFrom:wind.stop;
   return {shot,time,clock,car:wind.at(clock),glow,secondLook,flight:flight?.read(),
     n:count(),mass:Launch.mass(count()),bottles:seats.map((seat,id)=>({...pose(id),seat,id})),
     dragging:drag?.id,settling:!!move,quietMotion};
 }
 return {tick,read,begin,pick,pull,end,action,toggle,reload,reset};
};
