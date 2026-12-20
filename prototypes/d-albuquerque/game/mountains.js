// Drei Schauplätze. Die fernen Platten behalten ihr Seitenverhältnis. Alles,
// was der Korb berühren kann, hat dieselbe Projektion wie das Gelände im Modell.
(function(HB){
  'use strict';
  const {tune:T,sim:S,images:I,paper:P}=HB.abq;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const smooth=n=>(n=clamp(n),n*n*(3-2*n));
  const fixed=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function createScene(canvas,def){
    const c=canvas.getContext('2d'),L=def.area,id=def.id;
    const town=L.pass==='grove',snow=L.pass==='summit',forest=L.pass==='wood';
    const light=HB.abq.daylight.at(def,0,{...T.light,run:2.9,warmth:1.04});
    let X=0,A=0,k=1,W=1,H=1,ground=0,t=0,horizon=0,wide=0,high=0,mist=0,age=-1;
    const x=(u,d=1)=>W*.5+(u-X)*k*d,y=h=>ground-h*k;
    const rng=P.rng;
    function gradient(y0,y1,...stops){
      const gr=c.createLinearGradient(0,y0,0,y1);
      stops.forEach((v,i)=>gr.addColorStop(i/(stops.length-1),v));return gr;
    }
    function line(ink,width,x1,y1,x2,y2){
      c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    }
    function poly(ink,...a){
      c.fillStyle=ink;c.beginPath();c.moveTo(a[0],a[1]);
      for(let j=2;j<a.length;j+=2)c.lineTo(a[j],a[j+1]);
      c.closePath();c.fill();
    }
    function plate(){
      const img=I[id], ratio=img.naturalWidth/img.naturalHeight || 3;
      const ph=Math.max(W*(town?1.54:1.35)/ratio,H*(town?.662:.72))*(1-.117*wide),pw=ph*ratio;
      const space=(pw-W)*.5;
      const left=-space-space*Math.tanh((X-(town?165:forest?250:910))*(town?.41:forest?.41:.144)/Math.max(1,space));
      const center=H*(town?.345:forest?.337:.343)+H*(high*.12+wide*.049);
      const top=center-ph*(town?.407:.44),bottom=top+ph;
      horizon=top+ph*(town?.604:forest?.79:.69);
      const sky=town?'#58867e':forest?'#306177':'#2661a0';
      c.fillStyle=gradient(0,Math.max(12,top+.18*ph),snow?'#0c234d':'#102e46',sky,sky);
      c.fillRect(0,0,W,H);
      if(img?.ready){
        c.drawImage(img,left,top,pw,ph);
        if(snow && bottom<H){
          const dy=bottom-1;
          c.drawImage(img,0,img.height*.987,img.width,img.height*.013,left,dy,pw,H-dy);
        }
      }
      // Das Wolkenmeer kommt erst hoch über dem zweiten Grat in Sicht.
      if(snow && high<1){
        c.save();c.globalAlpha=1-high;
        const rock=I.pass;
        const w=Math.max(W*1.08,H*1.46),hh=w*rock.height/rock.width;
        const base=H*(.789+.19*mist),edge=base-hh;
        c.fillStyle=gradient(0,base,'#142d52','#82a4c4','#f8935f','#28243b');c.fillRect(0,0,W,H);
        if(rock?.ready){
          const u=(W-w)*.5-(w-W)*.44*Math.tanh(X/1900);
          if(edge>0)c.drawImage(rock,0,0,rock.width,4,u,0,w,edge+1);
          c.drawImage(rock,u,edge,w,hh);
        }
        const zenith=Math.max(H*.32,edge+hh*.085);
        c.fillStyle=gradient(0,zenith,'#0c244e','#375788','#82a1c8','#a3bdd800');
        c.fillRect(0,0,W,zenith);
        c.fillStyle=gradient(base-hh*.51,base,'#3b2b4500','#3f2a418f','#1a2035');
        c.fillRect(0,base-hh*.51,W,H);
        c.restore();
      }
      c.fillStyle=gradient(0,Math.max(H*.23,top+ph*.14),'#0a1a36ae',sky+'00');
      c.fillRect(0,0,W,Math.max(H*.23,top+ph*.14));
      if(top> -H*.12){
        const tint=snow?'#102f61':town?'#366668':'#164666';
        c.fillStyle=gradient(0,Math.max(1,top+ph*.19),'#0c2143',tint,tint+'00');
        c.fillRect(0,0,W,top+ph*.19);
      }
      {
        const fill=snow?'#273657':'#142b2e';
        const blend=bottom-ph*(snow?.14:.19);
        c.fillStyle=gradient(blend,snow?Math.max(bottom,H):bottom,fill+'00',snow?fill+'e6':fill);
        c.fillRect(0,blend,W,H);
      }
    }
    function fir(u,v,h,shade,s){
      const rand=rng(s+3421),w=h*(.113+.09*rand());
      c.fillStyle=shade;c.beginPath();
      for(const sign of [-1,1]){
        c.moveTo(u,v-h);c.lineTo(u,v);
        for(let i=14;i>0;i--){
          const f=i/15,depth=w*(.12+f*.9)*sign;
          c.lineTo(u+depth*(.67+rand()*.45),v-h+f*h);
          c.lineTo(u+depth*(.23+rand()*.28),v-h+(f-.12)*h);
        }
      }
      c.fill();c.fillRect(u-h*.008,v-h,h*.016,h);
    }
    function grove(u,v,width,height,opacity,flip=false){
      const art=I.canopy;
      if(!art.ready || u>W || u+width<0 || v-height>H)return;
      c.save();c.globalAlpha*=opacity;
      c.translate(flip?u+width:u,v);if(flip)c.scale(-1,1);
      c.drawImage(art,0,-height,width,height+.8);
      c.fillStyle='#0b1620';c.fillRect(0,0,width,Math.max(0,H-v));
      c.restore();
    }
    // Die Wimpel bewegen sich vor den fernen Berghängen.
    function flags(a,b,height,d=1){
      const u=x(a,d),v=x(b,d),s=k*d;
      if(u>W || v<0 || s<.3)return;
      const base=ground+(d-1)*21*k;
      line('#2c1f1b',Math.max(1,s*.33),u,base,u,base-height*s);
      line('#2c1f1b',Math.max(1,s*.33),v,base,v,base-(height-1)*s);
      const f=i=>base-(height-4*Math.sin(i*Math.PI)-i)*s;
      c.beginPath();c.moveTo(u,f(0));
      for(let i=1;i<=26;i++)c.lineTo(u+(v-u)*i/26,f(i/26));
      c.lineWidth=Math.max(.56,s*.1);c.strokeStyle='#372f28';c.stroke();
      for(let i=0;i<18;i++){
        const w=(v-u)/19*.83,t0=(i+.45)/19,p=u+(v-u)*t0,q=f(t0);
        const dx=(.48+Math.sin(4*t+i*.71)*.14)*w;
        const dy=w*(.93+.26*Math.cos(3*t+i*.84));
        poly(['#225083','#fff1d2','#cb351b','#338a69','#ffbd32'][i%5],p,q,p+w,f(t0+.045),p+w+dx,q+dy,p+dx*.5,q+dy*1.1);
      }
    }
    function ridge(q,j) {
      const rand=rng(142+j);
      const a=x(q.x-q.r),b=x(q.x+q.r),w=b-a,h=k*q.h;
      if(a>W || b<0 || y(q.h)>H+6)return;
      if(q.kind==='oak')return grove(a,ground,w,h,1);
      c.save();c.beginPath();c.moveTo(a,ground);
      for(let i=0;i<=300;i++){
        const wx=q.x+q.r*(i/150-1);
        c.lineTo(x(wx),y(S.terrain(L,wx)));
      }
      c.lineTo(b,ground+2);c.closePath();c.clip();
      const art=forest?I.bhutan:j?I.tibet:I.pass;
      c.fillStyle=gradient(ground-h,ground,forest?'#142e2f':'#e68151',forest?'#152626':'#2b2740');
      c.fillRect(a,ground-h*1.3,w,h*1.4);
      if(art.ready){
        if(forest)c.drawImage(art,0,art.height*.715,art.width,art.height*.28,a,ground-h*1.05,w,h*1.05);
        else c.drawImage(art,0,art.height*(j?.39:.35),art.width,art.height*(j?.31:.64),a-w*.35,ground-h*1.14,w*1.9,h*1.15);
      }
      if(!forest) {
        for(let i=0;i<86;i++){
          const u=rand(),px=a+u*w,py=y(S.terrain(L,q.x+q.r*(u*2-1)));
          const l=w*(rand()-.5)*.24;
          poly(u<.5?'#131a3930':'#ffb67221',px,py-5,px+l-w*.014,ground,px+l+w*rand()*.044,ground);
        }
      }
      c.fillStyle=gradient(ground-h,ground,forest?'#ffc460bb':'#14223800',forest?'#14392e66':'#1e193629','#10192eae');c.fillRect(a,ground-h,w,h);c.restore();
      if(forest){
        for(let i=1;i<110;i++){
          const u=q.x+q.r*(i/55-1),v=y(S.terrain(L,u)),h0=k*(4+rand()*12);
          fir(x(u),v+h0*.91,h0,i%5?'#1e3530':'#896835',i+200);
        }
      }
    }
    function bank(){
      if(ground>H+55)return;
      c.save();
      const edge=town?'#ffbd5b':forest?'#faac47':'#ffa447';
      const patch=(a,b)=>{
        const u=Math.max(-4,x(a)),v=Math.min(W+4,x(b));
        if(v<=u)return;
        c.fillStyle=gradient(ground-3,ground+Math.max(52,k*28),edge,forest?'#71702d':'#a35c2e','#201f2a');
        c.beginPath();c.moveTo(u,ground-1);c.lineTo(v,ground-1);c.lineTo(v+31*k,ground+18*k);c.lineTo(v+48*k,H+5);
        c.lineTo(u-34*k,H+5);c.lineTo(u-21*k,ground+21*k);c.fill();
        const r=rng(533);
        for(let j=0;j<280;j++){
          c.fillStyle=j%3?'#271b2880':'#ffdb958f';
          c.fillRect(u+r()*(v-u),ground+Math.pow(r(),1.7)*25*k,.5+r()*k*1.9,.45+r());
        }
      };
      if(town||forest){
        const field=gradient(ground,ground+Math.max(26,22*k),town?'#cba546':'#e89235','#805321','#49331d','#151924');
        const step=1.5+1/k;
        c.fillStyle=field;c.fillRect(0,ground,W,H);
        const start=Math.floor((X-W/k*.55)/step),end=Math.ceil((X+W/k*.55)/step);
        const random=rng(43);
        for(let z=start;z<end;z++){
          const px=x(z*step),ys=ground,wide=step*k;
          const shade=.46+.23*Math.sin(z*.041)+.12*Math.sin(z*.13);
          c.fillStyle='rgba(15,24,27,'+shade+')';
          c.fillRect(px,ys+k*(5+3*Math.sin(z*.15)+2*Math.cos(z*.27)),wide+1,H);
          for(let j=0;j<4;j++){
            const offset=random()*k*14;
            line(j%2?'#ffcd6180':'#42292180',.82,px,ys+offset,px+wide*.2,ys+offset-random()*1.15*k);
          }
        }
        for(const q of L.hills){
          const u=x(q.x),w=q.r*k*1.35;
          poly('#12192cc4',u-w,ground,u+q.r*k,ground,u+w*.46,ground+k*4,u-w*1.26,ground+k*3);
        }
      }else patch(-1e10,1e10);
      c.restore();
    }
    function cumulus(d,alt,step,seed,alpha,speed=1,shift=0){
      const time=t*speed,first=Math.floor((X-W/(2*k*d)-time)/step)-1;
      const end=Math.ceil((X+W/(2*k*d)-time)/step)+1;
      c.save();c.globalAlpha=clamp(alpha);
      for(let n=first;n<end;n++){
        const r=rng(38292+seed+n*731),img=I['cloud'+(1+Math.floor(r()*3))];
        if(!img?.ready)continue;
        const u=x((n+r()*.6)*step+time,d);
        const width=step*(.84+r()*.93)*k*d,h=width*(.20+r()*.142);
        const yy=H*(.52+shift)+(A-alt)*k*d+h*(r()-.53)*.94;
        if(yy+h<0||yy-h>H ||u+width<0 ||u-width>W)continue;
        c.drawImage(img,u-width*.5,yy-h*.5,width,h);
      }
      c.restore();
    }
    function hills(){
      c.save();
      if(snow){
        const y0=H*(.74+.11*high);
        c.globalAlpha=(1-wide)*(1-high*.83);
        c.fillStyle=gradient(y0-H*.1,H,'#151c3800','#242841','#282837');c.fillRect(0,y0-H*.1,W,H);

      }
      if(forest){
        const start=Math.floor((X-W/k)/320);
        for(let i=start-6;i<start+8;i++){
          const r=rng(1422+i*751);
          for(let n=0;n<41;n++){
            const u=320*(i+r()),v=x(u,.42);
            if(v< -70 || v>W+70)continue;
            const foot=ground-10*k-Math.sin(u*.012)*11*k;
            fir(v,foot,(32+r()*53)*k*.54,'#0c232a',i*99+n);
          }
        }
        c.fillStyle=gradient(ground-22*k,ground,'#12272e00','#12272e','#29332b');c.fillRect(0,ground-22*k,W,Math.max(0,H-ground+22*k));
      }
      if(town){
        const depth=horizon+(ground-horizon)*.87;
        for(const [u,height,span] of [[-650,115,638],[-151,44,327],[188,72,540],[700,95,710]]) {
          const width=k*span*.42;
          grove(x(u,.38)-width*.5,depth+6*k,width,height*k*.34,.66,u===188);
        }
        const fade=gradient(depth-18*k,ground+5*k,'#101e2500','#0b1c22ed');
        c.fillStyle=fade;c.fillRect(0,depth-18*k,W,H);
      }
      c.restore();
    }
    function draw(w,h,g){
      W=w;H=h;ground=H*.5+A*k;
      const altitude=g?.st.balloon.altitude??0;
      age=g?.summitAt==null?-1:(g.simT-g.summitAt)/L.timeScale;
      const crossing=age<0?smooth((X-1670)/540):1;
      high=smooth((altitude-377)/158)*crossing;
      mist=smooth((altitude-290)/165)*(age>=0?1:smooth((X-1200)/710));
      wide=g?.summitAt==null?0:smooth((g.simT-g.summitAt)/L.timeScale/(fixed?1:13.6))*smooth((altitude-180)/295);
      light.day=1-smooth((age-9)/52)*.84;
      light.warmth=1.05-.64*(1-light.day);
      c.save();plate();
      if(snow)HB.abq.dusk.sky(c,W,H,age,high);
      hills();
      if(snow){
        if(mist>.001)cumulus(.36,532,1180,44,.53*mist*(1-wide),13);
        if(mist>.001)cumulus(.61,458,600,137,.93*mist*(1-wide),8);
      }
      if(forest)cumulus(.32,210,353,656,.38,6);
      c.save();
      if(snow)c.globalAlpha=1-smooth(wide*2.7);
      if(ground-H<510*k && c.globalAlpha>.005)for(const [i,q] of L.hills.entries())ridge(q,i);
      bank();
      if(!town){
        flags(-56,-14,16,.91);
        flags(forest?499:399,forest?537:464,forest?18:22);
        if(snow)flags(1183,1312,39);
      }
      c.restore();
      if(snow && mist>.01){
        cumulus(.91,484,451,77,.82*mist*(1-wide),10);
        if(wide>0)cumulus(1.13,182,731,310,.83*wide,18);
      }
      c.restore();
    }
    function drawFront(){
      c.save();
      if(snow && mist>.02 && wide<.8) {
        cumulus(1.34,549,363,62,.64*mist*(1-smooth(wide/.8)),15);
        c.fillStyle='rgba(236,219,206,'+(.21*mist*(1-smooth(wide/.54)))+')';
        c.fillRect(0,0,W,H);
      }
      if(snow && wide>0){
        cumulus(1.04,145,1761,113,.93*wide,20,.14);
        cumulus(1.56,20,1227,955,.97*wide,24,.208);
        cumulus(2.27,-31,1010,21,.97*wide,27,.24);
        cumulus(3.21,100,1220,114,.93*wide,31,.32);
        c.fillStyle=gradient(H*.57,H,'#15193100','#2520338f','#111426f8');
        c.fillRect(0,H*.57,W,H*.44);
      }
      if(ground<H+30 && wide<.5){
        if(snow)c.globalAlpha=1-smooth(wide*2);
        if(town || forest){
          const u=ground+Math.max(64,65*k);
          for(const [center,span,h] of [[-57,209,71],[95,211,44],[252,250,59],[404,203,75],[624,284,64]]){
            grove(x(center,1.54)-span*k*.81,u,span*k*1.62,h*k,.94,center===252);
          }
        }
        if(forest){
          const n=Math.floor(X/42);
          for(let j=n-14;j<n+14;j++){
            const r=rng(119+j*93),u=x(j*42+r()*19,1.65),size=(21+r()*46)*k;
            if(u<-size||u>W+size)continue;
            fir(u,ground+42*k,size,'#0b1821',j);
          }
        }
        const Y=ground+Math.max(30,22*k);
        if(Y<H && !town){
          const rand=rng(199);c.fillStyle=gradient(Y-5,H,town?'#17272a':forest?'#132528':'#2f2333','#0e101c');
          c.beginPath();c.moveTo(-2,H+1);
          for(let u=-2;u<W+7;u+=4){
            const f=u/k/1.94+X;
            c.lineTo(u,Y+k*(4*Math.sin(f*.042)+3*Math.cos(f*.11)+rand()*1.42));
          }
          c.lineTo(W+7,H+1);c.fill();
        }
      }
      c.restore();
      if(snow)HB.abq.dusk.tint(c,W,H,age);
    }
    return {light,get horizon(){return horizon;},setTime(s){t=fixed?0:s;light.t=t;},setCamera(u,a,z){X=u;A=a;k=z;},setRiver(){},update(){},draw,drawFront};
  }
  HB.abq.mountains={createScene};
})(globalThis.HB);
