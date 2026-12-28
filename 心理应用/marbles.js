'use strict';
// Keep native, keyboard-accessible buttons even while the balls are moving.
(() => {
  const dome=document.getElementById('gachaDome');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let balls=[],w,h,r,raf=0,last=0,elapsed=0;
  function layout(){
    cancelAnimationFrame(raf);
    dome.classList.remove('loose');
    const nodes=Array.from(dome.querySelectorAll('button'));
    w=dome.clientWidth;h=dome.clientHeight;r=nodes.length?nodes[0].offsetWidth/2:0;
    balls=[];
    for(const el of nodes)el.style.removeProperty('translate');
    if(!w||!h||!r||reduced.matches||document.documentElement.classList.contains('quiet-motion'))return;
    // A full dome becomes a scrollable shelf. Leave room to lift a ball without covering another.
    const cols=Math.floor((w-12)/(2*r+2)),rows=Math.floor((h-64)/(2*r+3));
    if(nodes.length>cols*rows)return;
    dome.classList.add('loose');
    balls=nodes.map((node,i)=>{
      const count=Math.min(cols,nodes.length-Math.floor(i/cols)*cols);
      return {node,x:w/2+(i%cols-(count-1)/2)*(2*r+2),y:r+Math.random()*40,
        vx:(Math.random()-.5)*76,vy:55+Math.random()*60,wait:i*.035};
    });
    run();
  }
  function run(){
    cancelAnimationFrame(raf);
    elapsed=0;last=performance.now();
    display();raf=requestAnimationFrame(tick);
  }
  function edges(b){
    const floor=h-r-3;
    if(b.y>=floor){
      b.y=floor;b.vy=b.vy>40?-.43*b.vy:0;b.vx*=.93;
    }
    if(b.x<r+2){b.x=r+2;b.vx=Math.abs(b.vx)*.65;}
    if(b.x>w-r-2){b.x=w-r-2;b.vx=-Math.abs(b.vx)*.65;}
    const cap=Math.min(w*.5,110);
    if(b.y<cap){
      const dx=b.x-Math.max(cap,Math.min(w-cap,b.x)),dy=b.y-cap,length=Math.hypot(dx,dy);
      if(length>cap-r-2){
        const nx=dx/length,ny=dy/length,v=Math.max(nx*b.vx+ny*b.vy,0);
        b.x-=nx*(length-cap+r+2);b.y-=ny*(length-cap+r+2);
        b.vx-=nx*1.55*v;b.vy-=ny*1.55*v;
      }
    }
  }
  function step(dt){
    for(const a of balls){
      if(a.wait>elapsed)continue;
      a.vy+=1050*dt;a.y+=a.vy*dt;a.x+=a.vx*dt;
      edges(a);
    }
    for(let n=0;n<4;n++){
      for(let i=0;i<balls.length;i++){
        const a=balls[i];if(a.wait>elapsed)continue;
        for(let j=0;j<i;j++){
          const b=balls[j],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
          if(len>=r*2+1||!len)continue;
          const x=dx/len,y=dy/len,push=(2*r+1-len)/2;
          a.x-=x*push;a.y-=y*push;b.x+=x*push;b.y+=y*push;
          const hit=Math.max(0,(a.vx-b.vx)*x+(a.vy-b.vy)*y)*.77;
          a.vx-=hit*x;a.vy-=hit*y;b.vx+=hit*x;b.vy+=hit*y;
        }
        edges(a);
      }
    }
  }
  function display(){
    for(const b of balls){
      b.node.style.translate=(b.x-r).toFixed(2)+'px '+(b.wait>elapsed?-3*r:b.y-r).toFixed(2)+'px';
    }
  }
  function tick(now){
    if(!dome.clientHeight||!balls.length)return;
    let dt=Math.min(.04,(now-last)/1000);
    last=now;elapsed+=dt;
    while(dt>0){const sub=Math.min(dt,1/120);step(sub);dt-=sub;}
    display();
    if(elapsed<2.25)raf=requestAnimationFrame(tick);
  }
  new ResizeObserver(layout).observe(dome);
  new MutationObserver(layout).observe(dome,{childList:true});
  reduced.addEventListener('change',layout);
  document.getElementById('gachaSpinBtn').addEventListener('click',()=>{
    if(!balls.length||dome.classList.contains('spinning'))return;
    for(const b of balls){
      b.wait=0;
      b.vx=(Math.random()-.5)*680;b.vy=-410-Math.random()*240;
    }
    run();
  });
})();
