// 480 × 270 logical stage. A single clock drives the scenery, weather and cues.
// All illustrations are drawn locally, including the static destination previews.
const TravelScenes = (() => {
  const worlds = {
    snow: ['#101745','#345baf','#ffa6a4', '夜色落在长白山。', '松枝上的积雪又厚了一点。', '亭子里还留着一杯热茶。'],
    lake: ['#91bed2','#f3c9c5','#ffe8aa', '春雨漫过苏堤。', '桥下，水纹一圈圈散开。', '画舫带着一缕茶香靠岸。'],
    city: ['#161137','#5e357b','#ff775c', '长安入夜，坊门开了。', '一盏灯，又一盏灯。', '烟火在屋檐上方盛开。'],
    island: ['#1a528f','#ffad94','#ffde8a','海水正从礁石间退去。', '远处出现了一只小帆船。', '塔灯扫过海面，照亮归途。'],
    desert: ['#2a2462','#c35a80','#ffbe69','日落后的鸣沙山很安静。', '沙脊上，驼队慢慢经过。', '七颗星在泉水上方相连。'],
    forest: ['#14626c','#88cf94','#fff4ad','雨刚停，叶尖上还挂着水珠。', '溪流穿过苔藓和石头。', '林间渐渐亮起星星点点的光。'],
    terrace: ['#5865aa','#f2a191','#ffde93', '天边泛起鱼肚白。', '云雾从山谷向上漫开。', '第一束光落进层层水镜。'],
    aurora: ['#090f36','#17578d','#46c9cc','漠河，零下三十度。', '夜空中铺开一幅彩色的纱。', '冰屋亮着灯，等人回家。']
  };
  const tau = Math.PI*2;
  const {sin,cos,abs,floor} = Math;
  const rand = i => { const x = sin(i*34.517+2.31)*8794; return x-floor(x); };
  const ramp = x => Math.max(0,Math.min(1,x));
  function draw(c, kind, t, progress=0, picked=0) {
    const pixel = c.width===480;
    const g=c.getContext('2d');
    g.setTransform(c.width/480,0,0,c.height/270,0,0);
    const [a,b,d]=worlds[kind];
    const pulse=(1-cos(t*tau/24))/2, last=ramp((t-14)/5);
    const bright = progress>=3 ? 1 : .2*progress+.2*picked;
    function gradient(y,y2,...colors) {
      const fill = g.createLinearGradient(0,y,0,y2);
      colors.forEach((col,i)=>fill.addColorStop(i/(colors.length-1),col));
      return fill;
    }
    function box(x,y,w,h,color) {
      g.fillStyle=color;
      if (pixel) g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
      else g.fillRect(x,y,w,h);
    }
    function path(color,...coords) {
      g.beginPath();g.moveTo(coords[0],coords[1]);
      for (let i=2;i<coords.length;i+=2) g.lineTo(coords[i],coords[i+1]);
      g.closePath();g.fillStyle=color;g.fill();
    }
    function dot(x,y,r,color,v=r) {
      g.beginPath();g.ellipse(x,y,r,v,0,0,tau);g.fillStyle=color;g.fill();
    }
    function glow(x,y,r,color='#ffbe56') {
      const f=g.createRadialGradient(x,y,0,x,y,r);
      f.addColorStop(0,color+'ba');f.addColorStop(1,color+'00');
      box(x-r,y-r,r*2,r*2,f);
    }
    function ridge(y,h,color,seed) {
      const pts=[-5,270];
      for(let x=-5;x<=490;x+=5){
        pts.push(x,y-h*(.46*sin(x/49+seed)+.23*cos(x/21+seed)+.15*rand(x+seed)));
      }
      path(color,...pts,490,270);
    }
    function pine(x,y,h,col,snow=false){
      box(x-h*.04,y-h*.77,h*.08,h*.77,col);
      for(let i=0;i<4;i++){
        const r=h*(.12+.04*i),top=y-h*(1-.18*i);
        path(col,x-r,top+h*.36,x,top,x+r,top+h*.36,x,top+h*.31);
        if (snow) path('#c8ecff',x-r*.75,top+h*.26,x,top,x+r*.72,top+h*.26,x+.5,top+h*.17);
      }
    }
    function light(x,y,r,on=true,color='#ff5a38'){
      if(on)glow(x,y,r*4);
      box(x-1,y-r-7,2,2*r+13,'#9d4c43');
      box(x-r*.5,y-r-2,r,2,'#ffb356');
      dot(x,y,r*.82,on?color:'#8b4255',r);
      if(on)dot(x-1,y,r*.43,'#ffc054',r*.88);
      box(x-r*.5,y+r,r,2,'#ffbc57');
    }
    function roof(x,y,w,snow=false) {
      path('#222046',x-w,y-9,x-w*.63,y-12,x,y-35,x+w*.63,y-12,x+w,y-9,x+w*.82,y+2,x-w*.82,y+2);
      const col=snow?'#d2edff':'#53508c';
      path(col,x-w,y-13,x-w*.6,y-17,x,y-37,x+w*.6,y-17,x+w,y-13,x+w*.84,y-8,x,y-29,x-w*.84,y-8);
      path(snow?'#669acb':'#af6082',x-w,y-9,x-w*.46,y-6,x+w*.46,y-6,x+w,y-9,x+w*.8,y-4,x-w*.8,y-4);
      box(x-w*.8,y,w*1.6,2,'#eb9269');
      box(x-2,y-42,4,8,'#2a2045');dot(x,y-42,3,'#ffd69b');
    }
    function pagoda(x,y,n=4){
      g.save(); g.translate(x,y); g.scale(.63,.63);
      for(let i=0;i<n;i++){
        box(-22+i*2,-33*i-35,44-i*4,35,'#4e394d');
        for(let j=-1;j<2;j++)box(j*10-2,-33*i-18,5,11,'#ffba67');
        roof(0,-33*i-29,45-i*4);
      }
      g.restore();
    }
    function water(y,col,col2,x){
      box(0,y,480,270-y,gradient(y,270,col,col2));
      for(let i=0;i<170;i++){
        const yy=y+rand(i+1)*(270-y),xx=rand(i)*480+sin(t*1.7+i)*6;
        box(xx,yy,rand(i+64)*20+4,1+rand(i*3),i%2?'#ffffff38':'#173c712d');
      }
      for(let i=0;i<35;i++){
        const k=rand(i+6);
        box(x+(rand(i)-.5)*k*97+sin(i+t*2)*10,y+k*(270-y),7+k*15,1.7,'#ffdc8a94');
      }
    }
    function cloud(x,y,w,col){
      for(let i=0;i<8;i++)dot(x+(i-3)*w*.17,y+rand(i)*6,w*.22,col,w*.032*(1+rand(i+3)));
    }
    function sparks(count,col,mode){
      for(let i=0;i<count;i++){
        const z=rand(i)*1.7+.22, x=rand(i+52)*500+7*sin(t+i);
        if(mode==='rise') box(x,270-((rand(i+34)*270+t*4*z)%270),z,z,col);
        else box(x,(rand(i+35)*270+t*(mode==='rain'?101:12)*z)%270,z,mode==='rain'?6:z,col);
      }
    }
    function gull(x,y,k) {
      const wing=sin(t*4+k)*4;
      path('#383955',x-9,y-wing,x-3,y-1,x,y,x+4,y-2,x+8,y-wing,x,y+3);
    }
    box(0,0,480,270,gradient(0,155,a,b,d));
    if(['city','snow','aurora','desert'].includes(kind)){
      for(let i=0;i<93;i++){
        const s=.8+rand(i+43)+.55*cos(i*3+t*3);
        box(rand(i)*480,rand(i+31)*123,s,s,'#fcf2de');
      }
    }
    switch(kind) {
      case 'snow':
      case 'aurora': {
        const polar=kind==='aurora';
        if (polar) {
          g.save(); g.globalCompositeOperation='screen';
          const ribbons=['#31f5ae','#e08fff','#6db7ff'];
          for(let j=0;j<3;j++) {
            const color=ribbons[j];
            g.globalAlpha=.24+.32*bright+.46*ramp((t-5*j)/5);
            const curtain=gradient(0,69,color+'00',color+'11',color+'bf',color+'00');
            for(let x=0;x<480;x+=2){
              const y=15*j+21*sin(x*.022+j+t*.7)+11*cos(x*.046-t*.4)+rand(x)*4;
              g.save(); g.translate(x,y); g.transform(1,0,-.19,1,0,0); box(0,0,3,69,curtain); g.restore();
            }
          }
          g.restore();
        } else {
          glow(352,58,61,'#f9e5d9'); dot(352,58,19,'#fff2cc'); dot(359,52,17,'#5867a0');
        }
        ridge(130,54,'#726eae',2); ridge(149,41,'#3a5697',8);
        for(let i=0;i<47;i++)pine(i*11,184,26+rand(i)*50,'#274477');
        ridge(177,26,gradient(151,266,'#ccedff','#88a9e2'),9);
        ridge(218,24,'#d9ecff',6);
        if(polar) {
          const x=282;
          dot(x,182,84,'#b3d7fa',66);dot(x-13,180,70,'#d6f6ff',60);
          for(let i=0;i<4;i++){
            const r=43+i*11,y=136+i*13;
            box(x-r,y,r*2,2,'#97bfe1');
            for(let j=0;j<3;j++)box(x-r+17+i%2*9+30*j,y+1,2,12,'#97bfe1');
          }
          box(x-25,153,50,30,'#425687'); dot(x,157,25,'#425687',21);
          box(x-18,157,36,26,'#ffa560');dot(x,157,18,'#ffa560');
          glow(x,166,41+bright*40);
          for(let i=0;i<4;i++) light(166+i*24,174+sin(i)*4,7,progress||picked>i,['#31ecad','#fc79be','#60c6ff','#ff6f32'][i]);
        } else {
          for(let i=0;i<4;i++)box(133+i*42,101,9,87,'#762f48');
          box(139,111,131,67,gradient(113,181,'#362352','#e66042'));
          for(let i=0;i<8;i++)box(151+i*15,129,11,26,progress?'#ffdb87':'#ca704b');
          box(110,177,185,13,'#3f2e51'); box(108,175,189,5,'#ebf8ff');
          for(let i=0;i<4;i++) {
            box(168-8*i,187+7*i,73+16*i,7,'#66629d'); box(168-8*i,187+7*i,73+16*i,3,'#f3f7ff');
          }
          roof(202,112,115,true);
          for(let i=0;i<3;i++)light(132+i*70+sin(t*2+i)*2,125,10,progress||picked>i);
          box(318,202,50,6,'#3a365c');box(327,208,5,11,'#3a365c');box(355,208,5,11,'#3a365c');
          box(338,194,12,8,'#c15449');box(337,193,14,3,'#faf6de');
          for(let i=0;i<9;i++)dot(344+sin(i+t*2)*3,189-((i*3+t*8)%27),2,'#fff8ea66');
          if (progress>=3) glow(208,150,122,'#ffb050');
        }
        pine(43,217,160,'#142c5c',true); pine(423,201,121,'#223d76',true);
        pine(473,243,177,'#122954',true); pine(88,239,84,'#2b4a7c',true);
        ridge(249,22,'#9cbcf2',6); ridge(268,26,'#c8deff',12);
        sparks(polar?45:136,'#ffffffbd','snow');
        break;
      }
      case 'lake': {
        ridge(110,35,'#90b7be',4);ridge(126,32,'#678c92',2);
        pagoda(367,131,3);
        for(let i=0;i<5;i++)cloud((i*131+t*3)%630-70,106+i*6,110,'#e8f3ed25');
        path('#594755',0,143,0,121,80,104,158,129,173,143);
        dot(80,143,39,'#91b4af',31);water(143,'#9dc9c0','#427381',325);
        g.save();g.translate(253+9*sin(t*.44),163+2*sin(t*2));
        path('#543547',-95,0,-60,8,70,8,95,0,66,19,-68,19);
        box(-66,-35,128,40,'#803e34');
        for(let i=0;i<6;i++)box(-61+i*21,-28,15,23,progress?'#fff3bf':'#ffcf84');
        roof(-2,-33,83);light(63,-18,8,progress>=2||picked>0);
        path('#55364b',-67,-4,-106,42,-98,42,-64,-2);g.restore();
        for(let i=0;i<28;i++){
          const r=((rand(i)+t*.77)%1)*13;
          dot(rand(i+13)*470,150+rand(i+9)*115,r,'#ecf7fa94',r*.15);
        }
        path('#304b4c',0,0,155,0,63,25,24,135,0,192);
        for(let i=0;i<34;i++)for(let j=0;j<18;j++){
          let x=i*5-2+sin(t*1.8+j*.18+i)*j*.35;
          box(x,rand(i)*-63+j*5,4,7,i%2?'#28596a':'#548769');
        }
        sparks(84,'#cee9ed88','rain');
        break;
      }
      case 'city': {
        for(let i=0;i<4;i++) {
          const x=[213,356,132,284][i], y=[48,59,84,38][i], z=((t+i*1.5)%6)/6;
          if(z<.32)box(x,151-z*300,2,8,'#ffe19a');
          else {
            const r=Math.sqrt(z-.32)*61;
            for(let j=0;j<38;j++){
              const p=j*tau/38;
              box(x+r*cos(p),y+r*sin(p)+z*z*17,2,3,i%2?'#ffc7a6':'#ffcf6d');
            }
          }
        }
        ridge(138,22,'#482750',23);pagoda(259,167);
        box(0,177,480,93,gradient(177,270,'#ee8c58','#44264d'));
        for(let i=0;i<48;i++)box(rand(i)*480,177+rand(i+41)*90,7+rand(i+4)*31,2,'#ffbd7f44');
        for(let j=0;j<2;j++) {
          g.save(); if(j){g.translate(480,0);g.scale(-1,1);}
          for(let i=3;i>=0;i--) {
            const x=15+i*52,y=85+i*18;
            box(x-38,y,74,146-i*32,'#452037');roof(x,y,57);
            for(let n=0;n<3;n++)box(x-28+20*n,y+6,14,30-i*5,'#ff8a43');
            light(x+30,y+23,9-i, true);
          }
          g.restore();
        }
        for(let i=0;i<4;i++){
          const x=121+i*80, y=67+28*sin(i*1.05);
          box(x-1,0,2,y,'#301b36');light(x+3*sin(t+i),y,14,progress||picked>i);
        }
        sparks(40,'#ffc072','rise'); break;
      }
      case 'island': {
        glow(157,103,82);dot(157,103,37,'#ffda93');
        for(let i=0;i<4;i++)cloud((i*178+t*2)%600-60,90+i*13,130,'#ffdee31c');
        ridge(140,22,'#946a81',4); water(143,'#6397b6','#133865',152);
        const boat=75+t*6;
        path('#343a60',boat-20,167,boat+17,167,boat+12,174,boat-16,174);
        path('#fffcdb',boat,139,boat,165,boat-16,165);
        for(let i=0;i<3;i++)gull(61+i*35+t*8,48+i*12,i);
        path('#513e56',226,230,281,192,313,165,384,165,480,192,480,270,170,270);
        path('#93615f',253,211,302,162,390,156,461,201,381,182,314,181);
        path('#eee3d4',314,168,328,75,354,75,370,168);
        path('#e45646',319,131,322,110,359,110,363,131);
        box(324,65,36,23,'#323556');box(329,66,26,16,'#ffdf74');
        path('#c44b46',316,65,341,45,366,65);box(341,38,2,11,'#473353');
        const shine=94+sin(t*1.05)*61;
        if (progress||t%4<2||picked)path('#fff9b26e',340,69,0,shine-33,0,shine+18,340,79);
        glow(342,73,35+bright*26);
        for(let i=0;i<12;i++)dot(i*48,239+9*sin(i*.5+t*2),41,'#598cb3',8);
        break;
      }
      case 'desert': {
        dot(132,68,25,'#fff1ab'); dot(142,59,22,'#994873');
        const stars=[[255,35],[293,45],[318,64],[346,68],[364,91],[399,76],[396,47]];
        stars.forEach(([x,y],i)=>{
          if(i && (last*7>i||progress>0)) {
            g.beginPath(); g.moveTo(...stars[i-1]);g.lineTo(x,y);g.strokeStyle='#ffc5a8';g.lineWidth=1;g.stroke();
          }
          glow(x,y,12);dot(x,y,2,'#ffe9af');
        });
        ridge(133,34,'#cd7055',3);ridge(151,35,'#9c4555',4);
        ridge(172,21,'#eb995c',8);dot(286,196,118,'#ffe5a1',14);dot(284,195,115,'#56b5bc',12);
        for(let i=0;i<19;i++)box(200+sin(i+t)*16+rand(i+3)*162,190+rand(i)*10,13,1,'#f3ffffae');
        pagoda(337,186,2);ridge(224,14,'#f8b868',4);
        for(let i=0;i<4;i++){
          const x=34+i*47+6*t,y=178+i*.5+sin(i+t*3);
          dot(x,y,13,'#532945',6);dot(x-5,y-4,6,'#532945');dot(x+3,y-4,6,'#532945');
          path('#532945',x+6,y,x+15,y-18,x+19,y-18,x+14,y+1);
          dot(x+19,y-17,5,'#532945',3);
          for(let j=0;j<4;j++)box(x-8+j*5,y+4,2,10+sin(t*5+j)*2,'#532945');
        }
        for(let i=0;i<60;i++)box((rand(i)*502+t*19)%502-20,212+rand(i+3)*66,8,1,'#ffe19b');
        ridge(250,27,'#b34c4c',12);break;
      }
      case 'forest': {
        ridge(136,62,'#3d907a',3);
        for(let i=0;i<16;i++){
          const x=rand(i)*480;
          box(x,0,10,181,'#28655c');
          dot(x,31,46,'#317664');
        }
        box(165,75,122,100,'#235654');
        box(193,72,59,109,gradient(72,181,'#79c7b9','#e1ffef'));
        for(let i=0;i<36;i++)box(191+rand(i)*61,72+(rand(i+8)*96+t*83)%96,4,15,'#f4ffff86');
        water(173,'#5fb0a2','#185c62',226);
        for(let i=0;i<18;i++)dot(192+rand(i)*65,176+sin(i+t*4)*4,9,'#cdfff8a6',6);
        for(let j=0;j<2;j++){
          g.save();if(j){g.translate(480,0);g.scale(-1,1);}
          path('#123239',0,0,81,0,62,168,138,207,0,244);
          for(let i=0;i<94;i++){
            const x=rand(i)*184,y=i%2?rand(i+4)*50:148+rand(i+1)*58;
            const r=6+rand(i+9)*18;
            dot(x,y,r,['#135448','#1e7463','#489364','#94bf5f','#376b44'][i%5]);
          }
          for(let i=0;i<13;i++){
            const x=rand(i)*179;
            box(x,0,2,78+rand(i)*70,'#174c40');
          }
          g.restore();
        }
        for(let i=0;i<3;i++)path('#ffefac23',267+30*i,0,295+30*i,0,130+27*i,182,77+28*i,176);
        for(let i=0;i<3;i++) {
          const x=114+i*33,y=108+i*12;
          box(x,y,19,84-i*11,'#8f5a35');box(x,y,5,82-i*11,'#faaf5d');dot(x+10,y,10,'#f4c580',5);
          if(progress||picked>i)glow(x+8,y+12,38);
        }
        for(let i=0;i<49;i++){
          const x=rand(i)*480+sin(t+i)*10,y=rand(i+48)*220+cos(t*.7+i)*10;
          glow(x,y,6+4*sin(i+t),'#fffe79');dot(x,y,1,'#ffff96');
        }
        ridge(259,23,'#073639',7);break;
      }
      case 'terrace': {
        const y=115-t*2.3;
        glow(292,y,99);dot(292,y,26,'#ffedac');
        ridge(111,39,'#887ca2',3);ridge(128,38,'#5d6888',12);
        for(let i=0;i<7;i++)cloud((rand(i)*610+t*6)%610-60,118+i*6,108,'#fde5f42d');
        for(let i=0;i<8;i++){
          const height=145+i*16;
          const points=[];
          for(let x=-3;x<=488;x+=6)points.push(x,height+18*sin(x*.018+i*.5)+11*sin(x*.032+i*.34));
          path('#324b53',-3,270,...points,488,270);
          g.save();g.translate(0,4);path(gradient(height-19,height+15,i%2?'#e09b79':'#538ebb','#ffc888'),-3,270,...points,488,270);g.restore();
          for(let j=0;j<13;j++)box((rand(i*13+j)*490+t*4)%490,height+rand(i+j)*14,9,1,'#fff3ca91');
        }
        for(let i=0;i<4;i++)gull(130+5*t+i*24,51+sin(i)*19,i);
        for(let i=0;i<16;i++)pine(410+rand(i)*83,195,40+rand(i+5)*64,'#203e50');
        ridge(260,25,'#243c48',4);
        break;
      }
    }
    if (progress===3) sparks(47,'#fff8b7','rise');
    box(0,0,480,270,gradient(0,270,'#08163422','#00000000','#00000000','#0a143736'));
  }

  function player(root, onTime) {
    const canvas=root.querySelector('canvas');
    const toggle=root.querySelector('[data-play]');
    const seek=root.querySelector('input[type=range]');
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let current, progress=0, picked=0, at=0, prev=0, raf, visible=true, playing=!reduce.matches;
    let pixel=false;
    function paint() {
      if(!current)return;
      const usePixel = document.documentElement.dataset.theme==='pixel';
      if(pixel!==usePixel || canvas.width===300) {
        pixel=usePixel;canvas.width=pixel?480:960;canvas.height=pixel?270:540;
      }
      draw(canvas,current,at,progress,picked);
      seek.value=at;
      onTime(worlds[current][3+Math.min(2,floor(at/8))],floor(at),playing);
    }
    function tick(time) {
      if(!prev || time-prev>=48) {
        if(prev)at=(at+Math.min(.2,(time-prev)/1000))%24;
        prev=time; paint();
      }
      raf=requestAnimationFrame(tick);
    }
    function update(){
      cancelAnimationFrame(raf);prev=0;
      root.classList.toggle('stopped',!playing);
      toggle.setAttribute('aria-label',playing?'暂停场景':'播放场景');
      toggle.title=playing?'暂停场景':'播放场景';
      paint();
      if (playing && visible && !document.hidden)raf=requestAnimationFrame(tick);
    }
    toggle.onclick=()=>{ playing=!playing; update(); };
    root.querySelector('[data-rewind]').onclick=()=>{ at=0; playing=true; update(); };
    seek.oninput=()=>{at=Number(seek.value);prev=0;paint();};
    document.addEventListener('visibilitychange',update);
    reduce.addEventListener('change',()=>{playing=!reduce.matches;update();});
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();}).observe(root);
    new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    return (kind, done, count) => {
      if(kind!==current){current=kind;at=0;}
      progress=done; picked=count; update();
    };
  }
  return {player,draw};
})();
