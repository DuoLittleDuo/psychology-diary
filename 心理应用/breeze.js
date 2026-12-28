// Separate transparent plane so the meadow stays crisp and stationary.
(() => {
  const canvas=document.getElementById('weather'), c=canvas.getContext('2d');
  let w,h,land,offset,dpr,raf,prev=0,elapsed=0;
  const sin=Math.sin,cos=Math.cos, tau=Math.PI*2;
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    dpr=Math.min(devicePixelRatio,1.5);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    land=w<=h?h*1660/948:w;offset=(w-land)/2;
  }
  const rng=i=>Math.abs(sin(i*734.89+1.5)%1);
  function ripples(t){
    for(let i=0;i<90;i++){
      const y=.627+rng(i+2)*.026;
      const phase=t*(1.3+.8*rng(i+20))+i*4;
      const x=(.17+.60*rng(i*7)+.005*sin(phase*.48))*land+offset;
      const fade=Math.max(0,sin(phase));
      c.fillStyle='rgba(255,255,245,'+.87*fade+')';
      const r=(2+9*rng(i+35))*fade;
      c.beginPath();c.ellipse(x,y*h,r,.85,0,0,tau);c.fill();
      if(i%9===0 && fade>.94){
        c.beginPath();c.ellipse(x,y*h,.9,5*fade,0,0,tau);c.fill();
      }
    }
  }
  function birds(t){
    for(let i=0;i<4;i++){
      const x=(((t*.022+1.05)%1.5)-.2)*w-i*27;
      const y=h*(.30+.055*sin(.23*t+i*.37))+(i%2?14:-9);
      const span=(7+i%3*2), lift=2.1+3*sin(t*4.5-i*1.4);
      c.beginPath();c.moveTo(x-span,y-lift);
      c.quadraticCurveTo(x-2,y-lift-1,x,y+1);
      c.quadraticCurveTo(x+2,y-lift-1,x+span,y-lift);
      c.strokeStyle='#426389aa';c.lineWidth=1.35;c.stroke();
    }
  }
  function leaves(t){
    for(let i=0;i<17;i++){
      const speed=.038+.019*rng(i+8);
      const p=(i*.618+t*speed)%1;
      const depth=.5+.6*rng(i*4);
      const x=w*(i%3===1?1.28-1.39*p:1.32*p-.18)+38*sin(p*17+i);
      const y=h*(rng(i+6)*.72-.19+p*.66)+26*cos(p*19+i);
      c.save();c.translate(x,y);c.rotate(.6*sin(i+p*25)+p*6);
      c.scale(depth,depth*(.62+.45*cos(17*p+i)));
      c.fillStyle=i%4===0?'#fff9eae6':i%3===0?'#f8d686e0':'#96c64acc';
      c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(-2,-9,12,0);c.quadraticCurveTo(2,11,-12,0);c.fill();
      c.fillStyle='#fff5';c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(0,-8,12,0);c.fill();c.restore();
    }
  }
  function flowers(t){
    for(let i=0;i<36;i++){
      const x=(i%2?w:0)+(i%2?-1:1)*w*.24*rng(i);
      const tall=(.045+.114*rng(i+33))*h, y=h-tall;
      const gust=sin(t*1.8+x*.011)+.52*sin(t*3+x*.022);
      const sway=(.045*gust+.08*sin(i))*tall;
      c.beginPath();c.moveTo(x,h+2);c.quadraticCurveTo(x+sway*.21,y+tall*.28,x+sway,y);
      c.lineWidth=2;c.strokeStyle='#73995099';c.stroke();
      c.save();c.translate(x+sway,y);c.rotate(gust*.12);const size=2+tall*.029;
      c.fillStyle=['#fffef0ed','#ffe570ea','#ffbebaee'][i%3];
      for(let j=0;j<7;j++){
        c.rotate(tau/7);c.beginPath();c.ellipse(size*1.25,0,size*1.06,size*.53,0,0,tau);c.fill();
      }
      c.fillStyle='#ffb63e';c.beginPath();c.arc(0,0,size*.81,0,tau);c.fill();c.restore();
    }
  }
  function clouds(t){
    c.save();c.translate(offset,0);c.scale(land/1500,h/860);
    for(let i=0;i<7;i++){
      const x=(i*474+t*(4+i*.65))%1950-265;
      const y=95+((i*159)%280);
      for(let j=0;j<5;j++){
        c.save();c.translate(x+j*41,y+7*sin(j*4));c.scale(1,.28);
        const r=47+23*sin(i+j);
        const g=c.createRadialGradient(0,0,0,0,0,r);
        g.addColorStop(0,'#fffffa57');g.addColorStop(1,'#fff0');
        c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
      }
    }
    c.restore();
  }
  function frame(ms) {
    raf=requestAnimationFrame(frame);
    if(ms-prev<15)return;
    elapsed+=Math.min(64,ms-prev)*.001;prev=ms;
    c.clearRect(0,0,w,h);
    clouds(elapsed);birds(elapsed);ripples(elapsed);flowers(elapsed);leaves(elapsed);
  }
  function sync(){
    cancelAnimationFrame(raf);
    if(document.body.classList.contains('still')){
      c.clearRect(0,0,w,h);return;
    }
    if(!document.hidden && !document.getElementById('sheet').open)raf=requestAnimationFrame(frame);
  }
  const watcher=new MutationObserver(sync);
  watcher.observe(document.body,{attributes:true,attributeFilter:['class']});
  watcher.observe(document.getElementById('sheet'),{attributes:true,attributeFilter:['open']});
  addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);
  resize();sync();
})();
