'use strict';
// Positions are measured in stops, wrapping round the five destinations.
(() => {
  const world=$('#world'),sky=$('#sky'),stops=[...document.querySelectorAll('nav a')];
  for(const a of stops){
    const copy=a.cloneNode(true);
    copy.removeAttribute('data-time');
    if(copy.dataset.house==='tree')copy.lastChild.textContent='专注森林';
    $('#map .places').append(copy);
    a.draggable=false;
  }
  const air=$('#weather').getContext('2d'), glow=$('#fireflies').getContext('2d');
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const wrap=(x,n)=>x-n*Math.floor(x/n+.5);
  const tau=Math.PI*2;
  let w,h,vertical,step,spot=0,goal=0,activity,held,skipClick=false;
  let last=0,clock=0,px=0,py=0,tx=0,ty=0,raf;
  const flares=[];
  const stars=Array.from({length:78},(_,i)=>({
    x:Math.random(),y:Math.random()*.46,r:Math.random()*1.2+.55,speed:.7+(i%8)*.13
  }));
  const seeds=Array.from({length:74},(_,i)=>({
    a:Math.random()*5,b:Math.random(),speed:.25+(i%6)*.06,r:.9+Math.random()*2
  }));
  function size(){
    w=world.clientWidth;h=world.clientHeight;
    vertical=w/h<=1.1;step=w*(vertical?.29:.20);
    const ratio=Math.min(1.5,devicePixelRatio);
    for(const c of [air,glow]){
      c.canvas.width=w*ratio;c.canvas.height=h*ratio;c.setTransform(ratio,0,0,ratio,0,0);
    }
    project();paint();
  }
  // Buildings pass behind the companion at the crest. On a phone, two rows follow the hillside.
  function project(){
    stops.forEach((node,i)=>{
      const p=wrap(i-1.5+spot,5),a=Math.abs(p),s=Math.sign(p);
      let nx,ny,scale;
      if(vertical){
        nx=s*(.326*Math.min(1,2*a)-.046*clamp(a-.5,0,1)+.52*Math.max(0,a-1.5));
        ny=.539+.271*clamp(a-.5,0,1)+.08*Math.max(0,a-1.5);
        scale=.91+.1*clamp(a-.5,0,1);
      }else{
        nx=.204*p+.103*Math.tanh(4*p);
        ny=.577+.94*nx*nx;
        scale=1-.085*Math.max(0,a-.5);
      }
      const visibility=clamp(Math.min((a-.12)*3.4,(2.12-a)*2.5),0,1);
      const x=w*(.5+nx)+px*(vertical?4:10),y=h*ny+py*6;
      node.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-100%) scale('+(scale*(.73+.27*visibility)).toFixed(3)+')';
      node.style.opacity=visibility;
      node.inert=visibility<.66;
    });
  }
  function spin(delta){
    if(held)return;
    goal+=delta;
    if(!prefs.motion){spot=goal;project();paint();}
    else start();
  }
  $('#west').onclick=()=>spin(-1);$('#east').onclick=()=>spin(1);
  addEventListener('keydown',e=>{
    if(!prefs.showNav||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open],:popover-open'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      if(e.target.closest('nav'))$('#guide').focus({preventScroll:true});
      spin(e.key==='ArrowLeft'?-1:1);
    }
  });
  world.addEventListener('pointerdown',e=>{
    skipClick=false;
    if(!e.isPrimary||e.button!==0||e.target.closest('button,header,.write,#turn,#companion'))return;
    const now=performance.now();
    held={id:e.pointerId,x:e.clientX,y:e.clientY,offset:spot,t:now,prev:e.clientX,v:0,moved:false};
    if(!prefs.motion)return;
    flares.push({x:e.clientX,y:e.clientY,t:clock});
    start();
  });
  world.addEventListener('pointermove',e=>{
    if(!e.isPrimary)return;
    tx=(e.clientX/w-.5)*1.6;ty=(e.clientY/h-.5)*1.6;
    if(!held||held.id!==e.pointerId||!prefs.showNav)return;
    const dx=e.clientX-held.x;
    if(!held.moved&&Math.abs(dx)<7)return;
    if(!held.moved){
      world.setPointerCapture(e.pointerId);world.classList.add('grabbing');held.moved=true;
    }
    const now=performance.now();
    if(now-held.t>4){
      held.v=.65*(e.clientX-held.prev)/(now-held.t)+.35*held.v;
      held.t=now;held.prev=e.clientX;
    }
    goal=spot=held.offset+dx/step;
    project();
    if(!prefs.motion)paint();
  });
  world.addEventListener('pointerleave',()=>{tx=ty=0;});
  function drop(e){
    if(!held||held.id!==e.pointerId)return;
    if(held.moved){
      skipClick=true;
      const v=performance.now()-held.t<85?held.v:0;
      const d=spot-held.offset;
      goal=Math.round(spot+clamp(v*112/step,-1.2,1.2));
      if(goal===Math.round(held.offset)&&Math.abs(d)>.24)goal+=Math.sign(d);
      if(!prefs.motion){spot=goal;project();paint();}
      world.classList.remove('grabbing');
    }
    held=null;
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])world.addEventListener(name,drop);
  world.addEventListener('click',e=>{
    if(skipClick&&e.detail>0&&e.target.closest('nav')){e.preventDefault();e.stopPropagation();}
    skipClick=false;
  },true);
  function dot(c,x,y,r,ink){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=ink;c.fill();
  }
  const light=document.createElement('canvas');light.width=light.height=64;
  const brush=light.getContext('2d'),g=brush.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fffef4');g.addColorStop(.1,'#fffab9');g.addColorStop(.25,'#ffda5c9d');g.addColorStop(1,'#ffd35400');brush.fillStyle=g;brush.fillRect(0,0,64,64);
  function paint(){
    const t=clock;
    air.clearRect(0,0,w,h);glow.clearRect(0,0,w,h);
    for(const [i,star] of stars.entries()){
      const x=star.x*w+px*16+Math.sin(.28*t+i)*6,y=star.y*h+py*8;
      air.globalAlpha=.46+.41*Math.sin(t*star.speed+i);
      dot(air,x,y,star.r,'#fffdeb');
      if(i%6===0){
        const r=star.r*(2+air.globalAlpha*2.3);
        air.fillRect(x-.5,y-r,1,2*r);air.fillRect(x-r,y-.5,r*2,1);
      }
    }
    air.globalAlpha=1;
    // Shooting stars travel on a shallow arc across the upper sky.
    for(let i=0;i<2;i++){
      const phase=((t+8.9*i+8)%(i?14:11)-7)/1.42;
      if(phase<0||phase>1)continue;
      const x=w*((i?.65:.91)-.35*phase),y=h*(.04+.33*phase+.03*phase**2);
      const ray=air.createLinearGradient(x,y,x+w*.10,y-h*.105);
      ray.addColorStop(0,'#fffefa');ray.addColorStop(1,'#dfebff00');
      air.globalAlpha=Math.sin(phase*Math.PI)*.9;
      air.beginPath();air.moveTo(x,y);air.lineTo(x+w*.10,y-h*.105);air.lineWidth=1.6;air.strokeStyle=ray;air.stroke();
      dot(air,x,y,2.2,'#fff');
    }
    air.globalAlpha=1;
    // A projected band of small lights follows the moving landscape.
    const base=vertical?.26:.223;
    for(let i=0;i<seeds.length;i++){
      const f=seeds[i],z=wrap(f.a+spot,5),nx=base*z,x=(.5+nx)*w+Math.cos(i+t*f.speed)*16;
      const y=(.50+nx*nx*(vertical?.25:.91)+.45*f.b)*h+Math.sin(i+t*.62)*14;
      const c=i%6?air:glow,r=f.r*(vertical?4.6:6.1);
      c.globalAlpha=(.54+.44*Math.cos(i+t*(.65+f.speed)))*Math.min(1,(2.5-Math.abs(z))*4);
      c.drawImage(light,x-r,y-r,r*2,r*2);
    }
    air.globalAlpha=glow.globalAlpha=1;
    for(let i=flares.length-1;i>=0;i--){
      const f=flares[i],age=t-f.t;
      if(age>.7){flares.splice(i,1);continue;}
      glow.globalAlpha=1-age/.7;
      for(let k=0;k<12;k++){
        const a=k*tau/12,r=(1-(1-age/.7)**3)*(30+k%4*10);
        glow.drawImage(light,f.x+r*Math.cos(a)-9,f.y+r*Math.sin(a)-9,18,18);
      }
    }
    glow.globalAlpha=1;
  }
  function loop(now){
    raf=0;
    if(document.hidden||!prefs.motion||document.body.classList.contains('travel'))return;
    const dt=clamp((now-last)/1000,0,.05);last=now;clock+=dt;
    const prevX=px,prevY=py;
    px+=(tx-px)*(1-Math.exp(-5*dt));py+=(ty-py)*(1-Math.exp(-5*dt));
    const isTurning=Math.abs(spot-goal)>.0001;
    if(isTurning&&!held){
      spot+=(goal-spot)*(1-Math.exp(-13*dt));
      if(Math.abs(spot-goal)<.001)spot=goal;
    }
    if(isTurning||Math.abs(prevX-px)+Math.abs(prevY-py)>.0001)project();
    const sx=px*.75+.34*Math.sin(clock*.22),sy=py*.42+.24*Math.cos(clock*.31);
    sky.style.transform='translate3d('+sx.toFixed(3)+'%,'+sy.toFixed(3)+'%,0)';
    if(isTurning||held||!activity||now-activity>=30){paint();activity=now;}
    start();
  }
  function start(){if(!raf&&prefs.motion&&!document.hidden)raf=requestAnimationFrame(loop);}
  function resume(){
    if(!prefs.motion){
      spot=Math.round(goal);goal=spot;px=py=tx=ty=0;sky.style.transform='';flares.length=0;project();paint();
    }else start();
  }
  new MutationObserver(resume).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',resume);
  new ResizeObserver(size).observe(world);
  size();start();
})();
