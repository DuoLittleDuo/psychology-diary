'use strict';
const $=id=>document.getElementById(id);
const places=[
 ['雪境','雪夜灯笼','雪亭游客','手机落在了雪夜亭子附近。沿着脚印调查，重新点亮亭边的三盏灯笼。','寻物 · 机关',35,112],
 ['极光带','极光快门','极光观测员','找准北极星，等云层散开，拍下夜空中的极光。','摄影追光',67,-19],
 ['中式庭院','庭院家书','庭院管家','读懂家书，布置盆景和灯笼，打开水榭机关。','摆放解谜',28,105],
 ['摩登城市','城市失物','通勤旅客','核对目击证词，在城市中定位丢失的手机。','轻探案',40,-74],
 ['南极','企鹅观察站','观察站研究员','记录企鹅行为，绕过冰裂缝送达救援物资。','观察 · 路径规划',-72,15],
 ['秘方厨房','一道失传的菜','秘方传人','根据残页找齐食材，控制配比与火候。','调制秘方',45,12],
 ['潮汐沙滩','贝壳小铺','海边工匠','沿潮线拾贝，制作手链和吊坠，再到遮阳摊卖出你的作品。','采集 · 制作 · 经营',-17,151],
 ['红岩沙漠','沙漠彩靶','游园管理员','在红岩间的游园摊位挑战移动彩靶。','限时 · 反应',28,23],
 ['终章','地球之夜','地球任务局','连接各地任务节点，修复全球任务网络。','综合解谜',-12,-53],
 ['雾林','森林钟声','护林员','记住木琴的音符顺序，再敲响林间的三座音柱。','记忆 · 顺序',-10,-68],
 ['灯港','港口快递','港务员','按货单把两件包裹分别送到正确的码头。','分拣 · 配送',51,4],
 ['高地','星台校准','天文馆员','转动三面反射镜，把星光送进观测控制台。','观察 · 校准',-30,-70]
];
let save={results:{},stars:0,coins:0,fragments:[],photos:[],upgrade:false};
try{Object.assign(save,JSON.parse(localStorage.getItem('earth-atlas-v1'))||{})}catch{}
function persist(){try{localStorage.setItem('earth-atlas-v1',JSON.stringify(save))}catch{notify('浏览器无法写入存档，当前进度仍可继续。')}updateTotals()}
function earned(index){return index===0?save.stars:save.results[index]||0}
function updateTotals(){
 const earnedStars=places.map((_,i)=>earned(i));
 $('totals').textContent='印记 '+earnedStars.filter(Boolean).length+' / '+places.length+'　★ '+earnedStars.reduce((sum,n)=>sum+n,0)+'　◈ '+save.coins
}
function dialog(title,body,actions=[],paper=false){
 $('modal').classList.toggle('letter',paper);
 $('dialogBody').innerHTML=(paper?'<div class="paper-top"><span>◈ 地球任务局 · 正式委托</span><span class="seal">'+places[selected][0]+'站</span></div>':'')+'<h2>'+title+'</h2>'+body+'<div class="actions"></div>';
 const bar=$('dialogBody').querySelector('.actions');
 for(const [label,fn] of [...actions,['关闭',()=>{}]]){
   const b=document.createElement('button');b.textContent=label;
   if(fn===actions[0]?.[1])b.className='primary';
   b.onclick=()=>{$('modal').close();fn()};bar.append(b);
 }
 if(!$('modal').open)$('modal').showModal();
}
let selected=0, longitude=106, tilt=23;
function select(index,recenter=true){
 selected=index;
 $('regionPosition').textContent=(index+1)+' / '+places.length;
 $('regionPrev').disabled=index===0;$('regionNext').disabled=index===places.length-1;
 const [region,title,person,brief,type,lat,lon]=places[index];
 if(recenter){longitude=lon;tilt=lat*.68}
 $('region').textContent=region+'　/　'+type;$('title').textContent=title;$('brief').textContent=brief;
 const best=earned(index);
 $('details').textContent=person+'　·　'+(best?'最佳 '+'★'.repeat(best):'尚未完成');
 $('launch').textContent=best?'再次挑战':'查看场景';
 [...$('route').children].forEach((b,i)=>{
   b.classList.toggle('selected',i===index);
   b.querySelector('small').textContent=earned(i)?'★'.repeat(earned(i)):'可挑战';
 });

}
function browseRegion(direction){
 const index=selected+direction;
 if(index<0||index>=places.length||!$('travel').hidden||$('modal').open)return;
 select(index);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(const id of ['mini','region','title','brief','details']){
   $(id).animate([{opacity:.28,transform:'translateX('+(direction*18)+'px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'});
  }
 }
}
$('regionPrev').onclick=()=>browseRegion(-1);
$('regionNext').onclick=()=>browseRegion(1);
let swipeStart=null;
$('regionCard').addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!e.target.closest('button'))swipeStart=[e.clientX,e.clientY];
});
$('regionCard').addEventListener('pointercancel',()=>{swipeStart=null});
$('regionCard').addEventListener('pointerup',e=>{
 if(!swipeStart)return;
 const dx=e.clientX-swipeStart[0],dy=e.clientY-swipeStart[1];
 swipeStart=null;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)browseRegion(dx<0?1:-1);
});
document.addEventListener('keydown',e=>{
 if(worldBrowser.hidden&&!$('lobby').hidden&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&!$('modal').open&&!e.target.closest('button')){
   e.preventDefault();browseRegion(e.key==='ArrowLeft'?-1:1);
 }
});
const columns=3;
const sceneKeys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
const sceneDirections={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const directionButtons=[['Prev','left'],['Next','right'],['Up','up'],['Down','down']];
function neighbor(direction){
 const [dx,dy]=sceneDirections[direction];
 const col=selected%columns+dx,row=Math.floor(selected/columns)+dy;
 const next=row*columns+col;
 return col>=0&&col<columns&&row>=0&&next<places.length?next:-1;
}
function syncScenePager(){
 for(const [suffix,direction] of directionButtons){
  const button=$('screen'+suffix),next=neighbor(direction);
  button.hidden=next<0;
  if(next>=0){button.setAttribute('aria-label','前往'+places[next][1]);button.title=places[next][1]}
 }
}
function switchScene(direction){
 const next=neighbor(direction);
 if(!run||next<0||!$('travel').hidden||$('modal').open)return;
 const complete=run.expedition?.done||false;
 const title=places[next][1];
 dialog('前往'+title,complete?'<p>当前委托的星级和印记已记录。</p>':'<p>切换场景会结束当前这次挑战。已记录的印记、星级和收藏会保留。</p>',[
  ['切换场景',()=>transition(title,places[selected][0]+'  ·  '+places[next][0],()=>{
   leave(false);
   select(next);
   if(next===0)start();else launchExpedition(next);
  },sceneDirections[direction])]
 ]);
}
for(const [suffix,direction] of directionButtons)$('screen'+suffix).onclick=()=>switchScene(direction);
function makeButton(container,label,fn,cls=''){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;container.append(b);return b
}
const pinEls=places.map((p,i)=>{
 const route=makeButton($('route'),'',()=>select(i));
 const title=document.createElement('strong');title.textContent=p[0];route.append(title,document.createElement('small'));
 const b=makeButton($('pins'),'',()=>select(i,false),'spot pin');b.title=p[0];b.setAttribute('aria-label',p[0]);return b;
});
const rad=Math.PI/180;
function surface(lat,lon){
 const a=lat*rad,b=(lon-longitude)*rad,t=tilt*rad;
 const y=Math.sin(a),z=Math.cos(a)*Math.cos(b);
 return [Math.cos(a)*Math.sin(b),y*Math.cos(t)-z*Math.sin(t),y*Math.sin(t)+z*Math.cos(t)];
}
const continents=[
 [[72,-168],[73,-134],[63,-104],[73,-82],[62,-62],[49,-54],[44,-67],[34,-77],[24,-81],[18,-94],[8,-78],[16,-89],[22,-106],[36,-121],[53,-130],[60,-151]],
 [[13,-80],[7,-62],[4,-51],[-7,-35],[-23,-42],[-36,-57],[-54,-68],[-40,-73],[-19,-71],[-5,-81]],
 [[83,-68],[81,-24],[69,-20],[59,-47],[68,-58]],
 [[36,-10],[46,-10],[56,-5],[71,27],[65,45],[73,63],[76,105],[72,144],[65,179],[53,160],[48,142],[34,128],[19,111],[8,106],[0,102],[13,99],[21,91],[8,77],[26,65],[23,56],[15,43],[32,35],[42,29],[39,18],[52,14],[43,7]],
 [[35,-6],[37,11],[31,32],[13,45],[9,51],[-4,40],[-33,28],[-34,18],[-19,12],[3,9],[5,-6],[15,-17],[28,-13]],
 [[-11,132],[-15,145],[-25,154],[-39,146],[-35,116],[-22,114]],
 [[-3,114],[-7,121],[-8,133],[-4,142],[0,130],[5,119]],
 [[-35,172],[-47,166],[-43,173]]
];
function inPolygon(x,y,poly){
 let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [yi,xi]=poly[i],[yj,xj]=poly[j];
 if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit
 }return hit;
}
const cells=[];
for(let lat=-90;lat<90;lat+=5)for(let lon=-180;lon<180;lon+=5){
 const land=lat<-73||continents.some(p=>inPolygon(lon+2.5,lat+2.5,p));
 cells.push({lat,lon,land});
}
function context(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,devicePixelRatio||1);
 if(!w||!h)return null;
 if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}
 const c=canvas.getContext('2d');c.setTransform(r,0,0,r,0,0);return [c,w,h]
}
function shape(c,points,color,stroke){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
 if(stroke){c.strokeStyle=stroke;c.stroke()}
}
function drawEarth(){
 const s=context($('earth'));if(!s)return;const [c,w,h]=s;const ox=w*.51,oy=h*.55,r=Math.min(w*.41,h*.43);
 c.clearRect(0,0,w,h);
 for(let i=0;i<125;i++){c.fillStyle=i%8?'#9ad6e454':'#d9f8ff';c.fillRect((i*147.71)%w,(i*i*13.57)%h,i%8?1:2,i%8?1:2)}
 c.save();c.shadowColor='#50cff5';c.shadowBlur=32;c.fillStyle='#143b52';c.beginPath();c.arc(ox,oy,r,0,Math.PI*2);c.fill();c.restore();
 const project=([x,y])=>[ox+r*x,oy-r*y];
 for(const {lat,lon,land} of cells){
   const [x,y,z]=surface(lat+2.5,lon+2.5);if(z<.015)continue;
   const pts=[[lat,lon],[lat+5,lon],[lat+5,lon+5],[lat,lon+5]].map(([a,b])=>surface(a,b));
   const light=.55+.43*Math.max(0,z*.7-x*.55+y*.34);
   const base=land?(Math.abs(lat)>62?[153,206,207]:[43,144,123]):[19,86,125];
   const shade='rgb('+base.map(v=>Math.round(v*light)).join(',')+')';
   shape(c,pts.map(project),shade,shade);
 }
 const visiblePins=[];
 pinEls.forEach((b,i)=>{
   const [x,y,z]=surface(places[i][5],places[i][6]);
   b.hidden=z<.25;
   if(!b.hidden){
     const marker=project([x,y]);
     for(const other of visiblePins)if(Math.hypot(other[0]-marker[0],other[1]-marker[1])<21)marker[0]-=22;
     visiblePins.push(marker);b.style.left=marker[0]+'px';b.style.top=marker[1]+'px';
   }
 });
}
function drag(canvas,callback){
 let pos=null;
 canvas.onpointerdown=e=>{pos=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(pos){callback(e.clientX-pos[0],e.clientY-pos[1]);pos=[e.clientX,e.clientY]}};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{pos=null};
}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
drag($('earth'),(x,y)=>{longitude-=x*.55;tilt=clamp(tilt+y*.45,-76,76)});
const snowObjects=[
 {id:'tracks',name:'雪地脚印',x:-1.6,z:2.4},
 {id:'drift',name:'东侧雪堆',x:4,z:.8},
 {id:'poem',name:'亭中诗笺',x:0,z:-2.1},
 {id:'pine',name:'松灯',x:-2.3,z:-.6},
 {id:'bamboo',name:'竹灯',x:0,z:.2},
 {id:'plum',name:'梅灯',x:2.3,z:-.6},
 {id:'table',name:'石桌',x:.5,z:-3.7},
 {id:'fire',name:'火盆',x:-4,z:.4},
 {id:'shovel',name:'木铲',x:-4,z:-2.7},
 {id:'path',name:'积雪小径',x:-3.1,z:3.6},
 {id:'flake',name:'调查',x:4.7,z:-2.5,collect:'冰纹碎片'},
 {id:'ribbon',name:'调查',x:-4.3,z:-4.3,collect:'朱红结绳'},
 {id:'tile',name:'调查',x:2.7,z:3.4,collect:'青瓦残片'}
];
const sequence=['pine','bamboo','plum'];
const objectButtons=snowObjects.map(o=>{
 const b=makeButton($('objects'),'',()=>interact(o),'spot world-hit');
 b.setAttribute('aria-label',o.name);
 return {o,b,scale:1};
});
const objectTargets=new Map(objectButtons.map(target=>[target.o.id,target]));
let run=null,yaw=0,zoom=1,player={x:0,z:4},last=0,reduced=false;
const keys=new Set();
function notify(message){$('message').textContent=message}
function refresh(){
 $('objective').textContent=!run.phone?'目标 · 找回手机':!run.open?'目标 · 打开石桌机关':'目标 · 归还手机';
 $('hint').querySelector('span').textContent='提示 '+Math.max(0,3-run.hints)+'/3';
 $('lens').querySelector('span').textContent=run.lens?'观察中':'放大镜';
 $('lens').setAttribute('aria-pressed',run.lens);
 $('finish').hidden=!run.open||!run.phone;
}
function start(){
 run={warmth:100,hints:0,lastHint:0,seconds:0,lights:[],fragments:new Set(),phone:false,lens:false,read:false,tracks:false,shovel:false,path:false,photo:false,open:false,focus:null,framing:false};
 lensPoint=null;setFraming(false);
 yaw=0;zoom=1;player={x:0,z:4};document.body.classList.add('in-mission');$('lobby').hidden=true;$('game').hidden=false;$('warmth').value=100;refresh();syncScenePager();
 notify('点击场景里的物件调查。试试雪地脚印。拖动观察，WASD 或屏幕方向键移动，键盘箭头切换场景。')
}
function transition(destination,route,swap,direction=null){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){swap();return}
 const veil=$('travel');if(!veil.hidden)return;
 veil.classList.toggle('side-switch',Boolean(direction));
 veil.style.setProperty('--side-x',direction?.[0]??0);veil.style.setProperty('--side-y',direction?.[1]??0);
 $('travelTitle').textContent=destination;$('travelRoute').textContent=route;veil.hidden=false;
 const current=run?$('game'):$('lobby');current.inert=true;keys.clear();
 setTimeout(()=>{
   swap();current.inert=false;
   (run?$('game'):$('lobby')).inert=true;
 },300);
 setTimeout(()=>{
   veil.hidden=true;$('game').inert=false;$('lobby').inert=false;
   (run?$('back'):$('launch')).focus({preventScroll:true});
 },1150);
}
const worldBrowser=$('worldBrowser');
function refreshWorld(){
 const [region,title,,brief,type]=places[selected];
 $('worldRegion').textContent=region+' · '+type;
 $('worldTitle').textContent=title;
 $('worldBrief').textContent=brief;
 $('worldPosition').textContent=(selected+1)+' / '+places.length;
 for(const [suffix,direction] of directionButtons)$('world'+suffix).disabled=neighbor(direction)<0;
 for(const [index,button] of sceneTiles.entries()){
  button.setAttribute('aria-current',String(index===selected));
 }
}
function openWorld(){
 $('lobby').inert=true;worldBrowser.hidden=false;
 document.body.classList.add('browsing-worlds');refreshWorld();
 $('worldBack').focus({preventScroll:true});
}
function closeWorld(focus=true){
 worldBrowser.hidden=true;$('lobby').inert=false;
 document.body.classList.remove('browsing-worlds');
 if(focus)$('enterWorlds').focus({preventScroll:true});
}
function showWorld(next,dx=0,dy=0){
 if(next<0||next===selected)return;
 select(next);refreshWorld();
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  $('worldPicture').getAnimations().forEach(animation=>animation.cancel());
  $('worldPicture').animate([{opacity:.55,translate:(dx*65)+'px '+(dy*65)+'px'},{opacity:1,translate:'0 0'}],{duration:280,easing:'ease-out'});
 }
}
function turnWorld(direction){showWorld(neighbor(direction),...sceneDirections[direction])}
const sceneTiles=places.map(([region],index)=>makeButton($('sceneGrid'),region,()=>showWorld(index)));
$('launch').onclick=openWorld;$('enterWorlds').onclick=openWorld;
$('worldBack').onclick=()=>closeWorld();
for(const [suffix,direction] of directionButtons)$('world'+suffix).onclick=()=>turnWorld(direction);
$('worldPlay').onclick=()=>{
 const index=selected;
 closeWorld(false);
 if(index===0)start();else launchExpedition(index);
 $('back').focus({preventScroll:true});
};
let worldSwipe=null;
worldBrowser.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
 worldSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};
 worldBrowser.setPointerCapture(e.pointerId);worldBrowser.classList.add('dragging');
});
worldBrowser.addEventListener('pointermove',e=>{
 if(worldSwipe?.id!==e.pointerId)return;
 const dx=e.clientX-worldSwipe.x,dy=e.clientY-worldSwipe.y;
 worldBrowser.style.setProperty('--world-drag',clamp(dx*.48,-130,130)+'px');
 worldBrowser.style.setProperty('--world-drag-y',clamp(dy*.48,-130,130)+'px');
});
function finishWorldSwipe(e){
 if(worldSwipe?.id!==e.pointerId)return;
 const dx=e.clientX-worldSwipe.x,dy=e.clientY-worldSwipe.y;
 worldSwipe=null;worldBrowser.classList.remove('dragging');
 worldBrowser.style.removeProperty('--world-drag');worldBrowser.style.removeProperty('--world-drag-y');
 if(e.type!=='pointerup'||Math.max(Math.abs(dx),Math.abs(dy))<45)return;
 turnWorld(Math.abs(dx)>Math.abs(dy)?(dx<0?'right':'left'):(dy<0?'down':'up'));
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])worldBrowser.addEventListener(type,finishWorldSwipe);
window.addEventListener('keydown',e=>{
 if(worldBrowser.hidden)return;
 if(e.key==='Escape'){e.preventDefault();closeWorld()}
 const direction=sceneKeys[e.key];
 if(direction){e.preventDefault();if(!e.repeat)turnWorld(direction)}
});
function leave(exitFullscreen=true){
 if(exitFullscreen&&document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
 document.body.classList.remove('in-mission');
 if(run?.expedition)cleanExpedition();
 setFraming(false);run=null;lensPoint=null;$('magnified').hidden=true;keys.clear();$('game').hidden=true;$('lobby').hidden=false;select(selected,false)}
const fullscreen=$('fullscreen');
fullscreen.hidden=!document.fullscreenEnabled||!document.documentElement.requestFullscreen;
fullscreen.onclick=async()=>{
 try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
 }catch{notify('当前浏览器无法切换全屏，仍可使用铺满窗口的场景。')}
};
document.addEventListener('fullscreenchange',()=>{
 fullscreen.textContent=document.fullscreenElement?'退出全屏':'全屏';
});
$('back').onclick=()=>dialog('返回大厅','<p>本次挑战进度会结束，已获得的图鉴和照片会保留。</p>',[['返回大厅',()=>transition('地球任务簿','雪境  ·  任务大厅',leave)]]);
let lensPoint=null;
const scene=$('snow').parentElement;
scene.addEventListener('pointermove',e=>{
 const rect=scene.getBoundingClientRect();lensPoint={x:e.clientX-rect.left,y:e.clientY-rect.top};
});
scene.addEventListener('pointerleave',()=>{lensPoint=null});
$('lens').onclick=()=>{
 setFraming(false);run.lens=!run.lens;refresh();
 if(run.lens)lensPoint={x:scene.clientWidth*.67,y:scene.clientHeight*.63};
 notify(run.lens?'移动镜片观察雪地，点击热点检查细节。':'放大镜已收起。');
};
function drawLens(){
 const lens=$('magnified');lens.hidden=!run.lens||!lensPoint||$('modal').open;
 if(lens.hidden)return;
 const source=$('snow'),w=source.clientWidth,h=source.clientHeight;
 const x=clamp(lensPoint.x,56,w-56),y=clamp(lensPoint.y,56,h-56);
 const ratio=source.width/w,radius=29*ratio;
 const offX=x>w*.62?-65:65;
 const offY=y>70?-39:39;
 lens.style.left=clamp(x+offX,56,w-56)+'px';lens.style.top=clamp(y+offY,56,h-56)+'px';
 const c=lens.getContext('2d');c.clearRect(0,0,224,224);
 c.drawImage(source,x*ratio-radius,y*ratio-radius,2*radius,2*radius,0,0,224,224);
}
function interact(o){
 if(!run)return;
 player={x:o.x,z:o.z+.65};
 const id=o.id;
 if(o.collect){
   if(run.fragments.has(o.collect))return;
   run.fragments.add(o.collect);
   if(!save.fragments.includes(o.collect)){save.fragments.push(o.collect);persist()}
   notify('收集到「'+o.collect+'」 · '+run.fragments.size+'/3');return
 }
 if(id==='tracks'){run.tracks=true;notify('脚印朝着亭子东侧延伸，在雪堆边突然中断。')}
 if(id==='drift'){
   if(run.phone){notify('手机已经收好了。');return}
   if(!run.lens){notify('雪里露出一点反光。试着用放大镜观察。');return}
   dialog('雪堆里的手机','<div class="case-phone" aria-hidden="true">🏮</div><p>拨开浮雪，露出一台深蓝色手机。锁屏照片上的红灯笼和这座亭子一样。</p>',
   [['拾取手机',()=>{run.phone=true;refresh();notify('已拾取手机。找找亭子里留下的诗笺。')}]]);
 }
 if(id==='poem'){
   run.read=true;
   dialog('亭中诗笺','<p>松迎初雪，竹守长夜，梅候归人。<br>绿灯为松，金灯为竹，绯灯为梅。</p><p class="muted">石桌边缘刻着一行小字：依诗引灯，三灯齐明，桌心自启。</p>');
 }
 if(sequence.includes(id)){
   if(run.lights.length===3){notify('三盏灯笼都已点亮。');return}
   if(sequence[run.lights.length]!==id){run.lights=[];notify('灯光闪了一下就灭了。亭中诗笺写着点灯顺序。');return}
   run.lights.push(id);
   notify(run.lights.length===3?'三盏灯笼亮起。石桌里传来轻轻一声响。':'灯笼点亮 · '+run.lights.length+'/3')
 }
 if(id==='table'){
   if(run.lights.length<3){notify('石桌中央有三道灯纹。点亮亭边三盏灯，机关才会响应。');return}
   run.open=true;refresh();notify(run.phone?'石桌机关开启。可以归还手机，也可以先完成支线。':'石桌机关已开启。游客仍在等你找回手机。')
 }
 if(id==='fire'){run.warmth=100;notify('火盆恢复了寒冷防护。')}
 if(id==='shovel'){run.shovel=true;notify('拾取了木铲。可以用它清理亭外小径。')}
 if(id==='path'){
   if(!run.shovel){notify('积雪太厚了。亭旁可能有一把可以借用的木铲。');return}
   run.path=true;notify('支线完成 · 已清扫安全路径。')
 }
}
$('notebook').onclick=()=>{
 if(run?.expedition){
 const q=run.expedition;
 dialog('任务笔记','<div class="note-sheet"><p>'+q.mission.aim+'</p><p>'+q.mission.help+'</p><p>'+q.mission.status(q)+'</p></div>');return;
 }
 dialog('任务笔记','<div class="note-sheet"><ul><li>手机 '+(run.phone?'已拾取':'待调查')+'</li><li>脚印 '+(run.tracks?'通往东侧雪堆':'待调查')+'</li><li>诗笺 '+(run.read?'松迎初雪，竹守长夜，梅候归人。<br>绿灯为松，金灯为竹，绯灯为梅。':'待调查')+'</li><li>清扫小径 '+(run.path?'已完成':run.shovel?'已取得木铲':'待完成')+'</li><li>雪亭夜景 '+(run.photo?'已完成':'待完成')+'</li><li>场景碎片 '+run.fragments.size+'/3</li></ul></div>');
};
function nextHint(){
 if(!run.phone)return ['沿脚印去亭子东侧。','留意东侧雪堆。','开启放大镜，调查东侧雪堆，再拾取手机。','drift'];
 if(run.lights.length<3)return ['亭子里有解释灯笼的线索。','查看亭中诗笺。','依次点亮松灯、竹灯、梅灯。',run.read?sequence[run.lights.length]:'poem'];
 if(!run.open)return ['灯光触发了亭子后的机关。','查看亭中的石桌。','点击石桌开启机关。','table'];
 if(!run.path)return ['亭子旁有清理雪地的工具。','检查木铲和积雪小径。','拾取木铲，然后点击积雪小径。',run.shovel?'path':'shovel'];
 if(!run.photo)return ['留一张雪亭夜景。','使用工具栏里的拍照。','三盏灯已亮，点击拍照完成支线。',null];
 const missing=snowObjects.find(o=>o.collect&&!run.fragments.has(o.collect));
 return missing?['调查尚未检查的角落。','留意标出的调查点。','点击高亮调查点拾取碎片。',missing.id]:null
}
$('hint').onclick=()=>{
 if(run?.expedition){run.expedition.hints++;notify(run.expedition.mission.help);return}
 const hint=nextHint();if(!hint){notify('主目标、支线与碎片都完成了，可以结算。');return}
 if(run.hints>=3&&run.seconds-run.lastHint<25){notify('额外提示冷却中 · 还需 '+Math.ceil(25-run.seconds+run.lastHint)+' 秒。');return}
 run.hints++;run.lastHint=run.seconds;if(run.hints>=2)run.focus=hint[3];notify(hint[Math.min(2,run.hints-1)]);refresh()
};
function setFraming(active){
 if(run)run.framing=active;
 $('photo').setAttribute('aria-pressed',active);
 $('finder').hidden=!active;$('shutter').hidden=!active;
}
$('photo').onclick=()=>{
 const active=!run.framing;
 if(active){run.lens=false;refresh()}
 setFraming(active);
 notify(active?'拖动调整视角，构图完成后按下快门。':'已退出取景模式。');
};
$('shutter').onclick=()=>{
 if(run?.expedition?.id===1){expeditionShutter(run.expedition);return}
 if(!run?.framing)return;
 const flash=document.createElement('div');flash.className='flash';scene.append(flash);
 setTimeout(()=>flash.remove(),360);setFraming(false);
 const canvas=$('snow'),thumb=document.createElement('canvas');thumb.width=520;thumb.height=Math.round(520*canvas.height/canvas.width);
 thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
 const src=thumb.toDataURL('image/jpeg',.72);
 const eligible=run.lights.length===3;
 dialog('取景照片','<img alt="雪亭取景" src="'+src+'"><p>'+(eligible?'三盏灯笼完整点亮，符合夜景支线要求。':'照片可以收藏。点亮三盏灯笼后再拍，可完成夜景支线。')+'</p>',
 [['收藏照片',()=>{save.photos.unshift(src);save.photos=save.photos.slice(0,6);if(eligible)run.photo=true;persist();notify(eligible?'支线完成 · 已收藏雪亭夜景。':'已收藏照片。')}]]
 );
};
$('finish').onclick=()=>{
 if(run?.expedition){expeditionReport();return}
 if(!run.phone||!run.open)return;
 const count=run.fragments.size,side=Number(run.path)+Number(run.photo),seconds=Math.floor(run.seconds),hints=run.hints;
 const stars=side===2&&count===3&&seconds<=480&&run.hints<=1?3:side>=1||count>=2?2:1;
 const reward=Math.max(0,stars-save.stars)*10;save.coins+=reward;save.stars=Math.max(stars,save.stars);persist();
 leave();dialog('委托完成　'+'★'.repeat(stars)+'☆'.repeat(3-stars),'<p>“手机回来了，亭子也亮了。谢谢你替这个雪夜留下一盏灯。”</p><p>支线 '+side+'/2　碎片 '+count+'/3　提示 '+hints+' 次　用时 '+seconds+' 秒</p><p>获得雪境印记。线索币 +'+reward+'。</p>',[['查看极光带',()=>select(1)]]);
};
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{
 const title=b.dataset.page;
 if(title==='任务簿')dialog(title,'<ul>'+places.map((p,i)=>'<li>'+p[1]+' · '+(earned(i)?'已完成':'可挑战')+'</li>').join('')+'</ul>');
 if(title==='图鉴')dialog(title,'<p>雪境碎片 '+save.fragments.length+'/3</p><p>'+(save.fragments.join('　')||'在雪亭附近调查，发现碎片后会自动记录。')+'</p>');
 if(title==='拍照收藏'){
   dialog(title,save.photos.length?'<div id="gallery"></div>':'<p>在雪亭内拍照并收藏，照片会显示在这里。</p>');
   save.photos.forEach(src=>{const img=document.createElement('img');img.src=src;img.alt='任务收藏照片';$('gallery').append(img)});
 }
 if(title==='工具升级')dialog(title,'<p>保温杯 · 降低寒冷防护衰减，消耗 20 线索币。</p><p>'+(save.upgrade?'已升级':'余额 '+save.coins)+'</p>',
 !save.upgrade&&save.coins>=20?[['升级保温杯',()=>{save.coins-=20;save.upgrade=true;persist();b.click()}]]:[]);
 if(title==='设置')dialog(title,'<p>飘雪动画 '+(reduced?'关闭':'开启')+'。存档保存在当前浏览器。</p>',[[reduced?'开启飘雪':'关闭飘雪',()=>{reduced=!reduced;b.click()}]]);
});
const forms=[];
let meshOwner;
function face(vertices,color,lit){forms.push({vertices,color,lit,owner:meshOwner})}
function box(x,y,z,w,h,d,colors,lit){
 const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,t=y+h;
 face([[a,t,e],[b,t,e],[b,t,f],[a,t,f]],colors[0],lit);
 face([[a,y,f],[b,y,f],[b,t,f],[a,t,f]],colors[1],lit);
 face([[b,y,f],[b,y,e],[b,t,e],[b,t,f]],colors[2],lit);
 face([[a,y,e],[a,y,f],[a,t,f],[a,t,e]],colors[2],lit);
 face([[b,y,e],[a,y,e],[a,t,e],[b,t,e]],colors[1],lit);
}
function pyramid(x,y,z,w,d,height,colors){
 const corners=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
 corners.forEach((p,i)=>face([p,corners[(i+1)%4],[x,y+height,z]],colors[i%colors.length]));
}
const woodColors=['#bc7560','#883f40','#542a38'];
const stoneColors=['#9db5c9','#536981','#3b536e'];
const borders=[];
function stroke3(points,color,width){borders.push({points,color,width,owner:meshOwner})}
let seed=713;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function surfaceRing(x,y,z,rx,rz,sides,phase=0){
 return Array.from({length:sides},(_,i)=>{const a=i*Math.PI*2/sides+phase;return [x+Math.cos(a)*rx,y,z+Math.sin(a)*rz]})
}
function joinRings(lower,upper,colors,lit){
 lower.forEach((p,i)=>{
  const j=(i+1)%lower.length;face([p,lower[j],upper[j]],colors[i%colors.length],lit);
  face([p,upper[j],upper[i]],colors[i%colors.length],lit);
 })
}
function fan(ring,peak,colors){
 ring.forEach((p,i)=>face([p,ring[(i+1)%ring.length],peak],colors[i%colors.length]))
}

