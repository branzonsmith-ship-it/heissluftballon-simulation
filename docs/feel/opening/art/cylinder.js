// Roter Körper und Bügel. Die breite Manschette schließt beim Einsetzen.
globalThis.openingBottle=function(c,b){
 const {rect,round,ellipse,line,poly,grad,local,rand,dents,metal,inside,paint}=openingTools(c);
 const K=TakeSettings,G=K.glass;
 if(b.seat<0&&!b.front){
   poly('#0c0b21b8',b.x-61,b.y,b.x+43,b.y,b.x-160,b.y-63,b.x-249,b.y-56);
   ellipse('#070818dd',b.x-9,b.y,70,10);
 }
 local(b.x,b.y,b.angle||0,()=>{
   const bottle='M-63 -221 C-63 -249 -39 -253 -18 -259 H18 C47 -255 64 -242 64 -221 L64 -37 Q64 -11 43 -9 Q0 -3 -46 -10 Q-63 -13 -63 -37Z';
   round(grad(-60,0,60,0,'#090919','#210f1a','#73231b','#ee701a','#8e2814'),-59,-32,118,30,8);
   ellipse('#131122',0,-4,55,5);
   paint(grad(-64,-223,65,-214,'#0e0d19','#430d1b','#a51610','#dc2110','#ef300d','#fc5b10','#ffae24','#e6430c'),bottle);
   inside(bottle,()=>{
     poly('#21091961',-64,-241,-64,-23,41,-248,66,-266);
     for(const a of [-214,-26]){
       line('#6510218c',3,-63,a-2,2,a+2,64,a-2);
       line('#ffd5639e',1.8,-28,a,5,a+1,60,a-2);
     }
     dents(-63,-252,125,236,230,4);
     ellipse('#ffdf8652',44,-234,5,12,-.72);
     line('#ffac42b8',2,59,-229,60,-151);
   });
   round('#601217',-19,-263,38,10,3);round(metal(-8,0,18,0),-8,-279,16,19,4);
   round('#e5a944',-12,-279,24,5,2);ellipse('#321a1b',0,-270,6,6);ellipse('#ffb438',2,-270,3,3);
   round('#221221',-38,-294,12,43,3);round('#ec3b0d',27,-294,10,43,3);
   round(grad(-40,0,37,0,'#200c19','#741313','#ef5014','#ffc340'),-39,-G.height,78,10,4);
   if(b.seat>=0&&!b.front){
     round('#170f1b',-65,-190,130,16,4);
     round(metal(21,-191,31,15),20,-192,25,20,3);rect('#2e1a1b',25,-188,14,12);
   }
 });
};
