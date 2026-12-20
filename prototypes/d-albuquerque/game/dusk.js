// Am letzten Pass läuft die Abenddämmerung mit der Flugzeit. Die Mondkarte
// wird einmal auf eine Kugel projiziert. Quelle und Bildnachweis in README.md.
(function(HB){
  'use strict';
  const {images,paper}=HB.abq;
  const bound=x=>Math.max(0,Math.min(x,1));
  const smooth=x=>(x=bound(x),x*x*(3-2*x));
  let sphere;
  function moon(){
    if(sphere)return sphere;
    if(!images.lunar?.ready)return null;
    const source=document.createElement('canvas'),s=source.getContext('2d',{willReadFrequently:true});
    source.width=1024;source.height=512;s.drawImage(images.lunar,0,0,1024,512);
    const input=s.getImageData(0,0,1024,512).data,N=390;
    const result=document.createElement('canvas');result.width=result.height=N;
    const c=result.getContext('2d'),im=c.createImageData(N,N);
    for(let i=0;i<N*N;i++){
      const x=(i%N+.5)*2/N-1,y=(Math.floor(i/N)+.5)*2/N-1;
      const r=x*x+y*y;if(r>1)continue;
      const z=Math.sqrt(1-r);
      const u=Math.floor((.5+Math.atan2(x,z)/(2*Math.PI))*1024),v=Math.floor((.5+Math.asin(y)/Math.PI)*512);
      const a=input[4*(v*1024+u)];
      const l=(.49+.54*bound((a-83)/128))*(.83+.17*z);
      im.data.set([Math.min(255,32+237*l),19+231*l,26+203*l,255*bound((1-r)*N/4)],4*i);
    }
    c.putImageData(im,0,0);sphere=result;return sphere;
  }
  function haze(c,x,y,r,tint,glow) {
    const a=c.createRadialGradient(x,y,0,x,y,r);
    for(const [t,col] of [[0,tint],[.28,glow],[1,'#ffb17000']])a.addColorStop(t,col);
    c.fillStyle=a;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function sky(c,W,H,age,level,expression=.5){
    if(age<0)return;
    const night=smooth((age-9)/52),after=Math.sin(night*Math.PI);
    const rise=smooth((age-27)/54),set=smooth(age/32);
    const x=W*.82,y=H*(.264+.332*set);
    c.save();
    if(after>0){
      c.globalAlpha=after*.7;
      const orange=c.createLinearGradient(0,H*.07,0,H*.62);
      orange.addColorStop(0,'#1c224c00');orange.addColorStop(.71,'#d94c3277');orange.addColorStop(1,'#ff864a00');
      c.fillStyle=orange;c.fillRect(0,0,W,H);
    }
    if(set<1 && level>.1){
      c.globalAlpha=(1-smooth((set-.58)/.24))*smooth(age/11)*level;
      const r=H*.022;
      haze(c,x,y,r*(7+6*expression),'#fff7ddda','#ff9c4a71');
      c.fillStyle='#ffedd2';c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
    }
    if(night>0){
      c.globalAlpha=night;
      const up=c.createLinearGradient(0,0,0,H*.68);
      for(const [h,color] of [[0,'#030920'],[.46,'#0c2253'],[.72,'#203466ee'],[1,'#161c4044']])up.addColorStop(h,color);
      c.fillStyle=up;c.fillRect(0,0,W,H);
      const r=paper.rng(91474);
      for(let i=0;i<252;i++){
        const a=r()*W,b=r()*H*.48,d=.35+r()**4*1.35;
        c.globalAlpha=night*night*(.23+.72*r())*(1-smooth((b/H-.23)/.25));
        c.fillStyle=i%4?'#f7f4ed':'#9aceff';c.fillRect(a,b,d,d);
      }
    }
    if(rise>0 && level>.05){
      const size=Math.min(W*.135,H*.096);
      const px=W*(.241+.05*rise),py=H*(.565-.352*rise);
      c.globalAlpha=smooth(rise/.21)*level;
      haze(c,px,py,size*(2.5+1.2*expression),'#e1dbfcc0','#c7d9ff44');
      const globe=moon();
      if(globe){
        c.translate(px,py);c.rotate(-.16);
        c.drawImage(globe,-size,-size,2*size,2*size);
      }
    }
    c.restore();
  }
  function tint(c,W,H,age){
    if(age<0)return;
    const night=smooth((age-9)/52);
    c.save();
    c.globalCompositeOperation='multiply';
    c.globalAlpha=night*.86;
    const color=c.createLinearGradient(0,H*.29,0,H*.88);
    color.addColorStop(0,'#edefff');color.addColorStop(.18,'#7788c9');
    color.addColorStop(.46,'#394d88');color.addColorStop(1,'#252950');
    c.fillStyle=color;c.fillRect(0,0,W,H);c.restore();
  }
  HB.abq.dusk={sky,tint,smooth};
})(globalThis.HB);
