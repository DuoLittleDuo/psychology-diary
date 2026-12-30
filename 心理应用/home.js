'use strict';
const $ = sel => document.querySelector(sel);
const pet = $('#pet'), group = $('#companion'), menu = $('#menu');
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const prefs = {size:100,showNav:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,dx:0,dy:0,...read('xqpet.planet')};
const save = () => { try {localStorage.setItem('xqpet.planet', JSON.stringify(prefs));} catch {} };
let focusKey='xq.focus.v1';
function timerLabel(){
  const item=$('nav [data-house=tree]');
  const active=read(focusKey)?.session;
  if(!active){
    if(item.hasAttribute('data-time')){
      item.removeAttribute('data-time');item.lastChild.textContent='专注森林';
    }
    return;
  }
  const remaining=active.endAt?Math.ceil((active.endAt-Date.now())/1000):active.leftSec;
  const time=remaining<=0?'已完成':active.endAt?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'已暂停';
  item.dataset.time=time;
  item.lastChild.textContent=(active.rest?'休息 ':'专注 ')+time;
}
function refresh() {
  const now = new Date();
  $('#date').textContent = (now.getMonth()+1)+'月'+now.getDate()+'日';
  $('#weekday').textContent = '星期'+'日一二三四五六'[now.getDay()];
  const db = read('xq.diary.v6');
  const user = db ? db.users.find(u=>u.id===db.session) : {name:'小满',emoji:'🌱'};
  focusKey='xq.focus.v1'+(user?.id && user.id!=='u_man'?'.'+user.id:'');
  timerLabel();
  $('#avatar').textContent = user?.emoji || '☁';
  $('#username').textContent = user?.name || '登录';
  $('.profile').title = user ? user.name+' · 切换账号' : '登录';
  $('.profile').setAttribute('aria-label',$('.profile').title);
}
refresh();
addEventListener('pageshow',refresh);
addEventListener('storage',e=>{if(e.key==='xq.diary.v6')refresh();});
setInterval(refresh,60000);
setInterval(timerLabel,1000);
function place(dx,dy) {
  const w = group.offsetWidth*prefs.size/200, h=group.offsetHeight*prefs.size/100;
  const x = Math.max(w+6, Math.min(document.body.clientWidth-w-6,group.offsetLeft+dx));
  const base=group.offsetTop+group.offsetHeight;
  const y = Math.max(h+6, Math.min(document.body.clientHeight-6,base+dy));
  prefs.dx = x-group.offsetLeft;
  prefs.dy=y-base;
  group.style.setProperty('--x',prefs.dx+'px');
  group.style.setProperty('--y',prefs.dy+'px');
}
function apply() {
  group.style.setProperty('--scale', prefs.size/100);
  document.body.classList.toggle('still',!prefs.motion);
  $('nav').hidden = !prefs.showNav;
  $('#turn').classList.toggle('no-houses', !prefs.showNav);
  place(prefs.dx,prefs.dy);
}
for (const id of ['size','motion','showNav']) {
  const input = $('#'+id), key=id==='size'?'value':'checked';
  input[key] = prefs[id];
  input.oninput = () => { prefs[id] = input[key]; apply(); if(id==='motion')animate('idle');save(); };
}
apply();
addEventListener('resize',()=>place(prefs.dx,prefs.dy));
$('#center').onclick=()=>{ place(0,0); save(); $('#preferences').close(); };

