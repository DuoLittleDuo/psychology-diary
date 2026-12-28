'use strict';
// Presentation layer only. Call after the diary is committed, never instead of committing it.
function createMemoryTransition(){
  const layer=document.getElementById('memory'),canvas=layer.querySelector('canvas'),ctx=canvas.getContext('2d');
  const caption=layer.querySelector('strong'),skip=layer.querySelector('button'),machine=layer.querySelector('i');
  const tau=Math.PI*2,limit=t=>Math.max(0,Math.min(1,t)),out=t=>1-(1-limit(t))**3;
  let current;
  function finish(){
    if(!current)return;
    const {job,done}=current;current=null;
    cancelAnimationFrame(job);
    layer.close();
    done();
  }
  function lessMotion(){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return true;
    try{return JSON.parse(localStorage.getItem('xqpet.planet'))?.motion===false;}catch{return false;}
  }
  if(lessMotion())document.documentElement.classList.add('quiet-motion');
  layer.oncancel=e=>{e.preventDefault();finish();};
  skip.onclick=finish;
  layer.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();finish();}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
  function effect(ball,anchor,body,done,launch=false){
    if(current||lessMotion()||document.hidden||!layer.showModal||!ctx){done();return;}
    current={done};
    layer.classList.toggle('launch',launch);
    caption.textContent=launch?'':ball.label+' · 已收好';
    layer.style.setProperty('--ink-ball',ball.color);
    layer.showModal();
    const w=layer.clientWidth,h=layer.clientHeight,dpr=Math.min(devicePixelRatio,1.7);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    const cx=w/2,cy=h*.343,rad=Math.min(90,w*.166,h*.119),far=Math.hypot(w,h)*.54;
    const bounds=machine.getBoundingClientRect(),land=bounds.y+bounds.height*.4;
    const start=performance.now();
    const chars=Array.from(body||'').filter(x=>x.trim()).slice(0,48);
    const particles=Array.from({length:78},(_,i)=>({
      a:i*2.4,y:(i%3)*28+anchor.top+18,x:anchor.left+Math.random()*anchor.width,
      delay:Math.random()*.16,spread:Math.random()*rad*1.55,r:Math.random()*2+.7,
      ch:chars[i]
    }));
    function circle(x,y,r,fill){
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();
    }
    function orb(x,y,r,t){
      if(r<1)return;
      const aura=ctx.createRadialGradient(x,y,r*.8,x,y,r*1.6);
      aura.addColorStop(0,ball.color+'98');aura.addColorStop(1,ball.color+'00');
      circle(x,y,r*1.6,aura);
      const glass=ctx.createRadialGradient(x-r*.34,y-r*.38,0,x,y,r*1.18);
      for(const [offset,ink] of [[0,'#fffef4'],[.25,ball.color],[.68,ball.color],[.93,'#ffffff'],[1,ball.color]])glass.addColorStop(offset,ink);
      const b=new Path2D();
      const amp=launch?0:(1-limit((t-.5)*3))*(ball.key==='red'?.09:.054);
      for(let j=0;j<=140;j++){
        const angle=j/140*tau;
        const size=r*(1+amp*Math.sin((ball.key==='red'?10:4)*angle+t*15)+amp*.75*Math.cos(3*angle-t*9));
        b.lineTo(x+size*Math.cos(angle),y+size*Math.sin(angle));
      }
      b.closePath();ctx.fillStyle=glass;ctx.fill(b);
      ctx.lineWidth=1.5;ctx.strokeStyle='#fffadd';ctx.stroke(b);
      ctx.save();ctx.clip(b);
      const reflection=ctx.createLinearGradient(x,y-r,x,y+r);
      reflection.addColorStop(0,'#fff8');reflection.addColorStop(.43,'#fffcf800');
      reflection.addColorStop(.75,'#52302c38');reflection.addColorStop(1,'#fffae999');
      ctx.fillStyle=reflection;ctx.fillRect(x-r,y-r,2*r,2*r);
      ctx.fillStyle='#fff9ee';ctx.beginPath();ctx.ellipse(x-.47*r,y-.57*r,.21*r,.077*r,-.71,0,tau);ctx.fill();
      circle(x+.54*r,y+.51*r,r*.064,'#fffdeb');
      for(let i=1;i<=14;i++){
        const a=i*2.41+t*.6,dr=r*(.24+i%5*.136);
        circle(x+Math.cos(a)*dr,y+Math.sin(a)*dr,r*.016,'#fff9');
      }
      ctx.restore();
    }
    function render(now){
      if(!current)return;
      const t=(now-start)/(launch?575:1710);
      if(t>=1){finish();return;}
      ctx.clearRect(0,0,w,h);
      if(launch){
        const a=out(t*1.5),x=anchor.left+anchor.width/2,y=anchor.top+anchor.height/2;
        const r=anchor.width/2+(rad-anchor.width/2)*a+far*limit((t-.49)/.51)**3;
        orb(x+(cx-x)*a,y+(h*.5-y)*a,r,t);
      }else{
        const fall=limit((t-.49)/.26);
        const y=cy+(land-cy)*fall**2;
        const r=rad*out((t-.11)/.3)*(1-.81*fall)*(1-limit((t-.77)/.06));
        ctx.font='500 17px "Microsoft YaHei",sans-serif';ctx.textAlign='center';
        for(const p of particles){
          const a=limit((t-p.delay)/.32);
          const fly=1-(1-a)**2;
          const swirl=Math.sin(a*Math.PI)*p.spread;
          const x=p.x+(cx-p.x)*fly+swirl*Math.cos(p.a+a*4);
          const y0=p.y+(cy-p.y)*fly+swirl*Math.sin(p.a+a*4);
          ctx.globalAlpha=(1-a**4)*limit((a+.03)*8);
          if(p.ch&&a<.48){
            ctx.globalAlpha*=1-a/.48;ctx.fillStyle='#fff';ctx.fillText(p.ch,x,y0);
          }else if(a<1)circle(x,y0,p.r,ball.color);
          if(t>.72){
            const f=limit((t-.72)*3.85);
            ctx.globalAlpha=(1-f)*.95;
            const distance=(rad+p.spread)*out(f);
            circle(cx+Math.cos(p.a)*distance,land+Math.sin(p.a)*distance,p.r,'#fff8b5');
          }
        }
        ctx.globalAlpha=1;
        orb(cx,y,r,t);
        const bounce=limit((t-.71)*4.8);
        machine.style.transform='translate(-50%,-50%) translateY('+(32*(1-out(t*3)))+'px) scale('+(1+.08*Math.sin(bounce*tau)*(1-bounce))+')';
        machine.style.opacity=limit((t-.09)*5);
        caption.style.opacity=limit((t-.60)*7);
      }
      current.job=requestAnimationFrame(render);
    }
    render(start);
  }
  return {effect,finish,busy:()=>!!current};
}
