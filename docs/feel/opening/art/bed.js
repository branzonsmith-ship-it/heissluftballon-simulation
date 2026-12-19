// Vorläufige Schnittteile. Hinter dem vorderen Geflecht sitzen die Flaschen.
// Für neue Bildvorlagen bleiben vier getrennte Ebenen mit identischen Ankern.
globalThis.openingBed=function(c,imgs){
 const {rect,round,paint,ellipse,line,poly,grad,local,rand,dents,metal,inside}=openingTools(c);
 const K=TakeSettings,G=K.glass;
 const dark='#100f1f',rim='#ffce78',petrol='#084146';
 function bed(){
   c.drawImage(imgs.ridge,0,0,imgs.ridge.width,700,0,-230,1600,516);
   rect(grad(0,286,0,800,'#f8c28e','#fceacf','#ffc884'),0,286,1600,520);
   poly('#251932',0,380,1450,498,1540,800,0,800);
   for(let i=0;i<650;i++){
     rect(i%3?'#8f43232a':'#ffeeb230',rand()*1600,290+rand()*400,rand()*13,rand()*1.7);
   }
   // Dach und schmaler Rückblick durch die Kabine.
   paint(grad(305,0,1260,72,'#071728','#0a2b36','#27615a','#55836a','#ebb446'),
     'M278 326 L308 70 Q317 16 389 11 Q800 -9 1218 11 Q1288 17 1292 66 L1326 330Z');
   paint('#181829','M386 212 L405 65 Q407 42 451 40 Q800 28 1152 40 Q1195 40 1197 64 L1211 212Z');
   paint(grad(550,35,553,189,'#090d1d','#20353b','#674439'),
     'M401 185 L418 73 Q421 54 454 53 Q790 42 1147 53 Q1181 53 1183 70 L1195 188Z');
   paint('#d68d59','M470 183 L490 113 Q494 97 513 97 Q741 87 1088 97 Q1105 97 1111 115 L1124 180Z');
   round('#201b24',760,91,93,15,7);
   c.beginPath();c.ellipse(611,181,64,43,.12,0,Math.PI*2);c.strokeStyle=dark;c.lineWidth=7;c.stroke();
   line('#171c25',7,611,181,568,149);
   for(let s of [-1,1]){
     local(800,0,0,()=>{
       c.scale(s,1);
       line('#141526',7,488,171,565,111,568,88);
       round(metal(560,0,41,0),546,49,61,72,17);round('#181c28',551,53,49,62,15);
       line(s===1?'#e59244':'#49272b',4,595,59,595,106);
     });
   }
   round('#100e19',152,268,1296,648,82);
   // Stahlboden, Rippen, diagonal einfallendes Licht.
   poly(grad(362,250,1248,594,'#18182a','#6f3624','#e96628','#874123'),316,213,1284,213,1413,648,183,648);
   for(let j=-15;j<=15;j++){
     let a=800+j*32,b=800+j*41;
     poly('#35131b9c',a-8,238,a+8,238,b+11,647,b-11,647);
     line('#ffac5059',3,a+8,240,b+11,645);
   }
   poly('#070c21a8',295,193,1281,193,1370,510,252,385);
   // Ein Bund Hüllenstoff hinter dem Korb.
   const fabric='M315 324 Q280 220 391 187 L489 137 Q541 120 615 147 C769 116 873 150 988 155 Q1068 133 1190 179 Q1270 214 1289 321Z';
   paint(grad(350,281,1189,114,'#310e21','#6c1520','#b2200e','#f9560a','#ff9319'),fabric);
   inside(fabric,()=>{
     for(let j=0;j<110;j++){
       const a=307+rand()*982;
       poly(j%3?'#4810244a':'#ffb0416b',a,111+rand()*134,a+rand()*32,246,a+38,332);
     }
     for(const a of [481,1106])poly('#13111f',a,111,a+34,108,a+1,333,a-44,333);
   });
   // Radkästen, Rückleuchten und geöffnete Bordwand.
   for(let s of [-1,1]){
     local(800,0,0,()=>{
       c.scale(s,1);
       const g=grad(403,202,738,359,'#060f22','#0d2932',petrol,s>0?'#377260':'#0e333f',s>0?'#fab447':'#185158');
       const wall='M476 218 Q491 195 528 198 L664 233 Q699 239 716 306 L751 578 Q754 652 697 676 L576 672 L482 283Z';
       paint(g,wall);
       inside(wall,()=>{
         poly('#080f2180',467,201,579,224,643,584,561,650);
         dents(475,202,263,465,770,11);
       });
       line(s>0?rim:'#cb6034',3.3,495,200,536,201,667,235);
       line(s>0?'#ff8b23':'#392032',7,691,253,710,305,745,562);
       line('#080d1b',6,541,269,610,585);
       round(metal(614,0,79,0),608,291,83,199,34);
       round('#230e1c',615,298,69,186,32);
       round(grad(620,367,684,369,'#380d1d','#9f140e','#ff4b11','#871313'),619,307,61,166,28);
       for(let v=333;v<444;v+=5)line('#3e041771',1.7,622,v,677,v);
       round('#fdb537',663,328,4,43,2);
       line(dark,11,549,335,609,608);line('#d88846',2,551,335,611,608);
       ellipse('#151520',601,566,19,12);ellipse(metal(588,561,32,12),603,563,13,9);
     });
   }
   round('#101323',118,623,1364,122,20);
   round(metal(0,624,0,92),123,624,1354,89,20);
   round('#0a0c15',145,656,1310,39,13);
   poly(grad(228,498,1175,706,'#101623','#092b35','#0d4b4d','#1b6761','#ad6c2c'),
     240,505,1360,505,1433,665,167,665);
   poly('#060d239c',228,501,990,502,1373,598,1384,607,181,625);
   for(let j=-8;j<=8;j++){
     const a=800+j*64;
     line('#0606195c',8,a,522,800+j*72,650);
     line('#ffc05a5c',2,a+7,522,807+j*72,650);
   }
   dents(226,514,1149,149,900,20);
   round(grad(154,658,1440,654,'#152033','#1f4545','#1f5651','#716137','#e66d1d'),154,641,1292,42,12);
   line('#e99b45',2,655,642,1432,642);
   dents(180,643,1242,37,588,19);
   // Tiefer Schatten des Wagens unter der Ladekante.
   rect(grad(0,652,0,800,'#090c1900','#070b16e6','#070914'),0,652,1600,152);
   // Hinterer Rand umschließt den Hohlraum, die vordere Wand ist ein eigenes Teil.
   ellipse('#0a0b189c',698,535,397,31,-.021);
   round('#331b20',501,226,598,305,43);
   round(grad(513,227,1090,250,'#181119','#5f2a1e','#431819','#a44724','#f8963a'),495,223,610,57,24);
   round('#0e0c18',519,255,562,244,20);
   for(let a of G.mounts){
     ellipse('#54221f',a,306,96,23);ellipse('#0a0a13',a,309,89,20);
     line('#dea66b',2,a+82,296,a+93,305,a+87,314);
   }
 }
 function wicker(){
   const hull='M494 334 L1106 334 1083 513 Q1080 541 1053 543 Q793 553 546 543 Q522 541 517 514Z';
   paint(grad(482,393,1115,323,'#190e19','#60221a','#a34617','#592012','#e5711c','#ffb43f'),hull);
   inside(hull,()=>{
     for(let j=0;j<26;j++){
       const y=347+j*7.7;
       for(let k=0;k<22;k++){
         const a=468+k*32+16*(j%2),b=y+rand()*2.2-1;
         line('#160b188c',4.4,a,b+1,a+15,b+2,a+32,b+1);
         line('#ffb450b8',1+rand(),a+2,b-2,a+14,b-1,a+28,b-2);
         line('#ffd98861',1,a+9,b-1,a+18,b-1);
       }
     }
     for(let k=0;k<39;k++){
       const a=500+k*16;
       line('#1e101683',3,a,330,a,550);
       for(let j=0;j<13;j++){
         const b=347+j*15.4+7.7*(k%2);
         line('#ffa134bd',1.7,a,b-5,a,b+4);
       }
     }
     poly('#100a198a',450,330,854,333,616,569,450,560);
     for(const a of [539,1021]){
       round(grad(a,350,a+40,358,'#180f18','#512521','#24121a'),a,343,39,216,8);
       for(let v of [379,501])ellipse('#c47836',a+21,v,4,4);
     }
     for(let a of G.mounts){
       round('#dfa250',a-44,389,88,31,14);round('#120e18',a-45,388,90,28,14);
     }
   });
   round('#20101a',523,524,553,22,12);
   round(grad(513,323,1111,301,'#150d19','#502022','#381824','#80361e','#30141a','#eba14b'),489,313,622,51,21);
   line('#ffb3569e',2,542,315,1082,315);
   for(let j=0;j<250;j++){
     const a=510+rand()*577;line(j%3?'#110a1766':'#fda45073',rand()*2,a,316,a-4+rand()*6,319+rand()*32);
   }
   for(let a of [572,1010]){
     round('#1b121a',a,312,20,54,4);line('#ce8643',1,a+18,316,a+18,360);
   }
 }
 return {bed,wicker};
};
