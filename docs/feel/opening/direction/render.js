// Der Ausschnitt bleibt unabhängig von der Fenstergröße zwei zu eins.
globalThis.openingCamera=function(canvas,imgs){
 const K=TakeSettings,c=canvas.getContext('2d',{alpha:false});
 const finish=openingPaper(c),wide=openingField(c,imgs);
 let cache=null;
 function layer(fn){
   const el=document.createElement('canvas');
   el.width=canvas.width;el.height=canvas.height;
   const bg=el.getContext('2d');bg.scale(el.width/K.width,el.height/K.height);
   fn(openingBed(bg,imgs));
   return el;
 }
 return function render(s){
   c.save();c.setTransform(canvas.width/K.width,0,0,canvas.height/K.height,0,0);
   if(s.shot==='strap'||s.shot==='click')openingStrap(c,s);
   else if(s.shot==='bed'){
     if(!cache||cache.back.width!==canvas.width){
       cache={back:layer(art=>art.bed()),front:layer(art=>art.wicker())};
     }
     c.drawImage(cache.back,0,0,K.width,K.height);
     for(const b of s.bottles)if(b.seat>=0&&!b.front)openingBottle(c,b);
     c.drawImage(cache.front,0,0,K.width,K.height);
     for(const b of s.bottles)if(b.seat<0&&!b.front)openingBottle(c,b);
     for(const b of s.bottles)if(b.front)openingBottle(c,b);
   }else{cache=null;wide(s)}
   finish((s.shot==='field'||s.shot==='drive') ? .58 : 1);
   c.restore();
 };
};