box(0,-.06,-1.56,5.9,.21,4.75,stoneColors);
box(0,.14,-1.56,5.62,.13,4.48,['#8c9eae','#4a6076','#3a5168']);
for(let i=0;i<3;i++)box(0,-.033,1.25-i*.23,2.95,.08+i*.065,.35,stoneColors);
for(let i=0;i<6;i++)for(let j=0;j<5;j++){
 const x=(i-2.5)*.87,z=-3.43+j*.87;
 box(x,.27,z,.849,.019,.849,[i%2===j%2?'#a0b0bc':'#94a9b9','#566d84','#566d84']);
}
for(const x of [-2.3,2.3])for(const z of [-3.5,.35]){
 box(x,.28,z,.42,.15,.42,stoneColors);
 box(x,.42,z,.22,2.44,.22,woodColors);
 for(const y of [.46,2.38,2.59])box(x,y,z,.31,.075,.31,['#bf9264','#956450','#654345']);
 box(x,2.45,z,.59,.17,.45,woodColors);
 box(x,2.61,z,.84,.13,.59,woodColors)
}
for(const z of [-3.52,.34]){
 box(0,2.54,z,5.04,.17,.18,woodColors);
 for(let x=-2;x<=2;x+=.35){
  box(x,2.43,z,.065,.13,.12,woodColors);
 }
}
for(const x of [-2.3,2.3]){
 box(x,2.54,-1.57,.18,.17,4.1,woodColors);
 box(x,.94,-1.57,.12,.12,3.8,woodColors);
 box(x,.54,-1.57,.10,.1,3.8,woodColors);
 for(let z=-3.2;z<.1;z+=.31)box(x,.64,z,.073,.32,.084,woodColors);
}
box(0,.95,-3.52,4.6,.11,.12,woodColors);
box(0,.54,-3.52,4.6,.1,.1,woodColors);
for(let x=-2;x<2.2;x+=.26)box(x,.63,-3.52,.07,.32,.07,woodColors);
box(0,2.72,-1.59,4.8,.105,3.94,['#5d758e','#59414a','#462b38']);
function roof(y,xr,zr,rise){
 const ring=(t)=>{
  const rx=xr*(1-t*.85),rz=zr*(1-t*.96),z=-1.60;
  return Array.from({length:32},(_,i)=>{
   const side=Math.floor(i/8),u=(i%8)/4-1;
   const coords=[[u*rx,z-rz],[rx,z+u*rz],[-u*rx,z+rz],[-rx,z-u*rz]];
   const [x,k]=coords[side];
   return [x,y+rise*(t*t*.78+t*.22)+Math.pow(Math.abs(u),4)*(1-t)*.26,k];
  })
 };
 const palette=['#aec8db','#9eb8ce','#bad2e1','#91acc3','#abc5d8','#c8deeb','#abc1d3','#a3bbd0'];
 let lower=ring(0);
 const underside=lower.map(([x,h,z])=>[x*.995,h-.13,z]);
 joinRings(underside,lower,['#24384f','#354e65','#463f4a','#263c53']);
 for(const step of [.13,.28,.45,.64,.83,1]){
  const upper=ring(step);joinRings(lower,upper,palette);
  stroke3([...lower,lower[0]],'#6c8ba380',.85);
  for(let i=0;i<32;i++)stroke3([lower[i],upper[i]],i%2?'#e8f4fa60':'#536e8755',.75);
  lower=upper
 }
 fan(lower,[0,y+rise+.03,-1.6],['#bad1e3','#c5dae9']);
}
roof(2.89,3.26,2.66,.97);
roof(3.63,1.83,1.44,.75);
box(0,4.45,-1.6,.96,.065,.13,['#cfdfeb','#526783','#36546b']);
for(const x of [-.52,.52]){
 const ring=surfaceRing(x,4.45,-1.6,.11,.09,7);fan(ring,[x,4.68,-1.6],['#91abbc','#637d93']);
}
meshOwner='table';
box(.5,.27,-1.6,.38,.61,.39,stoneColors);
box(.5,.86,-1.6,1.11,.17,.77,stoneColors);
const medallion=surfaceRing(.5,1.04,-1.6,.26,.23,10);
fan(medallion,[.5,1.055,-1.6],['#5d778d','#718ea4']);
stroke3([...medallion,medallion[0]],'#b1c6d6',1.1);
meshOwner=undefined;
for(const x of [-1.52,1.51])box(x,.28,-3.25,.72,.31,.33,stoneColors);
meshOwner='poem';
box(0,.29,-.67,.64,.038,.45,['#e8cfa1','#bc9e70','#99744c']);
for(let i=0;i<4;i++)stroke3([[-.22,.332,-.81+i*.087],[.22,.332,-.81+i*.087]],'#7f684e',.8);
meshOwner='shovel';
box(-4,.03,-2.7,.74,.065,.075,woodColors);
box(-4.38,.035,-2.7,.22,.079,.27,stoneColors);
meshOwner=undefined;
function drift(x,z,w,d,h){
 const ring=surfaceRing(x,.001,z,w,d,9,.25);
 const shoulder=surfaceRing(x-.10,h*.67,z-.12,w*.61,d*.64,9,.25);
 joinRings(ring,shoulder,['#96aec6','#aac6db','#b8d0e2','#c6dceb','#a4bfd3']);
 fan(shoulder,[x+.05,h,z-.2],['#c1d6e5','#e0ebf3','#afc9dd']);
}
meshOwner='drift';
drift(4,.79,1.24,1.03,.49);drift(4.68,1.34,.65,.66,.24);
box(3.86,.245,1.17,.22,.035,.105,['#316479','#192b4b','#23435c']);
meshOwner=undefined;
function pine(x,z,scale,shade){
 box(x,0,z,.19*scale,.8*scale,.20*scale,['#695763','#493e4e','#3d3447']);
 const layers=6;
 for(let i=0;i<layers;i++){
  const radius=(1.14-i*.151)*scale,y=(.27+i*.40)*scale;
  const ring=surfaceRing(x,y,z,radius,radius*.87,9,i*.61);
  const fringe=ring.map(([u,v,w],j)=>[u,v+Math.sin(i*3+j*6)*.14*scale,w]);
  const upper=surfaceRing(x,y+.29*scale,z,radius*.65,radius*.54,9,i*.61);
  joinRings(fringe,upper,shade?['#27485a','#345b69','#476975','#264757']:['#26525e','#386979','#477887','#2b5866']);
  fan(upper,[x+.06*scale,y+.87*scale,z],['#829fb5','#a4c2d4','#7297ac','#bad0df','#86adc0']);
 }
}
for(const [x,z,k] of [[-6,-4,1.08],[-5.1,-6.1,1.26],[5.2,-5.4,1.2],[6.1,-2.6,.97],[-6.3,.58,.92],[3.8,-6.6,.91],[6.75,3,.9],[-7,4,.85],[-4,-8.6,.82],[.5,-8.4,1.04],[8.25,-5,.84],[-8.1,-4.9,.86]]){
 pine(x,z,k,z<-6);
 drift(x+.57,z+.25,.48,.43,.14);
}
for(let i=0;i<20;i++){
 const x=(random()-.5)*16,z=(random()-.5)*13;
 if(Math.abs(x)>3.45&&Math.hypot(x-4,z-.8)>1.52)drift(x,z,.18+random()*.35,.22+random()*.40,.07+random()*.12)
}
const flakes=Array.from({length:1260},()=>[(random()-.5)*22,(random()-.5)*19,random()]);
const footsteps=[];
for(let i=0;i<12;i++)footsteps.push([-1.8+i*.47,2.78-i*.145+(i%2)*.22,i%2===0]);
const steppingStones=[];
for(let i=0;i<7;i++)steppingStones.push([-3.47+i*.36,4.92-i*.21,.45+random()*.13,.28+random()*.08]);
meshOwner='fire';
const brazierLow=surfaceRing(-4,.07,.4,.29,.29,9,.15),brazierTop=surfaceRing(-4,.43,.4,.48,.47,9,.15);
joinRings(brazierLow,brazierTop,['#3b3b4f','#4e4e61','#30394c','#526177']);
fan(brazierTop,[-4,.42,.4],['#302838','#4b3041','#282630']);
stroke3([...brazierTop,brazierTop[0]],'#ad7e69',1.8);
for(const id of sequence){
 meshOwner=id;
 const o=snowObjects.find(o=>o.id===id),z=id==='bamboo'?-.15:o.z;
 box(o.x,2.15,z,.035,.57,.04,woodColors);
 for(const [y,rx,rz] of [[2.08,.16,.14],[1.71,.16,.14]]){
   const base=surfaceRing(o.x,y,z,rx,rz,10),rim=surfaceRing(o.x,y+.065,z,rx,rz,10);
   joinRings(base,rim,['#9b724f','#674335','#825746']);
 }
 const skin={pine:['#537d63','#628d72','#51765d'],bamboo:['#9a7b49','#b29457','#886e41'],plum:['#9d5267','#b96b84','#85415b']}[id];
 const base=surfaceRing(o.x,1.76,z,.15,.14,10),mid=surfaceRing(o.x,1.93,z,.245,.218,10),top=surfaceRing(o.x,2.09,z,.15,.14,10);
 joinRings(base,mid,skin,id);joinRings(mid,top,skin,id);
 stroke3([[o.x,1.73,z],[o.x+.035,1.55,z]],'#bd5947',2.1);
}
meshOwner=undefined;
for(const [id,colors] of [
 ['flake',['#c1f4fb','#62b0d0','#75d0e1']],
 ['ribbon',['#ebb4ad','#a04b55','#cb616d']],
 ['tile',['#b9d6e4','#6088a5','#527991']]
]){
 const {x,z}=objectTargets.get(id).o;
 meshOwner=id;
 if(id==='flake')pyramid(x,.01,z,.44,.36,.42,colors);
 else box(x,.025,z,.43,.13,.32,colors);
}
meshOwner=undefined;
const anchors={tracks:[-1.55,0,2.74],path:[-2.43,0,4.46],poem:[0,.31,-.67],table:[.5,.67,-1.6],fire:[-4,.42,.4],pine:[-2.3,1.94,-.6],bamboo:[0,1.94,-.15],plum:[2.3,1.94,-.6]};
function castLight(c,x,y,rx,ry,stops){
 c.save();c.translate(x,y);c.scale(rx,ry);
 const glow=c.createRadialGradient(0,0,0,0,0,1);
 for(const [position,color] of stops)glow.addColorStop(position,color);
 c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore()
}
function paintSnowfield(c,project,scale,preview,projectObject){
 for(const [x,z,r] of flakes){
  const [px,py]=project([x,-.024,z]);
  if(py<c.canvas.clientHeight*.43)continue;
  c.fillStyle=r>.76?'#f0f8f67a':r>.37?'#617f9b42':'#7799b637';
  c.fillRect(px,py,(r+.3)*1.45,(r+.3)*.9)
 }
 for(const [x,z,rx,rz] of steppingStones){
  const ring=surfaceRing(x,-.018,z,rx,rz,7,.3).map(point=>projectObject(point,'path'));
  shape(c,ring,run?.path?'#7894aa':'#a9c3d8','#8eaac28a');
 }
 for(const [x,z,left] of footsteps){
  c.save();const [px,py]=projectObject([x,-.017,z],'tracks'),[tx,ty]=projectObject([x+.17,-.017,z-.045],'tracks');
  c.translate(px,py);c.rotate(Math.atan2(ty-py,tx-px));
  c.fillStyle='#6f90ab';c.beginPath();c.ellipse(0,0,scale*.112*objectTargets.get('tracks').scale,scale*.063*objectTargets.get('tracks').scale,0,0,7);c.fill();
  c.fillStyle='#d8eaf3';c.beginPath();c.ellipse(-2,left?2:-2,scale*.075,scale*.027,0,0,7);c.fill();c.restore();
 }
 const shadows=[[-6,-4,1.5],[-6,.55,1.4],[6,-2.6,1.5],[6.75,3,1.62],[4,.8,1.35],[0,-1.5,3.2],[-4,.4,.8]];
 for(const [x,z,k] of shadows){
  const [px,py]=project([x,-.015,z]);castLight(c,px,py,k*scale,k*scale*.47,[[0,'#20375560'],[.55,'#23425a31'],[1,'#2b4a6600']]);
 }
 for(const o of snowObjects){
  if(!sequence.includes(o.id)||!(preview||run?.lights.includes(o.id)))continue;
  const [x,y]=project([o.x,.02,o.z]);
  castLight(c,x,y,scale*1.65,scale*.71,[[0,'#ffcc847f'],[.46,'#ffae5e3c'],[1,'#ffb36800']]);
 }
 const [x,y]=project([-4,.005,.4]);castLight(c,x,y,scale*1.48,scale*.61,[[0,'#ffbe7eb2'],[.51,'#f99a583f'],[1,'#f7a17800']]);
}
function firePieces(time){
 const faces=[];
 for(let i=0;i<8;i++){
  const a=i*2.39996,x=-4+Math.cos(a)*.24,z=.4+Math.sin(a)*.22;
  const h=.48+(.38+Math.sin(time*7+a)*.21)*(1-i*.046);
  faces.push({vertices:[[x-.12,.41,z],[x+.11,.43,z+.025],[x+Math.sin(time*5+a)*.13,h,z-.03]],owner:'fire',color:i%3===0?'#fff2bb':i%3===1?'#f8a055':'#e86543',flame:true});
 }
 return faces;
}
function drawSnow(canvas,preview=false,time=0){
 const ctx=context(canvas);if(!ctx)return;
 const [c,w,h]=ctx,s=(preview?Math.min(w,h)*.093:Math.min(h*.113,w*.103))*(preview?1:zoom);
 const angle=preview?-.3:yaw,cos=Math.cos(angle),sin=Math.sin(angle);
 const cx=preview?0:player.x*.28,cz=preview?0:(player.z-3)*.28;
 const project=([x,y,z])=>{
   x-=cx;z-=cz;const u=x*cos-z*sin,v=x*sin+z*cos;
   const factor=18/(18-v*.52-y*.2);
   return [w/2+u*s*factor,h*.60+(v*.44-y*.9)*s*factor,v+y*.37];
 };
 const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#071226');sky.addColorStop(.47,'#213d5f');sky.addColorStop(1,'#87a9c3');
 c.fillStyle=sky;c.fillRect(0,0,w,h);
 for(let i=0;i<110;i++){
   const x=(i*97.173)%w,y=(i*i*9.391)%(h*.48);
   c.fillStyle=i%7?'#c3dcf282':'#edf7fb';c.fillRect(x,y,i%7?1:2,i%7?1:2);
 }
 const mx=w*.79,my=h*.18,mr=Math.min(w,h)*.045;
 castLight(c,mx,my,mr*5,mr*5,[[0,'#e8f2e79f'],[.38,'#a2c6ed33'],[1,'#aaddff00']]);
 const moon=c.createLinearGradient(mx-mr,my-mr,mx+mr,my+mr);
 moon.addColorStop(0,'#fcf6de');moon.addColorStop(1,'#a6c5d9');
 c.fillStyle=moon;c.beginPath();c.arc(mx,my,mr,0,Math.PI*2);c.fill();
 for(let i=0;i<6;i++){
   c.fillStyle='#a5b8c527';c.beginPath();c.arc(mx+Math.sin(i*3)*mr*.64,my+Math.cos(i*2)*mr*.56,mr*(.057+i*.021),0,Math.PI*2);c.fill()
 }
 for(let k=0;k<3;k++){
   const peaks=[[0,h]];
   for(let i=0;i<=56;i++){
     const t=i/56;
     peaks.push([w*t,h*(.453+k*.047)-h*(Math.sin(t*16+k)*.035+Math.sin(t*31+k*2)*.029+Math.sin(t*69)*.018)]);
   }
   peaks.push([w,h]);shape(c,peaks,['#536f8b','#435f7b','#2c4864'][k]);
 }
 const frost=c.createLinearGradient(0,h*.23,0,h*.57);
 frost.addColorStop(0,'#d1e5ec00');frost.addColorStop(.63,'#bad4e338');frost.addColorStop(1,'#d1e5ec00');
 c.fillStyle=frost;c.fillRect(0,h*.23,w,h*.34);
 const field=c.createLinearGradient(0,h*.38,0,h);
 field.addColorStop(0,'#788fa800');field.addColorStop(.21,'#7897b4a0');field.addColorStop(.56,'#9bb7cf');field.addColorStop(1,'#b3cee0');
 c.fillStyle=field;c.fillRect(0,h*.38,w,h*.62);
 const bounds=new Map();
 const active=new Set();
 for(const target of objectButtons){
   const {o,b}=target;
   const focused=!preview&&!run.framing&&!$('modal').open&&(b.matches(':hover,:focus-visible')||run.focus===o.id);
   const size=focused?1.29:1;
   target.scale=preview||reduced?size:target.scale+(size-target.scale)*.25;
   if(focused)active.add(o.id);
 }
 function projectObject(point,id){
   const target=objectTargets.get(id);
   if(!target)return project(point);
   const anchor=anchors[id]??[target.o.x,0,target.o.z];
   const scale=target.scale;
   const v=project(point.map((value,i)=>anchor[i]+(value-anchor[i])*scale));
   // Build the hit area from the unscaled model to avoid a flickering hover edge.
   if(!preview){
     const [x,y]=project(point);
     const b=bounds.get(id)??[x,y,x,y];
     b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);
     b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);bounds.set(id,b);
   }
   return v;
 }
 paintSnowfield(c,project,s,preview,projectObject);
 const paths=forms.concat(firePieces(reduced?0:time)).map(f=>{
   const points=f.vertices.map(point=>projectObject(point,f.owner));
   return {...f,points,depth:points.reduce((a,p)=>a+p[2],0)/points.length};
 }).filter(f=>{
   if(f.owner&&run?.fragments.has(objectTargets.get(f.owner).o.collect))return false;
   const [a,b,d]=f.points;
   const area=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);
   if(f.points.length!==4)return f.flame||area>.02;
   return f.vertices[0][1]===f.vertices[2][1]?area>0:area<0
 });
 for(const border of borders){
   for(let i=1;i<border.points.length;i++){
     const p=projectObject(border.points[i-1],border.owner),q=projectObject(border.points[i],border.owner);
     paths.push({points:[p,q],depth:(p[2]+q[2])*.5+.018,line:border});
   }
 }
 paths.sort((a,b)=>a.depth-b.depth);
 for(const f of paths){
   if(f.line){
     const [a,b]=f.points;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);
     c.strokeStyle=f.line.color;c.lineWidth=f.line.width;c.stroke();continue;
   }
   const lit=f.lit&&(preview||run?.lights.includes(f.lit));
   const shade=lit?(f.color===({pine:'#628d72',bamboo:'#b29457',plum:'#b96b84'}[f.lit])?'#ffd983':'#ef9a53'):f.color;
   if(active.has(f.owner)){c.shadowBlur=8;c.shadowColor='#ffe1a0'}
   if(lit||f.flame){c.shadowBlur=f.flame?9:7;c.shadowColor='#ff9b54'}
   c.lineWidth=.65;shape(c,f.points,shade,shade);c.shadowBlur=0;
 }
 if(preview||run?.lights.length){
   for(const id of sequence){
     if(!preview&&!run.lights.includes(id))continue;
     const lamp=snowObjects.find(o=>o.id===id);
     const [x,y]=project([lamp.x,1.94,id==='bamboo'?-.15:lamp.z]);
     castLight(c,x,y,s*1.14,s*1.36,[[0,'#ffc9715c'],[.35,'#ffa55135'],[1,'#ffa55100']]);
     const [px,py]=project([lamp.x,.30,lamp.z]);
     castLight(c,px,py,s*.87,s*.34,[[0,'#f9cc8e54'],[.52,'#f9bf7130'],[1,'#f9bf7100']]);
   }
 }
 const [fx,fy]=project([-4,.62,.4]);
 castLight(c,fx,fy,s*.83,s*.99,[[0,'#ffa65639'],[.32,'#ffa6561e'],[1,'#ffa65600']]);
 if(!reduced){
   for(let i=0;i<12;i++){
     const t=(time*(.47+i*.023)+i*.172)%1;
     const x=fx+Math.sin(i*21+t*4)*s*(.05+t*.42),y=fy-s*t*.86;
     c.fillStyle='rgba(255,194,118,'+(1-t)*.75+')';c.fillRect(x,y,1.5,1.5);
   }
 }
 if(!preview&&!run.framing){
   const [ax,ay]=project([player.x,.045,player.z]);
   c.fillStyle='#173246aa';c.beginPath();c.ellipse(ax,ay,8,4,0,0,Math.PI*2);c.fill();
   c.strokeStyle='#8ff9e8';c.lineWidth=2;c.stroke();c.lineWidth=1;
 }
 if(!reduced){
   for(let i=0;i<(preview?36:115);i++){
     const x=((i*127.25+time*(9+i%16)+Math.sin(time+i)*14)%w+w)%w,y=(i*i*19.1+time*(17+i%30))%h;
     c.fillStyle=i%4?'#e5f4fa75':'#f4fbffe0';c.beginPath();c.arc(x,y,i%7?.7:2,0,Math.PI*2);c.fill();
   }
 }
 if(preview)return;
 for(const {o,b} of objectButtons){
   const box=bounds.get(o.id);
   b.hidden=run.framing||!box||run.fragments.has(o.collect);
   if(b.hidden)continue;
   const [left,top,right,bottom]=box;
   b.hidden=right<0||left>w||bottom<0||top>h;
   b.style.left=(left+right)/2+'px';b.style.top=(top+bottom)/2+'px';
   b.style.width=Math.max(27,right-left+6)+'px';
   b.style.height=Math.max(27,bottom-top+6)+'px';
   b.style.zIndex=String(Math.round(bottom));
 }

}
drag($('snow'),(dx,dy)=>{yaw+=dx*.012;zoom=clamp(zoom-dy*.004,.68,1.38)});
$('snow').addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.001,.68,1.38)},{passive:false});
const mapping={w:'w',a:'a',s:'s',d:'d'};
addEventListener('keydown',e=>{
 const direction=sceneKeys[e.key];
 if(run&&direction&&!$('modal').open){
  e.preventDefault();if(!e.repeat)switchScene(direction);return;
 }
 const k=mapping[e.key.length===1?e.key.toLowerCase():e.key];if(run&&!$('modal').open&&k){e.preventDefault();keys.add(k)}});