// The pixel renderer samples the same IP animation frames as the illustrated theme.
// Keeping both in sync avoids restarting a gesture when the theme changes.
const pixelPet = document.createElement('canvas');
pixelPet.id = 'pixelPet';
pixelPet.setAttribute('aria-hidden','true');
pet.append(pixelPet);
function paintPet(){
  const sprite = $('#sprite');
  if(document.documentElement.dataset.theme !== 'pixel' || !sprite.naturalWidth) return;
  pixelPet.width = pet.classList.contains('active') ? 60 : 82;
  pixelPet.height = Math.round(pixelPet.width * sprite.naturalHeight / sprite.naturalWidth);
  const ctx = pixelPet.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite,0,0,pixelPet.width,pixelPet.height);
}
$('#sprite').addEventListener('load',paintPet);
window.addEventListener('xq-theme',paintPet);
for(const link of document.querySelectorAll('nav [data-house]')){
  const art = window.pixelHouses[link.dataset.house];
  link.style.setProperty('--house','url(' + art + ')');
}
const anims = {idle:[6,340],wave:[12,120],heart:[10,150]};
const frames = {};
for(const [name,[count]] of Object.entries(anims)){
  frames[name]=Array.from({length:count},(_,i)=>{
    const im=new Image();
    im.src='assets/pet/'+name+'_'+String(i).padStart(2,'0')+'.png';
    return im;
  });
}
let state='idle', frameTimer, helloTimer, drag=null;
function animate(name) {
  clearTimeout(frameTimer);
  if(state!==name && prefs.motion && document.documentElement.dataset.theme!=='pixel'){
    const layer=$('#sprite').cloneNode();
    layer.removeAttribute('id');
    layer.alt='';
    layer.style.cssText='position:absolute;pointer-events:none;inset:auto;width:'+$('#sprite').offsetWidth+'px;left:'+$('#sprite').offsetLeft+'px;top:'+$('#sprite').offsetTop+'px;clip-path:inset(5% 0 10%)';
    pet.append(layer);
    const out=layer.animate([{opacity:1},{opacity:0,translate:'0 5px'}],{duration:160,easing:'ease-out',fill:'forwards'});
    out.onfinish=()=>layer.remove();
    $('#sprite').animate([{opacity:.15,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:240,easing:'ease-out'});
  }
  state=name;
  pet.classList.toggle('active',name!=='idle');
  const [count,ms]=anims[name];
  let i=0;
  function step(){
    if(!prefs.motion && name==='idle'){$('#sprite').src=frames.idle[0].src;return;}
    const n=i%(count*2-2);
    $('#sprite').src=frames[name][n<count?n:2*count-2-n].src;
    i++;
    if(name==='heart' && i>=count) frameTimer=setTimeout(()=>animate('idle'),650);
    else frameTimer=setTimeout(step,ms);

  }
  step();
}
animate('idle');
let greetTimer;
pet.onpointerenter = e=>{
  if(e.pointerType==='mouse' && prefs.motion && state==='idle')
    greetTimer=setTimeout(()=>{if(!drag&&!sheet.open&&state==='idle')animate('wave');},230);
};
pet.onpointerleave=()=>{clearTimeout(greetTimer);if(state==='wave' && !drag) animate('idle');};
$('#heart').onclick=()=>{
  menu.hidePopover();animate('heart');$('#greet').textContent='给你一个大大的心！';
  clearTimeout(helloTimer);
  helloTimer=setTimeout(()=>$('#greet').textContent='今天过得怎么样呀？',2900);
};
function more(x,y) {
  $('#map').hidePopover();
  menu.showPopover();
  menu.style.left=Math.min(Math.max(x,6),innerWidth-menu.offsetWidth-6)+'px';
  menu.style.top=Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-6))+'px';
}
// Native light-dismiss would treat the finger lifting after a long press as an outside tap.
addEventListener('pointerdown',e=>{
  if(menu.matches(':popover-open')&&!menu.contains(e.target))menu.hidePopover();
},true);
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.matches(':popover-open')){
    menu.hidePopover();pet.focus({preventScroll:true});
  }
});
pet.oncontextmenu=e=>{e.preventDefault();more(e.clientX,e.clientY);};
pet.onpointerdown=e=>{
  if(e.button!==0 || !e.isPrimary) return;
  drag={x:e.clientX,y:e.clientY,dx:prefs.dx,dy:prefs.dy};
  pet.setPointerCapture(e.pointerId);
  drag.long=setTimeout(()=>{drag.skip=true;more(e.clientX,e.clientY);},550);
};
pet.onpointermove=e=>{
  if(!drag || !e.isPrimary) return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(Math.hypot(x,y)>6){
    clearTimeout(drag.long); drag.skip=true;
    place(drag.dx+x,drag.dy+y);
  }
};
pet.onpointerup=pet.onpointercancel=e=>{
  if(!drag || !e.isPrimary) return;
  clearTimeout(drag.long);
  if(!drag.skip && e.type==='pointerup') openPage('写日记.html');
  if(drag.skip)save();
  drag=null;
};
pet.onclick=e=>{if(e.detail===0)openPage('写日记.html');};
for(const button of document.querySelectorAll('[data-open]'))button.onclick=()=>{
  menu.hidePopover();
  const id=button.dataset.open;
  if(id==='account'||id==='calendar') openPage('写日记.html#'+id);
  else $('#'+id).showModal();
};
function speak(text,mine=false){
  const entry=document.createElement('p');
  entry.textContent=text;
  if(mine)entry.className='mine';
  $('#log').append(entry);
  entry.scrollIntoView({block:'nearest'});
}
function send(text){
  if(!text.trim())return;
  speak(text,true);
  setTimeout(()=>speak(answer(text)),380);
}
$('#chips').onclick=e=>{if(e.target.tagName==='BUTTON')send(e.target.textContent);};
$('#send').onsubmit=e=>{
  e.preventDefault();
  send($('#send input').value);
  e.target.reset();
};
// A quiet bell pattern. Only start audio after the visitor has asked for it.
let audio,beat;
$('#music').onclick=async function(){
  if(audio){
    clearInterval(beat);await audio.close();audio=null;
    this.setAttribute('aria-pressed','false');this.title='播放背景音乐';return;
  }
  audio=new AudioContext();
  let step=0;
  const melody=[0,7,14,16,19,16,14,7,-3,4,9,12,16,14,12,7,-5,2,7,11,14,19,14,11,-7,0,5,9,12,14,9,5];
  function chime(){
    const note=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
    note.frequency.value=261.63*Math.pow(2,melody[step++%melody.length]/12);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.048,t+.05);
    gain.gain.exponentialRampToValueAtTime(.0001,t+2.6);
    note.connect(gain).connect(audio.destination);note.start();note.stop(t+2.7);
  }
  chime();beat=setInterval(chime,520);this.title='关闭背景音乐';this.setAttribute('aria-pressed','true');
};

