// Ein Gurt im Streiflicht. Die Schnalle zieht das freie Ende nach, der Horizont steht.
globalThis.openingStrap=function(c,state){
 const {rect,round,paint,ellipse,line,poly,grad,local,rand,dents,metal}=openingTools(c);
 const K=TakeSettings,t=state.shot==='click'?state.time:0;
 const set=state.quietMotion?0:1-Math.exp(-t*K.buckleRate)*Math.cos(K.buckleFrequency*t);
 const y=set*K.settle,x=K.strapPull*set;
 rect(grad(0,0,1100,680,'#090d1e','#431421','#ea3b0a','#ff9524'),0,0,1600,800);
 // Die Falten treffen unter dem Gurt zusammen.
 local(990,350+y,-.26,()=>{
   for(let j=-10;j<10;j++){
     const v=j*66,r=rand()*65,a=rand(),u=rand()*140;
 
     const d='M-1250 '+(v*1.52)+' Q-850 '+(v*.65-r)+' -380 '+(v-u*.65)+' T140 '+(v+r*.3)+' Q490 '+(v*1.44+u)+' 1050 '+(v*2.35-r)+' L1050 1600H-1250Z';
     paint(grad(720,v-22,715,v+130,
       j%3?'#8f170d':'#591024',
       a>.44?'#ff8b16':'#ff4506',
       j%4===0?'#c62209':'#ef3209','#78101b'),d);
     c.strokeStyle=j%3?'#ffb23461':'#520b1bb0';c.lineWidth=1.5;c.stroke(new Path2D(d));
     if(j%2===0)poly('#6a001436',40,v,750,v*1.98+u,470,v*1.62+u,180,v+48);
     for(let i=0;i<8;i++){
       const m=rand()*65-18;
       line(i%2?'#ffad3926':'#6d0f0b22',rand()*2.2,68,v+r*.3+m,280+i*11,v*1.27+m+u*.44,870,v*2.21+m+u);
     }
   }
   for(let i=0;i<2;i++){
     let d='M-1200 '+(-40+i*7)+' Q-270 '+(40+i*5)+' 0 '+(55+i*6)+' Q280 '+(66+i*6)+' 970 '+(245+i*7);
     c.lineWidth=1.8;c.strokeStyle='#4115209a';c.setLineDash([6,3]);c.stroke(new Path2D(d));c.setLineDash([]);
   }
   for(let j=0;j<8000;j++){
     const u=rand()*2350-1300,v=rand()*1630-800;
     line(j%2?'#ffd79032':'#4c111b2b',rand()*1.7,u,v,u+rand()*5,v+rand()*2);
   }
 });
 // Lichtkante am Stoff, kühler Schlagschatten von der linken Bordwand.
 rect(grad(0,470,1400,300,'#07091bf9','#200e20da','#6a081780','#fa380600'),0,0,1600,800);
 paint('#180d21b8','M0 0 H365 L875 336 1450 800H0Z');
 paint(grad(0,150,500,680,'#050b1900','#070d1cc9'),'M0 120 L940 800H0Z');
 local(953,355+y,.29,()=>{
   const web=(x0,y0,w,h)=>{
     rect(grad(x0,0,x0+w,0,'#100e1b','#201a23','#39292b','#2d2028','#533028','#130f19'),x0,y0,w,h);
     for(let j=0;j<w;j+=3)line(j%9?'#f692442e':'#070918a3',1.25,x0+j,y0,x0+j,y0+h);
     for(let j=0;j<h;j+=5)line('#0003134b',1.3,x0,y0+j,x0+w,y0+j-1);
     for(let a of [x0+7,x0+w-7]){
       c.setLineDash([4.5,4]);line('#eda65795',1.3,a,y0,a,y0+h);c.setLineDash([]);
     }
     line('#ffac37',2,x0+w,y0,x0+w,y0+h);
   };
   poly('#170d1d99',-229,-640,-76,-640,55,760,-203,760);
   round('#0907189f',-301,-76,396,291,32);
   web(-119,-600,238,1310);
   local(0,-x,0,()=>{
     let steel=grad(-132,-85,158,138,'#593e37','#f7a359','#37293a','#e49756','#ffecb6','#714834','#ffc158');
     round('#070919',-167,-154,334,337,30);round(steel,-160,-163,328,328,30);
     round('#090c18',-148,-153,300,310,25);
     round(metal(0,-147,4,43),-160,-155,322,46,16);
     round(grad(-43,-110,-49,134,'#34222c','#0e101d','#302231','#63453b'),-137,-112,274,236,16);
     round(metal(0,97,5,58),-154,88,316,61,17);
     round('#ffe0a2',-116,109,251,2,1);web(-116,-97,232,218);
     for(let s of [-1,1]){
       let a=s*138;
       round(metal(a-26,0,48,0),a-23,-128,46,238,11);
       ellipse('#1b1924',a,49,21,22);
       ellipse(steel,a,45,17,17);ellipse('#52302c',a,45,10,10);
       line('#130e21',4,a-6,43,a+6,47);
       dents(a-20,-115,39,190,108,5);
     }
     round('#0b0b17',-126,-102,259,155,15);
     const plate='M-115 -102 Q-122 -97 -119 -80 L-102 21 Q-101 28 -90 29 H91 Q99 29 103 20 L124 -87 Q127 -102 111 -102Z';
     paint(grad(-115,-82,102,40,'#1c2633','#8c6952','#9d7355','#e7a35c','#ffde8a'),plate);
     line('#fff0ad',3,-108,-101,112,-101,122,-97);line('#5b2b23',5,-94,23,95,23);
     for(let v=-70;v<4;v+=11){
       round('#6b392a',-70,v,140,4,2);line('#ffe4a67a',2,-66,v+4,65,v+4);
     }
     dents(-105,-95,210,107,490,7);
     round('#261f29',-162,-125,326,31,9);round(metal(4,-130,1,29),-157,-130,325,27,9);
   });
   // Loses Gurtende, Kreuznaht.
   local(-8,99+x*.45,.09,()=>{
     round('#0709179c',-142,11,245,219,8);web(-113,0,226,218);
     c.setLineDash([5,4]);line('#e88643a6',2,-95,52,95,196,-95,196,95,52,-95,52);c.setLineDash([]);
     rect('#0d0e19',-112,213,225,6);
   });
 });
};