addEventListener('keyup',e=>keys.delete(mapping[e.key.length===1?e.key.toLowerCase():e.key]));
addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key);
 b.onclick=e=>{if(e.detail===0&&run)move(b.dataset.key,.45)};
});
function move(key,step){
 const vectors={a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]},[x,z]=vectors[key],cos=Math.cos(yaw),sin=Math.sin(yaw);
 player.x=clamp(player.x+(x*cos-z*sin)*step,-6.6,6.6);player.z=clamp(player.z+(x*sin+z*cos)*step,-5.9,5.9)
}
function checkpoint(){
 player={x:-4,z:1};run.warmth=100;run.seconds=0;run.hints=0;run.lastHint=0;run.focus=null;
 run.fragments.clear();run.path=false;run.photo=false;refresh();notify('寒冷防护耗尽。已回到火盆检查点，本次支线、碎片和计时重新计算。')
}
function tick(now){
 const dt=Math.min((now-last)/1000,.08);last=now;
 if(run?.expedition){drawExpedition(run.expedition,now/1000,dt);}
 else if(run){
   if(!$('modal').open&&$('travel').hidden){
     run.seconds+=dt;
     for(const k of keys)move(k,dt*2.7);
     const near=Math.hypot(player.x+4,player.z-.4)<1.12;
     run.warmth=clamp(run.warmth+dt*(near?17:save.upgrade?-.45:-.74),0,100);
     if(run.warmth===0)checkpoint();$('warmth').value=run.warmth
   }
   drawSnow($('snow'),false,now/1000);drawLens();
   if(run.framing){
     const status=run.lights.length===3?'夜景条件已满足 · 三盏灯笼已亮':'夜景条件 · 点亮三盏灯笼';
     if($('frameNote').textContent!==status)$('frameNote').textContent=status;
   }
 }else if(!worldBrowser.hidden){drawMissionPreview(now/1000,$('worldCanvas'),true)}
 else{drawEarth();drawMissionPreview(now/1000)}
 requestAnimationFrame(tick);
}
const props = (...items) => items.map(([id,name,art,x,z,color])=>({id,name,art,x,z,color}));
const destinations = {
 1:{
  aim:'从观景台拍下三张极光。', help:'先用望远镜确认北方，再在相机里等云量降到最低。三座取景台各拍一张。',
  palette:['#05102e','#304a72','#9dcedd','#3e667f'], scenery:'polar',
  items:props(['scope','望远镜','scope',-3,-1],['west','冰湖取景台','stand',-2,2.6],['center','木屋取景台','stand',.5,.4],['east','山口取景台','stand',3.8,-1.1]),
  status:q=>'合格照片 '+q.score+'/3',
  use(q,o){
   if(o.id==='scope'){q.flags.add('north');notify('已确认北方。找有三脚架的取景台，等云量降低再按快门。');return}
   if(!q.flags.has('north')){notify('先调查望远镜，确定极光所在方向。');return}
   if(q.flags.has(o.id)){notify('这里的极光已经拍到了。换一处取景台。');return}
   q.spot=o.id;setFraming(true);notify('观察取景框的云量提示，再按快门。')
  }
 },
 2:{
  aim:'重新布置盆景，打开水榭机关。',help:'调查桌上的家书。点花盆切换盆景，再点青铜机关验收。',
  palette:['#123641','#78a596','#acbda2','#547b69'],scenery:'garden',
  items:props(['letter','家书','scroll',-3,-.7],['left','左侧盆景','pot',-1.8,1.8],['middle','中央盆景','pot',0,1.15],['right','右侧盆景','pot',1.8,.5],['lock','青铜机关','chest',3.4,-.9,'#ab884c']),
  status:q=>'盆景 '+q.pots.map(i=>['松','竹','梅'][i]).join(' · '),
  use(q,o){
   if(o.id==='letter'){q.flags.add('letter');dialog('庭院家书','<p>“左移红梅，竹留中央，松去右席。三友归位，水榭自开。”</p>');return}
   if(o.id==='lock'){if(q.pots.join()!=='2,1,0'){mistake(q,'青铜匣没有打开。用家书核对盆景的左右顺序。');return}win(q);return}
   const i=['left','middle','right'].indexOf(o.id);
   q.pots[i]=(q.pots[i]+1)%3;notify(o.name+'换成了'+['松','竹','梅'][q.pots[i]]+'。')
  }
 },
 3:{
  aim:'核对目击线索，在地图上找回手机。',help:'点售票机、咖啡杯、信号箱，收齐三条线索后打开站点图。',
  palette:['#10142d','#644e7e','#8a7d99','#41476b'],scenery:'city',
  items:props(['ticket','售票机','machine',-3.8,-.5,'#5abfc0'],['coffee','咖啡杯','cup',-1.2,1.7],['signal','信号箱','machine',1.4,.25,'#b87fb7'],['map','站点图','board',3.5,-.9,'#50bacc']),
  status:q=>'线索 '+q.flags.size+'/3',
  use(q,o){
   const clues={ticket:'手机的失主 19:20 从东出口出站。',coffee:'咖啡店 19:35 才营业，店员没接触到手机。',signal:'最后的蓝牙信号来自东出口上方。'};
   if(o.id!=='map'){q.flags.add(o.id);dialog(o.name,'<p>'+clues[o.id]+'</p>');return}
   if(q.flags.size<3){notify('先调查三处线索，再排查落点。');return}
   dialog('手机可能在哪里？','<ul>'+Object.values(clues).map(v=>'<li>'+v+'</li>').join('')+'</ul>',[
    ['东天桥',()=>win(q)],['西月台',()=>mistake(q,'西月台和最后信号方向相反。')],['咖啡店',()=>mistake(q,'再核对咖啡店的营业时间。')]
   ])
  }
 },
 4:{
  aim:'记录企鹅行为并把药品送到救援站。',help:'拾取药箱，观察两组企鹅，按旗杆从近到远的顺序穿过安全路线。',
  palette:['#2b5279','#a5d9ea','#e5f5fc','#759db9'],scenery:'ice',
  items:props(['med','药箱','chest',-3.4,2,'#d76562'],['penguin1','企鹅群','penguin',-3,-1],['penguin2','企鹅幼崽','penguin',3.6,.6],['flag1','近端旗','flag',-.8,2.35,'#ec905a'],['flag2','中段旗','flag',.4,.6,'#f4cf71'],['flag3','远端旗','flag',1.55,-1.1,'#72b9a8'],['station','救援站','chest',3,-2,'#468c9f']),
  status:q=>'观察 '+Number(q.flags.has('penguin1')+q.flags.has('penguin2'))+'/2 · 路线 '+q.step+'/3',
  use(q,o){
   if(o.id==='station'){
    if(q.step===3&&['med','penguin1','penguin2'].every(id=>q.flags.has(id)))win(q);
    else notify('救援需要药箱、两项观察记录和完整的安全路线。');return
   }
   if(o.id.startsWith('flag')){
    if(o.id==='flag'+(q.step+1)){q.step++;notify('已通过第 '+q.step+' 根安全旗。')}
    else if(Number(o.id.slice(-1))>q.step){q.step=0;mistake(q,'这边的冰不稳定。回近端旗重新通过。')}
    return
   }
   q.flags.add(o.id);notify({med:'已拾取药箱。',penguin1:'已记录：成年企鹅围成一圈挡风。',penguin2:'已记录：幼崽在亲鸟背风侧休息。'}[o.id])
  }
 },
 5:{
  aim:'找齐食材，复原桂香甜汤。',help:'先查阅食谱，再找食材。烹调时观察锅里的火候，用合适的温度起锅。',
  palette:['#372538','#a36551','#b88b63','#695047'],scenery:'kitchen',
  items:props(['recipe','旧食谱','scroll',-3.4,.2],['pear','雪梨','fruit',-1.7,1.8,'#dcea83'],['honey','蜂蜜','jar',0,1.7,'#e6a65b'],['flower','桂花','jar',1.6,1.3,'#eabc6b'],['pot','汤锅','pan',2.4,-1.1]),
  status:q=>q.heating?'火候 '+heat(q)+'% · 在 60% 至 80% 起锅':'食材 '+['pear','honey','flower'].filter(id=>q.flags.has(id)).length+'/3',
  use(q,o){
   if(o.id==='recipe'){dialog('桂香甜汤','<p>先放雪梨，再加蜂蜜，最后撒桂花。火候控制在 60% 至 80%。</p>');return}
   if(o.id!=='pot'){q.flags.add(o.id);notify('收好了'+o.name+'。');return}
   if(q.heating){const t=heat(q);q.heating=false;if(t>=60&&t<=80)win(q);else mistake(q,'火候偏'+(t<60?'低':'高')+'，可以重新煮。');return}
   if(!['pear','honey','flower'].every(id=>q.flags.has(id))){notify('先找齐雪梨、蜂蜜和桂花。');return}
   dialog('下锅顺序','<p>还记得旧食谱写的顺序吗？</p>',[
    ['雪梨、蜂蜜、桂花',()=>{q.heating=true;q.heatStart=q.clock;notify('开始加热。火候进入 60% 至 80% 时，再点汤锅。')}],
    ['桂花、雪梨、蜂蜜',()=>mistake(q,'桂花下得太早，香气散掉了。')]
   ])
  }
 },
 6:{
  aim:'在海边摆摊，赚到至少 18 海贝。',help:'收集白蛤、粉扇贝与蓝螺。点工作台制作，再点遮阳摊售卖。收集点会随退潮补充。',
  palette:['#3b92bf','#ffcf9c','#f4ca83','#d29766'],scenery:'beach',
  items:props(['white1','白蛤','shell',-4,2.5,'#ffe9bd'],['white2','白蛤','shell',.5,3.5,'#ffe9bd'],['pink1','粉扇贝','shell',-2.1,2.0,'#ff95a9'],['pink2','粉扇贝','shell',2.5,3.2,'#ff95a9'],['blue1','蓝螺','shell',3.9,1.7,'#7bd8e5'],['blue2','蓝螺','shell',-.5,.7,'#7bd8e5'],['bench','饰品工作台','bench',-2.8,.75],['stall','遮阳摊','stall',2.3,.56]),
  status:q=>'收入 '+q.score+'/18 海贝 · 白 '+q.stock.white+' / 粉 '+q.stock.pink+' / 蓝 '+q.stock.blue,
  use(q,o){
   if(o.art==='shell'){
    if(q.tide[o.id]>q.clock)return;
    q.stock[o.id.replace(/\d/g,'')]++;q.tide[o.id]=q.clock+6;
    notify('捡到'+o.name+'。退潮后这里还会有贝壳。');return
   }
   if(o.id==='bench'){
    dialog('饰品工作台','<p>库存　白蛤 '+q.stock.white+' · 粉扇贝 '+q.stock.pink+' · 蓝螺 '+q.stock.blue+'</p><p>手链售价 6 海贝，吊坠售价 9 海贝。</p>',[
     ['制作手链 · 白蛤 + 粉扇贝',()=>craft(q,'bracelet','pink')],
     ['制作吊坠 · 白蛤 + 蓝螺',()=>craft(q,'pendant','blue')]
    ]);return
   }
   if(!q.stock.bracelet&&!q.stock.pendant){notify('还没有成品。先去工作台制作饰品。');return}
   const sold=q.stock.bracelet+q.stock.pendant;
   const earned=q.stock.bracelet*6+q.stock.pendant*9;
   q.score+=earned;q.stock.bracelet=0;q.stock.pendant=0;
   notify('售出 '+sold+' 件饰品，收入 '+earned+' 海贝。');
   if(q.score>=18)win(q)
  }
 },
 7:{
  aim:'用游园弹球命中移动彩靶，拿到 12 分。',help:'点木制发球台开始一轮。移动彩靶显示彩心时点击得 2 分，普通命中得 1 分。30 秒一轮，可重来。',
  palette:['#995c6a','#ffbc80','#daa264','#ac624d'],scenery:'desert',
  items:props(['booth','木制发球台','bench',0,3.35],['target1','珊瑚彩靶','target',-3.1,-.6,'#e76a68'],['target2','青绿彩靶','target',-.1,-1.6,'#63bdba'],['target3','金色彩靶','target',3.1,-.6,'#e9aa53']),
  status:q=>q.running?'得分 '+q.score+'/12 · '+Math.max(0,Math.ceil(q.end-q.clock))+' 秒':'点击发球台开始',
  use(q,o){
   if(o.id==='booth'){
    if(q.running){notify('这一轮正在进行，点击移动彩靶。');return}
    q.running=true;q.end=q.clock+30;q.score=0;q.tide={};notify('开始！点击彩靶本体，发亮时分数更高。');return
   }
   if(!q.running||q.clock>=q.end){notify('点击发球台开始新一轮。');return}
   if(q.tide[o.id]>q.clock)return;
   const points=targetBright(q,o)?2:1;
   q.score+=points;q.tide[o.id]=q.clock+.72;q.impact={id:o.id,until:q.clock+.55};
   notify('命中 '+o.name+'，+'+points+' 分。');
   if(q.score>=12)win(q)
  }
 },
 8:{
  aim:'修复地球任务网络。',help:'阅读控制台的电路顺序，再从左至右连接四枚会变色的节点。',
  palette:['#080d2e','#484275','#6d6e9e','#302e51'],scenery:'final',
  items:props(['console','控制台','machine',0,2.65,'#6e90ba'],['a','一号节点','beacon',-3.6,-.45],['b','二号节点','beacon',-1.25,-1.45],['c','三号节点','beacon',1.25,-1.45],['d','四号节点','beacon',3.6,-.45]),
  status:q=>'已接通 '+q.step+'/4',
  use(q,o){
   if(o.id==='console'){dialog('地球之夜','<p>调度线路从左向右接通。节点接通后会持续亮起。</p>');return}
   const expected='abcd'[q.step];
   if(o.id!==expected){if('abcd'.indexOf(o.id)>=q.step)mistake(q,'请按从左到右接通。');return}
   q.step++;notify('任务节点已接通。');
   if(q.step===4)win(q)
  }
 } ,
 9:{
  aim:'按顺序敲响森林音柱。',help:'先看木琴上的演奏谱。照着颜色顺序敲击音柱，重复颜色也要再敲一次。',
  palette:['#102f3b','#819b98','#648273','#365449'],scenery:'forest',
  items:props(['music','木琴演奏谱','scroll',-3.4,2.6],['blue','蓝音柱','tone',-2.2,-.1,'#78c8ed'],['gold','金音柱','tone',0,-1,'#f1c96e'],['red','红音柱','tone',2.2,-.1,'#ec8d84']),
  status:q=>'音符 '+q.step+'/4',
  use(q,o){
   if(o.id==='music'){dialog('护林员的曲谱','<p>依次敲击：蓝、金、红、蓝。</p>');return}
   const note=['blue','gold','red','blue'][q.step];
   if(o.id!==note){q.step=0;mistake(q,'音符顺序有误，从第一拍重新试。');return}
   q.step++;
   notify(o.name+'响起。还差 '+(4-q.step)+' 拍。');
   if(q.step===4)win(q);
  }
 },
 10:{
  aim:'把两件包裹送到各自的码头。',help:'点击包裹拿起货物，再点击对应颜色的码头。绿色去北栈桥，橙色去南泊位。',
  palette:['#19374e','#b67f79','#a59180','#655d68'],scenery:'harbor',
  items:props(['manifest','港口货单','board',-3,-.7,'#6fbbb7'],['green','绿色包裹','chest',-1.85,2.5,'#72b7a1'],['orange','橙色包裹','chest',1.8,2.7,'#df9867'],['north','北栈桥','dock',-.9,-1.9,'#72b7a1'],['south','南泊位','dock',2.8,-1.2,'#df9867']),
  status:q=>'已交付 '+q.step+'/2'+(q.cargo?' · 手持'+(q.cargo==='green'?'绿色包裹':'橙色包裹'):''),
  use(q,o){
   if(o.id==='manifest'){dialog('港口货单','<p>绿色包裹：北栈桥。<br>橙色包裹：南泊位。</p>');return}
   if(o.art==='chest'){
    if(q.flags.has(o.id)){notify('这个包裹已经交付。');return}
    q.cargo=o.id;notify('已拿起'+o.name+'。');return
   }
   if(!q.cargo){notify('先拿起一件包裹。');return}
   if(({north:'green',south:'orange'})[o.id]!==q.cargo){mistake(q,'码头与包裹颜色不符，请核对货单。');return}
   q.flags.add(q.cargo);q.cargo=null;q.step++;notify('包裹已经送达'+o.name+'。');
   if(q.step===2)win(q)
  }
 },
 11:{
  aim:'把三面镜子转到正确角度。',help:'观察控制台图示。点击反射镜，每次在左、中、右三个方向间切换，再回到控制台提交。',
  palette:['#0c172d','#605f96','#766f96','#413e65'],scenery:'observatory',
  items:props(['console','星台控制台','machine',0,2.75,'#9db5db'],['mirror0','左侧反射镜','mirror',-3.2,-.2],['mirror1','中央反射镜','mirror',0,-1.4],['mirror2','右侧反射镜','mirror',3.2,-.2]),
  status:q=>'镜面 '+q.pots.map(i=>['左','中','右'][i]).join(' · '),
  use(q,o){
   if(o.id==='console'){
    if(q.pots.join()!=='2,0,1'){dialog('星台校准图','<p>左侧镜面朝右，中央镜面朝左，右侧镜面朝中。</p>');return}
    win(q);return
   }
   const i=Number(o.id.slice(-1));q.pots[i]=(q.pots[i]+1)%3;
   notify(o.name+'转向'+['左','中','右'][q.pots[i]]+'。');
  }
 }

};
function heat(q){return Math.min(100,Math.floor((q.clock-q.heatStart)*20))}
function targetBright(q,o){return Math.sin(q.clock*4+o.x)>-.10}
function craft(q,product,color){
 if(!q.stock.white||!q.stock[color]){notify('材料不足。可以去海边继续拾取贝壳。');return}
 q.stock.white--;q.stock[color]--;q.stock[product]++;
 notify(product==='bracelet'?'手链制作完成，去遮阳摊售卖。':'吊坠制作完成，去遮阳摊售卖。')
}
function mistake(q,message){q.errors++;notify(message)}
function win(q){
 q.done=true;const stars=Math.max(1,3-Number(q.errors>0)-Number(q.errors>2||q.hints>1));
 const previous=earned(q.id);
 save.results[q.id]=Math.max(previous,stars);save.coins+=Math.max(0,stars-previous)*10;persist();syncScenePager();
 $('finish').textContent='提交委托';$('finish').hidden=false;
 notify('主目标完成。可以提交委托，领取地球印记。');
}
function expeditionReport(){
 const q=run.expedition;const stars=save.results[q.id];
 leave();dialog('委托完成 · '+places[q.id][1],'<p>'+('★'.repeat(stars))+'　已记录地球印记。</p>',[['返回任务地图',()=>select(q.id===8?8:Math.min(q.id+1,places.length-1))]]);
}
const expeditionButtons=new Map();
function launchExpedition(id){
 const mission=destinations[id];
 start();
 run.expedition={id,mission,flags:new Set(),pots:[0,2,1],score:0,step:0,errors:0,hints:0,clock:0,tide:{},stock:{white:0,pink:0,blue:0,bracelet:0,pendant:0}};
 $('snow').setAttribute('aria-label',places[id][1]+'可探索场景');
 $('missionTitle').textContent=places[id][1];$('warmStatus').hidden=true;$('lens').hidden=true;$('photo').hidden=id!==1;
 $('finish').hidden=true;$('finish').textContent='提交委托';
 $('hint').querySelector('span').textContent='玩法提示';
 for(const {b} of objectButtons)b.hidden=true;
 for(const o of mission.items){
  const b=makeButton($('objects'),'',()=>{
   const q=run?.expedition;if(!q||q.id!==id||q.done)return;
   mission.use(q,o);
  },'spot world-hit');
  b.setAttribute('aria-label',o.name);expeditionButtons.set(o.id,{b,scale:1});
 }
 notify(mission.help)
}
function cleanExpedition(){
 for(const {b} of expeditionButtons.values())b.remove();
 expeditionButtons.clear();
 $('snow').setAttribute('aria-label','雪夜亭子三维场景');
 $('missionTitle').textContent='雪夜灯笼';$('warmStatus').hidden=false;$('lens').hidden=false;$('photo').hidden=false;
 $('finish').textContent='归还手机并结算';
}
function drawProp(c,o,q,x,y,size,scale){
 c.save();c.translate(x,y);
 c.scale(size*scale,size*scale);
 const tint=o.color||'#c49c67';
 const path=(points,color)=>shape(c,points,color);
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const oval=(x,y,rx,ry,color)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fillStyle=color;c.fill()};
 const line=(points,color,width=.04)=>{
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();
 };
 oval(0,.04,.52,.10,'#10202a55');
 switch(o.art){
  case 'tone':
   rect(-.26,-.96,.52,.95,'#7c675b');
   path([[-.26,-.96],[-.12,-1.03],[.41,-1.03],[.26,-.96]],'#bca183');
   oval(0,-.68,.16,.15,tint);oval(0,-.68,.075,.071,'#fce7bb');break;
  case 'dock':
   path([[-.57,-.13],[-.39,-.7],[.48,-.7],[.6,-.13]],'#a3826e');
   for(let i=0;i<4;i++)line([[-.42-i*.028,-.58+i*.11],[.48+i*.028,-.58+i*.11]],'#715952',.025);
   rect(-.19,-.66,.38,.31,tint);break;
  case 'mirror':{
   const angle=q.pots[Number(o.id.slice(-1))];
   rect(-.055,-.47,.11,.47,'#614d60');
   c.save();c.translate(0,-.54);c.rotate((angle-1)*.44);
   oval(0,0,.39,.27,'#ebeccc');oval(0,0,.32,.21,'#7fabc5');
   line([[-.21,.06],[.17,-.10]],'#e2f8f7',.055);c.restore();break;
  }
  case 'shell':
   for(let i=-3;i<=3;i++){c.save();c.rotate(i*.21);oval(0,-.24,.17,.26,i%2?tint:'#fff0ce');c.restore()}
   oval(0,-.08,.22,.10,tint);break;
  case 'bench':case 'stall':
   rect(-.52,-.43,.10,.43,'#704634');rect(.42,-.43,.10,.43,'#704634');
   rect(-.64,-.58,1.28,.18,'#835438');
   path([[-.66,-.58],[-.45,-.76],[.84,-.76],[.64,-.58]],'#d9a66d');
   if(o.art==='stall'){
    rect(-.54,-1.27,.06,.68,'#79503e');rect(.46,-1.27,.06,.68,'#79503e');
    for(let i=0;i<6;i++)path([[-.67+i*.22,-1.24],[-.53+i*.18,-1.58],[-.35+i*.18,-1.58],[-.45+i*.22,-1.24]],i%2?'#f5e0ae':'#cf655e');
   }
   for(let i=-1;i<=1;i++)oval(i*.26,-.68,.10,.075,['#a8dde2','#ffdbae','#ed8492'][i+1]);break;
  case 'target':{
   rect(-.04,-.65,.08,.65,'#74443b');
   const bright=q.running&&targetBright(q,o);
   const hit=q.impact?.id===o.id&&q.impact.until>q.clock;
   oval(0,-.79,.46,.43,hit?'#f8e8ab':'#e5c79d');
   oval(0,-.79,.38,.35,tint);oval(0,-.79,.26,.23,'#fff0cd');
   oval(0,-.79,.16,.14,bright?'#ffe074':tint);
   if(hit){for(let i=0;i<7;i++){const a=i*.898;line([[Math.cos(a)*.49,Math.sin(a)*.49-.79],[Math.cos(a)*.62,Math.sin(a)*.62-.79]],'#ffe6a1')}}
   break;
  }
  case 'scope':case 'stand':
   for(const i of [-1,1])line([[0,-.68],[i*.35,0]],'#604f48',.07);
   line([[.04,-.62],[.12,0]],'#967662',.06);
   if(o.art==='scope'){
    path([[-.35,-.63],[-.48,-.83],[.33,-1.23],[.48,-.97]],'#224e62');
    oval(.39,-1.10,.11,.15,'#8ed8df');oval(.39,-1.10,.059,.087,'#295b7e');
   }else{rect(-.28,-.94,.56,.32,'#203d53');oval(.04,-.77,.14,.14,'#b8edf0');oval(.04,-.77,.08,.08,'#35778b')}
   break;
  case 'scroll':
   path([[-.4,-.44],[.28,-.51],[.4,-.07],[-.29,-.02]],'#f2dca2');
   for(let i=0;i<3;i++)line([[-.22,-.34+i*.09],[.23,-.37+i*.09]],'#a67d51',.024);
   oval(-.33,-.42,.39,.06,'#c29462');break;
  case 'pot':{
   const variant=q.pots[['left','middle','right'].indexOf(o.id)]??0;
   path([[-.34,-.42],[.34,-.42],[.24,0],[-.24,0]],'#8c5059');
   oval(0,-.42,.35,.08,'#c58169');
   if(variant===1){
    for(let i=-1;i<=1;i++){line([[i*.10,-.4],[i*.23,-1.2]],'#6a9a5f',.058);oval(i*.22,-1.1,.15,.055,'#8bbb64')}
   }else if(variant===0){
    line([[0,-.45],[0,-1.17]],'#80553e',.08);
    for(let i=0;i<3;i++){const y=-.65-i*.19;path([[-.36+i*.07,y],[0,y-.38],[.36-i*.07,y]],['#496b5a','#648967','#84a477'][i])}
   }else{
    for(const i of [-1,0,1]){line([[0,-.43],[i*.27,-1.07]],'#745141');oval(i*.27,-1.07,.13,.10,'#df7397');oval(i*.27,-1.07,.045,.044,'#fec8a3')}
   }break;
  }
  case 'machine':case 'board':
   if(o.art==='board')rect(-.06,-.8,.12,.79,'#877570');
   rect(-.42,-1.04,.84,o.art==='board'?.59:1.03,'#243748');
   rect(-.34,-.94,.68,.43,tint);
   line([[-.26,-.83],[-.05,-.83],[.06,-.64],[.27,-.64]],'#e4f5e7');
   if(o.art==='machine'){rect(-.27,-.32,.5,.09,'#a1c0bf');oval(.25,-.17,.045,.045,'#e7bf7d')}break;
  case 'cup':
   oval(.22,-.28,.22,.17,'#d29f82');oval(.22,-.28,.13,.092,'#71525a');
   path([[-.31,-.47],[.25,-.47],[.19,-.06],[-.23,-.06]],'#e4bb9c');oval(-.03,-.47,.28,.095,'#77493d');break;
  case 'chest':
   rect(-.43,-.51,.86,.51,tint);path([[-.43,-.51],[-.28,-.68],[.59,-.68],[.43,-.51]],'#cbbd9a');
   path([[.43,-.51],[.59,-.68],[.59,-.16],[.43,0]],'#172b3b66');rect(-.07,-.48,.14,.17,'#f5d898');break;
  case 'penguin':
   oval(-.17,-.05,.16,.07,'#d8804a');oval(.17,-.05,.16,.07,'#d8804a');
   oval(0,-.4,.29,.42,'#29354c');oval(0,-.34,.20,.28,'#f8ecda');
   oval(0,-.70,.23,.24,'#29354c');oval(-.075,-.68,.044,.058,'#fff1df');oval(.075,-.68,.044,.058,'#fff1df');
   path([[-.10,-.62],[.10,-.62],[0,-.53]],'#f3a653');break;
  case 'flag':
   rect(-.023,-1.19,.051,1.18,'#715a5b');path([[0,-1.18],[.55,-1.08],[.43,-.80],[0,-.91]],tint);break;
  case 'fruit':
   oval(0,-.26,.24,.26,tint);oval(0,-.48,.154,.17,tint);line([[0,-.52],[.08,-.71]],'#705b41');oval(.13,-.68,.115,.056,'#92b169');break;
  case 'jar':
   rect(-.22,-.51,.44,.46,tint);oval(0,-.06,.22,.07,tint);
   rect(-.25,-.57,.50,.09,'#85614a');oval(0,-.56,.25,.07,'#ac8256');rect(-.15,-.38,.30,.16,'#f4e2b2');break;
  case 'pan':
   oval(0,-.13,.51,.15,'#2c3441');rect(-.5,-.36,1,.22,'#2c3441');
   oval(0,-.37,.51,.17,'#687080');oval(0,-.38,.43,.123,q.heating?'#e6a456':'#2c3441');rect(.43,-.40,.32,.065,'#61504e');
   if(q.heating)for(let i=-1;i<=1;i++)line([[i*.18,-.45],[i*.18+.09,-.58],[i*.18,-.79]],'#f3d9a4',.025);break;
  case 'beacon':{
   const on='abcd'.indexOf(o.id)<q.step;
   rect(-.24,-.28,.48,.28,'#30384e');path([[-.29,-.32],[0,-.97],[.29,-.32],[0,-.12]],on?'#8df3d6':'#7387b3');
   path([[0,-.97],[.29,-.32],[0,-.12]],on?'#c2ffe8':'#acafcb');break;
  }
 }
 c.restore();
}
function paintDestination(c,w,h,q,time,project){
 const [sky,glow,ground,depth]=q.mission.palette;
 const gradient=c.createLinearGradient(0,0,0,h*.68);
 gradient.addColorStop(0,sky);gradient.addColorStop(1,glow);
 c.fillStyle=gradient;c.fillRect(0,0,w,h);
 const night=['polar','city','final','observatory'].includes(q.mission.scenery);
 const sunX=w*.78,sunY=h*.19,r=Math.min(w,h)*.046;
 castLight(c,sunX,sunY,r*5,r*5,[[0,'#fff5d58f'],[1,'#fff5d500']]);
 c.beginPath();c.arc(sunX,sunY,r,0,7);c.fillStyle=night?'#d9ebf1':'#fff0ba';c.fill();
 if(night)for(let i=0;i<90;i++){c.fillStyle=i%9?'#e5f9ff90':'#fff';c.fillRect((i*139.13)%w,(i*i*9.53)%(h*.47),i%8?1:2,i%8?1:2)}
 const kind=q.mission.scenery;
 if(kind==='beach'){
  for(let i=0;i<9;i++){
   const x=w*(.12+i*.079),y=h*(.14+i%3*.035),d=Math.min(w,h)*(.009+i%3*.002);
   c.beginPath();c.moveTo(x-d,y);
   c.quadraticCurveTo(x-d*.48,y-d*.60,x,y+d*.18);
   c.quadraticCurveTo(x+d*.48,y-d*.60,x+d,y);
   c.strokeStyle='#ecf2e4af';c.lineWidth=1.8;c.stroke();
  }
 }

 if(kind==='polar'){
  const ribbons=['#78f5c288','#b8f59a68','#7fd3e965'];
  for(let k=0;k<3;k++){
   c.beginPath();
   for(let i=0;i<=60;i++){
    const x=w*i/60,y=h*(.25+k*.045+Math.sin(i*.10+time*.45+k*.5)*.084+Math.sin(i*.22)*.024);
    i?c.lineTo(x,y):c.moveTo(x,y)
   }
   c.strokeStyle=ribbons[k];c.lineWidth=h*(.011+k*.009);c.shadowBlur=30;c.shadowColor='#51dbac';c.stroke();
  }
  c.shadowBlur=0;
  if(!auroraReady(q)){
   c.fillStyle='#8194b1a8';
   for(let i=0;i<7;i++){
    const x=((i*.19+time*.033)%1.28-.14)*w,y=h*(.24+i%3*.047);
    c.beginPath();c.ellipse(x,y,w*.105,h*.019,0,0,7);c.fill();
   }
  }
 }
 for(let k=0;k<3;k++){
  const points=[[0,h]];
  for(let i=0;i<=42;i++){
   const t=i/42,y=h*(.46+k*.055);
   const rough=['beach','desert'].includes(kind)?.033:.09;
   points.push([w*t,y-h*rough*(Math.sin(t*9+k*2)+Math.sin(t*24+k)*.34)]);
  }
  points.push([w,h]);shape(c,points,k===2?depth:k===1?ground:glow);
 }
 if(kind==='city'){
  for(let i=0;i<24;i++){
   const x=w*i/23,bh=h*(.11+(i*43%17)*.009),bw=w*.032;
   c.fillStyle=i%3?'#373d62':'#4d4469';c.fillRect(x,h*.54-bh,bw,bh);
   for(let j=0;j<6;j++){c.fillStyle=j%3?'#eed49994':'#88dce49b';c.fillRect(x+bw*.18,h*.54-bh+j*bh/7+4,bw*.25,Math.max(2,bh*.07))}
  }
 }
 if(kind==='beach'||kind==='polar'||kind==='harbor'){
  const sea=c.createLinearGradient(0,h*.45,0,h*.8);
  sea.addColorStop(0,kind==='beach'?'#297e9e':'#345f7e');sea.addColorStop(1,kind==='beach'?'#6ccebd':'#769db5');
  c.fillStyle=sea;c.fillRect(0,h*.47,w,h*.32);
  for(let j=0;j<13;j++){
   c.beginPath();for(let i=0;i<=36;i++){
    const x=w*i/36,y=h*(.49+j*.018)+Math.sin(i*.49+time*1.9+j)*h*.003;
    i?c.lineTo(x,y):c.moveTo(x,y)
   }
   c.lineWidth=1+j*.12;c.strokeStyle=j%3?'#d5ffff27':'#e6ffff90';c.stroke();
  }
 }
 const floor=c.createLinearGradient(0,h*.58,0,h);
 floor.addColorStop(0,depth);floor.addColorStop(1,ground);
 const rim=kind==='harbor'?.66:kind==='beach'?.555:.56;
 const points=[];
 for(let i=0;i<=40;i++){const t=i/40;points.push([w*t,h*(rim+Math.sin(t*7)*.038+Math.sin(t*16)*.009)])}
 shape(c,[...points,[w,h],[0,h]],floor);
 if(kind==='beach'){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y-3):c.moveTo(x,y-3));c.strokeStyle='#e0f6d7c7';c.lineWidth=4;c.stroke();
 }
 for(let i=0;i<130;i++){
  const [x,y]=project([(i*13.13)%19-9.5,(i*i*.29)%13-4]);
  if(y<h*.58||y>h||x<0||x>w)continue;
  c.fillStyle=i%3?'#f6eed329':'#1b253928';c.fillRect(x,y,Math.max(1,w*.0017),1)
 }
 if(kind==='beach'){
  for(const [u,v,k] of [[.07,.71,.23],[.94,.68,.175],[.89,.64,.12]]){
   const x=w*u,y=h*v,L=h*k;
   c.save();c.translate(x,y);c.scale(L,L);
   shape(c,[[-.034,0],[.042,0],[.02,-.65],[-.035,-.94],[-.088,-.93],[-.041,-.62]],'#816044');
   for(let i=0;i<7;i++){
    const a=-2.76+i*.43,dx=Math.cos(a)*.42,dy=Math.sin(a)*.31;
    c.beginPath();c.moveTo(-.055,-.9);
    c.quadraticCurveTo(dx*.65,-1.05,dx,-.88+dy*.50);
    c.quadraticCurveTo(dx*.64,-.89+dy*.19,-.055,-.9);
    c.fillStyle=['#326c64','#367d6a','#4a9072'][i%3];c.fill();
   }
   c.restore();
  }
 }
 if(kind==='desert'){
  for(const [u,v,k] of [[.09,.59,.085],[.92,.63,.12],[.79,.55,.063]]){
   const size=h*k,x=w*u,y=h*v;
   shape(c,[[x-size*.8,y],[x-size*.6,y-size*.68],[x-size*.2,y-size*.93],[x+size*.3,y-size*.89],[x+size*.68,y-size*.32],[x+size*.88,y]],'#9e584f');
   shape(c,[[x-size*.6,y-size*.68],[x-size*.2,y-size*.93],[x+size*.3,y-size*.89],[x+size*.68,y-size*.32],[x-size*.28,y-size*.33]],'#c48161');
  }
 }
 if(kind==='ice'){
  const fissure=[[-1,-4],[1,-2],[.4,0],[2,1.4],[1,3.1],[3,5.5]];
  const points=fissure.map(([x,z])=>project([x,z]));
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#3e7187';c.lineWidth=Math.max(3,w*.006);c.stroke();
 }
 if(kind==='garden'||kind==='kitchen'){
  const arch=[
   [-5,-2.8],[-3,-2.8],[-1.25,-2.8],[1.25,-2.8],[3,-2.8],[5,-2.8]
  ];
  const [l,y]=project(arch[0]),[r]=project(arch.at(-1));
  const width=Math.max(w*.12,r-l),seat=h*.18;
  c.fillStyle=kind==='garden'?'#6d3c44':'#543b43';c.fillRect(l,y-seat,width,seat*.09);
  for(const [gx,gz] of arch){const [x,y]=project([gx,gz]);c.fillRect(x-4,y-seat,8,seat)}
  if(kind==='garden')shape(c,[[l-w*.025,y-seat],[l+width*.16,y-seat*1.42],[l+width*.84,y-seat*1.42],[l+width+w*.018,y-seat]],'#344c52');
 }
 if(kind==='forest'){
  for(let i=0;i<38;i++){
   const x=(i*159.72)%w,y=h*(.54+(i*7%11)*.027),k=h*(.12+(i*13%17)*.009);
   c.fillStyle='#513f3f';c.fillRect(x-k*.033,y-k*.31,k*.066,k*.31);
   for(let j=0;j<3;j++){
    const b=y-k*(.18+j*.20);
    shape(c,[[x-k*(.23-j*.032),b],[x+(i%3-1)*k*.04,b-k*.52],[x+k*(.24-j*.031),b]],['#35574d','#406a58','#5a8470'][j]);
   }
  }
 }
 if(kind==='harbor'){
  for(const fraction of [.13,.61,.87]){
   const x=w*fraction,y=h*.47,k=w*.055;
   shape(c,[[x-k,y],[x+k,y],[x+k*.62,y+k*.25],[x-k*.65,y+k*.25]],'#514967');
   c.fillStyle='#eec381';c.fillRect(x-k*.35,y-k*.38,k*.6,k*.24);
  }
 }
 if(kind==='observatory'){
  const x=w*.50,y=h*.51,r=Math.min(w,h)*.16;
  c.fillStyle='#3d4f70';c.fillRect(x-r,y,r*2,r*.62);
  c.beginPath();c.arc(x,y,r,Math.PI,2*Math.PI);c.fillStyle='#8a9ab4';c.fill();
  c.fillStyle='#334866';c.fillRect(x-r*.13,y-r*.75,r*.26,r*.86);
 }
 if(kind==='final'){
  const [ox,oy]=project([0,-3]);
  for(let i=1;i<=4;i++){c.beginPath();c.ellipse(ox,oy,i*w*.031,i*h*.016,0,0,7);c.strokeStyle='#97bfd879';c.stroke()}
 }
}
function drawExpedition(q,time,dt){
 const contextData=context($('snow'));if(!contextData)return;
 const [c,w,h]=contextData;
 if(!$('modal').open&&$('travel').hidden&&!q.done){
  q.clock+=dt;
  for(const key of keys)move(key,dt*2.4);
  if(q.running&&q.clock>=q.end){q.running=false;notify('时间到。点击发球台可重新开始。')}
 }
 const unit=Math.min(w*.104,h*.15)*zoom;
 const angle=clamp(yaw,-.58,.58),cs=Math.cos(angle),sn=Math.sin(angle);
 function project([x,z]){
  const u=x*cs-z*sn,v=x*sn+z*cs;
  return [w*.5+unit*(u-player.x*.16)*(1+v*.036),h*.63+unit*(v-(player.z-4)*.17)*.43,v]
 }
 paintDestination(c,w,h,q,reduced?0:time,project);
 const placed=q.mission.items.map(o=>{
  const moving=o.art==='target'&&q.running;
  const offset=moving?Math.sin(q.clock*(1.3+Math.abs(o.x)*.19)+o.x)*1.08:0;
  const [x,y,d]=project([o.x+offset,o.z]);
  return {o,x,y,d}
 }).sort((a,b)=>a.d-b.d);
 for(const {o,x,y,d} of placed){
  const state=expeditionButtons.get(o.id);
  const {b}=state, unavailable=(o.art==='shell'||o.art==='target')&&q.tide[o.id]>q.clock;
  const size=Math.max(35,unit*(o.art==='shell'?.58:.72)*(1+d*.04));
  const tall=['flag','scope','stall'].includes(o.art)?1.5:['shell','fruit','scroll','cup','jar'].includes(o.art)?.65:1.16;
  b.hidden=run.framing||unavailable||q.done||x+size<0||x-size>w||y>h+size||y<0;
  b.style.left=x+'px';b.style.top=(y-size*tall*.49)+'px';
  b.style.width=Math.max(35,size*(o.art==='stall'?1.2:.93))+'px';
  b.style.height=Math.max(35,size*tall)+'px';
  b.style.zIndex=String(Math.max(0,Math.round(y)));
  const active=!b.hidden&&!$('modal').open&&(b.matches(':hover,:focus-visible'));
  state.scale+=((active?1.26:1)-state.scale)*.25;
  if(unavailable&&o.art==='shell')continue;
  if(active){c.shadowBlur=12;c.shadowColor='#fff0b0'}
  drawProp(c,o,q,x,y,size,state.scale);c.shadowBlur=0;
 }
 if(q.id===1&&run.framing)$('frameNote').textContent=auroraReady(q)?'云层散开 · 按下快门':'云层正在经过';
 const status=q.done?'委托达成':q.mission.status(q);
 if($('objective').textContent!==status)$('objective').textContent=status;
}
function auroraReady(q){return Math.sin(q.clock*1.48)>.02}
function expeditionShutter(q){
 if(!q.spot){notify('先选择一座取景台。');setFraming(false);return}
 if(!auroraReady(q)){mistake(q,'照片里云层太多。等「云层散开」时再拍。');return}
 const photo=document.createElement('canvas'),source=$('snow');
 photo.width=480;photo.height=Math.max(1,Math.round(photo.width*source.height/source.width));
 photo.getContext('2d').drawImage(source,0,0,photo.width,photo.height);
 save.photos.unshift(photo.toDataURL('image/jpeg',.72));save.photos=save.photos.slice(0,6);persist();
 q.flags.add(q.spot);q.score++;q.spot=null;
 setFraming(false);
 notify('收到合格照片 '+q.score+'/3。');
 if(q.score===3)win(q)
}

function drawMissionPreview(time,canvas=$('mini'),wide=false){
 if(selected===0){drawSnow(canvas,true,time);return}
 const data=context(canvas);if(!data)return;
 const [c,w,h]=data,m=destinations[selected];
 const q={mission:m,pots:[2,1,0],clock:time,step:0};
 const project=([x,z])=>[w*.5+x*w*.093,h*.65+z*h*.055];
 paintDestination(c,w,h,q,reduced?0:time,project);
 const size=Math.min(w*.10,h*.28);
 for(const o of [...m.items].sort((a,b)=>a.z-b.z)){
  const [x,y]=project([o.x,o.z]);drawProp(c,o,q,x,y,size,1);
 }
}
updateTotals();select(0);requestAnimationFrame(tick);