$('#audioSwitch').onclick=()=>$('#music').click();
new MutationObserver(()=>{ $('#audioSwitch').textContent=$('#music').title; })
  .observe($('#music'),{attributes:true,attributeFilter:['title']});

// Keep the pet page alive behind the editor, including in a file:// launch.
const sheet=$('#sheet');
let frame=sheet.querySelector('iframe');
const pagePattern=/^(写日记|拼贴手账|探险模式|专注模式)\.html(?:[?#][a-zA-Z0-9=?&#_-]+)?$/;
let exitTimer;
function openPage(url){
  if(!pagePattern.test(url))return;
  $('#map').hidePopover();
  menu.hidePopover();
  document.body.classList.add('travel');
  document.body.classList.toggle('writing',url==='写日记.html');
  clearTimeout(exitTimer);
  sheet.classList.remove('ready');
  clearTimeout(greetTimer);
  frame.onload=()=>{
    if(!sheet.open || !frame.hasAttribute('src'))return;
    requestAnimationFrame(()=>sheet.classList.add('ready'));
  };
  if(!sheet.open) {
    sheet.showModal();
    // A browser or phone Back action should close the sheet before leaving the site.
    if(!history.state?.xqPage)history.pushState({xqPage:url},'');
  }
  frame.src=url;
  frame.focus();
}
function dismiss(){
  if (!sheet.open || !document.body.classList.contains('travel')) return;
  sheet.classList.remove('ready');
  document.body.classList.remove('travel','writing');
  exitTimer=setTimeout(()=>{
    sheet.close();
    // Reusing a navigated frame adds about:blank to the browser's Back history.
    const fresh = frame.cloneNode(false);
    fresh.removeAttribute('src');
    frame.replaceWith(fresh);
    frame=fresh;
    if(history.state?.xqPage) history.back();
    refresh();
    if(state==='wave')animate('idle');
  },prefs.motion?260:0);
}
addEventListener('popstate',e=>{
  if(e.state?.xqPage && !sheet.open)openPage(e.state.xqPage);
  else if(!e.state?.xqPage && sheet.open)dismiss();
});
sheet.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
document.addEventListener('click',e=>{
  if(e.defaultPrevented)return;
  const a=e.target.closest('a');
  if(!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
  const url=a.getAttribute('href');
  if(!pagePattern.test(url))return;
  e.preventDefault();menu.hidePopover();openPage(url);
});
addEventListener('message',e=>{
  if(e.source!==frame.contentWindow || !sheet.open || e.data?.app!=='xq')return;
  if(e.data.page==='home')dismiss();
  else if(typeof e.data.page==='string')openPage(e.data.page);
});
