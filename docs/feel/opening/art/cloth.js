// Die Kamera fährt durch dieselbe Hülle, die in der Totalen über dem Platz steht.
// Projektion aller Nähte und Fangleinen aus ihren räumlichen Koordinaten in Metern.
globalThis.domeView=function(c){
 const I=RiseSettings.eye,D=HB.abq.tune.envelope3d,E=HB.abq.envelope.geometry(HB.abq.level.volume);
 const {rand,line,poly}=openingTools(c),tau=2*Math.PI,W=RidgeSettings.width,H=RidgeSettings.height;
 const arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
 const key=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
 const rgb=v=>'rgb('+v.map(n=>Math.max(0,Math.min(255,Math.round(n)))).join(',')+')';
 const sector=tau/D.gores,top=E.rings[I.crown].h;
 const node=(i,j)=>{const a=E.at(i,j);return [a.x,a.y,a.z]};
 const overlap=(a,b)=>key(a,b,-.002);
 // Die Falten sitzen auf festen Materialkoordinaten der Bahnen.
 const pleats=arr(I.lines,()=>{
   const row=13+rand()*(I.crown-13),j=Math.floor(rand()*D.gores),side=rand()<.5?1:-1;
   return {row,j,side,end:Math.min(I.crown,row+.2+rand()*1.45),width:.014+rand()**3*.072,value:rand()};
 });
 const seam=(i,j)=>node(i,j*D.segments);
 function sample(i,j){
   const b=Math.floor(i),a=Math.floor(j*D.segments),u=j*D.segments-a;
   const point=r=>key(node(r,a),node(r,a+1),u);
   return key(point(b),point(b+1),i-b);
 }
 const edge=arr(D.gores,j=>arr(I.crown+1,i=>seam(i,j)));
 const crown=arr(D.gores,j=>edge[j][I.crown]);
 const palette=arr(D.gores,j=>D.colors[D.panels[j]]);
 const order=arr(D.gores,j=>j);
 function shot(path,glow,frame={zoom:1,x:0,y:0}){
   const [ex,ey,ez]=key(I.start,I.finish,path);
   const roll=I.roll+I.twist*path,tilt=I.tilt+I.pitch*path,yaw=I.turn+I.lateral*path;
   const cr=Math.cos(roll),sr=Math.sin(roll),ct=Math.cos(tilt),st=Math.sin(tilt);
   const cy=Math.cos(yaw),sy=Math.sin(yaw);
   const pressure=1+D.pressure*glow;
   function project([x,h,z]){
     const a=x*pressure-ex,b=h-ey,d=z*pressure-ez;
     const right=a*cy-b*sy,dep=a*sy+b*cy,up=d*ct-dep*st;
     const f=I.focal*frame.zoom/Math.max(.22,dep*ct+d*st);
     return [W/2+frame.x+(right*cr-up*sr)*f,H/2+frame.y+(right*sr+up*cr)*f];
   }
   const first=E.rings.findIndex(v=>v.h>ey+.05);
   const mid=project([0,top,0]);
   c.fillStyle='#451322';c.fillRect(0,0,W,H);
   const paths=edge.map(row=>row.map(project)),cap=crown.map(project);
   const front=arr(D.gores,j=>Math.cos((j+.5)*sector));
   for(const j of order){
     const n=(j+1)%D.gores,base=palette[j];
     const a=paths[j],b=paths[n];
     const sun=clamp(.42+.64*Math.sin((j+.5)*sector+.35));
     const lit=sun**1.25,body=base[0]/255;
     const color=(shade,hot)=>rgb([
       24+base[0]*(.26+.84*lit)*shade+glow*hot*187*body,
       9+base[1]*(.09+.83*lit)*shade+glow*hot*(68+.53*base[1]),
       22+base[2]*.49*shade+glow*hot*13+lit*4
     ]);
     const film=c.createRadialGradient(...mid,105,...mid,1190);
     film.addColorStop(0,color(.8,.43));film.addColorStop(.24,color(1,.72));
     film.addColorStop(.58,color(.93,.88));film.addColorStop(1,color(.53,.53));
     const pts=[];
     for(let i=first;i<=I.crown;i++)pts.push(...overlap(a[i],b[i]));
     for(let i=I.crown;i>=first;i--)pts.push(...overlap(b[i],a[i]));
     poly(film,...pts);
     // Wölbung jeder Bahn. Die Falten verjüngen sich zur Ventilöffnung hin.
     // Der Schatten einer Naht folgt ihrem Verlauf bis zum Scheitel.
     // Unterschiedlich breite halbtransparente Bänder laufen weich ineinander.
     for(let q=1;q<=10;q++){
       const t=.28*(q/10)**1.68;
       for(const side of [0,1]){
         const u=side?b:a,v=side?a:b,path=[];
         for(let i=first;i<=I.crown;i++)path.push(...u[i]);
         for(let i=I.crown;i>=first;i--)path.push(...key(u[i],v[i],t));
         poly(q<4?'#1e062211':'#34072807',...path);
       }
     }
     for(let i=first+1;i<I.crown;i++)if(i%D.course===0||i===I.crown-2){
       const loc=arr(D.segments+1,m=>project(node(i,j*D.segments+m)));
       const gap=Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1])*.011;
       line('#320c1a70',gap,...loc.flat());
       line('#ffe6a25f',gap*.27,...loc.map(p=>key(p,mid,.0035)).flat());
     }
   }
   for(const f of pleats){
     if(f.row<first)continue;
     const a=project(sample(f.row,f.j)),b=project(sample(f.end,f.j)),
       v=project(sample((f.end+f.row)*.5,f.j+f.side*f.width));
     c.globalAlpha=I.wrinkle*f.value;
     poly(f.side>0?'#410018':'#ffce74',...a,...v,...b);
   }
   c.globalAlpha=1;
   for(const j of order){
     const a=paths[j],n=paths[(j+1)%D.gores];
     const tape=(u,v,col)=>{
       const coords=[];
       for(let i=first;i<=I.crown;i++)coords.push(...key(a[i],n[i],u));
       for(let i=I.crown;i>=first;i--)coords.push(...key(a[i],n[i],v));
       poly(col,...coords);
     };
     tape(-.023,.024,'#310f20b1');tape(.021,.027,'#ffd77f9a');tape(-.009,.008,'#370a17af');
     c.setLineDash([2.5,4]);line('#ffbb7d90',.68,...a.slice(first).flat());c.setLineDash([]);
   }
   // Gekappter Scheitel, radial vernäht. Kranz und Entleerungsleine liegen vor dem Tuch.
   const ring=f=>cap.map(p=>key(mid,p,f));
   poly('#361124',...ring(1.032).flat());poly('#ffb949',...ring(1.011).flat());
   poly('#671720',...ring(.982).flat());
   for(const j of order){
     const n=(j+1)%D.gores;
     const tone=.48+.36*Math.sin((j+.5)*sector)+.08*front[j];
     poly(rgb([76+126*tone+63*glow,12+29*tone+24*glow,22+10*tone]),
       ...mid,...key(mid,cap[j],.937),...key(mid,cap[n],.937));
     line('#3f0b1c88',1,...mid,...cap[j]);
   }
   for(const f of [.17,.19,.85,.88,.95]){
     const p=ring(f);line('#2a0a1a99',1.45,...p.flat(),...p[0]);
   }
   poly('#441020',...ring(.077).flat());
   const knot=[-.65,top-5.8,-.4],link=project(knot);
   for(let j=0;j<I.cables;j++){
     const a=cap[Math.floor(j*D.gores/I.cables)];
     line('#351121cc',1.45,...a,...link);line('#ffe29f9c',.48,a[0]+1,a[1],link[0]+1,link[1]);
   }
   const pull=project([-1.87,ey+.55,1.32]);
   line('#290b19',3.3,...link,...pull);
   line('#ff5c27',1.3,link[0],link[1]+1,pull[0],pull[1]+1);
   c.beginPath();c.arc(...link,4,0,tau);c.lineWidth=2.2;c.strokeStyle='#301224';c.stroke();
 }
 return shot;
};
